'use client'
import { X } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect } from 'react'
import { OutfitAnswer } from '@/app/components/fashion/outfit-answer'
import type { SavedOutfit } from './outfit-store'

/** 미니 콜라주: 기준(없으면 첫 상품)을 왼쪽에 크게, 나머지 두 장을 오른쪽에 작게 */
function MiniCollage({ saved }: { saved: SavedOutfit }) {
  const items = saved.outfit.items
  const main = items.find(i => i.anchor) ?? items[0]
  const rest = items.filter(i => i !== main).slice(0, 2)
  const photo = (src: string, cls: string) => (
    <div className={`overflow-hidden rounded-[4px] bg-ink/5 ${cls}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />}
    </div>
  )
  return (
    <div className="grid aspect-[4/3] grid-cols-[1.5fr_1fr] grid-rows-2 gap-1">
      {photo(main.image, 'row-span-2')}
      {rest.map(r => <div key={r.code} className="min-h-0">{photo(r.image, 'h-full')}</div>)}
      {rest.length < 2 && <div className="rounded-[4px] bg-ink/5" />}
    </div>
  )
}

/** 취향 지도 '코디' 탭: 저장한 코디를 미니 콜라주 카드로. 누르면 펼쳐서 다시 본다 */
export function OutfitBoard({ outfits, onOpen, className = '' }: { outfits: SavedOutfit[], onOpen: (id: string) => void, className?: string }) {
  if (!outfits.length) {
    return (
      <div className={`grid place-items-center text-center ${className}`}>
        <p className="max-w-[260px] text-[13px] leading-relaxed text-ink/55">
          아직 저장한 코디가 없어요. 상품 카드에서 &lsquo;이걸로 코디 짜기&rsquo;를 누르고 마음에 드는 코디를 저장해 보세요.
        </p>
      </div>
    )
  }
  return (
    <div className={`-mx-1 min-h-0 overflow-y-auto px-1 pb-4 ${className}`}>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3">
        {outfits.map(o => (
          <li key={o.id}>
            <button type="button" onClick={() => onOpen(o.id)} className="group block w-full text-left outline-none focus-visible:ring-1 focus-visible:ring-ink">
              <MiniCollage saved={o} />
              <p className="mt-2 line-clamp-2 text-[12.5px] leading-snug text-ink">{o.outfit.title}</p>
              <p className="mt-0.5 text-[11.5px] text-ink/50">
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

/** 저장한 코디를 펼쳐 보기 (지도 위에 뜨는 창) */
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
        <motion.div className="fixed inset-0 z-50 overflow-y-auto bg-ink/30 px-4 py-8 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.2 }} onClick={onClose}
        >
          <motion.div role="dialog" aria-modal="true" aria-label={saved.outfit.title}
            className="relative mx-auto w-full max-w-[520px] rounded-[6px] border border-ink/15 bg-paper p-5"
            initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 8, opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.25, ease: [0.22, 1, 0.36, 1] }}
            onClick={e => e.stopPropagation()}
          >
            <button type="button" autoFocus onClick={onClose} aria-label="닫기" className="absolute -right-3 -top-3 z-10 grid h-8 w-8 place-items-center rounded-full bg-ink text-paper">
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <OutfitAnswer data={saved.outfit} saved />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
