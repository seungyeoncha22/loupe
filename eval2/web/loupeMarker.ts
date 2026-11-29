// 답변 끝의 <!--loupe:{...}--> 를 화면에서 숨기고 branch 정보를 꺼낸다.
// 스트리밍 중에는 마커가 반쯤 도착한 상태도 있으므로 그 부분까지 잘라낸다.

export type LoupeMeta = { branch: "match" | "no_match" | "brand_missing"; top: number; n: number };

const FULL = /<!--loupe:(\{[\s\S]*?\})-->/;
const PARTIAL = /<!--l?o?u?p?e?:?[\s\S]*$/; // 스트리밍 중 꼬리 조각

export function splitLoupeMarker(text: string, streaming = false): { clean: string; meta: LoupeMeta | null } {
  const m = text.match(FULL);
  let meta: LoupeMeta | null = null;
  if (m) {
    try { meta = JSON.parse(m[1]); } catch { meta = null; }
  }
  let clean = text.replace(FULL, "");
  if (streaming) clean = clean.replace(PARTIAL, "");
  return { clean: clean.trimEnd(), meta };
}

// 사용 예 (채팅 메시지 렌더링하는 곳):
// const { clean, meta } = splitLoupeMarker(message.text, isStreaming);
// <Markdown>{clean}</Markdown>
// {meta && meta.branch !== "match" && (
//   <span className="badge">가까운 대안</span>
//   <button onClick={() => router.push(`/dig?q=${encodeURIComponent(userQuery)}`)}>브랜드 디깅에서 찾아보기</button>
// )}
