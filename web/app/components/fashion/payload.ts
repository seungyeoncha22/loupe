// 워크플로가 답변 끝에 붙이는 숨은 JSON 블록(<!--fashion-ui {...} -->)의 형식과 해석.
// 블록은 Dify Code 노드("추가 제안", "유사 브랜드", "평가 기록")가 만든다. 마크다운은 읽지 않는다.

export interface ProductCardData {
  n: number
  code: string
  name: string
  brand: string
  price: string
  image: string
  url: string
  reason?: string
  /** 대표 스타일 1개 (취향 지도의 스타일 동그라미) */
  style?: string
  /** 상의/하의/아우터 (워크플로가 상품명으로 재확인한 값). 예전 답변에는 없다 */
  category?: string
  /** 브랜드 도메인. 예전 답변에는 없다 */
  domain?: string
  /** 체형 적합도 (사용자가 체형을 골랐고, 잘 맞거나 덜 어울릴 때만) */
  body?: { level: 'good' | 'avoid', type: string, reason: string } | null
}

export interface ExploreCardData extends ProductCardData {
  tag: string
  seed: string
  why: string
}

export interface MoreBrand {
  ko: string
  en: string
  url: string
  tags: string[]
  product: { name: string, url: string, image: string, price: string } | null
}

export interface ProductsPayload {
  v: 1
  type: 'products'
  notice: string[]
  intro: string
  items: ProductCardData[]
  explore: ExploreCardData | null
  more_brands: MoreBrand[]
  next: boolean
  ratings: Record<string, number>
}

export interface BrandProduct { name: string, price: string, image: string, url: string }
export interface BrandCardData {
  rank: number
  ko: string
  en: string
  url: string
  score_label: string
  score: number
  tags: string[]
  detail: string
  products: BrandProduct[]
}

export interface BrandsPayload {
  v: 1
  type: 'brands'
  mode: 'similar' | 'style'
  groups: { title: string, brands: BrandCardData[] }[]
}

export interface RatingPayload {
  v: 1
  type: 'rating'
  ratings: Record<string, number>
}

/** 맞는 상품이 없을 때 (검색 준비: 모르는 브랜드 / 후보 정리: 후보 0개). 웹 디깅 버튼을 보여 준다 */
export interface NoMatchPayload {
  v: 1
  type: 'no_match'
  reason: 'brand' | 'empty'
  /** 모르는 브랜드 이름 (reason=brand) */
  brand: string
  styles: string[]
  category?: string
  text: string
}

/** 코디 칸. 모자는 데이터에선 따로 오지만 취향 보드에선 액세서리 안의 한 칸이다 */
export const OUTFIT_SLOTS = ['상의', '하의', '아우터', '원피스', '신발', '가방', '액세서리', '모자'] as const
export type OutfitSlot = typeof OUTFIT_SLOTS[number]

export interface OutfitItem extends ProductCardData {
  slot: OutfitSlot
  /** 코디의 기준 상품 (사용자가 "이걸로 코디 짜기"를 누른 상품). 기준 없는 코디면 모두 false */
  anchor: boolean
}

/** 코디 (워크플로 "코디" 노드). anchor_code가 없으면 기준 없이 처음부터 짠 코디 */
export interface OutfitPayload {
  v: 1
  type: 'outfit'
  title: string
  intro: string
  anchor_code: string | null
  items: OutfitItem[]
  /** 손글씨 메모. **단어**로 감싼 첫 부분에 형광펜을 칠한다 */
  tip: string
  /** 코디 전체의 체형 메모 (체형을 골랐을 때만). { type, reason } 또는 자유 문장. v6.2는 체형 키만("wave") 보내며, 그때는 reason이 빈 { type } */
  body: { type: string, reason: string } | string | null
}

export type FashionPayload = ProductsPayload | BrandsPayload | RatingPayload | NoMatchPayload | OutfitPayload

const str = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')

