# STEP 4~9 — v2 챗플로 넣고 측정하기

v2에서 바뀐 것 (패션_추천_봇_v2.yml, patch_dsl.py로 원본에서 자동 생성)
- 검색어 정리 LLM: include_brands(원하는 브랜드) 추가. "OO 같은/비슷한"은 제외
- 검색 준비: include / missing_brands 출력, 원하는 브랜드 이름을 검색어에 추가
- 후보 정리: GATE_MODE / THRESHOLD 게이트, 원하는 브랜드 필터, 답변 끝 <!--loupe-gate {...} --> 기록
- 새 노드 "딱 맞는 상품 있나?"(IF/ELSE) → 아니면 "Answer (딱 맞는 상품 없음)"
  (LLM을 거치지 않고 코드가 맞는 점/다른 점을 써서 지어낼 여지가 없음)

## 4. v2 가져오기
1. Dify Studio → Create App 옆 "Import DSL file" → 패션_추천_봇_v2.yml
2. 열어서 오른쪽 위 Publish
3. 미리보기(Preview)에서 "코이세이오 아우터 추천해줘" → 평소처럼 추천 나오면 OK
4. 왼쪽 Access Point(API Access) → API Key 발급 (app-...)
   ※ API는 Publish된 버전으로 돈다. 코드 바꿀 때마다 Publish

## 5. 측정 ① 원본 = 개선 전
    export DIFY_BASE_URL=http://localhost/v1
    export DIFY_API_KEY=<원본 앱 키>
    python3 run_eval.py --set dev_set.jsonl  --tag orig_dev
    python3 run_eval.py --set test_set.jsonl --tag orig_test

## 6. 측정 ② v2 기록 모드 → 기준선
    export DIFY_API_KEY=<v2 앱 키>
    python3 run_eval.py --set dev_set.jsonl --tag v2log_dev
    python3 calibrate.py results/<v2log_dev 파일>.jsonl

## 7. 게이트 켜기
v2 → "후보 정리" 노드 코드 맨 위:
    GATE_MODE = "on"
    THRESHOLD = <calibrate 추천값>
→ Publish

## 8. dev로 확인·수정
    python3 run_eval.py --set dev_set.jsonl --tag v2on_dev
목표: DB 밖 거절 ≥ 8/10, 정상 오거절 ≤ 10%, 브랜드 지정 포함 = 전부
틀린 문항은 results/*.jsonl 에서 그 id의 answer, meta 확인

## 9. test 1회 + faithfulness
    python3 run_eval.py --set test_set.jsonl --tag v2on_test
    python3 judge.py results/<v2on_test 파일>.jsonl
orig_test vs v2on_test 를 개수로 비교 ("10개 중 8개"). test 보고 다시 고치지 말 것
