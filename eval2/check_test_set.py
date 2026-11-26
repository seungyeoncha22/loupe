"""test_set.jsonl 다 채웠는지 확인"""
import json
from collections import Counter

brands = {json.loads(l)["brand"] for l in open("catalog.jsonl", encoding="utf-8")}
rows = [json.loads(l) for l in open("test_set.jsonl", encoding="utf-8") if l.strip()]
print(len(rows), dict(Counter(r["type"] for r in rows)))
ok = True
for r in rows:
    if not r.get("query"):
        print(f"{r['id']}: query 비어 있음"); ok = False
    if r["type"] == "general":
        if not (r.get("constraints") or {}).get("category"):
            print(f"{r['id']}: category 비어 있음 (상의/하의/아우터)"); ok = False
        if not r.get("gold_brands"):
            print(f"{r['id']}: gold_brands 비어 있음"); ok = False
    for b in [r.get("target_brand")] + (r.get("gold_brands") or []):
        if b and b not in brands:
            print(f"{r['id']}: 브랜드 표기 불일치 '{b}'"); ok = False
print("✅ 완성! 커밋하면 됨" if ok else "\n위 항목 채우고 다시 실행")