/**
 * 코디 블록을 화면에서 쓰는 모양으로 다듬는다. 모르는 필드는 버리고, 빠진 필드는 빈 값으로 채운다.
 * code나 name이 없는 항목은 뺀다 (좋아요·평가에 code가 필요하다). 쓸 항목이 하나도 없으면 null.
 */
export function parseOutfit(raw: any): OutfitPayload | null {
  if (!raw || typeof raw !== 'object')
    return null
  const anchorCode = str(raw.anchor_code) || null
  const items: OutfitItem[] = (Array.isArray(raw.items) ? raw.items : [])
    .filter((it: any) => it && typeof it === 'object' && str(it.code) && str(it.name))
    .map((it: any, i: number): OutfitItem => {
      const slot = (OUTFIT_SLOTS as readonly string[]).includes(it.slot) ? it.slot as OutfitSlot : (OUTFIT_SLOTS as readonly string[]).includes(it.category) ? it.category as OutfitSlot : '액세서리'
      const body = it.body && typeof it.body === 'object' && (it.body.level === 'good' || it.body.level === 'avoid')
        ? { level: it.body.level, type: str(it.body.type), reason: str(it.body.reason) } as const
        : null
      return {
        n: typeof it.n === 'number' ? it.n : i + 1,
        code: str(it.code),
        name: str(it.name),
        brand: str(it.brand),
        price: str(it.price),
        image: str(it.image),
        url: str(it.url),
        reason: str(it.reason) || undefined,
        style: str(it.style) || undefined,
        category: str(it.category) || slot,
        domain: str(it.domain) || undefined,
        body,
        slot,
        anchor: it.anchor === true || (!!anchorCode && str(it.code) === anchorCode),
      }
    })
  if (!items.length)
    return null
  const BODY_KEYS = ['straight', 'wave', 'natural']
  const body = raw.body && typeof raw.body === 'object'
    ? (str(raw.body.reason) || BODY_KEYS.includes(raw.body.type) ? { type: str(raw.body.type), reason: str(raw.body.reason) } : null)
    : BODY_KEYS.includes(raw.body) ? { type: raw.body as string, reason: '' } : str(raw.body) || null
  return {
    v: 1,
    type: 'outfit',
    title: str(raw.title) || '오늘의 코디',
    intro: str(raw.intro),
    anchor_code: items.some(it => it.anchor) ? anchorCode ?? items.find(it => it.anchor)!.code : null,
    items,
    tip: str(raw.tip),
    body,
  }
}

const MARKER = '<!--fashion-ui '
const BLOCK_RE = /<!--fashion-ui (\{[\s\S]*\}) -->\s*$/

/** 답변 텍스트를 (보이는 텍스트, 데이터)로 나눈다. 스트리밍 중 아직 덜 온 블록은 텍스트에서만 숨긴다. */
export function splitPayload(content: string): { text: string, payload: FashionPayload | null } {
  const at = content.indexOf(MARKER)
  if (at < 0)
    return { text: content, payload: null }
  const text = content.slice(0, at).trimEnd()
  const m = content.match(BLOCK_RE)
  if (!m)
    return { text, payload: null }
  try {
    const payload = JSON.parse(m[1])
    // 코디는 필드를 하나씩 확인해 다듬는다 (워크플로 개발 중이라 v가 빠지거나 필드가 늘 수 있다)
    if (payload?.type === 'outfit')
      return { text, payload: parseOutfit(payload) }
    return { text, payload: payload?.v === 1 ? payload as FashionPayload : null }
  }
  catch {
    return { text, payload: null }
  }
}

/** 카드 버튼이 보내는 평가 메시지 ("1번 좋아 #k3f9"). 워크플로의 평가 기록 노드가 #코드로 정확한 상품을 찾는다.
 *  0은 이미 눌린 버튼을 다시 눌러 평가를 취소하는 것 ("1번 취소 #k3f9") */
