import { type NextRequest, NextResponse } from 'next/server'
import { PHOTO_SERVICE_URL } from '@/app/api/utils/server-config'

/**
 * "사진으로 찾기": 브라우저가 줄여 보낸 사진(data:image/jpeg;base64,...)을 사진 분석 서버(/analyze)로 넘긴다.
 * 사진 서버는 노트북 안에서만 열려 있어서 브라우저가 직접 부르지 않고 이 라우트가 대신 부른다.
 * 서버에 닿지 못하면(꺼짐·주소 틀림·시간 초과) 503 { code: 'photo_service_down' } — 화면은 "사진 분석 서버가 꺼져 있어요".
 */
// 보통은 브라우저가 줄인 1024px JPEG(수백 KB). 브라우저가 못 여는 사진(HEIC 등)은 원본이 base64로 온다.
// 사진 서버(photo_service.py)는 요청 본문이 17MB(원본 약 12MB의 base64)를 넘으면 본문을 읽지 않고 연결을 끊는다(이쪽에선 EPIPE) —
// 그러면 "서버 꺼짐"처럼 보이므로, 같은 한도로 여기서 먼저 "너무 커요"를 돌려준다. 서버 한도를 바꾸면 여기도 같이 바꾼다.
const SERVICE_BODY_LIMIT = 17 * 1024 * 1024
const BODY_OVERHEAD = '{"image": ""}'.length

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const image = typeof body?.image === 'string' ? body.image : ''
  if (!/^data:image\/(jpeg|png|webp|heic|heif);base64,/.test(image))
    return NextResponse.json({ code: 'bad_image', error: '사진 형식이 아니에요' }, { status: 400 })
  if (image.length + BODY_OVERHEAD > SERVICE_BODY_LIMIT)
    return NextResponse.json({ code: 'too_large', error: `사진이 너무 커요: base64 ${(image.length / 1024 / 1024).toFixed(1)}MB > 사진 서버 한도 17MB` }, { status: 413 })

  let res: Response
  try {
    res = await fetch(`${PHOTO_SERVICE_URL}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image }),
      signal: AbortSignal.timeout(90_000), // 비전 LLM을 부르므로 넉넉히
    })
  }
  catch (e) {
    // fetch는 "fetch failed"만 주고 진짜 이유(ECONNREFUSED·시간 초과 등)는 cause에 있다
    const cause = e instanceof Error ? (e.cause as { code?: string, message?: string } | undefined) : undefined
    const why = [e instanceof Error ? e.message : String(e), cause?.code || cause?.message].filter(Boolean).join(' / ')
    return NextResponse.json({ code: 'photo_service_down', error: `${PHOTO_SERVICE_URL}에 닿지 못했어요: ${why}` }, { status: 503 })
  }
  const data = await res.json().catch(() => null)
  // 사진 서버가 크다고 거절하면 (한도는 위 SERVICE_BODY_LIMIT과 같다) → 같은 "사진이 너무 커요"로
  if (res.status === 413)
    return NextResponse.json({ code: 'too_large', error: data?.error || '사진 서버: 사진이 너무 커요' }, { status: 413 })
  if (!res.ok || !data?.id)
    return NextResponse.json({ code: 'photo_service_error', error: data?.error || `사진 서버 HTTP ${res.status}` }, { status: res.ok ? 502 : res.status })
  // 화면에 필요한 것만 넘긴다 (similar 등은 Dify가 /docs로 따로 받아 간다)
  const attrs = data.attrs ?? {}
  return NextResponse.json({
    id: String(data.id),
    summary: String(data.summary ?? attrs.summary ?? ''),
    category: String(data.category ?? ''),
    chips: Array.isArray(data.chips) ? data.chips : [],
    styles: Array.isArray(attrs.styles) ? attrs.styles.map(String) : [],
    colors: Array.isArray(attrs.colors) ? attrs.colors.map(String) : [],
  })
}
