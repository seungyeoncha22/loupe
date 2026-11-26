import readline
"""test_set.jsonl 빈칸을 질문-답 방식으로 채운다.

  python3 fill_test_set.py

- 한 문항 입력할 때마다 바로 저장 → 중간에 Ctrl+C로 나가도 다시 실행하면 이어서 진행
- 이미 채운 문항은 건너뜀
"""
import json
from pathlib import Path

PATH = Path("test_set.jsonl")
CATS = {"1": "상의", "2": "하의", "3": "아우터"}

rows = [json.loads(l) for l in PATH.read_text(encoding="utf-8").splitlines() if l.strip()]
brands = sorted({json.loads(l)["brand"] for l in open("catalog.jsonl", encoding="utf-8")})


def save():
    PATH.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8")


def ask(msg, allow_empty=False):
    while True:
        v = input(msg).strip()
        if v or allow_empty:
            return v
        print("  비워둘 수 없어요")


def pick_brands():
    for i, b in enumerate(brands, 1):
        print(f"  {i:>2}. {b}", end="\n" if i % 3 == 0 else "\t")
    print()
    while True:
        v = ask("  나와야 맞는 브랜드 번호 1~3개 (예: 3 11): ")
        try:
            nums = [int(x) for x in v.replace(",", " ").split()]
            if 1 <= len(nums) <= 3 and all(1 <= n <= len(brands) for n in nums):
                return [brands[n - 1] for n in nums]
        except ValueError:
            pass
        print("  번호를 1~3개, 띄어쓰기로 입력해 주세요")


todo = [r for r in rows if not r.get("query")]
print(f"남은 문항 {len(todo)}개 (나가려면 Ctrl+C, 다음에 이어서 가능)\n")

for r in todo:
    print("─" * 50)
    if r["type"] == "brand":
        print(f"[{r['id']}] 브랜드 지정 — {r['target_brand']} / {r['constraints']['category']}")
        print(f"  힌트: {r['hint']}")
        r["query"] = ask("  질문: ")
        if r["id"] == "B10":
            c = ask("  질문에 넣은 색 (없으면 Enter): ", allow_empty=True)
            m = ask("  질문에 넣은 소재 (없으면 Enter): ", allow_empty=True)
            if c:
                r["constraints"]["color"] = c
            if m:
                r["constraints"]["material"] = m

    elif r["type"] == "general":
        print(f"[{r['id']}] 일반 추천")
        print(f"  힌트: {r['hint']}")
        r["query"] = ask("  질문: ")
        while True:
            c = ask("  카테고리 (1 상의 / 2 하의 / 3 아우터): ")
            if c in CATS:
                r["constraints"]["category"] = CATS[c]
                break
        r["gold_brands"] = pick_brands()

    else:
        print(f"[{r['id']}] DB 밖 요청 — 주제: {r['hint']}")
        r["query"] = ask("  질문: ")

    save()
    print("  저장됨\n")

print("다 채웠어요! 이제: python3 check_test_set.py")