export const ratingMessage = (n: number, code: string, v: 1 | -1 | 0) => `${n}번 ${v > 0 ? '좋아' : v < 0 ? '별로' : '취소'} #${code}`
export const RATING_BUTTON_RE = /^\d+번 (좋아|별로|취소) #[0-9a-z]{4}$/
/** 브랜드 저장 버튼이 보내는 숨은 메시지. 워크플로의 평가 기록 노드가 브랜드 좋아요와 같게 점수에 반영한다 */
export const brandSaveMessage = (domain: string, save: boolean) => `브랜드 저장${save ? '' : ' 취소'} @${domain}`
export const BRAND_SAVE_RE = /^브랜드 저장( 취소)? @[0-9a-z.-]+$/
export const NEXT_MESSAGE = '다음 추천 보기'

/** 코디 요청 메시지. 워크플로는 [코디:code]로 기준 상품을 찾고, 화면의 사용자 말풍선에서는 이 꼬리표를 숨긴다 */
export const outfitMessage = (code: string) => `이 상품으로 코디 짜줘 [코디:${code}]`
/** "다른 조합 보기": 같은 기준으로 다시. 기준 없는 코디면 꼬리표 없이 보낸다 */
export const outfitAgainMessage = (anchorCode: string | null) => anchorCode ? `같은 기준으로 다른 조합으로 다시 짜줘 [코디:${anchorCode}]` : '다른 조합으로 코디 다시 짜줘'
export const OUTFIT_TAG_RE = /\s*\[코디:[^\]]*\]/g
export const stripOutfitTag = (text: string) => text.replace(OUTFIT_TAG_RE, '').trim()

// ── 사진으로 찾기 ──
// 사진 분석 결과(/api/photo)를 받으면 "이 사진으로 찾아줘 [사진:id]"를 보낸다. 칩을 바꿔 다시 찾을 때는 바꾼 칩만 key=value로 붙인다.
// 워크플로의 "사진 후보 받기" 노드가 [사진:<hex 6~12>( key=value)*]를 읽어 사진 서버 /docs로 넘긴다 (값에 띄어쓰기·] 가 있으면 안 된다).
export type PhotoKey = 'fit' | 'length' | 'color' | 'material' | 'style' | 'category'
export interface PhotoChip { key: string, label: string, value: string, alt?: boolean }
export interface PhotoAnalysis { id: string, summary: string, category: string, chips: PhotoChip[], styles: string[], colors: string[] }

export const PHOTO_OPTIONS = {
  fit: [['slim', '슬림'], ['regular', '레귤러'], ['oversized', '오버핏']],
  length: [['crop', '크롭'], ['short', '짧은'], ['regular', '기본'], ['long', '롱'], ['maxi', '맥시']],
  color: ['블랙', '화이트', '아이보리', '베이지', '브라운', '그레이', '네이비', '블루', '그린', '핑크', '레드', '옐로우', '퍼플', '데님'].map(c => [c, c]),
} as const satisfies Record<string, readonly (readonly [string, string])[]>
/** 사진 서버가 붙이는 칩 이름과 같게 (슬림핏, 짧은 기장...) */
const PHOTO_LABEL: Record<string, Record<string, string>> = {
  fit: { slim: '슬림핏', regular: '레귤러핏', oversized: '오버핏' },
  length: { crop: '크롭', short: '짧은 기장', regular: '기본 기장', long: '롱', maxi: '맥시' },
}
export const photoValueLabel = (key: string, value: string) => PHOTO_LABEL[key]?.[value] ?? value
/** 보내는 순서 (fit color category 예시 순서를 따른다) */
const PHOTO_KEY_ORDER: PhotoKey[] = ['fit', 'length', 'color', 'material', 'style', 'category']
/** 꼬리표 값으로 쓸 수 있게: 띄어쓰기·대괄호·= 를 뺀다 (워크플로가 공백이나 ]에서 값을 끊는다) */
export const photoTagValue = (v: string) => v.replace(/[\s[\]=]+/g, '')

