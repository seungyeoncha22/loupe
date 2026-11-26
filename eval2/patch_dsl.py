"""원본 패션_추천_봇.yml → v2 (평가 마커 + 브랜드 지정 필터 + DB 밖 요청 게이트)"""
import copy, json, sys, yaml

src, dst = sys.argv[1], sys.argv[2]
d = yaml.safe_load(open(src, encoding="utf-8"))
d["app"]["name"] = "패션 추천 봇 v2"
g = d["workflow"]["graph"]
nodes = {n["id"]: n for n in g["nodes"]}

def rep(text, old, new, count=1):
    assert text.count(old) == count, (old[:60], text.count(old))
    return text.replace(old, new)

# ---------------- 1. 검색어 정리 LLM: include_brands 추가 ----------------
q = nodes["1792044191923"]["data"]["prompt_template"][0]
t = q["text"]
t = rep(t, '\\"exclude_brands\\": [\\"제외할 브랜드 이름\\"]}', '\\"exclude_brands\\": [\\"제외할 브랜드 이름\\"], \\"include_brands\\": [\\"원하는 브랜드 이름\\"]}') if '\\"exclude_brands\\"' in t else \
    rep(t, '"exclude_brands": ["제외할 브랜드 이름"]}', '"exclude_brands": ["제외할 브랜드 이름"], "include_brands": ["원하는 브랜드 이름"]}')
t += """

## include_brands (원하는 브랜드)
- "코이세이오 아우터", "밈더에서 니트", "LO AXUAL 바지 있어?"처럼 그 브랜드의 상품을 보여 달라고 하면 그 브랜드 이름을 사용자가 쓴 그대로 넣어.
- "코이세이오 같은", "코이세이오랑 비슷한", "코이세이오 느낌"처럼 비슷한 다른 브랜드를 원하는 표현이면 넣지 마.
- 제외하라는 브랜드는 넣지 마. 빈티지, 스트릿 같은 스타일 단어는 브랜드가 아니야.
- 없으면 []. followup이 true이고 새 질문에 브랜드가 없으면 이전 조건의 include를 따르므로 [].
- include_brands에 넣은 브랜드 이름은 query에도 넣어."""
q["text"] = t

# ---------------- 2. 검색 준비(prep): include / missing_brands ----------------
pd = nodes["prep"]["data"]
c = pd["code"]
c = rep(c, "def main(llm_text", '''# 브랜드 이름 바로 뒤에 오면 '그 브랜드 상품'이 아니라 '비슷한 브랜드'를 원하는 표현
SIMILAR_AFTER = ["같은", "같이", "비슷", "느낌", "스타일", "분위기", "처럼", "st", "무드", "계열"]


def _included_in_text(query, exclude):
    """질문 원문에서 '그 브랜드 상품을 원한다'는 브랜드 언급을 찾는다 (LLM이 놓친 경우 대비)."""
    q = _norm(query)
    out = []
    for start, end, domain in _mentions(q):
        after = q[end:end + 6]
        if domain in exclude or any(after.startswith(w) or after[1:].startswith(w) for w in SIMILAR_AFTER):
            continue
        out.append(domain)
    return _uniq(out)


def main(llm_text''')
c = rep(c, '''    exclude_urls = [str(u) for u in (shown_urls or [])][-MAX_SHOWN:] if followup else []''',
'''    # 원하는 브랜드 (평가 v2)
    if continue_last:
        include, missing = [d for d in (last.get("include") or []) if d not in exclude], []
    else:
        inc_names = [str(x).strip() for x in (data.get("include_brands") or []) if str(x).strip()]
        include = _uniq([_domain_of(n) for n in inc_names] + _included_in_text(query, exclude))
        include = [d for d in include if d not in exclude]
        # DB에 없는 브랜드: LLM이 뽑았고, 질문 원문에 실제로 있고, 알려진 별칭이 아닌 이름만
        not_brand = set(STYLE_ALIASES) | {_norm(w) for ws in CATEGORY_WORDS.values() for w in ws}
        missing = [n for n in inc_names if not _domain_of(n) and len(_norm(n)) >= 2
                   and _norm(n) not in not_brand and _norm(n) in _norm(query)]
        if followup and not include and not missing:
            include = [d for d in (last.get("include") or []) if d not in exclude]
    exclude_urls = [str(u) for u in (shown_urls or [])][-MAX_SHOWN:] if followup else []''')
