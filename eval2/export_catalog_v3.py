"""수집기 state에서 평가용 카탈로그를 다시 만든다 (코디용 카테고리 확장 반영).

  python3 export_catalog_v3.py
    ~/insta-crawler/state/*.json → catalog.jsonl (예전 것은 catalog_v1.jsonl로 보관)

- 카테고리는 Dify 문서와 같은 이름 (바지·치마 → 하의). 양말·수영복 등 '기타'는 뺀다
- familiar_brands.json은 건드리지 않는다 (처음 25개 기준 그대로 → 새 브랜드 비율 계산용)
"""
import json
import re
import shutil
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).parent
CRAWLER = Path.home() / "insta-crawler"
DOC = {"상의": "상의", "바지": "하의", "치마": "하의", "아우터": "아우터", "원피스": "원피스",
       "신발": "신발", "가방": "가방", "모자": "모자", "액세서리": "액세서리"}

sys.path.insert(0, str(CRAWLER))
from sites import SITES  # noqa: E402

brand_of = {s["domain"]: s["brand"] for s in SITES}
out = HERE / "catalog.jsonl"
if out.exists() and not (HERE / "catalog_v1.jsonl").exists():
    shutil.copy(out, HERE / "catalog_v1.jsonl")

cats, n = Counter(), 0
with open(out, "w", encoding="utf-8") as f:
    for path in sorted((CRAWLER / "state").glob("*.json")):
        domain = path.stem
        if domain.startswith("_") or domain not in brand_of:
            continue
        state = json.loads(path.read_text(encoding="utf-8"))
        for url, p in (state.get("products") or {}).items():
            cat = DOC.get(p.get("category"))
            if not cat:
                continue
            row = {"brand": brand_of[domain], "name": p.get("name", ""), "category": cat, "url": url,
                   "domain": domain, "price": p.get("price"), "desc": p.get("short_desc", "")}
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
            cats[cat] += 1
            n += 1
print(f"catalog.jsonl: 상품 {n}개, 브랜드 {len(brand_of)}개")
for c, k in cats.most_common():
    print(f"  {c}: {k}")
