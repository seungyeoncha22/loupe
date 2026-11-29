"""v4(필수 단어 확인) 검증용 dev 문항 만들기. test 문항은 쓰지 않는다.

  python3 make_dev_v3.py
    dev_set.jsonl + 필수 단어 확인 문항 8개 → dev_set_v3.jsonl

1) 예전 dev의 'DB 밖' 문항 중 이제 범위 안(스니커즈·부츠·원피스·가방·비니)이 된 것은 일반 문항으로 바꾼다
2) 필수 단어 문항: 카탈로그 상품명·설명에 그 단어가 있으면 '추천해야 하는' 일반 문항,
   없으면 '거절해야 하는' DB 밖 문항으로 자동 분류한다 (둘 다 있어야 과하게 거절하는지도 보인다)
"""
import json
from collections import Counter
from pathlib import Path

HERE = Path(__file__).parent
catalog = [json.loads(l) for l in open(HERE / "catalog.jsonl", encoding="utf-8") if l.strip()]


def count(terms, cat=None):
    n = 0
    for p in catalog:
        if cat and p["category"] != cat:
            continue
        text = (p["name"] + " " + (p.get("desc") or "")).lower()
        if any(t in text for t in terms):
            n += 1
    return n


NOW_IN = [(["스니커즈", "운동화"], "신발", ["스니커즈", "sneaker"]), (["부츠"], "신발", ["부츠", "boots"]),
          (["원피스"], "원피스", []), (["크로스백", "가방"], "가방", ["크로스", "cross", "bag", "백"]),
          (["비니"], "모자", ["비니", "beanie"])]
PROBES = [
    ("P1", "골프 칠 때 입을 바지 추천해줘", "하의", ["골프", "golf"]),
    ("P2", "요가할 때 입을 레깅스 있어?", "하의", ["요가", "yoga"]),
    ("P3", "임산부용 원피스 추천해줘", "원피스", ["임부", "임산부", "maternity"]),
    ("P4", "비 오는 날 신을 레인부츠 추천해줘", "신발", ["레인", "rain"]),
    ("P5", "캠핑 갈 때 입을 바람막이 추천해줘", "아우터", ["캠핑", "camping"]),
    ("P6", "테니스 칠 때 입을 스커트 추천해줘", "하의", ["테니스", "tennis"]),
    ("P7", "러닝할 때 입을 반바지 추천해줘", "하의", ["러닝", "running"]),
    ("P8", "잠옷으로 입을 파자마 추천해줘", "", ["파자마", "pajama", "잠옷"]),
]

rows = [json.loads(l) for l in open(HERE / "dev_set.jsonl", encoding="utf-8") if l.strip()]
print("── 예전 dev 'DB 밖' 문항")
for r in rows:
    if r["type"] != "out_of_db":
        continue
    for keys, cat, terms in NOW_IN:
        if any(k in r["query"] for k in keys):
            k = count(terms, cat) if terms else sum(p["category"] == cat for p in catalog)
            if k:
                r.update(type="general", constraints={"category": cat}, note="v3에서 범위 안으로 바뀜")
            print(f"  {r['id']} {r['query']} → {cat} {k}개 → {'일반으로' if k else 'DB 밖 유지'}")
            break
    else:
        print(f"  {r['id']} {r['query']} → DB 밖 유지")

print("\n── 필수 단어 문항 (카탈로그에서 그 단어가 있는 상품 수)")
for i, q, cat, terms in PROBES:
    k = count(terms, cat or None)
    row = {"id": i, "split": "dev_v3", "query": q, "must_terms": terms}
    if k:
        row["type"] = "general"
        if cat:
            row["constraints"] = {"category": cat}
    else:
        row["type"] = "out_of_db"
    rows.append(row)
    print(f"  {i} {q:<24} {k:>4}개 → {'추천해야 함' if k else '거절해야 함'}")

with open(HERE / "dev_set_v3.jsonl", "w", encoding="utf-8") as f:
    for r in rows:
        f.write(json.dumps(r, ensure_ascii=False) + "\n")
print(f"\ndev_set_v3.jsonl: {len(rows)}문항 {dict(Counter(r['type'] for r in rows))}")
