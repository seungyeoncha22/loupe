"""dev 실행 결과에서 유사도 기준선을 고른다. (test 결과로는 절대 돌리지 말 것)

  python calibrate.py results/1126-1500_baseline.jsonl

규칙: 정상 요청 오거절 ≤ 10% 안에서 DB 밖 요청 거절 수가 최대인 기준선
"""
import json
import sys

MAX_FALSE_REFUSAL = 0.10

rows = [json.loads(l) for l in open(sys.argv[1], encoding="utf-8") if l.strip()]
top = lambda r: (r.get("meta") or {}).get("top")
ind = sorted(top(r) for r in rows if r["type"] in ("brand", "general") and top(r) is not None)
ood = sorted(top(r) for r in rows if r["type"] == "out_of_db" and top(r) is not None)
if not ind or not ood:
    sys.exit("점수가 없음: 챗플로 답변에 marker가 붙는지 먼저 확인")

print(f"정상 요청 {len(ind)}개 점수: {[round(s, 3) for s in ind]}")
print(f"DB 밖 요청 {len(ood)}개 점수: {[round(s, 3) for s in ood]}\n")

lo, hi = min(ind + ood), max(ind + ood)
steps = 100
best = None
print(f"{'기준선':>8} | {'DB밖 거절':>10} | {'정상 오거절':>10}")
for i in range(steps + 1):
    t = lo + (hi - lo) * i / steps
    cr = sum(s < t for s in ood)
    fr = sum(s < t for s in ind)
    if i % 10 == 0:
        print(f"{t:8.3f} | {cr:>4}/{len(ood):<5} | {fr:>4}/{len(ind):<5}")
    if fr <= MAX_FALSE_REFUSAL * len(ind) and (best is None or cr > best[1]):
        best = (t, cr, fr)

t, cr, fr = best
print(f"\n추천 기준선: {t:.3f}  → DB 밖 거절 {cr}/{len(ood)}, 정상 오거절 {fr}/{len(ind)}")

overlap = sum(s >= min(ind) for s in ood)
if cr < 0.8 * len(ood):
    print(f"\n[주의] DB 밖 요청 {overlap}개가 정상 요청 점수 범위와 겹침."
          "\n 고정 기준선만으로는 목표(8/10) 미달 → 지식 검색에 리랭크 모델을 켜고 다시 baseline부터 측정해볼 것")
