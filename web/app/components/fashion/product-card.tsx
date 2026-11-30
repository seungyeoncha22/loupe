'use client'
import { ArrowUpRight, ThumbsDown } from 'lucide-react'
import { BodyBadge } from '@/components/loupe/body-type'
import { HeartIcon, tiltOf } from '@/components/loupe/felt'
import { cn } from '@/lib/utils'
import { useFashion } from './context'
import { type ProductCardData, outfitMessage } from './payload'

/** 쇼핑몰 사진마다 바탕색이 달라서, 사진 뒤에 분홍·하늘 바탕을 번갈아 깔아 테두리가 사진을 감싸게 한다 */
const photoBg = (seed = 0) => (seed % 2 ? 'bg-sky-soft' : 'bg-pink-soft')

/**
 * 상품 사진 타일 (정사각형, object-cover). 번호는 레몬 동그라미 스티커, 가격은 사진 아래쪽 레몬 라벨.
 * 브랜드 카드 캐러셀·브랜드 패널처럼 폴라로이드 없이 사진만 쓰는 곳에서는 흰 테두리 + 잉크 외곽선을 직접 두른다.
 */
export function ProductTile({ name, price, image, url, n, className, nameInLabel = 'always', framed = true }: {
  name: string
  price?: string
  image: string
  url: string
  n?: number
  className?: string
  /** 라벨에 상품명을 넣을지: 좁은 타일은 이름이 잘리므로 가격만 두고 이름은 타일 아래에 따로 쓴다 */
  nameInLabel?: 'always' | 'never'
  /** 폴라로이드 안에 들어갈 때는 false (테두리는 폴라로이드가 두른다) */
  framed?: boolean
}) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'group/tile relative block aspect-square w-full overflow-hidden rounded-[4px] outline-none focus-visible:ring-[3px] focus-visible:ring-ink',
        photoBg(n ?? name.length),
        framed && 'rounded-[10px] border-[3px] border-white shadow-[0_0_0_2px_var(--ink)]',
        className,
      )}
    >
      {image
        ? (
          // 여러 쇼핑몰 CDN 이미지라 next/image 도메인 설정 대신 img
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt={name} loading="lazy" className="h-full w-full object-cover transition duration-500 ease-out group-hover/tile:scale-[1.04]" />
        )
        : <div className="grid h-full place-items-center font-gaegu text-[15px] font-bold text-ink-soft">사진 없음</div>}
      {n !== undefined && (
        <span className="absolute left-1.5 top-1.5 grid h-8 min-w-8 place-items-center rounded-full border-[3px] border-white bg-lemon px-1.5 font-jua text-[15px] leading-none text-ink shadow-[0_2px_0_rgba(43,27,36,.2)]">{n}</span>
      )}
      {(price || nameInLabel === 'always') && (
        <div className="absolute bottom-1.5 left-1.5 right-1.5 flex">
          <div className="flex max-w-full items-center gap-1.5 rounded-full border-2 border-white bg-white/95 py-0.5 pl-2.5 pr-0.5 font-jua text-[13px] text-ink">
            {nameInLabel === 'always' && <h3 className="line-clamp-1 grow leading-tight">{name}</h3>}
            {price && <p className="flex-none whitespace-nowrap rounded-full bg-lemon px-2 py-0.5">{price}</p>}
          </div>
        </div>
      )}
    </a>
  )
}

/** 좋아요(동그란 젤리 하트)·별로. 이미 눌린 버튼을 다시 누르면 평가 취소 (지도에서도 빠진다) */
export function RatingButtons({ n, code, withLabel }: { n: number, code: string, withLabel?: boolean }) {
  const { ratings, rate, isResponding } = useFashion()
  const current = ratings[code] || 0
  const liked = current === 1
  const disliked = current === -1
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        aria-label={liked ? `${n}번 좋아요 취소` : `${n}번 좋아요`}
        aria-pressed={liked}
        disabled={isResponding}
        onClick={e => rate(n, code, liked ? 0 : 1, e.currentTarget)}
        className={cn('jelly jelly--sm', withLabel ? '' : 'jelly--round', liked ? '' : 'jelly--white !text-pink-deep')}
      >
        <HeartIcon filled={liked} className="h-5 w-5" />
        {withLabel && '좋아요'}
      </button>
      <button
        type="button"
        aria-label={disliked ? `${n}번 별로 취소` : `${n}번 별로`}
        aria-pressed={disliked}
        disabled={isResponding}
        onClick={e => rate(n, code, disliked ? 0 : -1, e.currentTarget)}
        className={cn('jelly jelly--sm', withLabel ? '' : 'jelly--round', disliked ? 'jelly--soft' : 'jelly--white')}
      >
        <ThumbsDown className="h-[18px] w-[18px]" strokeWidth={2.5} strokeLinecap="round" />
        {withLabel && '별로'}
      </button>
    </div>
  )
}

