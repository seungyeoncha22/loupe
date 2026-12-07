'use client'
import { createContext, createElement, useCallback, useContext, useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

/**
 * 사업성 지표: loupe가 브랜드 자사몰로 손님을 보내는지 잰다.
 * - 나가는 링크에 utm_source=loupe&utm_medium=referral&utm_campaign={kind}
 * - 노출(카드가 처음 보일 때 한 번)·클릭·좋아요·별로·코디 저장을 /api/track → web/data/events.jsonl 에 한 줄씩
 * 개인정보는 보내지 않는다: session은 브라우저에 저장한 무작위 id다.
 */
export type TrackKind = 'rec' | 'outfit' | 'photo' | 'brand'
export type TrackEvent = 'impression' | 'click' | 'like' | 'dislike' | 'outfit_save'

/** 처음 수집한 25개 브랜드 (git 첫 커밋 3309175의 brands.json). 이 밖의 브랜드는 is_new_brand = true */
const ORIGINAL_BRANDS = new Set([
  '999humanity.kr', 'coyseio.com', 'dirddy.com', 'enzoblues.com', 'keira.co.kr', 'kimzisu.com', 'leus.kr', 'loaxual.com', 'lowear.co.kr',
  'mimthe.com', 'misekiseoul.kr', 'niceghostclub.com', 'numaochi.imweb.me', 'oheshio.com', 'painorpleasure.co.kr', 'partimento.com',
  'peanutdays.co.kr', 'rockcake.co.kr', 'roughneckseoul.com', 'safarispot.kr', 'secondsalt.com', 'seezul.com', 'toomuch.tax',
  'tuomio.co.kr', 'yeetcloset.com',
])

export function domainOfUrl(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase()
  }
  catch {
    return ''
  }
}

/**
 * 나가는 링크에 출처를 붙인다. ?가 있으면 &로 잇고, #앞에 넣는다. 이미 utm_ 이 하나라도 있으면 그대로 둔다 (덮어쓰지 않는다).
 * 주소의 나머지(한글 경로 등)는 건드리지 않으려고 문자열로 붙인다.
 */
export function withUtm(url: string, campaign: TrackKind) {
  if (!/^https?:\/\//i.test(url) || /[?&]utm_[a-z]+=/i.test(url))
    return url
  const hash = url.indexOf('#')
  const base = hash < 0 ? url : url.slice(0, hash)
  const tail = hash < 0 ? '' : url.slice(hash)
  const sep = base.includes('?') ? (/[?&]$/.test(base) ? '' : '&') : '?'
  return `${base}${sep}utm_source=loupe&utm_medium=referral&utm_campaign=${campaign}${tail}`
}

/** "97,000원" → 97000. 숫자는 그대로, 없으면 null */
export function parsePrice(price: unknown): number | null {
  if (typeof price === 'number')
    return Number.isFinite(price) ? price : null
  const n = Number(String(price ?? '').replace(/[^0-9]/g, ''))
  return n > 0 ? n : null
}

const SESSION_KEY = 'loupe:session'
function sessionId() {
  try {
    let id = localStorage.getItem(SESSION_KEY)
    if (!id) {
      id = crypto.randomUUID()
      localStorage.setItem(SESSION_KEY, id)
    }
    return id
  }
  catch {
    return 'no-storage'
  }
}

export interface TrackFields {
  code?: string | null
  /** 브랜드 도메인 (없으면 url에서 뽑는다) */
  brand_domain?: string | null
  url?: string
  price?: unknown
  /** 답변 안에서 몇 번째 (1부터) */
  position?: number | null
}

/** 대화·체형 (chat-shell이 준다) */
const TrackEnv = createContext<{ conversationId: string | null, body: string | null }>({ conversationId: null, body: null })
/** 이 카드·링크가 속한 답의 종류 */
const TrackKindCtx = createContext<TrackKind>('rec')

export function TrackEnvProvider({ conversationId, body, children }: { conversationId: string | null, body: string | null, children: ReactNode }) {
  return createElement(TrackEnv.Provider, { value: { conversationId, body } }, children)
}
export function TrackScope({ kind, children }: { kind: TrackKind, children: ReactNode }) {
  return createElement(TrackKindCtx.Provider, { value: kind }, children)
}

function send(payload: object) {
  const body = JSON.stringify(payload)
  try {
    // 링크로 나가는 순간에도 끊기지 않게 sendBeacon (실패하면 keepalive fetch)
    if (navigator.sendBeacon?.('/api/track', new Blob([body], { type: 'application/json' })))
      return
  }
  catch {}
  fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {})
}

