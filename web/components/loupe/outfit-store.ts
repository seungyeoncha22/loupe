'use client'
import { useCallback, useEffect, useState } from 'react'
import type { OutfitPayload } from '@/app/components/fashion/payload'

/**
 * 저장한 코디. 취향 지도처럼 대화와 분리해 브라우저(localStorage)에 둔다 — 새 대화를 시작해도 남는다.
 * 코디 한 벌을 그대로(제목·상품·메모) 저장해서, 예전 대화의 코디도 취향 보드에서 다시 펼쳐 볼 수 있다.
 */
export interface SavedOutfit {
  id: string
  savedAt: number
  outfit: OutfitPayload
}

const KEY = 'loupe:outfits:v1'

/** 같은 코디인지: 기준 상품 + 상품 코드 묶음 (순서 무관) */
export const outfitId = (o: OutfitPayload) => `${o.anchor_code ?? '-'}:${o.items.map(i => i.code).sort().join('.')}`

function read(): SavedOutfit[] {
  try {
    const raw = localStorage.getItem(KEY)
    const list = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list.filter(x => x && typeof x.id === 'string' && x.outfit?.items?.length) : []
  }
  catch {
    return []
  }
}
function write(list: SavedOutfit[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  }
  catch {}
}

export function useOutfitStore() {
  const [outfits, setOutfits] = useState<SavedOutfit[]>([])
  useEffect(() => setOutfits(read()), [])
  const toggle = useCallback((o: OutfitPayload) => {
    setOutfits((prev) => {
      const id = outfitId(o)
      const next = prev.some(x => x.id === id) ? prev.filter(x => x.id !== id) : [{ id, savedAt: Date.now(), outfit: o }, ...prev]
      write(next)
      return next
    })
  }, [])
  const remove = useCallback((id: string) => {
    setOutfits((prev) => {
      const next = prev.filter(x => x.id !== id)
      write(next)
      return next
    })
  }, [])
  return { outfits, toggle, remove }
}
