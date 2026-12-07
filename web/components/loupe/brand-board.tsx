'use client'
import { OutLink, SeenArea } from './track'
import { Bookmark, Globe, Loader2, X } from 'lucide-react'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { BrandInfo, BrandsData, WebCandidate } from './brands-data'
import type { MapBrand } from './map-store'

/**
 * 취향 지도 '브랜드' 탭 (동그라미 지도 대신 카드 그리드). 위에서부터
 * 1) 아직 몰랐던 브랜드: 저장한 브랜드들의 비슷한 브랜드 목록(유사도 순)을 모아 점수를 더한 순 — 1번째 1.0, 2번째 0.8 … 5번째 0.2
 * 2) 칩: 전체 · 저장한 브랜드의 태그 / 정렬: 최근 저장 · 내 취향과 가까운 순
 * 3) 저장한 브랜드 그리드 (상품 탭과 같은 열 수). "비슷한 브랜드 파보기"는 그 카드가 있는 줄 바로 아래로 펼친다
 * 4) 맨 아래: 발견 진행 (지도 초기화는 지도 머리글에 있다)
 */

const ALL = '전체'

/** "미세키서울과", "킴지수와": 마지막 글자에 받침이 있으면 '과'. 한글이 아니면 '와' */
function wa(word: string) {
  const c = word.trim().charCodeAt(word.trim().length - 1)
  return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? '과' : '와'
}
const RANK_WEIGHT = [1, 0.8, 0.6, 0.4, 0.2]
type Sort = 'recent' | 'taste'

/** 저장한 브랜드들과 비슷한데 아직 저장하지 않은 수집 브랜드 (점수 순) */
function discover(saved: MapBrand[], data: BrandsData | null) {
  if (!data)
    return []
  const savedSet = new Set(saved.map(b => b.domain))
  const acc = new Map<string, { score: number, via: { domain: string, w: number }[] }>()
  for (const b of saved) {
    (data.brands[b.domain]?.similar ?? []).forEach((s, rank) => {
      if (savedSet.has(s.domain) || !data.brands[s.domain])
        return
      const w = RANK_WEIGHT[rank] ?? 0.1
      const cur = acc.get(s.domain) ?? { score: 0, via: [] }
      cur.score += w
      cur.via.push({ domain: b.domain, w })
      acc.set(s.domain, cur)
    })
  }
  return [...acc.entries()]
    .map(([domain, v]) => ({ domain, score: v.score, via: v.via.sort((a, z) => z.w - a.w).map(x => x.domain) }))
    .sort((a, z) => z.score - a.score || z.via.length - a.via.length)
}

/** 대표 상품 사진 3장 (없으면 빈 칸) */
function Photos({ info, className = '' }: { info?: BrandInfo, className?: string }) {
  const ps = (info?.products ?? []).slice(0, 3)
  return (
    <div className={`grid grid-cols-3 gap-1 ${className}`}>
      {[0, 1, 2].map(i => (
        <div key={i} className="aspect-square overflow-hidden rounded-[3px] bg-ink/5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {ps[i]?.image && <img src={ps[i].image} alt={ps[i].name} loading="lazy" className="h-full w-full object-cover" />}
        </div>
      ))}
    </div>
  )
}

const pill = 'inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11.5px] transition-colors'
function SaveButton({ name, onSave, saved = false }: { name: string, onSave: () => void, saved?: boolean }) {
  return saved
    ? <span className={`${pill} border-brass bg-brass text-paper`}><Bookmark className="h-3 w-3" strokeWidth={1.75} fill="currentColor" />저장됨</span>
    : (
      <button type="button" onClick={onSave} aria-label={`${name} 저장`} className={`${pill} border-ink/25 text-ink/70 hover:border-ink hover:text-ink`}>
        <Bookmark className="h-3 w-3" strokeWidth={1.75} />
        저장
      </button>
    )
}

/** 그리드 열 수: 상품 탭과 같게 (기본 2열, 640px부터 3열) */
function useCols() {
  const [cols, setCols] = useState(2)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)')
    const update = () => setCols(mq.matches ? 3 : 2)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  return cols
}

