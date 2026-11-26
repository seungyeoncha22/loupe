"""생성 층 평가(faithfulness): 추천 이유가 실제 상품 정보와 맞는지 다른 모델로 채점.

채점 모델에 추천LLM이 본 것과 같은 '지식베이스 청크 원문'(가격·설명·실측 포함)을 넘긴다.
청크 원문은 Dify 지식베이스 API로 가져와 chunk_cache.json에 저장한다 (다음부턴 다시 안 가져옴).

  export OPENROUTER_API_KEY=sk-or-...
  export JUDGE_MODEL=anthropic/claude-sonnet-5.5
  export DIFY_BASE_URL=http://localhost/v1
  export DIFY_DATASET_KEY=dataset-...      # Dify > Knowledge > API 에서 발급

  python3 judge.py --datasets              # 지식베이스 ID 확인
  export DIFY_DATASET_ID=...               # 상품이 든 지식베이스 ID
  python3 judge.py results/<파일>.jsonl

DIFY_DATASET_KEY/ID가 없으면 예전처럼 catalog.jsonl 필드만 넘긴다 (가격·설명이 없어 unverifiable이 많아짐).
"""
import json
import os
import re
import sys
from pathlib import Path

import requests

from catalog_loader import load_catalog, product_key

HERE = Path(__file__).parent
CACHE_PATH = HERE / "chunk_cache.json"
KEEP = ("brand", "name", "category", "color", "material", "style_tags", "price")
DIFY = os.environ.get("DIFY_BASE_URL", "http://localhost/v1").rstrip("/")
DS_KEY = os.environ.get("DIFY_DATASET_KEY", "")
DS_ID = os.environ.get("DIFY_DATASET_ID", "")

SYSTEM = """너는 패션 추천 답변의 사실 검증자다.
[상품 정보]를 기준으로 [답변] 속 '상품 속성 주장'(브랜드, 카테고리, 소재, 색, 핏, 가격, 디테일, 기능)을 하나씩 뽑아 판정한다.
- supported: 상품 정보와 일치하거나 상품 정보에서 직접 읽어낼 수 있음
- contradicted: 상품 정보와 다름
- unverifiable: 상품 정보에 해당 내용이 없음
"분위기가 귀엽다", "데일리로 입기 좋다"처럼 주관적 평가·취향 표현은 뽑지 않는다.
JSON만 출력: {"claims":[{"product":"상품명","claim":"주장","label":"supported|contradicted|unverifiable"}]}"""


def dify_get(path, params=None):
    r = requests.get(f"{DIFY}{path}", headers={"Authorization": f"Bearer {DS_KEY}"}, params=params, timeout=60)
    r.raise_for_status()
    return r.json()


def list_datasets():
    page = 1
    while True:
        j = dify_get("/datasets", {"page": page, "limit": 100})
        for d in j.get("data", []):
            print(f"{d['id']}  {d['name']}  (문서 {d.get('document_count')}개)")
        if not j.get("has_more"):
            return
        page += 1


cache = json.loads(CACHE_PATH.read_text(encoding="utf-8")) if CACHE_PATH.exists() else {}


def fetch_document(doc_id):
    """문서의 청크를 전부 가져와 캐시에 넣는다 (segment_id -> content)."""
    page = 1
    while True:
        j = dify_get(f"/datasets/{DS_ID}/documents/{doc_id}/segments", {"page": page, "limit": 100})
        for s in j.get("data", []):
            cache[s["id"]] = s.get("content", "")
        if not j.get("has_more"):
            break
        page += 1
    cache[f"doc:{doc_id}"] = True
    CACHE_PATH.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")


URL_LINE = re.compile(r"^\s*URL\s*:\s*(\S+)", re.M | re.I)
_url_index = {}


def _index_cache():
    """캐시 청크를 상품 URL로 찾을 수 있게 한다 (지식베이스를 다시 색인하면 청크 ID가 바뀌어서 URL로 맞춘다)."""
    for k, v in cache.items():
        if isinstance(v, str):
            m = URL_LINE.search(v)
            if m:
                _url_index[product_key(m.group(1))] = v


def product_info(p):
    """채점용 상품 정보: 청크 원문(이미지 줄 제외), 못 가져오면 catalog 필드."""
    doc = p.get("document_id")
    if DS_KEY and DS_ID and doc and f"doc:{doc}" not in cache:
        try:
            fetch_document(doc)
            _index_cache()
        except Exception as e:
            print(f"  청크 가져오기 실패({doc}): {e}", file=sys.stderr)
    if not _url_index:
        _index_cache()
    content = cache.get(p.get("segment_id") or "") or _url_index.get(product_key(p.get("url", "")))
    if content:
        return re.sub(r"^\s*이미지\s*:.*$\n?", "", content, flags=re.M).strip()
    return json.dumps({k: p.get(k) for k in KEEP if p.get(k)}, ensure_ascii=False)


def call(answer, infos):
    user = "[상품 정보]\n" + "\n\n---\n\n".join(infos) + "\n\n[답변]\n" + answer
    r = requests.post(
        "https://openrouter.ai/api/v1/chat/completions",
        headers={"Authorization": f"Bearer {os.environ['OPENROUTER_API_KEY']}"},
        json={"model": os.environ["JUDGE_MODEL"], "temperature": 0,
              "messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": user}]},
        timeout=180,
    )
    r.raise_for_status()
    text = r.json()["choices"][0]["message"]["content"]
    m = re.search(r"\{.*\}", text, re.S)
    return json.loads(m.group(0)).get("claims", []) if m else []


def main():
    if len(sys.argv) > 1 and sys.argv[1] == "--datasets":
        return list_datasets()
    if not (DS_KEY and DS_ID):
        print("[안내] DIFY_DATASET_KEY/ID 없음 → catalog 필드만으로 채점 (가격·설명 주장은 unverifiable로 나옴)\n")

    by_key, _ = load_catalog()
    rows = [json.loads(l) for l in open(sys.argv[1], encoding="utf-8") if l.strip()]
    tally = {"supported": 0, "contradicted": 0, "unverifiable": 0}
    out_path = sys.argv[1].replace(".jsonl", "_judged.jsonl")
    n_chunk = n_field = 0
    with open(out_path, "w", encoding="utf-8") as f:
        for r in rows:
            if not r["rec"]:
                continue
            infos = []
            for x in r["rec"]:
                p = by_key.get(product_key(x["url"]), x)
                info = product_info(p)
                n_field += info.startswith("{")
                n_chunk += not info.startswith("{")
                infos.append(info)
            answer = re.sub(r"<!--.*?-->", "", r["answer"], flags=re.S)
            answer = re.sub(r"<button.*?</button>", "", answer, flags=re.S)
            try:
                claims = call(answer, infos)
            except Exception as e:
                print(f"{r['id']} 실패: {e}", file=sys.stderr)
                continue
            for c in claims:
                if c.get("label") in tally:
                    tally[c["label"]] += 1
            f.write(json.dumps({"id": r["id"], "claims": claims}, ensure_ascii=False) + "\n")
            print(f"{r['id']}: 주장 {len(claims)}개")

    total = sum(tally.values())
    print(f"\n상품 정보: 청크 원문 {n_chunk}개 / catalog 필드만 {n_field}개")
    print("===== faithfulness =====")
    for k, v in tally.items():
        print(f"{k}: {v}/{total}")
    if total:
        print(f"근거 일치율: {tally['supported']}/{total} ({tally['supported'] / total:.0%})")
    print(f"상세: {out_path}")


if __name__ == "__main__":
    main()
