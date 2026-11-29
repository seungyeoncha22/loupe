# 오늘 할 일 — 1번 평가 체계 + 2번 DB 밖 처리

준비: `pip install requests`, 이 폴더를 `~/fashion-agent/eval/` 로 복사

## STEP 1. 카탈로그 내보내기 (30분)
- 수집기 DB에서 상품을 `catalog.jsonl` 로 export (필드: brand, url 필수 / name, category, color, material, style_tags, price, image_url)
- `python catalog_loader.py` → 상품 수·브랜드 26개 맞는지, "키 중복" 경고 없는지 확인
- `python catalog_loader.py familiar` → familiar_brands.json 생성 (지금 26개 = 기준선, 새 브랜드 비율 계산용)

## STEP 2. test_set.jsonl 30문항 먼저 작성 (1시간 30분) ★챗플로 건드리기 전에
- 브랜드 지정(type=brand) 10 / 일반(general) 10 / DB 밖(out_of_db) 10
- 형식은 test_set.example.jsonl 참고. brand 값은 catalog의 brand와 같은 문자열
- brand 10개에 "OO 같은 브랜드"(similar) 문항은 넣지 말고 general로 분류
- out_of_db는 catalog.jsonl에서 키워드 grep 해서 진짜 없는지 확인 (예: grep -c "수트" catalog.jsonl)
- general의 gold_brands: 그 질문에 "이 브랜드가 나와야 맞다"고 생각하는 브랜드 1~3개
- 작성 후 commit. 오늘 이후 이 파일은 수정 금지

## STEP 3. dev_set.jsonl 만들기 (30분)
- 기존 30문항을 같은 형식으로 옮기고 split="dev"
- DB 밖 요청 10개를 추가로 작성 (test와 겹치지 않게) → 기준선 정하는 용도
- 앞으로 고치면서 보는 건 dev만

## STEP 4. 챗플로에 gate 노드 넣기 — 아직 동작은 그대로 (1시간)
Dify에서 앱 복제해서 작업 추천 (원본은 발표용으로 보존)
1. Parameter Extractor에 brand_raw, brand_mode, category, color, material 추가 (prompts.md)
2. 코드 노드 normalize_brand 추가 (ALIASES 26개 채우기)
3. 지식 검색 노드: 검색 방식 하이브리드, top_k 20
4. 코드 노드 gate_and_gap 추가 (THRESHOLD = 0.0 그대로)
   - 실행 로그에서 지식 검색 result 한 개를 열어 청크 형식 확인 → FIELDS 이름 맞추기
   - metadata 안에 score 가 있는지 확인
5. 기존 LLM 프롬프트에 context_text 넣고, 답변 노드 끝에 marker 추가
6. 미리보기에서 질문 하나 → 답변 끝에 <!--loupe:...--> 가 붙는지 확인

## STEP 5. baseline 측정 (40분)
    export DIFY_BASE_URL=http://localhost/v1
    export DIFY_API_KEY=app-...
    python run_eval.py --set dev_set.jsonl  --tag dev_baseline
    python run_eval.py --set test_set.jsonl --tag test_baseline   # test는 '고치기 전' 기록용으로 1회만
- 요약 숫자를 메모 (발표의 "개선 전")
- "마커 없는 응답"이 0이 아니면 STEP 4-5 다시 확인

## STEP 6. 기준선 정하기 (20분)
    python calibrate.py results/<dev_baseline 파일>.jsonl
- 추천 기준선을 gate_and_gap.py THRESHOLD에 입력
- 겹침 경고가 뜨면: 지식 검색에 리랭크 켜고 STEP 5 dev만 다시 → calibrate 다시

## STEP 7. 분기 연결 (1시간)
1. IF/ELSE (gate_and_gap.branch)
   - match → 기존 LLM → 답변(+marker)
   - no_match → 대안 LLM(prompts.md) → 답변(+marker)
   - brand_missing → 답변 템플릿(prompts.md)
2. web/loupeMarker.ts 를 채팅 렌더링에 적용 → 마커 숨김, no_match면 "가까운 대안" 뱃지 + 브랜드 디깅 버튼
   (디깅을 챗플로 안에서 자동 호출하지 않는 이유: 응답이 길어지고 타임아웃 위험)

## STEP 8. dev로 고치기 (1시간)
    python run_eval.py --set dev_set.jsonl --tag dev_v1
- 목표: DB 밖 거절 ≥ 80%, 정상 오거절 ≤ 10%, 브랜드 지정 포함 = 10/10
- 브랜드 지정이 틀리면: 원인이 ①추출 실패(brand_raw 빈칸) ②ALIASES 누락 ③top_k 20 안에 그 브랜드가 없음 중 무엇인지 results 파일에서 확인
- 오거절이 많으면: no_match 문항의 top 점수를 보고 기준선을 조금 내림

## STEP 9. 최종 test 1회 + faithfulness (40분)
    python run_eval.py --set test_set.jsonl --tag test_v1
    export OPENROUTER_API_KEY=... ; export JUDGE_MODEL=<gpt 계열 아닌 모델>
    python judge.py results/<test_v1 파일>.jsonl
- test_baseline vs test_v1 표로 정리, 숫자는 "10개 중 8개"처럼 개수로
- 여기서 test 결과 보고 다시 고치면 과적합 반복 → 고칠 게 보이면 메모만 하고 dev로

## STEP 10. 커밋
- eval/ 폴더, 결과 summary, 챗플로 DSL export(Dify 앱 → DSL 내보내기) 함께 커밋
