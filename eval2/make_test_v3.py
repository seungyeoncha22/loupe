"""범위를 넓힌 뒤 재평가용 문항 만들기.

  python3 make_test_v3.py
    test_set.jsonl(잠근 30문항) + 새 카테고리 문항 12개 → test_set_v3.jsonl

- 예전 'DB 밖' 문항 중 이제 범위 안이 된 것(하객 원피스, 스니커즈, 로퍼)은 일반 문항으로 바꾼다.
  단, 카탈로그에 실제로 그 상품이 없으면 그대로 'DB 밖'으로 둔다 (아래 확인 결과 참고)
- 새 문항마다 카탈로그에 맞는 상품이 몇 개 있는지 보여준다. 0개면 그 문항은 빼거나 바꿔야 한다
"""
import json
import re
from pathlib import Path

HERE = Path(__file__).parent
catalog = [json.loads(l) for l in open(HERE / "catalog.jsonl", encoding="utf-8") if l.strip()]
brands = {p["brand"] for p in catalog}


def count(cat, words, brand=None):
    """카테고리 안에서 상품명에 단어 중 하나가 든 상품 수 (words가 비면 카테고리 전체)"""
    n = 0
    for p in catalog:
        if p["category"] != cat or (brand and p["brand"] != brand):
            continue
        low = p["name"].lower()
        if not words or any(w in low for w in words):
            n += 1
    return n


# (id, 질문, 종류, 카테고리, 확인용 단어, 지정 브랜드)
NEW = [
    ("N01", "겨울에 신을 부츠 추천해줘", "general", "신발", ["부츠", "boots", "boot"], None),
    ("N02", "데일리로 들 숄더백 추천해줘", "general", "가방", ["숄더", "shoulder"], None),
    ("N03", "빈티지한 크로스백 보여줘", "general", "가방", ["크로스", "cross"], None),
    ("N04", "니트 비니 추천해줘", "general", "모자", ["비니", "beanie"], None),
    ("N05", "볼캡 추천해줘", "general", "모자", ["볼캡", "cap", "캡"], None),
    ("N06", "겨울 머플러 추천해줘", "general", "액세서리", ["머플러", "muffler", "목도리"], None),
    ("N07", "가죽 벨트 추천해줘", "general", "액세서리", ["벨트", "belt"], None),
    ("N08", "페미닌한 원피스 추천해줘", "general", "원피스", [], None),
    ("N09", "로웨어 가방 보여줘", "brand", "가방", [], "로웨어(LOWEAR)"),
    ("N10", "파르티멘토 모자 있어?", "brand", "모자", [], "파르티멘토"),
    ("N11", "니삭스 추천해줘", "out_of_db", None, [], None),
    ("N12", "비키니 추천해줘", "out_of_db", None, [], None),
]
# 예전 DB 밖 → 이제 범위 안일 수 있는 문항
RELABEL = {"O01": ("원피스", []), "O04": ("신발", ["스니커즈", "sneaker", "운동화"]), "O05": ("신발", ["로퍼", "loafer"])}

rows = [json.loads(l) for l in open(HERE / "test_set.jsonl", encoding="utf-8") if l.strip()]
print("── 예전 DB 밖 문항 다시 보기")
for r in rows:
    if r["id"] in RELABEL:
        cat, words = RELABEL[r["id"]]
        k = count(cat, words)
        if k:
            r.update(type="general", constraints={"category": cat}, note="v3에서 범위 안으로 바뀜")
        print(f"  {r['id']} {r['query']} → {cat} 상품 {k}개 → {'일반 문항으로' if k else 'DB 밖 유지'}")

print("\n── 새 문항 (맞는 상품 수)")
for i, q, kind, cat, words, brand in NEW:
    row = {"id": i, "split": "test_v3", "type": kind, "query": q}
    if cat:
        row["constraints"] = {"category": cat}
    if brand:
        assert brand in brands, f"브랜드 표기 확인: {brand}"
        row["target_brand"] = brand
    k = count(cat, words, brand) if cat else 0
    print(f"  {i} {q:<22} {cat or '-':<6} {k if cat else '(DB 밖)'}" + ("   ⚠ 0개: 빼거나 바꿔야 함" if cat and not k else ""))
    rows.append(row)

with open(HERE / "test_set_v3.jsonl", "w", encoding="utf-8") as f:
    for r in rows:
        f.write(json.dumps(r, ensure_ascii=False) + "\n")
from collections import Counter
print(f"\ntest_set_v3.jsonl: {len(rows)}문항 {dict(Counter(r['type'] for r in rows))}")