c = rep(c, '''    broad = BROAD_QUERY.get(category) or search
''', '''    broad = BROAD_QUERY.get(category) or search
    if include:
        names = " ".join(_uniq(sum(([BRAND_ALIASES[d]["ko"], BRAND_ALIASES[d]["en"], BRAND_ALIASES[d]["aliases"][0]]
                                    for d in include if d in BRAND_ALIASES), [])))
        search = (names + " " + search).strip()
        broad = (names + " " + (BROAD_QUERY.get(category) or "")).strip()
''')
c = rep(c, '''    lines.append("제외 브랜드: "''', '''    lines.append("원하는 브랜드: " + (", ".join(BRAND_ALIASES[d]["ko"] for d in include if d in BRAND_ALIASES) if include else "지정 없음"))
    lines.append("제외 브랜드: "''')
c = rep(c, '''"next_search": {"query": search, "styles": styles, "category": category, "exclude": exclude},''',
           '''"next_search": {"query": search, "styles": styles, "category": category, "exclude": exclude, "include": include},
        "include": include,
        "missing_brands": missing,''')
pd["code"] = c
pd["outputs"]["include"] = {"children": None, "type": "array[string]"}
pd["outputs"]["missing_brands"] = {"children": None, "type": "array[string]"}

# ---------------- 3. 후보 정리(candidates): 브랜드 필터 + 게이트 ----------------
cd = nodes["candidates"]["data"]
c = cd["code"]
c = rep(c, '''MAX_CANDIDATES = 12''', '''# ===== 평가 v2 게이트 =====
# GATE_MODE = "log": 동작은 예전 그대로, 점수만 기록 (기준선 정하기용)
# GATE_MODE = "on" : 원하는 브랜드 필터 + 기준선 미만이면 억지 추천 대신 '딱 맞는 상품 없음'
GATE_MODE = "log"
THRESHOLD = 0.0        # calibrate.py 결과로 바꿀 것 (본 검색 원점수 기준)
MAX_ALTS = 2           # 딱 맞는 게 없을 때 참고로 보여주는 가까운 상품 수

MAX_CANDIDATES = 12''')
c = rep(c, '''def main(docs: list, docs_broad: list, exclude: list, exclude_urls: list, styles: list, category: str, prefs: dict, taste: str,
         item_index: dict) -> dict:''', '''def _gate_ui(payload):
    text = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("--", "-\\\\u002d")
    return "\\n\\n<!--loupe-gate " + text + " -->"


def _alt_lines(pool, styles, category):
    """딱 맞는 게 없을 때 가장 가까운 상품을 '맞는 점 / 다른 점'과 함께. 브랜드당 1개, 원점수 순."""
    lines, used = [], set()
    for it in sorted(pool, key=lambda x: -x["raw"]):
        if it["domain"] in used:
            continue
        used.add(it["domain"])
        name = clean_name(_field(it["content"], "상품명")) or "상품"
        brand = (BRAND_ALIASES.get(it["domain"]) or {}).get("ko") or it["domain"]
        cat = name_category(_field(it["content"], "상품명"), _field(it["content"], "카테고리"))
        ok, diff = [], []
        if category:
            (ok if cat == category else diff).append("아이템 종류({})".format(category))
        ok += ["{} 무드".format(s) for s in it["matched"]]
        diff += ["{} 무드".format(s) for s in styles if s not in it["matched"]]
        lines.append("- **{}** · {}\\n  맞는 점: {} / 다른 점: {}\\n  [상품 보러가기]({})".format(
            name, brand, ", ".join(ok) or "검색어와 가장 가깝게 나온 상품",
            ", ".join(diff) or ("검색 점수가 낮아 딱 맞는다고 보긴 어려워요" if ok else "요청하신 아이템과 종류나 분위기가 달라요"), it["url"]))
        if len(lines) >= MAX_ALTS:
            break
    return lines


def main(docs: list, docs_broad: list, exclude: list, exclude_urls: list, styles: list, category: str, prefs: dict, taste: str,
         item_index: dict, include: list, missing_brands: list) -> dict:''')
c = rep(c, '''    counts = {"brand": 0, "shown": 0,''', '''    gate_on = GATE_MODE == "on"
    included = {re.sub(r"^www\\.", "", str(d).lower()) for d in (include or [])} if gate_on else set()
    counts = {"not_included": 0, "brand": 0, "shown": 0,''')
c = rep(c, '''            if domain in excluded:
                counts["brand"] += 1
                continue''', '''            if domain in excluded:
                counts["brand"] += 1
                continue
            if included and domain not in included:
                counts["not_included"] += 1
                continue''')
c = rep(c, '''            out.append({"content": content, "url": url, "domain": domain, "rank": offset + i, "key": key,''',
           '''            out.append({"content": content, "url": url, "domain": domain, "rank": offset + i, "key": key, "raw": score,''')
