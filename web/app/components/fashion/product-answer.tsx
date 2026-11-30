'use client'
import { ArrowRight } from 'lucide-react'
import { tiltOf } from '@/components/loupe/felt'
import { ProductCard, ProductTile, RatingButtons } from './product-card'
import { useFashion } from './context'
import { SaveBrandButton } from './save-brand'
import { NEXT_MESSAGE, type ProductsPayload } from './payload'

export function ProductAnswer({ data }: { data: ProductsPayload }) {
  const { send, isResponding } = useFashion()
  return (
    <div className="space-y-6">
      {data.notice.length > 0 && (
        <div className="sticker sticker--lemon block space-y-1 rounded-[14px] px-4 py-2.5 font-body font-normal">
          {data.notice.map(text => <p key={text} className="text-[15px] leading-relaxed">{text}</p>)}
        </div>
      )}
      {data.intro && <p className="bubble-bot max-w-[92%] text-[15px] leading-relaxed">{data.intro}</p>}

      {data.items.length > 0 && (
        <div className="grid grid-cols-2 gap-x-4 gap-y-7 px-1 pt-3">
          {data.items.map((item, i) => <ProductCard key={item.code} item={item} tilt={i} />)}
        </div>
      )}

      {data.explore && (
        <section className="note relative mt-8 p-4 pt-6" data-fly-source>
          <span className="sticker sticker--lemon absolute -top-4 left-4 rotate-[-3deg] text-[16px]">이런 스타일은 어때요?</span>
          <span className="tape tape--dots" style={{ left: 'auto', right: 24, transform: 'rotate(4deg)' }} aria-hidden />
          <div className="flex gap-4">
            <ProductTile name={data.explore.name} price={data.explore.price} image={data.explore.image} url={data.explore.url} n={data.explore.n} nameInLabel="never" className="w-[38%] max-w-[140px] shrink-0 self-start" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="w-fit rounded-full bg-sky-soft px-2.5 py-0.5 font-jua text-[14px]">{data.explore.style || data.explore.tag}</span>
              <div className="font-gaegu text-[16px] font-bold text-pink-deep">{data.explore.brand}</div>
              <div className="line-clamp-2 text-[15px] leading-snug">{data.explore.name}</div>
              <p className="font-gaegu text-[16px] font-bold leading-snug text-ink-soft">{data.explore.why}</p>
              <div className="mt-auto pt-2"><RatingButtons n={data.explore.n} code={data.explore.code} withLabel /></div>
            </div>
          </div>
        </section>
      )}

      {data.more_brands.length > 0 && (
        <section>
          <h4 className="mb-3 font-jua text-[17px]">이 스타일 브랜드 더 보기</h4>
          <ul className="space-y-3">
            {data.more_brands.map((b, i) => (
              <li key={b.url} className="flex items-center gap-3 rounded-[18px] border-[3px] border-white bg-white p-2.5 shadow-[0_4px_0_rgba(43,27,36,.12)]" style={{ rotate: i % 2 ? '0.6deg' : '-0.6deg' }}>
                {b.product?.image && (
                  <a href={b.product.url} target="_blank" rel="noopener noreferrer" className="shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={b.product.image} alt={b.product.name} loading="lazy" className="h-14 w-14 rounded-full border-[3px] border-white bg-pink-soft object-cover shadow-[0_0_0_2px_var(--ink)]" />
                  </a>
                )}
                <div className="min-w-0 flex-1">
                  <a href={b.url} target="_blank" rel="noopener noreferrer" className="font-jua text-[18px] leading-none hover:underline">{b.ko}</a>
                  <span className="ml-2 font-gaegu text-[14px] font-bold text-ink-soft">{b.en}</span>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {b.tags.slice(0, 3).map((t, j) => <span key={t} className="rounded-full bg-pink-soft px-2 py-px text-[13px]" style={{ rotate: tiltOf(j + i) }}>{t}</span>)}
                  </div>
                </div>
                <SaveBrandButton brand={b} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.next && (
        <button type="button" disabled={isResponding} onClick={() => send(NEXT_MESSAGE)} className="jelly jelly--sky">
          다음 추천 보기
          <ArrowRight className="h-4 w-4" strokeWidth={3} strokeLinecap="round" />
        </button>
      )}
    </div>
  )
}
