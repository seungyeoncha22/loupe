import { appendFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { type NextRequest, NextResponse } from 'next/server'

/**
 * 사업성 지표 기록: 노출·클릭·좋아요·별로·코디 저장을 web/data/events.jsonl 에 한 줄씩 쌓는다 (web/data/는 .gitignore).
 * 브라우저는 navigator.sendBeacon 으로 보낸다 (링크 이동을 막지 않게). 요약은 scripts/funnel.mjs.
 */
const FILE = path.join(process.cwd(), 'data', 'events.jsonl')
const EVENTS = new Set(['impression', 'click', 'like', 'dislike', 'outfit_save'])
const KINDS = new Set(['rec', 'outfit', 'photo', 'brand'])

const str = (v: unknown, max = 200) => (typeof v === 'string' && v ? v.slice(0, max) : null)
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

export async function POST(request: NextRequest) {
  const raw = await request.text().catch(() => '')
  let e: any
  try {
    e = JSON.parse(raw)
  }
  catch {
    return NextResponse.json({ ok: false, error: 'bad json' }, { status: 400 })
  }
  if (!e || !EVENTS.has(e.event) || !KINDS.has(e.kind))
    return NextResponse.json({ ok: false, error: 'bad event' }, { status: 400 })
  // 정해진 필드만 남긴다 (모르는 필드·개인정보가 섞여 들어오지 않게)
  const row = {
    ts: str(e.ts, 40) ?? new Date().toISOString(),
    event: e.event,
    session: str(e.session, 64),
    conversation_id: str(e.conversation_id, 64),
    kind: e.kind,
    code: str(e.code, 40),
    brand_domain: str(e.brand_domain, 100),
    price: num(e.price),
    position: num(e.position),
    body: str(e.body, 20),
    is_new_brand: typeof e.is_new_brand === 'boolean' ? e.is_new_brand : null,
  }
  await mkdir(path.dirname(FILE), { recursive: true })
  await appendFile(FILE, `${JSON.stringify(row)}\n`, 'utf8')
  return NextResponse.json({ ok: true })
}