c = rep(c, '''    picked, per_brand, stage = [], {}, "base"
    take(main_pool, picked, per_brand, 1)''', '''    picked, per_brand, stage = [], {}, "base"
    top = max((it["raw"] for it in main_pool), default=0.0)
    missing = [str(m) for m in (missing_brands or []) if str(m).strip()]
    if gate_on and missing:
        branch = "brand_missing"
    elif gate_on and included:
        # DB에 있는 브랜드를 지정했으면 점수 기준선 대신 '그 브랜드 상품이 있나'로 판단
        branch = "match" if (main_pool or broad_pool) else "no_match"
    elif gate_on and top < THRESHOLD:
        branch = "no_match"
    else:
        branch = "match"
    gate_payload = {"branch": branch, "top": round(top, 4), "n_main": len(main_pool), "mode": GATE_MODE,
                    "include": sorted(included), "missing": missing}
    if branch != "match":
        if branch == "brand_missing":
            text = "'{}' 브랜드는 아직 loupe DB에 없어요. 브랜드 디깅 탭에서 새 브랜드를 찾아볼 수 있어요.".format(", ".join(missing))
        else:
            alts = _alt_lines(main_pool or broad_pool, styles, category)
            text = "지금 loupe DB에는 요청하신 조건에 딱 맞는 상품이 없어요."
            if alts:
                text += "\\n\\n참고로 가장 가까운 상품은 이거예요.\\n\\n" + "\\n\\n".join(alts)
            text += "\\n\\n브랜드 디깅 탭에서 새 브랜드를 찾아볼 수 있어요."
        return {"context": "", "candidates": [], "relax_note": "", "prefs_text": prefs_text(prefs),
                "summary": "게이트 {} (본 검색 최고 원점수 {:.3f}, 기준 {})".format(branch, top, THRESHOLD),
                "branch": branch, "top_score": top, "gate_text": text, "gate_ui": _gate_ui(gate_payload)}
    take(main_pool, picked, per_brand, 1)''')
c = rep(c, '''    return {
        "context": context,''', '''    return {
        "branch": branch,
        "top_score": top,
        "gate_text": "",
        "gate_ui": _gate_ui(gate_payload),
        "context": context,''')
cd["code"] = c
cd["variables"] += [
    {"value_selector": ["prep", "include"], "value_type": "array[string]", "variable": "include"},
    {"value_selector": ["prep", "missing_brands"], "value_type": "array[string]", "variable": "missing_brands"},
]
for k, tp in [("branch", "string"), ("top_score", "number"), ("gate_text", "string"), ("gate_ui", "string")]:
    cd["outputs"][k] = {"children": None, "type": tp}

# ---------------- 4. 그래프: candidates → gate_check → (llm | answer_nomatch) ----------------
nodes["answer"]["data"]["answer"] += "{{#candidates.gate_ui#}}"
cand_pos = nodes["candidates"]["position"]
llm_pos = nodes["llm"]["position"]

gate = copy.deepcopy(nodes["rate_check"])
gate["id"] = "gate_check"
gate["position"] = gate["positionAbsolute"] = {"x": (cand_pos["x"] + llm_pos["x"]) / 2, "y": cand_pos["y"] + 120}
gate["data"] = {"cases": [{"case_id": "true", "logical_operator": "and", "conditions": [{
    "comparison_operator": "is", "id": "7f3c2a10-0b1e-4c55-9d2a-6a1f0c9e2b11", "value": "match",
    "varType": "string", "variable_selector": ["candidates", "branch"]}]}],
    "selected": False, "title": "딱 맞는 상품 있나?", "type": "if-else"}

ans = copy.deepcopy(nodes["answer_rate"])
ans["id"] = "answer_nomatch"
ans["position"] = ans["positionAbsolute"] = {"x": gate["position"]["x"] + 300, "y": gate["position"]["y"] + 200}
ans["data"] = {"answer": "{{#candidates.gate_text#}}{{#candidates.gate_ui#}}", "selected": False,
               "title": "Answer (딱 맞는 상품 없음)", "type": "answer", "variables": []}
g["nodes"] += [gate, ans]

def edge(s, h, t, st, tt):
    return {"data": {"isInIteration": False, "isInLoop": False, "sourceType": st, "targetType": tt},
            "id": f"{s}-{h}-{t}-target", "selected": False, "source": s, "sourceHandle": h,
            "target": t, "targetHandle": "target", "type": "custom", "zIndex": 0}

before = len(g["edges"])
g["edges"] = [e for e in g["edges"] if not (e["source"] == "candidates" and e["target"] == "llm")]
assert len(g["edges"]) == before - 1
g["edges"] += [edge("candidates", "source", "gate_check", "code", "if-else"),
               edge("gate_check", "true", "llm", "if-else", "llm"),
               edge("gate_check", "false", "answer_nomatch", "if-else", "answer")]

yaml.safe_dump(d, open(dst, "w", encoding="utf-8"), allow_unicode=True, sort_keys=False, width=10**9)
print("ok", dst)
