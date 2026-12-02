import type { LoupeMessage } from './use-loupe-chat'
import { BRAND_SAVE_RE, type FashionPayload, type ProductCardData, RATING_BUTTON_RE, parseOutfitEditTag, parsePhotoTag, splitPayload, stripBodyTag, stripOutfitEditTag, stripOutfitTag, stripPhotoTag } from '@/app/components/fashion/payload'

export interface ParsedMessage extends LoupeMessage {
  body: string
  payload: FashionPayload | null
  /** 사진으로 찾기 메시지: 사진 id와 바꾼 조건 (첫 요청이면 adjust가 비어 있다) */
  photo?: { id: string, adjust: Record<string, string> }
  /** 코디 일부 바꾸기 메시지: 칸과 적은 말 (말풍선 두 번째 줄) */
  outfitEdit?: { slot: string, words: string }
}

export interface KnownProduct extends ProductCardData {
  style: string
  explore: boolean
}

export interface Derived {
  parsed: ParsedMessage[]
  /** 화면에 보일 메시지 (버튼 평가·브랜드 저장 질문, ✓ 답변은 뺀다) */
  visible: ParsedMessage[]
  /** 워크플로가 보낸 최신 평점 표 (코드 → 1/-1) */
  ratings: Record<string, number>
  /** 지금까지 카드로 나온 상품 (코드 → 카드 데이터). 지도 복원에 쓴다 */
  products: Map<string, KnownProduct>
}

export function derive(messages: LoupeMessage[]): Derived {
  const parsed: ParsedMessage[] = messages.map((m) => {
    if (m.role === 'user') {
      // 코디 요청의 [코디:code] 꼬리표는 말풍선에서 숨긴다 (워크플로에는 그대로 간다)
      // 사진으로 찾기의 [사진:id ...] 꼬리표도 숨기고, 말풍선에 사진을 보이도록 id를 남긴다
      const photo = parsePhotoTag(m.text) ?? undefined
      const outfitEdit = parseOutfitEditTag(m.text) ?? undefined
      // 체형 즉시 반영 [체형:..], 코디 일부 바꾸기 [코디수정:..] 꼬리표도 말풍선에서는 숨긴다
      const shown = stripBodyTag(stripOutfitEditTag(stripPhotoTag(stripOutfitTag(m.text))))
      return { ...m, text: shown, body: shown, payload: null, ...(photo ? { photo } : {}), ...(outfitEdit ? { outfitEdit } : {}) }
    }
    const { text, payload } = splitPayload(m.text)
    return { ...m, body: text, payload }
  })

  let ratings: Record<string, number> = {}
  const products = new Map<string, KnownProduct>()
  for (const m of parsed) {
    const p = m.payload
    if (!p)
      continue
    if (p.type === 'products' || p.type === 'rating')
      ratings = p.ratings || {}
    if (p.type === 'products') {
      for (const item of p.items)
        products.set(item.code, { ...item, style: item.style || '', explore: false })
      if (p.explore)
        products.set(p.explore.code, { ...p.explore, style: p.explore.style || p.explore.tag, explore: true })
    }
    // 코디 안 상품도 좋아요하면 취향 보드에 올라가게 알고 있는 상품에 넣는다 (이미 카드로 나온 상품은 그 정보를 둔다)
    if (p.type === 'outfit') {
      for (const item of p.items) {
        if (!products.has(item.code))
          products.set(item.code, { ...item, style: item.style || '', explore: false })
      }
    }
  }

  const visible: ParsedMessage[] = []
  let afterButtonRating = false
  for (const m of parsed) {
    if (m.role === 'user') {
      afterButtonRating = RATING_BUTTON_RE.test(m.text.trim()) || BRAND_SAVE_RE.test(m.text.trim())
      if (!afterButtonRating)
        visible.push(m)
      continue
    }
    if (m.payload?.type === 'rating')
      continue
    if (afterButtonRating && !m.payload)
      continue // 버튼 평가를 처리하는 중이거나 ✓
    visible.push(m)
  }
  return { parsed, visible, ratings, products }
}

/** 지도에 올릴 좋아요 상품 */
export function likedProducts(d: Derived, ratings: Record<string, number>): KnownProduct[] {
  return [...d.products.values()].filter(p => ratings[p.code] === 1)
}