export function BrandBoard({
  brands, data, collected, taste, externalNotes, openRow, onOpenRow, onOpen, onSave,
  dig, webCandidates, onWebDig, onPreviewWeb, found, total, className = '',
}: {
  /** 저장한 브랜드 */
  brands: MapBrand[]
  data: BrandsData | null
  /** 수집 브랜드 도메인 (null이면 아직 모름) */
  collected: Set<string> | null
  /** 내 취향 (tasteInput과 같은 점수): 태그·브랜드 가중치 */
  taste: { tags: Record<string, number>, brands: Record<string, number> }
  /** 미수록 브랜드의 추가 요청 상태 한 줄 */
  externalNotes: Record<string, string>
  /** 비슷한 브랜드를 펼친 카드 */
  openRow: string | null
  onOpenRow: (domain: string | null) => void
  /** 카드 누름 → 브랜드 패널 */
  onOpen: (domain: string) => void
  /** 수집 브랜드 저장 (from: 어느 브랜드에서 찾았는지) */
  onSave: (info: BrandInfo, from: string | null) => void
  /** 웹 디깅 상태 (지금의 브랜드 웹 디깅) */
  dig: { from: string, web: WebCandidate[] | null } | null
  webCandidates: WebCandidate[]
  onWebDig: (from: string) => void
  onPreviewWeb: (domain: string) => void
  found: number
  total: number
  className?: string
}) {
  const cols = useCols()
  const [tag, setTag] = useState(ALL)
  const [sort, setSort] = useState<Sort>('recent')
  const [flash, setFlash] = useState<string | null>(null)
  const cardRefs = useRef(new Map<string, HTMLElement>())
  const saved = useMemo(() => new Set(brands.map(b => b.domain)), [brands])
  const koOf = useCallback((d: string) => brands.find(b => b.domain === d)?.ko ?? data?.brands[d]?.ko ?? d, [brands, data])
  const tagsOf = useCallback((b: MapBrand) => (data?.brands[b.domain]?.tags ?? b.tags ?? []), [data])

  const discovered = useMemo(() => discover(brands, data).slice(0, 8), [brands, data])

  const tagCounts = useMemo(() => {
    const c = new Map<string, number>()
    brands.forEach(b => tagsOf(b).forEach(t => c.set(t, (c.get(t) || 0) + 1)))
    return [...c].sort((a, z) => z[1] - a[1])
  }, [brands, tagsOf])
  useEffect(() => {
    if (tag !== ALL && !tagCounts.some(([t]) => t === tag))
      setTag(ALL)
  }, [tagCounts, tag])

  const closeness = useCallback((b: MapBrand) => (taste.brands[b.domain] || 0) + tagsOf(b).reduce((s, t) => s + (taste.tags[t] || 0), 0), [taste, tagsOf])
  const shown = useMemo(() => {
    const list = tag === ALL ? brands : brands.filter(b => tagsOf(b).includes(tag))
    return list.slice().sort(sort === 'recent' ? (a, z) => z.savedAt - a.savedAt : (a, z) => closeness(z) - closeness(a) || z.savedAt - a.savedAt)
  }, [brands, tag, sort, tagsOf, closeness])

  // "○○에서 찾음" → 그 브랜드 카드로 스크롤하고 잠깐 강조 (태그로 걸러져 안 보이면 전체로 돌린다)
  const goTo = (domain: string) => {
    if (!shown.some(b => b.domain === domain))
      setTag(ALL)
    requestAnimationFrame(() => requestAnimationFrame(() => {
      cardRefs.current.get(domain)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      setFlash(domain)
      setTimeout(() => setFlash(f => (f === domain ? null : f)), 1600)
    }))
  }

  // 펼친 줄은 그 카드가 있는 줄의 끝 다음에 넣는다
  const openIdx = openRow ? shown.findIndex(b => b.domain === openRow) : -1
  const rowEnd = openIdx < 0 ? -1 : Math.min(shown.length - 1, Math.floor(openIdx / cols) * cols + cols - 1)

  return (
    <div className={`-mx-1 flex min-h-0 flex-col gap-5 overflow-y-auto px-1 pb-4 ${className}`}>
      {/* 1. 아직 몰랐던 브랜드 */}
      <section aria-label="아직 몰랐던 브랜드" className="space-y-2">
        <h3 className="font-serif text-xl leading-none">
          아직 몰랐던 <span className="italic">브랜드</span>
        </h3>
        {!brands.length
          ? <p className="text-[13px] leading-relaxed text-ink/55">채팅에서 브랜드를 저장하면 비슷한 브랜드를 찾아 줄게요.</p>
          : !discovered.length
              ? <p className="text-[13px] leading-relaxed text-ink/55">저장한 브랜드와 비슷한 수집 브랜드를 다 저장했어요. 카드의 &lsquo;웹에서 더 찾기&rsquo;로 새 브랜드를 찾아보세요.</p>
              : (
                <ul className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
                  {discovered.map(({ domain, via }) => {
                    const info = data!.brands[domain]
                    return (
                      <li key={domain} className="relative flex w-[200px] shrink-0 flex-col gap-2 rounded-[4px] border border-ink/15 bg-card/70 p-3">
                        <SeenArea k={`discover:${domain}`} fields={{ brand_domain: domain }} />
                        <OutLink url={info.url} kind="brand" className="truncate font-serif text-lg leading-none hover:underline">{info.ko}</OutLink>
                        <Photos info={info} />
                        <p className="line-clamp-2 text-[11.5px] leading-snug text-ink/60">
                          {`${via.slice(0, 2).map(koOf).join('·')}${wa(koOf(via[Math.min(1, via.length - 1)]))} 비슷해요`}
                        </p>
                        <div className="mt-auto"><SaveButton name={info.ko} onSave={() => onSave(info, via[0])} /></div>
                      </li>
                    )
                  })}
                </ul>
              )}
      </section>

      {brands.length > 0 && (
        <>
          {/* 2. 칩 줄 */}
          <div className="space-y-2">
            <div role="group" aria-label="태그" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
              {[[ALL, brands.length] as const, ...tagCounts].map(([t, n]) => (
                <button key={t} type="button" aria-pressed={tag === t} onClick={() => setTag(t)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-[12.5px] transition-colors ${tag === t ? 'border-ink bg-ink text-paper' : 'border-ink/20 text-ink/75 hover:border-ink/60 hover:text-ink'}`}
                >
                  {t}
                  <span className={`ml-1 tabular-nums ${tag === t ? 'text-paper/60' : 'text-ink/40'}`}>{n}</span>
                </button>
              ))}
            </div>
            <div role="group" aria-label="정렬" className="flex items-center gap-1 text-[12px] text-ink/45">
              {([['recent', '최근 저장'], ['taste', '내 취향과 가까운 순']] as const).map(([v, label], i) => (
                <Fragment key={v}>
                  {i > 0 && <span aria-hidden>·</span>}
                  <button type="button" aria-pressed={sort === v} onClick={() => setSort(v)}
                    className={`underline-offset-4 ${sort === v ? 'text-ink underline' : 'hover:text-ink'}`}
                  >
                    {label}
                  </button>
                </Fragment>
              ))}
            </div>
          </div>

          {/* 3. 저장한 브랜드 그리드 */}
          <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3">
            {shown.map((b, i) => {
              const info = data?.brands[b.domain]
              const external = !!collected && !collected.has(b.domain)
              const tags = tagsOf(b).slice(0, 3)
              return (
                <Fragment key={b.domain}>
                  <li ref={(el) => { el ? cardRefs.current.set(b.domain, el) : cardRefs.current.delete(b.domain) }}
                    className={`relative flex min-w-0 flex-col rounded-[4px] border bg-card/70 transition-shadow ${openRow === b.domain ? 'border-ink/60' : 'border-ink/15'} ${flash === b.domain ? 'ring-2 ring-brass ring-offset-2 ring-offset-paper' : ''}`}
                  >
                    <SeenArea k={`saved:${b.domain}`} fields={{ brand_domain: b.domain, position: i + 1 }} />
                    <button type="button" onClick={() => onOpen(b.domain)} aria-label={`${b.ko} 브랜드 보기`} className="flex flex-col gap-2 p-3 text-left outline-none focus-visible:ring-1 focus-visible:ring-ink">
                      <span className="flex min-w-0 items-baseline gap-1.5">
                        <span className="truncate font-serif text-lg leading-none">{b.ko}</span>
                        {external && <span className="shrink-0 rounded-full border border-brass/60 px-1.5 text-[10px] text-brass">미수록</span>}
                      </span>
                      {tags.length > 0 && <span className="truncate text-[11.5px] text-ink/55">{tags.join(' · ')}</span>}
                      {info
                        ? <Photos info={info} />
                        : <span className="grid aspect-[3/1] place-items-center rounded-[3px] bg-ink/5 text-[11px] text-ink/45">{externalNotes[b.domain] || '사진 없음'}</span>}
                    </button>
                    <div className="mt-auto flex flex-col gap-2 border-t border-ink/10 px-3 py-2.5">
                      {info && (
                        <button type="button" aria-expanded={openRow === b.domain} onClick={() => onOpenRow(openRow === b.domain ? null : b.domain)}
                          className={`w-full whitespace-nowrap rounded-full border px-2 py-1.5 text-[11.5px] transition-colors ${openRow === b.domain ? 'border-ink bg-ink text-paper' : 'border-ink/25 text-ink/75 hover:border-ink hover:text-ink'}`}
                        >
                          비슷한 브랜드 파보기
                        </button>
                      )}
                      {/* "○○에서 찾음"이 없는 카드도 같은 높이를 둬서 파보기 버튼이 한 줄에 맞게 */}
                      {b.from
                        ? (
                          <button type="button" onClick={() => goTo(b.from!)} className="h-4 truncate text-left text-[11px] leading-4 text-ink/50 underline-offset-2 hover:text-ink hover:underline">
                            {koOf(b.from)}
                            에서 찾음
                          </button>
                        )
                        : <span aria-hidden className="h-4" />}
                    </div>
                  </li>
                  {i === rowEnd && openRow && (
                    <li className="col-span-full">
                      <SimilarRow
                        from={openRow}
                        fromKo={koOf(openRow)}
                        data={data!}
                        saved={saved}
                        onSave={info2 => onSave(info2, openRow)}
                        onClose={() => onOpenRow(null)}
                        dig={dig?.from === openRow ? dig : null}
                        webCandidates={dig?.from === openRow ? webCandidates : []}
                        onWebDig={() => onWebDig(openRow)}
                        onPreviewWeb={onPreviewWeb}
                      />
                    </li>
                  )}
                </Fragment>
              )
            })}
          </ul>
        </>
      )}

      {/* 4. 발견 진행 */}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-3 text-[12px] text-ink/55">
        {total > 0 && (
          <span className="tabular-nums">
            {total}개 브랜드 중
            {' '}
            <b className="font-semibold text-ink">{found}</b>
            개 발견
          </span>
        )}
      </div>
    </div>
  )
}

/** 펼친 줄: 그 브랜드와 비슷한 수집 브랜드 3~4개 + 웹에서 더 찾기 */
function SimilarRow({ from, fromKo, data, saved, onSave, onClose, dig, webCandidates, onWebDig, onPreviewWeb }: {
  from: string
  fromKo: string
  data: BrandsData
  saved: Set<string>
  onSave: (info: BrandInfo) => void
  onClose: () => void
  dig: { from: string, web: WebCandidate[] | null } | null
  webCandidates: WebCandidate[]
  onWebDig: () => void
  onPreviewWeb: (domain: string) => void
}) {
  const list = (data.brands[from]?.similar ?? []).filter(s => data.brands[s.domain]).slice(0, 4)
  return (
    <div className="space-y-3 rounded-[4px] border border-dashed border-ink/30 bg-paper/60 p-3" aria-label={`${fromKo}${wa(fromKo)} 비슷한 브랜드`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12.5px]">
          <span className="font-serif text-base italic">{fromKo}</span>
          {wa(fromKo)}
          {' '}
          비슷한 브랜드
        </p>
        <button type="button" onClick={onClose} aria-label="비슷한 브랜드 닫기" className="grid h-7 w-7 place-items-center rounded-full text-ink/45 hover:bg-ink/5 hover:text-ink">
          <X className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
      </div>
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {list.map((s) => {
          const info = data.brands[s.domain]
          const isNew = !saved.has(s.domain)
          return (
            <li key={s.domain} className="relative flex min-w-0 flex-col gap-1.5 rounded-[4px] border border-ink/10 bg-card p-2">
              <SeenArea k={`similar:${s.domain}`} fields={{ brand_domain: s.domain }} />
              <span className="flex min-w-0 items-baseline gap-1">
                <OutLink url={info.url} kind="brand" className="truncate font-serif text-[15px] leading-tight hover:underline">{info.ko}</OutLink>
                {isNew && <span className="shrink-0 rounded-full bg-brass px-1.5 text-[10px] text-paper">새 브랜드</span>}
              </span>
              <Photos info={info} />
              {s.mood.length > 0 && <span className="truncate text-[11px] text-ink/50">{s.mood.join(' · ')}</span>}
              <div className="mt-auto pt-0.5"><SaveButton name={info.ko} saved={!isNew} onSave={() => onSave(info)} /></div>
            </li>
          )
        })}
      </ul>
      <div className="space-y-2 border-t border-ink/10 pt-2.5">
        {!dig
          ? (
            <button type="button" onClick={onWebDig} className="inline-flex items-center gap-1.5 rounded-full border border-ink/25 px-3.5 py-1.5 text-[12px] text-ink/75 transition-colors hover:border-ink hover:text-ink">
              <Globe className="h-3.5 w-3.5" strokeWidth={1.5} />
              웹에서 더 찾기
            </button>
          )
          : dig.web === null
            ? (
              <p className="inline-flex items-center gap-1.5 text-[12px] text-ink/55" role="status">
                <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
                웹에서 찾는 중… (10~25초)
              </p>
            )
            : webCandidates.length === 0
              ? <p className="text-[12px] text-ink/55">웹에서 더 찾은 곳이 없어요.</p>
              : (
                <ul className="space-y-1.5">
                  <li className="text-[11px] text-ink/45">웹에서 찾은 곳 · 눌러서 미리보기</li>
                  {webCandidates.map(c => (
                    <li key={c.domain}>
                      <button type="button" onClick={() => onPreviewWeb(c.domain)} className="w-full rounded-[4px] border border-ink/10 bg-card px-3 py-2 text-left hover:border-ink/40">
                        <span className="font-serif text-[15px]">{c.name}</span>
                        <span className="ml-1.5 rounded-full border border-brass/60 px-1.5 text-[10px] text-brass">새 브랜드 · 웹</span>
                        {c.reason && <span className="mt-0.5 line-clamp-2 block text-[11.5px] text-ink/60">{c.reason}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
      </div>
    </div>
  )
}
