'use client'
import { ArrowRight } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { ACCESSORY_SUBS, type AccessorySub, PRODUCT_ZONES, type ProductZone, accessorySub } from './category'
import { FeltHeart, tiltOf } from './felt'
import type { MapProduct } from './map-store'

/**
 * 취향 보드 (v3). 마인드맵 대신 카테고리 탭 → 테마 칩 → 세로 2열 그리드로 좋아요한 상품을 본다.
 * - 카테고리 탭: 상의 · 하의 · 아우터 · 원피스 · 신발 · 가방 · 액세서리 (옆으로 넘김)
 * - 액세서리는 한 줄 더: 모자 · 벨트 · 스카프·머플러 · 장갑 · 주얼리 · 아이웨어
 * - 테마 칩: 그 카테고리에서 좋아요한 상품의 대표 스타일 (빈티지, 스포티...). 많은 순
 * - 그리드: 아래로 스크롤. 맨 끝에 '이 테마로 더 추천받기' (채팅으로 질문을 보낸다)
 * 옆으로 넘기는 동작은 룩북(코디 넘겨보기)에 쓰고, 둘러보기는 세로로 둔다.
 */
const ALL = '전체'
const subOf = (p: MapProduct): AccessorySub => (p.sub as AccessorySub) || accessorySub(p.name)
const themeOf = (p: MapProduct) => p.style || '기타'

function Chip({ active, disabled, count, onClick, children, ...rest }: {
  active: boolean
  disabled?: boolean
  count?: number
  onClick: () => void
  children: React.ReactNode
  [k: `data-${string}`]: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={`min-h-[44px] shrink-0 rounded-full border-[3px] px-4 font-jua text-[15px] transition-[transform,box-shadow] ${active
        ? 'border-ink bg-ink text-white shadow-[0_3px_0_var(--pink-felt)]'
        : 'border-white bg-white text-ink shadow-[0_4px_0_rgba(43,27,36,.15)] hover:-translate-y-0.5 active:translate-y-0.5'} focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-default disabled:bg-white/50 disabled:text-ink/35 disabled:shadow-none disabled:hover:translate-y-0`}
      {...rest}
    >
      {children}
      {count !== undefined && count > 0 && <span className={`ml-1.5 rounded-full px-1.5 text-[13px] tabular-nums ${active ? 'bg-pink-felt text-ink' : 'bg-pink-soft text-ink'}`}>{count}</span>}
    </button>
  )
}

function Row({ children, label }: { children: React.ReactNode, label: string }) {
  return (
    <div role="group" aria-label={label} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 pt-0.5 [scrollbar-width:none]">
      {children}
    </div>
  )
}

