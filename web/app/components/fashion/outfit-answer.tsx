'use client'
import { Shuffle } from 'lucide-react'
import { BodyBadge, BODY_LABEL } from '@/components/loupe/body-type'
import { HeartIcon, tiltOf } from '@/components/loupe/felt'
import { RoughCircle, RoughHighlight } from '@/components/loupe/rough'
import { outfitId } from '@/components/loupe/outfit-store'
import { cn } from '@/lib/utils'
import { useFashion } from './context'
import { ItemActions, ProductTile } from './product-card'
import { type OutfitItem, type OutfitPayload, outfitAgainMessage } from './payload'

/** 칸 이름 스티커 색 (같은 줄에 같은 색이 이어지지 않게 칸마다 고정) */
const SLOT_TONE: Record<string, string> = {
  상의: 'bg-pink-soft', 하의: 'bg-sky-soft', 아우터: 'bg-lemon', 원피스: 'bg-pink-soft',
  신발: 'bg-lime-soft', 가방: 'bg-sky-soft', 액세서리: 'bg-lemon', 모자: 'bg-lime-soft',
}

/** 코디 한 조각 = 칸 이름 스티커를 단 기운 폴라로이드. 좋아요·별로·보러가기는 상품 카드와 같다 */
function Piece({ item, i, rate, className }: { item: OutfitItem, i: number, rate: boolean, className?: string }) {
  return (
    <article className={cn('polaroid flex flex-col !p-2 !pb-2.5', className)} style={{ rotate: tiltOf(i + 1) }} data-fly-source>
      <span className={cn('sticker absolute -left-2 -top-3 z-[3] !px-2.5 !py-0.5 text-[15px]', SLOT_TONE[item.slot])} style={{ rotate: i % 2 ? '4deg' : '-5deg' }}>
        {item.slot}
      </span>
      <div className="relative">
        <ProductTile name={item.name} image={item.image} url={item.url} nameInLabel="never" framed={false} />
        <BodyBadge body={item.body} className="pointer-events-none absolute bottom-1.5 left-1.5" />
      </div>
      <div className="flex flex-1 flex-col gap-0.5 px-0.5 pt-2">
        <div className="truncate font-gaegu text-[15px] font-bold leading-tight text-pink-deep">{item.brand}</div>
        <h4 className="line-clamp-2 text-[14px] leading-snug">{item.name}</h4>
        {item.price && <p className="font-jua text-[15px] leading-tight">{item.price}</p>}
        {item.reason && <p className="line-clamp-2 font-gaegu text-[15px] font-bold leading-snug text-ink-soft">{item.reason}</p>}
        <div className="mt-auto pt-2"><ItemActions item={item} rate={rate} /></div>
      </div>
    </article>
  )
}

/** 기준 상품: 크게, "기준" 스티커, 사진에 손그림 동그라미 */
function AnchorPiece({ item, rate, annotate }: { item: OutfitItem, rate: boolean, annotate: boolean }) {
  return (
    <article className="polaroid flex flex-col" style={{ rotate: '-1.5deg' }} data-fly-source>
      <span className="tape tape--dots" aria-hidden />
      <span className="sticker sticker--pink absolute -left-3 -top-4 z-[3] rotate-[-6deg] !px-3 text-[17px]">
        기준 · {item.slot}
      </span>
      <RoughCircle on={annotate} className="relative">
        <ProductTile name={item.name} image={item.image} url={item.url} nameInLabel="never" framed={false} />
        <BodyBadge body={item.body} className="pointer-events-none absolute bottom-1.5 left-1.5" />
      </RoughCircle>
      <div className="flex flex-col gap-1 px-0.5 pt-2.5">
        <div className="truncate font-gaegu text-[16px] font-bold leading-tight text-pink-deep">{item.brand}</div>
        <h4 className="line-clamp-2 text-[15px] leading-snug">{item.name}</h4>
        {item.price && <p className="font-jua text-[16px] leading-tight">{item.price}</p>}
        {item.reason && <p className="line-clamp-3 font-gaegu text-[16px] font-bold leading-snug text-ink-soft">{item.reason}</p>}
        <div className="pt-2"><ItemActions item={item} rate={rate} /></div>
      </div>
    </article>
  )
}

/** 손글씨 메모지. **단어** 첫 부분에 형광펜 (나머지 **는 굵게만) */
function TipNote({ tip, annotate, className = 'mx-auto w-[92%]' }: { tip: string, annotate: boolean, className?: string }) {
  const parts = tip.split(/\*\*(.+?)\*\*/)
  let marked = false
  return (
    // 메모지는 기울이지 않는다: 형광펜(rough-notation)이 회전한 상자에서는 글자와 어긋나게 그려진다. 대신 테이프와 그림자로 붙인 느낌을 낸다
    <div className={cn('relative rounded-[6px] bg-lemon/80 px-4 pb-3 pt-5 shadow-[4px_6px_0_-1px_rgba(90,30,60,.18)]', className)}>
      <span className="tape tape--pink" aria-hidden />
      <p className="font-gaegu text-[18px] font-bold leading-snug">
        <span className="mr-1.5 font-jua text-[15px] font-normal text-ink-soft">메모</span>
        {parts.map((part, k) => {
          if (k % 2 === 0)
            return part
          const first = !marked
          marked = true
          return first ? <RoughHighlight key={k} on={annotate} color="var(--pink-soft)">{part}</RoughHighlight> : <b key={k}>{part}</b>
        })}
      </p>
    </div>
  )
}

