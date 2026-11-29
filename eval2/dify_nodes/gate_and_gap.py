# Dify 코드 노드 ② gate_and_gap
# 입력 변수:
#   result (array[object])  ← 지식 검색 노드 result
#   brand (string), brand_status (string)  ← normalize_brand
#   category, color, material (string)  ← Parameter Extractor (없으면 빈 문자열)
# 출력 변수:
#   branch (string): match | no_match | brand_missing
#   top_score (number)
#   context_text (string): match일 때 기존 LLM에 넣을 상위 청크 원문
#   candidates_text (string): no_match일 때 대안 LLM에 넣을 '맞는 점/다른 점'
#   marker (string): 모든 답변 끝에 붙이는 숨은 기록
import json

THRESHOLD = 0.0   # 1단계: 0으로 두고 점수만 기록 → calibrate.py 결과로 교체
TOP_N = 5         # 예전 지식 검색 top_k 값과 맞출 것

# 청크 본문이 "브랜드: xxx" 같은 줄로 되어 있을 때 읽는 키.
# 실행 로그에서 실제 청크 형식을 보고 왼쪽 이름을 맞출 것
FIELDS = {"브랜드": "brand", "brand": "brand", "상품명": "name", "name": "name",
          "카테고리": "category", "category": "category", "색상": "color", "color": "color",
          "소재": "material", "material": "material", "링크": "url", "url": "url"}

SYN = {"검정": "블랙", "검은": "블랙", "까만": "블랙", "black": "블랙",
       "하얀": "화이트", "흰": "화이트", "white": "화이트",
       "회색": "그레이", "grey": "그레이", "gray": "그레이",
       "남색": "네이비", "navy": "네이비", "beige": "베이지"}
LABEL = {"category": "카테고리", "color": "색", "material": "소재"}


def _norm(s):
    s = str(s or "").lower()
    for a, b in SYN.items():
        s = s.replace(a, b)
    return s


def _parse(chunk):
    meta = chunk.get("metadata") or {}
    content = str(chunk.get("content", ""))
    p = {}
    for line in content.splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            k = k.strip().lower()
            if k in FIELDS:
                p[FIELDS[k]] = v.strip()
    for k in ("brand", "name", "category", "color", "material", "url"):
        if meta.get(k):  # 문서 메타데이터가 있으면 그걸 우선
            p[k] = str(meta[k])
    p["score"] = float(meta.get("score") or 0)
    p["_content"] = content
    return p


def main(result: list, brand: str, brand_status: str,
         category: str, color: str, material: str) -> dict:
    cands = [_parse(c) for c in (result or [])]
    if brand:
        cands = [c for c in cands if c.get("brand", "").lower() == brand.lower()]
    cands.sort(key=lambda c: c["score"], reverse=True)
    top = cands[0]["score"] if cands else 0.0

    if brand_status == "missing":
        branch = "brand_missing"
    elif not cands or top < THRESHOLD:
        branch = "no_match"
    else:
        branch = "match"

    wants = {"category": category, "color": color, "material": material}
    lines = []
    for c in cands[:3]:
        ok, miss = [], []
        for k, w in wants.items():
            if not w:
                continue
            (ok if _norm(w) in _norm(c.get(k)) else miss).append(f"{LABEL[k]} {w}")
        lines.append(
            f"- {c.get('brand', '?')} | {c.get('name', '?')} | {c.get('url', '')}\n"
            f"  맞는 점: {', '.join(ok) or '요청 조건 중 일치 없음'}\n"
            f"  다른 점: {', '.join(miss) or '없음(분위기 차이)'}")

    marker = "<!--loupe:" + json.dumps(
        {"branch": branch, "top": round(top, 4), "n": len(cands)}, ensure_ascii=False) + "-->"
    return {
        "branch": branch,
        "top_score": top,
        "context_text": "\n\n".join(c["_content"] for c in cands[:TOP_N]),
        "candidates_text": "\n".join(lines),
        "marker": marker,
    }
