'use client'
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel'
import { tiltOf } from '@/components/loupe/felt'
import { ProductTile } from './product-card'
import { SaveBrandButton } from './save-brand'
import type { BrandCardData, BrandsPayload } from './payload'

// 브랜드 카드 = 노트 페이지(잉크 외곽선 + 둥근 모서리) 위에 순위 스티커와 대표 상품 캐러셀. shadcn Carousel은 동작만 쓰고 모양은 loupe로
function BrandCard({ brand, i }: { brand: BrandCardData, i: number }) {
  return (
    <article className="note relative p-4 pt-5">
      <span className="absolute -left-2 -top-3 grid h-10 w-10 place-items-center rounded-full border-[3px] border-white bg-pink-felt font-jua text-[18px] text-ink shadow-[0_3px_0_rgba(43,27,36,.2)]" style={{ rotate: tiltOf(i) }}>
        {brand.rank}
      </span>
      <div className="flex items-start justify-between gap-3 pl-5">
        <div className="min-w-0">
          <a href={brand.url} target="_blank" rel="noopener noreferrer" className="font-jua text-[22px] leading-tight hover:underline">{brand.ko}</a>
          <div className="font-gaegu text-[15px] font-bold text-ink-soft">{brand.en}</div>
        </div>
        <SaveBrandButton brand={brand} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {brand.tags.map((t, j) => <span key={t} className="rounded-full bg-sky-soft px-2.5 py-0.5 text-[13px]" style={{ rotate: tiltOf(j + 1) }}>{t}</span>)}
        <span className="ml-auto rounded-full bg-lime-soft px-2.5 py-0.5 font-jua text-[13px] tabular-nums text-lime-ink">
          {brand.score_label}
          {' '}
          {brand.score.toFixed(2)}
        </span>
      </div>
      <p className="mt-2 font-gaegu text-[16px] font-bold leading-snug text-ink-soft">{brand.detail}</p>
      {brand.products.length > 0 && (
        // 대표 상품 캐러셀: 손가락이나 트랙패드로 넘기고, 넓은 화면은 화살표도 쓴다
        <Carousel opts={{ align: 'start', dragFree: true }} className="mt-3 w-full">
          <CarouselContent className="-ml-3 py-1">
            {brand.products.map((p, j) => (
              <CarouselItem key={p.url} className="basis-[46%] pl-3 sm:basis-1/3">
                <ProductTile name={p.name} price={p.price} image={p.image} url={p.url} nameInLabel="never" className={j % 2 ? 'bg-sky-soft' : 'bg-pink-soft'} />
                <a href={p.url} target="_blank" rel="noopener noreferrer" className="mt-1.5 line-clamp-2 block text-[14px] leading-snug hover:underline">
                  {p.name}
                </a>
              </CarouselItem>
            ))}
          </CarouselContent>
          <CarouselPrevious className="left-1 top-[38%] hidden h-11 w-11 border-[3px] border-ink bg-white shadow-none sm:flex" />
          <CarouselNext className="right-1 top-[38%] hidden h-11 w-11 border-[3px] border-ink bg-white shadow-none sm:flex" />
        </Carousel>
      )}
    </article>
  )
}

export function BrandAnswer({ data }: { data: BrandsPayload }) {
  return (
    <div className="space-y-6">
      {data.groups.map(group => (
        <section key={group.title} className="space-y-5">
          <h2 className="sticker sticker--lemon rotate-[-2deg] font-jua text-[18px] font-normal">{group.title}</h2>
          {group.brands.map((b, i) => <BrandCard key={b.url} brand={b} i={i} />)}
        </section>
      ))}
    </div>
  )
}