function BodyNote({ body }: { body: OutfitPayload['body'] }) {
  if (!body)
    return null
  // 체형 키만 왔으면(이유 없음) 반영했다는 것만 알린다 — 잘 맞는 아이템은 각 조각의 배지로 보인다
  const text = typeof body === 'string' ? body : body.reason || '체형을 반영해 골랐어요'
  const type = typeof body === 'string' ? '' : BODY_LABEL[body.type as keyof typeof BODY_LABEL] ?? ''
  return (
    <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-[14px] bg-lime-soft px-3 py-2 text-[15px] leading-snug text-lime-ink">
      <span className="font-jua">{type ? `${type} 체형` : '체형 메모'}</span>
      <span>{text}</span>
    </p>
  )
}

/**
 * 코디 답변: 스크랩북 한 페이지에 오려 붙인 플랫레이.
 * - 기준 상품이 있으면: 넓은 화면은 위 두 조각 · 가운데 큰 기준 · 아래 조각(어긋나게), 좁은 화면(360px)은 기준을 위에 크게 + 아래 2열
 * - 기준이 없으면: 2열을 어긋나게
 * annotate: 손그림 강조(기준 동그라미 + 메모 형광펜). 대화에서는 가장 최근 코디에만 켜서 한 화면 3개 이하로 둔다.
 * saved: 취향 보드에서 다시 펼친 저장 코디 — 예전 대화일 수 있어 좋아요·별로와 '다른 조합 보기'는 숨긴다.
 */
export function OutfitAnswer({ data, annotate = false, saved = false }: { data: OutfitPayload, annotate?: boolean, saved?: boolean }) {
  const { send, isResponding, savedOutfits, toggleOutfit } = useFashion()
  const isSaved = savedOutfits.has(outfitId(data))
  const anchor = data.items.find(it => it.anchor)
  const others = data.items.filter(it => it !== anchor)
  const top = anchor ? others.slice(0, 2) : []
  const bottom = anchor ? others.slice(2) : others
  // 조각 수가 홀수면 마지막 줄에 한 조각이 남는다 (실제 코디 6칸 = 기준 + 5). 메모가 있으면 그 옆 빈칸에 메모지를 붙이고,
  // 없으면 마지막 조각을 가운데 한 칸으로. 좁은 화면은 기준이 맨 위로 가서 위·아래 나누기와 상관없이 같은 문제가 생기므로 이렇게 푼다
  const odd = others.length % 2 === 1
  const memoInGrid = odd && !!data.tip
  const lone = (item: OutfitItem) => odd && !memoInGrid && item === others[others.length - 1]
  const piece = (item: OutfitItem, k: number) => (
    <Piece key={item.code} item={item} i={k} rate={!saved}
      className={cn(lone(item) ? 'col-span-2 mx-auto w-[calc(50%-8px)]' : k % 2 === 1 ? 'sm:mt-8' : '')}
    />
  )

  return (
    <div className="space-y-4" data-outfit>
      <h3 className="font-jua text-[24px] leading-tight">{data.title}</h3>
      {data.intro && !saved && <p className="bubble-bot max-w-[92%] text-[15px] leading-relaxed">{data.intro}</p>}

      <section className="note bg-lines relative px-3 pb-5 pt-8 sm:px-5" aria-label={`${data.title} 코디`}>
        <div className="grid grid-cols-2 gap-x-4 gap-y-7">
          {top.map((it, k) => piece(it, k))}
          {anchor && (
            <div className="order-first col-span-2 mx-auto w-[82%] max-w-[300px] sm:order-none sm:w-[64%]">
              <AnchorPiece item={anchor} rate={!saved} annotate={annotate} />
            </div>
          )}
          {bottom.map((it, k) => piece(it, k + top.length))}
          {memoInGrid && <div className="self-center"><TipNote tip={data.tip} annotate={annotate} className="w-full" /></div>}
        </div>
        {((data.tip && !memoInGrid) || data.body) && (
          <div className="mt-8 space-y-3">
            {data.tip && !memoInGrid && <TipNote tip={data.tip} annotate={annotate} />}
            <BodyNote body={data.body} />
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => toggleOutfit(data)} aria-pressed={isSaved}
          className={cn('jelly jelly--sm', isSaved ? '' : 'jelly--white !text-pink-deep')}
        >
          <HeartIcon filled={isSaved} className="h-5 w-5" />
          <span className={isSaved ? '' : 'text-ink'}>{isSaved ? '저장한 코디' : '코디 저장'}</span>
        </button>
        {!saved && (
          <button type="button" disabled={isResponding} onClick={() => send(outfitAgainMessage(data.anchor_code))} className="jelly jelly--sky jelly--sm">
            <Shuffle className="h-4 w-4" strokeWidth={2.75} strokeLinecap="round" />
            다른 조합 보기
          </button>
        )}
      </div>
    </div>
  )
}
