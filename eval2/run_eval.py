"""검증셋을 Dify 챗플로에 돌리고 지표를 계산한다.

  export DIFY_BASE_URL=http://localhost/v1
  export DIFY_API_KEY=app-xxxx        # 패션 추천 봇 챗플로의 API 키
  python3 run_eval.py --set dev_set.jsonl --tag baseline

결과: results/<시각>_<tag>.jsonl (문항별 원본 답변) + _summary.json
"""
import argparse
import datetime
import json
import os
import re
import sys
import time
from pathlib import Path

import requests

from catalog_loader import is_image_url, load_catalog, product_key

HERE = Path(__file__).parent
BASE = os.environ.get("DIFY_BASE_URL", "http://localhost/v1").rstrip("/")
KEY = os.environ.get("DIFY_API_KEY", "")
GATE_RE = re.compile(r"<!--loupe-gate (\{.*?\}) -->", re.S)   # v2 챗플로 '후보 정리'가 붙이는 게이트 기록
UI_RE = re.compile(r"<!--fashion-ui (\{.*?\}) -->", re.S)     # 기존 '추가 제안'이 붙이는 웹사이트용 데이터
IN_DB = ("brand", "general")

# 색 이름 표기 통일 (gate_and_gap.py와 같은 표를 쓸 것)
SYN = {"검정": "블랙", "검은": "블랙", "까만": "블랙", "black": "블랙",
       "하얀": "화이트", "흰": "화이트", "white": "화이트",
       "회색": "그레이", "grey": "그레이", "gray": "그레이",
       "남색": "네이비", "navy": "네이비", "beige": "베이지"}


def norm(s) -> str:
    s = str(s).lower()
    for a, b in SYN.items():
        s = s.replace(a, b)
    return s


def ask(query: str, user: str) -> str:
    for attempt in range(3):
        try:
            r = requests.post(
                f"{BASE}/chat-messages",
                headers={"Authorization": f"Bearer {KEY}"},
                json={"inputs": {}, "query": query, "response_mode": "blocking",
                      "user": user, "conversation_id": ""},
                timeout=300,
            )
            r.raise_for_status()
            return r.json().get("answer", "")
        except requests.RequestException as e:
            print(f"  재시도 {attempt + 1}/3: {e}", file=sys.stderr)
            time.sleep(5)
    return ""


def _domain(url):
    m = re.match(r"https?://([^/]+)", url or "")
    return re.sub(r"^(www\.|m\.)", "", m.group(1).lower()) if m else ""


def parse(answer: str, by_key: dict, dom2brand: dict):
    """추천 상품 = fashion-ui의 items (탐색 추천·브랜드 더 보기·딱 맞는 상품 없음의 참고 상품은 제외)"""
    g = GATE_RE.search(answer)
    meta = json.loads(g.group(1)) if g else None
    ui = {}
    m = UI_RE.search(answer)
    if m:
        try:
            ui = json.loads(m.group(1))
        except json.JSONDecodeError:
            ui = {}
    products, unknown = [], []
    if ui.get("type") == "products":
        for it in ui.get("items") or []:
            url = it.get("url", "")
            p = by_key.get(product_key(url))
            if p is None:
                unknown.append(url)  # 카탈로그 export 이후 새로 들어온 상품일 수 있음
                p = {"brand": dom2brand.get(_domain(url), _domain(url)), "url": url, "name": it.get("name")}
            products.append(p)
    return meta, products, unknown


def matches(p: dict, key: str, want: str):
    v = p.get(key)
    if v in (None, "", []):
        return None  # 카탈로그에 값이 없으면 판정 불가 → 집계 제외
    if isinstance(v, list):
        v = " ".join(map(str, v))
    return norm(want) in norm(v)


def score(it: dict, meta, prods: list, unknown: list, familiar: set) -> dict:
    branch = (meta or {}).get("branch")
    refused = branch in ("no_match", "brand_missing") or (not prods)
    if it["type"] == "out_of_db":
        return {"refused": refused}

    r = {"false_refusal": refused}
    bs = [p["brand"] for p in prods]
    if it["type"] == "brand":
        t = it["target_brand"].lower()
        r["brand_any"] = any(b.lower() == t for b in bs)
        r["brand_all"] = bool(bs) and all(b.lower() == t for b in bs)

    ex = it.get("exclude")
    if ex:
        ex = {e.lower() for e in ([ex] if isinstance(ex, str) else ex)}
        r["exclude_ok"] = not any(b.lower() in ex for b in bs)

    checks = []
    for p in prods:
        for k, v in (it.get("constraints") or {}).items():
            res = matches(p, k, v)
            if res is not None:
                checks.append(res)
    r["cons_ok"], r["cons_total"] = sum(checks), len(checks)

    gold = {g.lower() for g in it.get("gold_brands") or []}
    if gold:
        got = {b.lower() for b in bs}
        r["gold_hit"] = bool(gold & got)
        r["gold_recall"] = len(gold & got) / len(gold)

    r["n_rec"] = len(prods)
    r["halluc"] = len(unknown) if branch in (None, "match") else 0
    return r


