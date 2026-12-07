#!/usr/bin/env node
// 사업성 지표 요약: loupe가 브랜드 자사몰로 손님을 보내는지.
// data/events.jsonl (/api/track이 쌓는다)을 읽어 kind별·브랜드별로 노출·클릭·클릭률(CTR)·클릭 상품 가격 중앙값·새 브랜드 클릭 비율을 표로 낸다.
//
//   node scripts/funnel.mjs                        # 전체 기간
//   node scripts/funnel.mjs --since 2026-12-08     # 이 날짜(00:00, 로컬)부터
//   node scripts/funnel.mjs --since 2026-12-08 --until 2026-12-15 --file data/events.jsonl
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2)
const opt = (name) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : undefined
}
const here = path.dirname(fileURLToPath(import.meta.url))
const file = opt('file') ?? path.join(here, '..', 'data', 'events.jsonl')
const day = (s, end) => {
  if (!s)
    return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    console.error(`날짜는 YYYY-MM-DD: ${s}`)
    process.exit(2)
  }
  const d = new Date(`${s}T00:00:00`)
  return end ? new Date(d.getTime() + 86400000) : d // --until은 그날 끝까지
}
const since = day(opt('since'))
const until = day(opt('until'), true)

let lines
try {
  lines = readFileSync(file, 'utf8').split('\n').filter(Boolean)
}
catch {
  console.error(`기록 파일이 없어요: ${file}`)
  process.exit(1)
}
const events = lines.map((l) => {
  try {
    return JSON.parse(l)
  }
  catch {
    return null
  }
}).filter(e => e && (!since || new Date(e.ts) >= since) && (!until || new Date(e.ts) < until))

const median = (xs) => {
  const v = xs.filter(x => typeof x === 'number').sort((a, b) => a - b)
  if (!v.length)
    return null
  const m = Math.floor(v.length / 2)
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2
}
const pct = (a, b) => (b ? `${((a / b) * 100).toFixed(1)}%` : '-')
const won = n => (n == null ? '-' : `${Math.round(n).toLocaleString('ko-KR')}원`)

function summarize(groupKey) {
  const g = new Map()
  for (const e of events) {
    const k = groupKey(e) ?? '(없음)'
    if (!g.has(k))
      g.set(k, { imp: 0, click: 0, clickPrices: [], newClicks: 0, knownClicks: 0, like: 0, dislike: 0, save: 0 })
    const r = g.get(k)
    if (e.event === 'impression')
      r.imp++
    else if (e.event === 'click') {
      r.click++
      r.clickPrices.push(e.price)
      if (e.is_new_brand === true)
        r.newClicks++
      if (typeof e.is_new_brand === 'boolean')
        r.knownClicks++
    }
    else if (e.event === 'like')
      r.like++
    else if (e.event === 'dislike')
      r.dislike++
    else if (e.event === 'outfit_save')
      r.save++
  }
  return [...g.entries()].sort((a, b) => b[1].click - a[1].click || b[1].imp - a[1].imp)
}

// 한글은 화면에서 두 칸을 차지하므로 너비를 그만큼 센다
const width = s => [...String(s)].reduce((w, c) => w + (/[\u1100-\u11FF\u3000-\u9FFF\uAC00-\uD7A3\uFF00-\uFFEF]/.test(c) ? 2 : 1), 0)
const pad = (s, w, right) => {
  const t = String(s)
  const gap = ' '.repeat(Math.max(0, w - width(t)))
  return right ? gap + t : t + gap
}
function table(title, head, rows) {
  const all = [head, ...rows]
  const ws = head.map((_, i) => Math.max(...all.map(r => width(r[i]))))
  console.log(`\n${title}`)
  console.log(all.map((r, ri) => r.map((c, i) => pad(c, ws[i], i > 0 && ri > 0)).join('  ')).join('\n').replace(/^(.*)$/m, `$1\n${ws.map(w => '-'.repeat(w)).join('  ')}`))
}

const funnelHead = ['', '노출', '클릭', 'CTR', '클릭 가격 중앙값', '새 브랜드 클릭']
const funnelRow = (k, r) => [k, r.imp, r.click, pct(r.click, r.imp), won(median(r.clickPrices)), r.knownClicks ? pct(r.newClicks, r.knownClicks) : '-']

const range = `${opt('since') ?? '처음'} ~ ${opt('until') ?? '지금'}` // 받은 날짜 그대로 (toISOString은 UTC라 하루 앞으로 보인다)
const sessions = new Set(events.map(e => e.session)).size
console.log(`loupe 퍼널 요약 · ${range} · 이벤트 ${events.length}개 · 세션 ${sessions}개 · ${file}`)

const byKind = summarize(e => e.kind)
const total = summarize(() => '합계')[0]?.[1]
table('kind별 (rec 상품 추천 · outfit 코디 · photo 사진으로 찾기 · brand 브랜드)', funnelHead, [...byKind.map(([k, r]) => funnelRow(k, r)), ...(total ? [funnelRow('합계', total)] : [])])
table('브랜드별 (클릭 많은 순)', ['브랜드', ...funnelHead.slice(1, 5), '새 브랜드'],
  summarize(e => e.brand_domain).map(([k, r]) => {
    const isNew = events.find(e => e.brand_domain === k && typeof e.is_new_brand === 'boolean')?.is_new_brand
    return [k, r.imp, r.click, pct(r.click, r.imp), won(median(r.clickPrices)), isNew == null ? '-' : isNew ? '새' : '']
  }))
table('반응 (kind별)', ['', '좋아요', '별로', '코디 저장'], byKind.map(([k, r]) => [k, r.like, r.dislike, r.save]))
