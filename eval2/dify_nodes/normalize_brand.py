# Dify 코드 노드 ① normalize_brand
# 입력 변수: brand_raw (string), brand_mode (string)  ← Parameter Extractor 출력
# 출력 변수: brand (string), brand_status (string), brand_raw (string)
#
# 오른쪽 값 = catalog.jsonl의 brand 문자열 그대로 (대소문자·괄호까지 동일해야 함)
# 왼쪽 = 사용자가 쓸 법한 표기 (소문자, 공백 제거). [확인] 표시는 한글 표기가 맞는지 직접 확인

CANON = {
    "999HUMANITY": ["999humanity", "999휴머니티", "구구구휴머니티"],
    "Enzo Blues": ["enzoblues", "엔조블루스"],
    "KIMZISU": ["kimzisu", "김지수"],
    "LO AXUAL": ["loaxual", "로액슈얼", "로악슈얼"],            # [확인]
    "MIM THE WARDROBE": ["mimthewardrobe", "mimthe", "밈더", "밈더워드로브"],
    "OHESHIO": ["oheshio", "오헤시오"],
    "PAIN OR PLEASURE": ["painorpleasure", "페인오어플레저", "pop"],
    "ROUGHNECK": ["roughneck", "roughneckseoul", "러프넥"],
    "Rock Cake": ["rockcake", "락케이크", "록케이크"],
    "Secondsalt": ["secondsalt", "세컨드솔트"],
    "TUOMIO": ["tuomio", "투오미오"],
    "coyseio": ["coyseio", "코이세이오"],
    "keira": ["keira", "케이라", "키라"],                      # [확인]
    "niceghostclub": ["niceghostclub", "나이스고스트클럽", "ngc"],
    "peanutdays": ["peanutdays", "피넛데이즈"],
    "safarispot": ["safarispot", "사파리스팟"],
    "seezul": ["seezul", "시즐", "씨즐"],                      # [확인]
    "toomuchtax": ["toomuchtax", "투머치택스"],
    "누마오치": ["누마오치", "numaochi"],
    "더디": ["더디", "dirddy"],
    "로웨어(LOWEAR)": ["로웨어", "lowear", "로웨어(lowear)"],
    "리어스(LEUS)": ["리어스", "leus", "리어스(leus)"],
    "미세키서울": ["미세키서울", "미세키", "misekiseoul", "miseki"],
    "예잇": ["예잇", "yeet", "yeetcloset", "예잇클로젯"],
    "파르티멘토": ["파르티멘토", "partimento"],
}
ALIASES = {a: c for c, names in CANON.items() for a in names + [c.lower().replace(" ", "")]}


def main(brand_raw: str, brand_mode: str) -> dict:
    raw = (brand_raw or "").strip()
    if not raw:
        return {"brand": "", "brand_status": "none", "brand_raw": ""}
    # "코이세이오 같은 브랜드" = 비슷한 브랜드 추천 → 필터 걸면 안 됨
    if (brand_mode or "").strip() != "only":
        return {"brand": "", "brand_status": "similar", "brand_raw": raw}
    key = raw.lower().replace(" ", "")
    if key in ALIASES:
        return {"brand": ALIASES[key], "brand_status": "found", "brand_raw": raw}
    return {"brand": "", "brand_status": "missing", "brand_raw": raw}
