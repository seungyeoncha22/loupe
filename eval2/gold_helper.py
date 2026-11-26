"""G01~G10 질문마다 입력할 카테고리 번호와 브랜드 번호를 한 번에 보여준다.

  python3 gold_helper.py

브랜드 번호는 fill_test_set.py 화면의 번호와 같다.
추천 기준: 그 카테고리 상품 중 스타일 키워드가 들어간 비율이 높은 브랜드 (3개 이상 있는 것만)
"""
import json
from collections import Counter

CATNUM = {"상의": "1", "하의": "2", "아우터": "3"}
QS = [
    ("G01", "아메카지 느낌 아우터 추천해줘", "아우터",
     ["워크", "초어", "데님", "chore", "work", "denim", "카고", "헤링본"]),
    ("G02", "프레피한 느낌의 카라 니트나 폴로 상의 추천해줘", "상의",
     ["폴로", "polo", "카라", "collar", "케이블", "cable", "베스트", "vest", "조끼"]),
    ("G03", "워크웨어 느낌 카펜터 팬츠", "하의",
     ["카펜터", "carpenter", "워크", "work", "페인터", "painter", "카고", "cargo"]),
    ("G04", "Y2K 스타일 크롭 상의 추천해줘", "상의",
     ["크롭", "crop", "베이비", "baby", "슬림", "slim", "그래픽", "graphic"]),
    ("G05", "그런지한 느낌의 아우터", "아우터",
     ["워싱", "washed", "빈티지", "vintage", "디스트로이", "destroy", "체크", "check", "레더", "leather"]),
    ("G06", "올드머니 룩에 어울리는 슬랙스", "하의",
     ["슬랙스", "slacks", "트라우저", "trouser", "wool", "모직", "핀턱", "pintuck"]),
    ("G07", "시티보이 스타일 오버핏 셔츠", "상의",
     ["셔츠", "shirt", "오버", "over", "스트라이프", "stripe", "옥스포드", "oxford"]),
    ("G08", "블록코어 느낌 축구 져지 상의", "상의",
     ["져지", "저지", "jersey", "풋볼", "football", "사커", "soccer", "유니폼"]),
    ("G09", "보헤미안 느낌 롱스커트", "하의",
     ["롱스커트", "long skirt", "maxi", "맥시", "플라워", "flower", "레이스", "lace", "티어드", "tiered"]),
    ("G10", "캠퍼스룩으로 입을 맨투맨 추천해줘", "상의",
     ["맨투맨", "sweat", "스웨트", "레터링", "lettering", "로고", "logo"]),
]

items = [json.loads(l) for l in open("catalog.jsonl", encoding="utf-8")]
brands = sorted({p["brand"] for p in items})
num = {b: i for i, b in enumerate(brands, 1)}

for gid, q, cat, kw in QS:
    hit, total = Counter(), Counter()
    for p in items:
        if p["category"] != cat:
            continue
        total[p["brand"]] += 1
        if any(k in p["name"].lower() for k in kw):
            hit[p["brand"]] += 1
    good = [b for b in hit if hit[b] >= 3]
    good.sort(key=lambda b: hit[b] / total[b], reverse=True)
    pick = good[:3] or [b for b, _ in hit.most_common(2)]
    n_all = sum(hit.values())

    print("─" * 60)
    print(f"[{gid}] 질문: {q}")
    print(f"  카테고리 입력: {CATNUM[cat]}  ({cat})")
    print(f"  브랜드 입력:   {' '.join(str(num[b]) for b in pick)}")
    for b in pick:
        print(f"      {num[b]:>2}. {b}  ({hit[b]}/{total[b]}, {hit[b] / total[b]:.0%})")
    if n_all < 15:
        print(f"  ⚠ 이 스타일 상품이 DB 전체에 {n_all}개뿐 → 질문이 너무 좁음, 알려주면 바꿔줄게")
print("─" * 60)
