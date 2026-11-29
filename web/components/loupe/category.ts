// 상품명으로 카테고리 재확인 — 워크플로 "후보 정리" 노드의 name_category와 같은 규칙.
// 워크플로가 카드마다 category를 보내지만, 그 필드가 없던 예전 답변의 상품을 지도에 올릴 때 이 함수로 판단한다.
// v3: 코디용 카테고리 확장. 모자는 데이터에선 따로 있지만 화면에선 액세서리 안의 한 칸으로 보여준다.
export type ProductZone = '상의' | '하의' | '아우터' | '원피스' | '신발' | '가방' | '액세서리'
export type Zone = ProductZone | '브랜드'
export const PRODUCT_ZONES: ProductZone[] = ['상의', '하의', '아우터', '원피스', '신발', '가방', '액세서리']
/** 수집기가 상품명 중심 단어로 분류해 둔 값을 그대로 믿는 카테고리 (워크플로 NEW_CATS와 같음) */
const TRUSTED: Record<string, ProductZone> = { 원피스: '원피스', 신발: '신발', 가방: '가방', 모자: '액세서리', 액세서리: '액세서리' }

export const ACCESSORY_SUBS = ['모자', '벨트', '스카프·머플러', '장갑', '주얼리', '아이웨어', '기타'] as const
export type AccessorySub = typeof ACCESSORY_SUBS[number]
const SUB_WORDS: [AccessorySub, string[]][] = [
  ['모자', ['모자', '비니', '볼캡', '버킷햇', '베레모', '캡', 'cap', 'hat', 'beanie', 'beret']],
  ['벨트', ['벨트', 'belt']],
  ['스카프·머플러', ['스카프', '머플러', '목도리', '숄', 'scarf', 'muffler', 'stole']],
  ['장갑', ['장갑', '글러브', 'gloves', 'glove', 'mitten']],
  ['주얼리', ['목걸이', '귀걸이', '반지', '팔찌', '주얼리', '브로치', '헤어핀', '헤어밴드', 'necklace', 'earring', 'ring', 'bracelet', 'jewelry', 'brooch', 'headband']],
  ['아이웨어', ['선글라스', '안경', 'sunglasses', 'glasses', 'eyewear']],
]

const OUTER = ['카디건', '가디건', 'cardigan', '자켓', '재킷', 'jacket', '코트', 'coat', '점퍼', 'jumper', '블루종', 'blouson', '파카', 'parka',
  '패딩', 'padding', '무스탕', 'mustang', '바람막이', 'windbreaker', '아노락', 'anorak', '집업', 'zip-up', 'zipup', '블레이저', 'blazer', '트렌치', 'trench', '야상']
const TOP = ['t', '니트', 'knit', '스웨터', 'sweater', '티셔츠', '티', 'tee', 't-shirt', '블라우스', 'blouse', '셔츠', 'shirt', '맨투맨', 'sweatshirt',
  '후드', '후디', 'hoodie', '탑', 'top', '슬리브', 'sleeve', '폴로', 'polo', '나시', '탱크', 'tank']
const BOTTOM = ['팬츠', 'pants', '바지', '슬랙스', 'slacks', '트라우저', 'trousers', '진', 'jeans', '스커트', 'skirt', '치마', '쇼츠', 'shorts',
  '반바지', '레깅스', 'leggings', '조거', 'jogger']

const isAscii = (w: string) => /^[\x00-\x7F]+$/.test(w)
const hasWord = (text: string, w: string) => isAscii(w)
  ? new RegExp(`(?<![a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`).test(text)
  : text.includes(w)

export function nameCategory(name: string, fallback: string): ProductZone {
  const trusted = TRUSTED[(fallback || '').trim()]
  if (trusted)
    return trusted
  const low = name.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').toLowerCase()
  if (OUTER.some(w => hasWord(low, w)))
    return '아우터'
  const tail = low.split(/\s+/).filter(Boolean).slice(-2)
  const inTail = (words: string[]) => tail.some(t => words.some(w => isAscii(w) ? hasWord(t, w) : t.endsWith(w)))
  if (inTail(TOP))
    return '상의'
  if (inTail(BOTTOM))
    return '하의'
  return (PRODUCT_ZONES as string[]).includes(fallback) ? fallback as ProductZone : '상의'
}

/** 액세서리 안의 세부 칸. 데이터 카테고리가 '모자'면 모자, 아니면 상품명 단어로 */
export function accessorySub(name: string, rawCategory = ''): AccessorySub {
  if (rawCategory.trim() === '모자')
    return '모자'
  const low = name.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').toLowerCase()
  for (const [sub, words] of SUB_WORDS) {
    if (words.some(w => hasWord(low, w)))
      return sub
  }
  return '기타'
}