/** 좋아요·별로 + 보러가기. 카드와 코디 조각이 같이 쓴다. rate=false면 보러가기만 (예전 대화의 저장 코디) */
export function ItemActions({ item, rate = true }: { item: Pick<ProductCardData, 'n' | 'code' | 'name' | 'url'>, rate?: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-1.5">
      {rate && <RatingButtons n={item.n} code={item.code} />}
      <a href={item.url} target="_blank" rel="noopener noreferrer" aria-label={`${item.name} 상품 보러가기`} className="jelly jelly--lemon jelly--round jelly--sm">
        <ArrowUpRight className="h-5 w-5" strokeWidth={2.75} strokeLinecap="round" />
      </a>
    </div>
  )
}

/** "이걸로 코디 짜기": 이 상품을 기준으로 코디를 짜 달라고 보낸다 */
export function OutfitButton({ code }: { code: string }) {
  const { send, isResponding } = useFashion()
  return (
    <button type="button" onClick={() => send(outfitMessage(code))} disabled={isResponding} className="jelly jelly--sky jelly--sm w-full !px-3">
      이걸로 코디 짜기
    </button>
  )
}

/** 상품 카드 = 폴라로이드 스티커: 테이프 → 사진 → 브랜드(손글씨) → 상품명 → 가격 → 추천 이유(손글씨) → 버튼 줄 */
export function ProductCard({ item, className, tilt = 0, outfit = true }: { item: ProductCardData, className?: string, tilt?: number, /** '이걸로 코디 짜기' 버튼 (워크플로가 모르는 예전 상품이면 false) */ outfit?: boolean }) {
  return (
    // data-fly-source: 좋아요를 누르면 이 안의 사진이 취향 보드로 날아간다
    <article className={cn('polaroid flex flex-col', className)} style={{ rotate: tiltOf(tilt) }} data-fly-source>
      <span aria-hidden className={cn('tape', tilt % 3 === 1 ? 'tape--sky' : tilt % 3 === 2 ? 'tape--dots' : '')} />
      <div className="relative">
        <ProductTile name={item.name} image={item.image} url={item.url} n={item.n} nameInLabel="never" framed={false} />
        <BodyBadge body={item.body} className="pointer-events-none absolute bottom-1.5 left-1.5" />
      </div>
      <div className="flex flex-1 flex-col gap-1 px-0.5 pt-2.5">
        <div className="truncate font-gaegu text-[16px] font-bold leading-tight text-pink-deep">{item.brand}</div>
        <h3 className="line-clamp-2 text-[15px] leading-snug">{item.name}</h3>
        {item.price && <p className="font-jua text-[16px] leading-tight">{item.price}</p>}
        {item.reason && <p className="mt-0.5 line-clamp-4 font-gaegu text-[16px] font-bold leading-snug text-ink-soft">{item.reason}</p>}
        {/* '피하면 좋음'은 배지 없이 이유 문장으로만 (추천 이유에 이미 들어 있으면 반복하지 않는다) */}
        {item.body?.level === 'avoid' && item.body.reason && !item.reason?.includes(item.body.reason) && (
          <p className="font-gaegu text-[15px] font-bold leading-snug text-ink-soft">{item.body.reason}</p>
        )}
        <div className="mt-auto space-y-2.5 pt-2">
          <ItemActions item={item} />
          {outfit && <OutfitButton code={item.code} />}
        </div>
      </div>
    </article>
  )
}
