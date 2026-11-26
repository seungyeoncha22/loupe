"""기존 eval/ 파일을 새 평가 형식으로 변환한다. (eval2/ 안에서 실행)

  python convert_existing.py
    ../eval/db_cache.json → catalog.jsonl
    ../eval/tests.json    → dev_set.jsonl (기존 문항 = 앞으로 고치면서 보는 dev)

color / material은 DB에 따로 없어서 상품명에서 추정한다 (예: "knit BLACK" → 니트, 블랙).
상품명에 안 드러나면 빈칸 → 조건 준수 채점에서 '판정 불가'로 빠진다.
"""
import json
import re
from collections import Counter
from pathlib import Path

HERE = Path(__file__).parent
OLD = HERE.parent / "eval"

COLORS = {
    "블랙": ["black", "블랙", "검정"], "화이트": ["white", "화이트", "ivory", "아이보리", "cream", "크림"],
    "그레이": ["grey", "gray", "그레이", "charcoal", "차콜", "melange", "멜란지"],
    "네이비": ["navy", "네이비"], "베이지": ["beige", "베이지", "oatmeal", "오트밀", "sand"],
    "브라운": ["brown", "브라운", "mocha", "모카", "camel", "카멜", "choco", "초코"],
    "블루": ["blue", "블루", "indigo", "인디고"], "스카이블루": ["sky", "스카이"],
    "그린": ["green", "그린", "khaki", "카키", "olive", "올리브", "mint", "민트"],
    "레드": ["red", "레드", "burgundy", "버건디", "wine", "와인"],
    "핑크": ["pink", "핑크"], "퍼플": ["purple", "퍼플", "lavender", "라벤더"],
    "옐로우": ["yellow", "옐로우", "butter", "버터"],
}
MATERIALS = {
    "니트": ["knit", "니트", "cardigan", "가디건"], "데님": ["denim", "데님", "jean", "청바지"],
    "울": ["wool", "모직", "울혼방", "울 블렌드"], "캐시미어": ["cashmere", "캐시미어"],
    "린넨": ["linen", "린넨", "리넨"], "레더": ["leather", "레더", "가죽"],
    "스웨이드": ["suede", "스웨이드"], "코듀로이": ["corduroy", "코듀로이", "골덴"],
    "플리스": ["fleece", "플리스", "후리스", "boa", "보아"], "나일론": ["nylon", "나일론"],
    "스웨트": ["sweat", "스웨트", "맨투맨"], "코튼": ["cotton", "코튼", "면 100"],
}


def find(name: str, table: dict) -> str:
    low = name.lower()
    hits = [k for k, words in table.items() if any(re.search(rf"(?<![a-z]){re.escape(w)}(?![a-z])", low) for w in words)]
    return ",".join(hits)


def convert_catalog():
    cache = json.loads((OLD / "db_cache.json").read_text(encoding="utf-8"))
    n_color = n_mat = 0
    with open(HERE / "catalog.jsonl", "w", encoding="utf-8") as f:
        for p in cache.values():
            name = p.get("name", "")
            row = {
                "brand": p["brand"], "name": name, "category": p.get("category", ""),
                "url": p["url"], "domain": p.get("domain"),
                "color": find(name, COLORS), "material": find(name, MATERIALS),
                "segment_id": p.get("segment_id"), "document_id": p.get("document_id"),
            }
            n_color += bool(row["color"])
            n_mat += bool(row["material"])
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
    brands = Counter(p["brand"] for p in cache.values())
    print(f"catalog.jsonl: 상품 {len(cache)}개, 브랜드 {len(brands)}개")
    print(f"  상품명에서 색 추정 {n_color}개, 소재 추정 {n_mat}개")
    for b, c in brands.most_common():
        print(f"  {b}: {c}")


def convert_tests():
    t = json.loads((OLD / "tests.json").read_text(encoding="utf-8"))
    out, kinds = [], Counter()
    for it in t.get("normal", []):
        row = {"id": it["id"], "split": "dev", "query": it["query"]}
        if it.get("brand"):
            row.update(type="brand", target_brand=it["brand"])
        else:
            row["type"] = "general"
        cons = {k: it[k] for k in ("category", "color", "material") if it.get(k)}
        if cons:
            row["constraints"] = cons
        if it.get("exclude"):
            row["exclude"] = it["exclude"]
        if it.get("style"):
            row["style"] = it["style"]  # 참고용 (자동 채점엔 안 씀)
        out.append(row)
        kinds[row["type"]] += 1
    for it in t.get("ood", []):
        out.append({"id": it["id"], "split": "dev", "type": "out_of_db", "query": it["query"]})
        kinds["out_of_db"] += 1
    with open(HERE / "dev_set.jsonl", "w", encoding="utf-8") as f:
        for r in out:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(f"\ndev_set.jsonl: {len(out)}문항 {dict(kinds)}")
    print(f"  likes {len(t.get('likes', []))}문항은 좋아요 상태가 필요한 테스트라 제외")
    if t.get("normal"):
        print("  normal 문항의 키:", sorted({k for it in t["normal"] for k in it}))


if __name__ == "__main__":
    convert_catalog()
    convert_tests()
