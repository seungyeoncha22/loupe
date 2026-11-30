'use client'
import { X } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect } from 'react'
import { OutfitAnswer } from '@/app/components/fashion/outfit-answer'
import { FeltHeart, tiltOf } from './felt'
import type { SavedOutfit } from './outfit-store'

/** 미니 콜라주: 기준(없으면 첫 상품)을 왼쪽에 크게, 나머지 두 장을 오른쪽에 작게 */
function MiniCollage({ saved }: { saved: SavedOutfit }) {
  const items = saved.outfit.items
  const main = items.find(i => i.anchor) ?? items[0]
  const rest = items.filter(i => i !== main).slice(0, 2)
  const photo = (src: string, cls: string) => (
    <div className={`overflow-hidden rounded-[4px] ${cls}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />}
    </div>
  )
  return (
    <div className="grid aspect-[4/3] grid-cols-[1.5fr_1fr] grid-rows-2 gap-1.5">
      {photo(main.image, 'row-span-2 bg-pink-soft')}
      {rest.map((r, k) => <div key={r.code} className="min-h-0">{photo(r.image, `h-full ${k ? 'bg-lime-soft' : 'bg-sky-soft'}`)}</div>)}
      {rest.length < 2 && <div className="rounded-[4px] bg-sheet" />}
    </div>
  )
}

/** 취향 보드 '코디' 탭: 저장한 코디를 미니 콜라주 카드로. 누르면 펼쳐서 다시 본다 */
export function OutfitBoard({ outfits, onOpen, className = '' }: { outfits: SavedOutfit[], onOpen: (id: string) => void, className?: string }) {
  if (!outfits.length) {
    return (
      <div className={`grid place-items-center text-center ${className}`}>
        <div className="flex flex-col items-center gap-3">
          <FeltHeart size={56} />
          <p className="max-w-[280px] font-gaegu text-[18px] font-bold leading-snug text-ink-soft">
            아직 저장한 코디가 없어요. 상품 카드에서 &lsquo;이걸로 코디 짜기&rsquo;를 누르고 마음에 드는 코디를 저장해 보세요.
          </p>
        </div>
      </div>
    )
  }
  return (
    <div className={`-mx-1 min-h-0 overflow-y-auto px-3 pb-6 pt-5 ${className}`}>
      <ul className="grid grid-cols-2 gap-x-5 gap-y-8 xl:grid-cols-3">
        {outfits.map((o, i) => (
          <li key={o.id}>
            <button type="button" onClick={() => onOpen(o.id)} style={{ rotate: tiltOf(i) }}
              className="polaroid block w-full !p-2 !pb-2.5 text-left outline-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[10px] focus-visible:outline-ink"
            >
              {i % 2 === 0 && <span aria-hidden className="tape tape--sky !h-5 !w-14" />}
              <MiniCollage saved={o} />
              <p className="mt-2 line-clamp-2 font-jua text-[15px] leading-snug">{o.outfit.title}</p>
              <p className="font-gaegu text-[14px] font-bold text-ink-soft">
                {o.outfit.items.length}칸
                {o.outfit.items.some(it => it.anchor) ? ` · 기준 ${o.outfit.items.find(it => it.anchor)!.slot}` : ''}
              </p>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** 저장한 코디를 펼쳐 보기 (보드 위에 뜨는 창) */
export function OutfitDialog({ saved, onClose }: { saved: SavedOutfit | null, onClose: () => void }) {
  const reduce = useReducedMotion()
  useEffect(() => {
    if (!saved)
      return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [saved, onClose])
  return (
    <AnimatePresence>
      {saved && (
        <motion.div className="fixed inset-0 z-50 overflow-y-auto bg-ink/40 px-4 py-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.2 }} onClick={onClose}
        >
          <motion.div role="dialog" aria-modal="true" aria-label={saved.outfit.title}
            className="bg-grid relative mx-auto w-full max-w-[560px] rounded-[26px] border-[3px] border-ink p-4 pt-6 sm:p-6"
            initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 8, opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.25, ease: [0.22, 1, 0.36, 1] }}
            onClick={e => e.stopPropagation()}
          >
            <button type="button" autoFocus onClick={onClose} aria-label="닫기" className="jelly jelly--white jelly--round jelly--sm absolute -right-2 -top-4 z-10">
              <X className="h-5 w-5" strokeWidth={2.75} strokeLinecap="round" />
            </button>
            <OutfitAnswer data={saved.outfit} saved annotate />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