export const PHOTO_TAG_RE = /\s*\[사진:([0-9a-f]{6,12})([^\]]*)\]/
export const photoMessage = (id: string) => `이 사진으로 찾아줘 [사진:${id}]`
export function photoAgainMessage(id: string, changed: Partial<Record<PhotoKey, string>>) {
  const pairs = PHOTO_KEY_ORDER.filter(k => changed[k]).map(k => `${k}=${photoTagValue(changed[k]!)}`).filter(p => !p.endsWith('='))
  return `이 조건으로 다시 찾아줘 [사진:${id}${pairs.length ? ` ${pairs.join(' ')}` : ''}]`
}
/** 사용자 메시지에서 사진 꼬리표를 찾는다: 사진 id와 바꾼 조건 */
export function parsePhotoTag(text: string): { id: string, adjust: Record<string, string> } | null {
  const m = text.match(PHOTO_TAG_RE)
  if (!m)
    return null
  const adjust: Record<string, string> = {}
  for (const [, k, v] of m[2].matchAll(/(\w+)=([^\s\]]+)/g))
    adjust[k] = v
  return { id: m[1], adjust }
}
export const stripPhotoTag = (text: string) => text.replace(PHOTO_TAG_RE, '').trim()

// ── 체형 즉시 반영 (워크플로 v9) ──
// 진행 중인 대화에서 체형을 바꾸면 다음 메시지 끝에 [체형:wave]를 붙여 보낸다 ('선택 안 함'은 [체형:none]). 말풍선에서는 숨긴다
export const bodyTag = (body: string) => ` [체형:${body}]`
export const BODY_TAG_RE = /\s*\[체형:[a-z]+\]/g
export const stripBodyTag = (text: string) => text.replace(BODY_TAG_RE, '').trim()

// ── 코디 일부만 바꾸기 (워크플로 v9) ──
// 바꾸기: "신발 바꿔줘 [코디수정:신발 부츠]" (적은 말이 없으면 [코디수정:신발]), 빼기: "가방은 빼줘" (꼬리표 없이 글로)
export const EDIT_SLOTS = ['상의', '하의', '아우터', '신발', '가방', '액세서리'] as const
export type EditSlot = typeof EDIT_SLOTS[number]
/** 코디 칸 → 바꾸기 칸 이름. 모자는 액세서리 칸. 원피스처럼 목록에 없는 칸은 null (버튼을 달지 않는다) */
export function editSlotOf(slot: string): EditSlot | null {
  if (slot === '모자')
    return '액세서리'
  return (EDIT_SLOTS as readonly string[]).includes(slot) ? slot as EditSlot : null
}
/** 꼬리표 안에 넣을 말: 대괄호는 빼고 띄어쓰기는 하나로 */
const editWords = (text: string) => text.replace(/[[\]]/g, '').replace(/\s+/g, ' ').trim()
export const outfitEditMessage = (slot: EditSlot, text = '') => {
  const words = editWords(text)
  return `${slot} 바꿔줘 [코디수정:${slot}${words ? ` ${words}` : ''}]`
}
/** "가방은 빼줘", "신발은 빼줘", "상의는 빼줘": 받침이 있으면 '은' */
export function outfitRemoveMessage(slot: EditSlot) {
  const c = slot.charCodeAt(slot.length - 1)
  return `${slot}${(c - 0xAC00) % 28 ? '은' : '는'} 빼줘`
}
export const OUTFIT_EDIT_TAG_RE = /\s*\[코디수정:[^\]]*\]/g
/** 코디 수정 꼬리표에서 칸과 적은 말: "[코디수정:신발 부츠]" → { slot: '신발', words: '부츠' } */
export function parseOutfitEditTag(text: string): { slot: string, words: string } | null {
  const m = text.match(/\[코디수정:([^\s\]]+)\s*([^\]]*)\]/)
  return m ? { slot: m[1], words: m[2].trim() } : null
}
export const stripOutfitEditTag = (text: string) => text.replace(OUTFIT_EDIT_TAG_RE, '').trim()
