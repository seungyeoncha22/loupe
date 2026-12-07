'use client'
import { Heart, Shuffle, X } from 'lucide-react'
import { useState } from 'react'
import { BODY_LABEL, BodyBadge } from '@/components/loupe/body-type'
import { outfitId } from '@/components/loupe/outfit-store'
import { SeenArea, useTrack } from '@/components/loupe/track'
import { cn } from '@/lib/utils'
import { useFashion } from './context'
import { ItemActions, ProductTile } from './product-card'
import { type EditSlot, type OutfitItem, type OutfitPayload, editSlotOf, outfitAgainMessage, outfitEditMessage, outfitRemoveMessage } from './payload'

/**
 * "이것만 바꾸기" (v9): 원하는 걸 적으면 "신발 바꿔줘 [코디수정:신발 부츠]", 비워 두면 "신발 바꿔줘 [코디수정:신발]",
 * 빼기는 꼬리표 없이 "신발은 빼줘". 답은 바뀐 코디 전체가 새 코디로 온다.
 */
function PieceEdit({ slot }: { slot: EditSlot }) {
  const { send, isResponding } = useFashion()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} disabled={isResponding} aria-expanded={false}
        className="self-start text-[11.5px] text-ink/55 underline-offset-2 hover:text-ink hover:underline disabled:opacity-40"
      >
        이것만 바꾸기
      </button>
    )
  }
  const go = (message: string) => {
    send(message)
    setOpen(false)
    setText('')
  }
  return (
    <form className="space-y-2 rounded-[4px] border border-dashed border-ink/25 p-2" aria-label={`${slot} 바꾸기`}
      onSubmit={(e) => {
        e.preventDefault()
        go(outfitEditMessage(slot, text))
      }}
    >
      <div className="flex items-center gap-1.5">
        <input autoFocus value={text} onChange={e => setText(e.target.value)} aria-label={`${slot} 바꿀 것`} placeholder="예: 부츠"
          className="min-w-0 flex-1 rounded-full border border-ink/20 bg-paper px-3 py-1 text-[12.5px] outline-none focus:border-ink"
        />
        <button type="button" onClick={() => setOpen(false)} aria-label="바꾸기 닫기" className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-ink/45 hover:bg-ink/5 hover:text-ink">
          <X className="h-3.5 w-3.5" strokeWidth={1.75} />
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="submit" disabled={isResponding} className="rounded-full bg-ink px-3 py-1 text-[11.5px] text-paper hover:bg-ink/85 disabled:opacity-40">
          {text.trim() ? '이걸로 바꾸기' : '다른 걸로'}
        </button>
        <button type="button" disabled={isResponding} onClick={() => go(outfitRemoveMessage(slot))}
          className="rounded-full border border-ink/25 px-3 py-1 text-[11.5px] text-ink/75 hover:border-ink hover:text-ink disabled:opacity-40"
        >
          빼기
        </button>
      </div>
    </form>
  )
}

/** 코디 한 칸: 칸 이름 + 사진 + 브랜드·이름·가격·이유 + 좋아요·별로·보러가기 (상품 카드와 같은 동작) */
function Piece({ item, rate, anchor = false, position }: { item: OutfitItem, rate: boolean, anchor?: boolean, /** 코디 안에서 몇 번째 (1부터) */ position: number }) {
  // 기준 상품과 저장 코디(rate=false)에는 바꾸기를 달지 않는다. 원피스처럼 바꾸기 칸 목록에 없는 칸도
  const editSlot = !anchor && rate ? editSlotOf(item.slot) : null
  return (
    <article className={cn('flex flex-col overflow-hidden rounded-[4px] border bg-card', anchor ? 'border-brass' : 'border-ink/15')} data-fly-source>
      <div className="relative">
        <ProductTile name={item.name} price={item.price} image={item.image} url={item.url} code={item.code} position={position} nameInLabel="never" />
        <SeenArea k={item.code} fields={{ code: item.code, url: item.url, price: item.price, brand_domain: item.domain, position }} />
        <span className={cn('absolute left-2 top-2 rounded-full px-2 py-0.5 text-[11px]', anchor ? 'bg-brass text-paper' : 'bg-paper/85 text-ink/70')}>
          {anchor ? `기준 · ${item.slot}` : item.slot}
        </span>
        <BodyBadge body={item.body} className="pointer-events-none absolute right-2 top-2" />
      </div>
      <div className="flex flex-1 flex-col gap-1 border-t border-ink/10 p-3">
        <div className="truncate text-[10px] uppercase tracking-[0.18em] text-ink/50">{item.brand}</div>
        <h4 className="line-clamp-2 text-[13px] font-semibold leading-snug">{item.name}</h4>
        {item.reason && <p className="line-clamp-3 text-[12.5px] leading-relaxed text-ink/70">{item.reason}</p>}
        {item.body?.level === 'avoid' && item.body.reason && !item.reason?.includes(item.body.reason) && (
          <p className="text-[12px] leading-relaxed text-brass">{item.body.reason}</p>
        )}
        <div className="mt-auto space-y-2 pt-2">
          <ItemActions item={item} rate={rate} position={position} />
          {editSlot && <PieceEdit slot={editSlot} />}
        </div>
      </div>
    </article>
  )
}

