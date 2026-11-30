'use client'
import { Bookmark } from 'lucide-react'
import { domainOf } from '@/components/loupe/map-store'
import { type SaveableBrand, useFashion } from './context'

/** 브랜드 저장 버튼 (취향 지도의 브랜드 구역에 올라간다). 저장되면 레몬 젤리, 다시 누르면 저장 취소 */
export function SaveBrandButton({ brand, className = '' }: { brand: SaveableBrand, className?: string }) {
  const { savedBrands, toggleBrand } = useFashion()
  const saved = savedBrands.has(domainOf(brand.url))
  return (
    <button
      type="button"
      onClick={() => toggleBrand(brand)}
      aria-pressed={saved}
      aria-label={saved ? `${brand.ko} 저장 취소` : `${brand.ko} 저장`}
      className={`jelly jelly--sm shrink-0 !px-3.5 ${saved ? 'jelly--lemon' : 'jelly--white'} ${className}`}
    >
      <Bookmark className="h-4 w-4" strokeWidth={2.5} fill={saved ? 'currentColor' : 'none'} />
      {saved ? '저장됨' : '저장'}
    </button>
  )
}