export function TasteBoard({ products, onOpen, onAsk, focus = null, className = '' }: {
  products: MapProduct[]
  onOpen: (code: string) => void
  /** '더 추천받기': 채팅으로 질문을 보낸다 */
  onAsk?: (query: string) => void
  /** 방금 좋아요한 상품: 그 카테고리·테마로 옮겨서 보여준다 */
  focus?: string | null
  className?: string
}) {
  const reduce = useReducedMotion()
  const counts = useMemo(() => {
    const c = new Map<ProductZone, number>()
    products.forEach(p => c.set(p.category, (c.get(p.category) || 0) + 1))
    return c
  }, [products])
  const firstZone = PRODUCT_ZONES.find(z => counts.get(z)) ?? '상의'
  const [zone, setZone] = useState<ProductZone>(firstZone)
  const [sub, setSub] = useState<AccessorySub | typeof ALL>(ALL)
  const [theme, setTheme] = useState<string>(ALL)

  // 고른 카테고리가 비면(초기화 등) 상품이 있는 첫 카테고리로
  useEffect(() => {
    if (!counts.get(zone) && counts.size)
      setZone(firstZone)
  }, [counts, zone, firstZone])

  // 방금 좋아요한 상품이 보이게 이동
  useEffect(() => {
    const p = focus ? products.find(x => x.code === focus) : undefined
    if (!p)
      return
    setZone(p.category)
    setSub(p.category === '액세서리' ? subOf(p) : ALL)
    setTheme(themeOf(p))
  }, [focus, products])

  const inZone = useMemo(() => products.filter(p => p.category === zone), [products, zone])
  const subCounts = useMemo(() => {
    const c = new Map<string, number>()
    inZone.forEach(p => c.set(subOf(p), (c.get(subOf(p)) || 0) + 1))
    return c
  }, [inZone])
  const inSub = useMemo(() => zone === '액세서리' && sub !== ALL ? inZone.filter(p => subOf(p) === sub) : inZone, [inZone, zone, sub])
  const themes = useMemo(() => {
    const c = new Map<string, number>()
    inSub.forEach(p => c.set(themeOf(p), (c.get(themeOf(p)) || 0) + 1))
    return [...c].sort((a, b) => b[1] - a[1])
  }, [inSub])
  const shown = useMemo(() => (theme === ALL ? inSub : inSub.filter(p => themeOf(p) === theme))
    .slice().sort((a, b) => b.likedAt - a.likedAt), [inSub, theme])

  // 탭·세부 칸을 바꾸면 그 안에 없는 테마는 풀어 준다
  useEffect(() => {
    if (theme !== ALL && !themes.some(([t]) => t === theme))
      setTheme(ALL)
  }, [themes, theme])

  const what = zone === '액세서리' && sub !== ALL ? sub : zone
  const askLabel = `${theme === ALL ? '' : `${theme} `}${what}`

  if (!products.length) {
    return (
      <div className={`grid place-items-center text-center ${className}`}>
        <div className="flex flex-col items-center gap-3">
          <FeltHeart size={56} />
          <p className="max-w-[280px] font-gaegu text-[18px] font-bold leading-snug text-ink-soft">
            아직 좋아요한 상품이 없어요. 채팅에서 마음에 드는 상품에 하트를 누르면 여기에 카테고리·테마별로 모여요.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className={`flex min-h-0 flex-col gap-2.5 ${className}`}>
      <Row label="카테고리">
        {PRODUCT_ZONES.map(z => (
          <Chip key={z} active={zone === z} disabled={!counts.get(z)} count={counts.get(z)} data-board-tab={z}
            onClick={() => { setZone(z); setSub(ALL); setTheme(ALL) }}
          >
            {z}
          </Chip>
        ))}
      </Row>
      {zone === '액세서리' && (
        <Row label="액세서리 종류">
          <Chip active={sub === ALL} onClick={() => setSub(ALL)}>{ALL}</Chip>
          {ACCESSORY_SUBS.filter(s => subCounts.get(s)).map(s => (
            <Chip key={s} active={sub === s} count={subCounts.get(s)} onClick={() => setSub(s)}>{s}</Chip>
          ))}
        </Row>
      )}
      <Row label="테마">
        <Chip active={theme === ALL} onClick={() => setTheme(ALL)}>{ALL}</Chip>
        {themes.map(([t, n]) => (
          <Chip key={t} active={theme === t} count={n} onClick={() => setTheme(t)}>{t}</Chip>
        ))}
      </Row>

      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-3 pb-6 pt-5">
        <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 xl:grid-cols-4">
          <AnimatePresence initial={false}>
            {shown.map((p, i) => (
              <motion.li
                key={p.code}
                layout={!reduce}
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0 }}
                transition={{ duration: 0.25 }}
              >
                {/* 보드에 붙인 작은 폴라로이드 */}
                <button type="button" data-board-code={p.code} onClick={() => onOpen(p.code)}
                  className="polaroid group block w-full !p-2 !pb-2.5 text-left outline-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[10px] focus-visible:outline-ink"
                  style={{ rotate: tiltOf(i) }}
                >
                  {i % 3 === 0 && <span aria-hidden className={`tape ${i % 2 ? 'tape--sky' : 'tape--pink'} !h-5 !w-14`} />}
                  <div className={`aspect-[3/4] overflow-hidden rounded-[4px] ${i % 2 ? 'bg-sky-soft' : 'bg-pink-soft'}`}>
                    {p.image && <img src={p.image} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />}
                  </div>
                  <p className="mt-2 truncate font-gaegu text-[15px] font-bold leading-tight text-pink-deep">{p.brand}</p>
                  <p className="line-clamp-2 text-[14px] leading-snug text-ink">{p.name}</p>
                  {p.price && <p className="mt-0.5 font-jua text-[14px] tabular-nums">{p.price}</p>}
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        {onAsk && shown.length > 0 && (
          <button type="button" onClick={() => onAsk(`${askLabel} 더 추천해줘`)}
            className="jelly jelly--lemon mt-8"
          >
            {askLabel} 더 추천받기
            <ArrowRight className="h-4 w-4" strokeWidth={3} strokeLinecap="round" />
          </button>
        )}
      </div>
    </div>
  )
}

/** 좋아요한 상품이 날아갈 화면 위치: 보드에 그 상품이 보이면 그 사진, 아니면 '상품' 보기 버튼 */
export function boardScreenPosition(code: string) {
  const tile = document.querySelector<HTMLElement>(`[data-board-code="${code}"] img`)
  const r = tile?.getBoundingClientRect()
  if (r && r.width && r.bottom > 0 && r.top < window.innerHeight)
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, size: Math.min(r.width, r.height) }
  const anchor = document.querySelector<HTMLElement>('[data-board-anchor]')?.getBoundingClientRect()
  return anchor ? { x: anchor.left + anchor.width / 2, y: anchor.top + anchor.height / 2, size: 28 } : null
}