/** 팁: **단어**는 굵게 */
function Tip({ tip }: { tip: string }) {
  return (
    <p className="border-l border-brass/70 pl-3 text-[13px] leading-relaxed text-ink/75">
      <span className="mr-1.5 font-serif italic text-brass">tip</span>
      {tip.split(/\*\*(.+?)\*\*/).map((part, k) => (k % 2 ? <b key={k} className="font-semibold text-ink">{part}</b> : part))}
    </p>
  )
}

/**
 * 코디 답변: 기준 상품(있으면)을 맨 위에 크게, 나머지 칸을 2열로. 팁·체형 메모, 코디 저장·다른 조합 보기.
 * saved: 취향 지도에서 다시 펼친 저장 코디 — 예전 대화일 수 있어 좋아요·별로와 '다른 조합 보기'는 숨긴다.
 */
export function OutfitAnswer({ data, saved = false }: { data: OutfitPayload, saved?: boolean }) {
  const { send, isResponding, savedOutfits, toggleOutfit } = useFashion()
  const { emit } = useTrack()
  const isSaved = savedOutfits.has(outfitId(data))
  const anchor = data.items.find(it => it.anchor)
  const others = data.items.filter(it => it !== anchor)
  const body = data.body
  const bodyText = !body ? '' : typeof body === 'string' ? body : body.reason || '체형을 반영해 골랐어요'
  const bodyType = body && typeof body !== 'string' ? BODY_LABEL[body.type as keyof typeof BODY_LABEL] ?? '' : ''

  return (
    <div className="space-y-4" data-outfit>
      <div className="space-y-1">
        <span className="text-[11px] uppercase tracking-[0.2em] text-ink/45">outfit</span>
        <h3 className="font-serif text-2xl leading-tight">{data.title}</h3>
      </div>
      {data.intro && !saved && <p className="text-[14px] leading-relaxed">{data.intro}</p>}

      {anchor && <div className="mx-auto max-w-[300px]"><Piece item={anchor} rate={!saved} anchor position={data.items.indexOf(anchor) + 1} /></div>}
      <div className="grid grid-cols-2 gap-3">
        {others.map(it => <Piece key={it.code} item={it} rate={!saved} position={data.items.indexOf(it) + 1} />)}
      </div>

      {data.tip && <Tip tip={data.tip} />}
      {bodyText && (
        <p className="text-[12.5px] text-ink/65">
          <span className="mr-1.5 text-brass">{bodyType ? `${bodyType} 체형` : '체형'}</span>
          {bodyText}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => {
          // 저장할 때만 기록 (저장 취소는 기록하지 않는다)
          if (!isSaved)
            emit('outfit_save', { code: data.anchor_code ?? data.items[0]?.code ?? null, url: (anchor ?? data.items[0])?.url })
          toggleOutfit(data)
        }} aria-pressed={isSaved}
          className={cn('inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-[12.5px] transition-colors', isSaved ? 'border-brass bg-brass text-paper hover:bg-brass/85' : 'border-ink/25 text-ink/75 hover:border-ink hover:text-ink')}
        >
          <Heart className="h-3.5 w-3.5" strokeWidth={1.75} fill={isSaved ? 'currentColor' : 'none'} />
          {isSaved ? '저장한 코디' : '코디 저장'}
        </button>
        {!saved && (
          <button type="button" disabled={isResponding} onClick={() => send(outfitAgainMessage(data.anchor_code))}
            className="inline-flex items-center gap-1.5 rounded-full border border-ink px-4 py-2 text-[12.5px] transition-colors hover:bg-ink hover:text-paper disabled:opacity-40"
          >
            <Shuffle className="h-3.5 w-3.5" strokeWidth={1.75} />
            다른 조합 보기
          </button>
        )}
      </div>
    </div>
  )
}