/** 지금 자리(kind·대화·체형)로 이벤트를 보내는 함수와, 나가는 링크용 utm 주소 */
export function useTrack() {
  const env = useContext(TrackEnv)
  const kind = useContext(TrackKindCtx)
  const emit = useCallback((event: TrackEvent, f: TrackFields = {}, kindOverride?: TrackKind) => {
    const domain = f.brand_domain || (f.url ? domainOfUrl(f.url) : '') || null
    send({
      event,
      ts: new Date().toISOString(),
      session: sessionId(),
      conversation_id: env.conversationId,
      kind: kindOverride ?? kind,
      code: f.code ?? null,
      brand_domain: domain,
      price: parsePrice(f.price),
      position: f.position ?? null,
      body: env.body && env.body !== 'none' ? env.body : null,
      is_new_brand: domain ? !ORIGINAL_BRANDS.has(domain) : null,
    })
  }, [env.conversationId, env.body, kind])
  const href = useCallback((url: string, kindOverride?: TrackKind) => withUtm(url, kindOverride ?? kind), [kind])
  return { kind, emit, href }
}

/** 카드가 화면에 처음 보일 때 한 번 노출을 보낸다. 같은 카드(key)는 이 페이지에서 한 번만 */
const seen = new Set<string>()
export function useImpression<T extends Element>(fields: TrackFields, key: string, kindOverride?: TrackKind) {
  const ref = useRef<T>(null)
  const { emit, kind: scopeKind } = useTrack()
  const kind = kindOverride ?? scopeKind
  const fieldsRef = useRef(fields)
  fieldsRef.current = fields
  useEffect(() => {
    const el = ref.current
    const id = `${kind}:${key}`
    if (!el || seen.has(id))
      return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !seen.has(id)) {
        seen.add(id)
        emit('impression', fieldsRef.current, kind)
        io.disconnect()
      }
    }, { threshold: 0.5 })
    io.observe(el)
    return () => io.disconnect()
  }, [emit, kind, key])
  return ref
}

/** 카드 안에 깔아 두는 보이지 않는 덮개: 카드가 반쯤 보이면 노출 한 번. 카드(부모)는 relative여야 한다 */
export function SeenArea({ fields, k, kind }: { fields: TrackFields, k: string, kind?: TrackKind }) {
  const ref = useImpression<HTMLSpanElement>(fields, k, kind)
  return createElement('span', { 'ref': ref, 'aria-hidden': true, 'className': 'pointer-events-none absolute inset-0' })
}

/** 자사몰로 나가는 링크: utm을 붙이고 클릭을 기록한다. kind를 주면 그 캠페인으로 (예: 상품 답 안의 브랜드 링크 → brand) */
export function OutLink({ url, kind, fields, children, ...rest }: { url: string, kind?: TrackKind, fields?: TrackFields, children: ReactNode } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'target' | 'rel'>) {
  const { href, emit } = useTrack()
  return createElement('a', {
    ...rest,
    href: href(url, kind),
    target: '_blank',
    rel: 'noopener noreferrer',
    onClick: (e: React.MouseEvent<HTMLAnchorElement>) => {
      emit('click', { url, ...fields }, kind)
      rest.onClick?.(e)
    },
  }, children)
}
