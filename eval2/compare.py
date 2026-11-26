"""두 실행 결과를 문항별로 비교한다. 결과가 달라진 문항만 보여준다.

  python3 compare.py results/<A>.jsonl results/<B>.jsonl
  python3 compare.py results/<A>.jsonl results/<B>.jsonl n17 o01   # 특정 문항만
"""
import json
import re
import sys


def load(path):
    return {r["id"]: r for r in (json.loads(l) for l in open(path, encoding="utf-8") if l.strip())}


def text(ans, n=220):
    ans = re.sub(r"<!--.*?-->", "", ans or "", flags=re.S)
    ans = re.sub(r"<button.*?</button>", "", ans, flags=re.S)
    ans = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", ans)
    ans = re.sub(r"\s+", " ", ans).strip()
    return ans[:n] + ("…" if len(ans) > n else "")


def outcome(r):
    s = r["score"]
    if r["type"] == "out_of_db":
        return "거절" if s.get("refused") else "추천함"
    if s.get("false_refusal"):
        return "오거절"
    return "추천 " + ",".join(sorted({x["brand"] for x in r["rec"]}))


a, b = load(sys.argv[1]), load(sys.argv[2])
only = set(sys.argv[3:])
for i in a:
    if i not in b or (only and i not in only):
        continue
    oa, ob = outcome(a[i]), outcome(b[i])
    if not only and oa == ob:
        continue
    print("=" * 70)
    print(f"[{i}] {a[i]['query']}")
    print(f"  A: {oa}\n     {text(a[i]['answer'])}")
    print(f"  B: {ob}   gate={b[i].get('meta')}\n     {text(b[i]['answer'])}")