def frac(a, b):
    return f"{a}/{b} ({a / b:.0%})" if b else f"{a}/0"


def summarize(rows: list, all_brands: set, familiar: set) -> dict:
    ood = [r for r in rows if r["type"] == "out_of_db"]
    ind = [r for r in rows if r["type"] in IN_DB]
    brd = [r for r in rows if r["type"] == "brand"]
    gold = [r for r in ind if "gold_hit" in r["score"]]
    sc = lambda rs, k: sum(bool(r["score"].get(k)) for r in rs)

    rec_brands = [b for r in ind for b in {x["brand"] for x in r["rec"]}]
    s = {
        "문항 수": len(rows),
        "게이트 기록 없는 응답(원본 앱이면 정상)": sum(r["meta"] is None for r in rows),
        "DB 밖 요청 거절": frac(sc(ood, "refused"), len(ood)),
        "정상 요청 오거절": frac(sc(ind, "false_refusal"), len(ind)),
        "브랜드 지정: 해당 브랜드 포함": frac(sc(brd, "brand_any"), len(brd)),
        "브랜드 지정: 전부 해당 브랜드": frac(sc(brd, "brand_all"), len(brd)),
        "제외 요청 지킴": frac(sc([r for r in ind if "exclude_ok" in r["score"]], "exclude_ok"),
                          sum("exclude_ok" in r["score"] for r in ind)),
        "조건 준수(상품×조건)": frac(sum(r["score"]["cons_ok"] for r in ind),
                                 sum(r["score"]["cons_total"] for r in ind)),
        "정답 브랜드 hit": frac(sc(gold, "gold_hit"), len(gold)),
        "정답 브랜드 평균 recall": round(sum(r["score"]["gold_recall"] for r in gold) / len(gold), 3) if gold else None,
        "카탈로그에 없는 추천 상품": sum(r["score"]["halluc"] for r in ind),
        "커버리지(추천된 브랜드/전체)": frac(len(set(rec_brands)), len(all_brands)),
        "새 브랜드 등장 비율": frac(sum(b not in familiar for b in rec_brands), len(rec_brands)),
    }
    return s


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--set", required=True)
    ap.add_argument("--tag", default="run")
    ap.add_argument("--familiar", default=str(HERE / "familiar_brands.json"))
    args = ap.parse_args()
    if not KEY:
        sys.exit("DIFY_API_KEY 환경변수를 설정하세요")

    by_key, all_brands = load_catalog()
    dom2brand = {_domain(p["url"]): p["brand"] for p in by_key.values()}
    fp = Path(args.familiar)
    familiar = set(json.loads(fp.read_text(encoding="utf-8"))) if fp.exists() else set()
    items = [json.loads(l) for l in open(args.set, encoding="utf-8") if l.strip()]

    stamp = datetime.datetime.now().strftime("%m%d-%H%M")
    out_dir = HERE / "results"
    out_dir.mkdir(exist_ok=True)
    raw_path = out_dir / f"{stamp}_{args.tag}.jsonl"

    rows = []
    with open(raw_path, "w", encoding="utf-8") as f:
        for i, it in enumerate(items, 1):
            # 문항마다 새 사용자 → 좋아요 기록이 결과에 섞이지 않음
            ans = ask(it["query"], user=f"eval-{stamp}-{it['id']}")
            meta, prods, unknown = parse(ans, by_key, dom2brand)
            row = {**it, "answer": ans, "meta": meta,
                   "rec": [{"brand": p["brand"], "name": p.get("name"), "url": p["url"]} for p in prods],
                   "unknown_links": unknown}
            row["score"] = score(it, meta, prods, unknown, familiar)
            rows.append(row)
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
            print(f"[{i}/{len(items)}] {it['id']} branch={(meta or {}).get('branch')} "
                  f"top={(meta or {}).get('top')} 추천 {len(prods)}개")

    summary = summarize(rows, all_brands, familiar)
    (out_dir / f"{stamp}_{args.tag}_summary.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print("\n===== 요약 =====")
    for k, v in summary.items():
        print(f"{k}: {v}")
    print(f"\n원본: {raw_path}")


if __name__ == "__main__":
    main()
