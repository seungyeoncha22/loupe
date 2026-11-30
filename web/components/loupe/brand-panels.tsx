'use client'
import { Ban, Check, Clock, ExternalLink, Instagram, Loader2, Pickaxe, Plus, Send, X } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import { ProductTile } from '@/app/components/fashion/product-card'
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel'
import type { BrandInfo } from './brands-data'
import { type RequestInfo, requestLabel } from './use-brand-requests'

/** 지도 위 브랜드 패널 틀. 데스크톱은 지도 오른쪽 위, 모바일은 지도 시트 아래쪽 */
function PanelShell({ label, children }: { label: string, children: ReactNode }) {
  const reduce = useReducedMotion()
  return (
    <motion.aside
      aria-label={label}
      className="note absolute inset-x-0 bottom-0 z-20 max-h-[72%] overflow-y-auto p-4 lg:inset-x-auto lg:bottom-auto lg:right-0 lg:top-0 lg:max-h-full lg:w-[340px]"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: reduce ? 0 : 0.25, ease: [0.22, 1, 0.36, 1] }}
      onClick={e => e.stopPropagation()}
    >
      {children}
    </motion.aside>
  )
}

function Head({ ko, en, url, external, note, onClose }: { ko: string, en: string, url: string, external?: boolean, note?: ReactNode, onClose: () => void }) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <a href={url} target="_blank" rel="noopener noreferrer" className="font-jua text-[24px] leading-tight hover:underline">{ko}</a>
            {external && <span className="sticker sticker--lemon rotate-[3deg] !px-2 !py-0 text-[14px]">미수록</span>}
          </div>
          {en && en.toLowerCase() !== ko.toLowerCase() && <div className="font-gaegu text-[15px] font-bold text-ink-soft">{en}</div>}
        </div>
        <button type="button" onClick={onClose} aria-label="패널 닫기" className="jelly jelly--white jelly--round jelly--sm -mr-1 -mt-1 shrink-0">
          <X className="h-5 w-5" strokeWidth={2.75} strokeLinecap="round" />
        </button>
      </div>
      {note && <div className="mt-1.5 font-gaegu text-[16px] font-bold text-pink-deep">{note}</div>}
    </>
  )
}

function Products({ info }: { info?: BrandInfo }) {
  const products = info?.products ?? []
  if (!products.length)
    return null
  return (
    <Carousel opts={{ align: 'start', dragFree: true }} className="mt-3 w-full">
      <CarouselContent className="-ml-3 py-1">
        {products.map(p => (
          <CarouselItem key={p.url} className="basis-[40%] pl-3 lg:basis-[46%]">
            <ProductTile name={p.name} price={p.price != null ? `${p.price.toLocaleString('ko-KR')}원` : ''} image={p.image} url={p.url} nameInLabel="never" />
            <a href={p.url} target="_blank" rel="noopener noreferrer" className="mt-1.5 line-clamp-2 block text-[14px] leading-snug hover:underline">{p.name}</a>
          </CarouselItem>
        ))}
      </CarouselContent>
      <CarouselPrevious className="left-1 top-[38%] hidden h-11 w-11 border-[3px] border-ink bg-white shadow-none sm:flex" />
      <CarouselNext className="right-1 top-[38%] hidden h-11 w-11 border-[3px] border-ink bg-white shadow-none sm:flex" />
    </Carousel>
  )
}

/** 미수록 브랜드: 자사몰·인스타 링크 */
function Links({ url, instagram }: { url: string, instagram?: string }) {
  const host = url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
  return (
    <div className="mt-3 space-y-1 text-[15px]">
      <a href={url} target="_blank" rel="noopener noreferrer" className="flex min-h-[44px] items-center gap-2 hover:underline">
        <ExternalLink className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
        자사몰
        {' '}
        <span className="truncate text-ink-soft">{host}</span>
      </a>
      {instagram && (
        <a href={instagram} target="_blank" rel="noopener noreferrer" className="flex min-h-[44px] items-center gap-2 hover:underline">
          <Instagram className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
          인스타그램
          {' '}
          <span className="truncate text-ink-soft">
            @
            {instagram.replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/$/, '')}
          </span>
        </a>
      )}
    </div>
  )
}

/**
 * 미수록 브랜드 "추가 요청"과 그 뒤 상태: 확인 중 → 추가 예정 → 추가됨 / 추가 불가(이유).
 * 요청하면 insta-crawler가 수집 가능 여부를 확인하고, 통과하면 매일 새벽 수집 뒤 자동으로 추가된다.
 */
function RequestStatus({ info, onRequest }: { info?: RequestInfo, onRequest: () => void }) {
  if (!info || info.status === 'error') {
    return (
      <button
        type="button"
        onClick={onRequest}
        className="jelly jelly--lemon jelly--sm"
      >
        <Send className="h-4 w-4" strokeWidth={2.5} />
        {info?.status === 'error' ? '다시 요청' : '추가 요청'}
      </button>
    )
  }
  const s = info.status
  const tone = s === 'added' ? 'bg-lime-soft text-lime-ink' : s === 'rejected' || s === 'gave_up' ? 'bg-white text-ink-soft' : 'bg-lemon text-ink'
  const Icon = s === 'added' ? Check : s === 'rejected' || s === 'gave_up' ? Ban : s === 'queued' || s === 'adding' || s === 'failed' ? Clock : Loader2
  return (
    <span className="inline-flex items-center gap-1.5" role="status">
      <span className={`inline-flex items-center gap-1.5 rounded-full border-[3px] border-white px-3 py-1.5 font-jua text-[14px] shadow-[0_3px_0_rgba(43,27,36,.15)] ${tone}`}>
        <Icon className={`h-4 w-4 ${Icon === Loader2 ? 'animate-spin' : ''}`} strokeWidth={2.5} />
        {requestLabel(s)}
      </span>
    </span>
  )
}

/** 상태 아래 한 줄 설명 (추가 예정·불가 이유) */
function RequestNote({ info }: { info?: RequestInfo }) {
  if (!info)
    return null
  const text = info.status === 'checking' || info.status === 'sending'
    ? '자사몰에서 상품을 읽을 수 있는지 확인하고 있어요.'
    : info.status === 'queued' || info.status === 'adding'
      ? '매일 새벽 수집이 끝나면 자동으로 추가돼요.'
      : info.status === 'failed'
        ? `추가하다 멈춰서 다음 밤에 한 번 더 시도해요. (${info.reason})`
        : info.status === 'added'
          ? '추가됐어요. 지도에서 일반 브랜드로 바뀌어요.'
          : info.status === 'rejected' || info.status === 'gave_up'
            ? info.reason
            : ''
  return text ? <p className="mt-2 font-gaegu text-[16px] font-bold leading-snug text-ink-soft">{text}</p> : null
}

function Why({ reason, mood }: { reason?: string, mood?: string[] }) {
  if (!reason && !mood?.length)
    return null
  return (
    <div className="mt-3 space-y-2 rounded-[14px] bg-pink-soft/60 p-3">
      {mood && mood.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-gaegu text-[15px] font-bold text-ink-soft">공통 무드</span>
          {mood.map(m => <span key={m} className="rounded-full border-2 border-white bg-white px-2.5 py-0.5 text-[13px]">{m}</span>)}
        </div>
      )}
      {reason && <p className="font-gaegu text-[16px] font-bold leading-snug">{reason}</p>}
    </div>
  )
}

/** 지도에서 저장한 브랜드를 눌렀을 때: 대표 상품 캐러셀(미수록이면 자사몰·인스타) + 비슷한 브랜드 더 파보기 + 저장 취소 */
export function BrandPanel({ brand, info, external, fromKo, request, onRequest, onDig, digging, onUnsave, onClose }: {
  brand: { ko: string, en: string, url: string, tags: string[], instagram?: string }
  info?: BrandInfo
  external: boolean
  fromKo?: string
  request?: RequestInfo
  onRequest: () => void
  onDig: () => void
  digging: boolean
  onUnsave: () => void
  onClose: () => void
}) {
  return (
    <PanelShell label={`${brand.ko} 브랜드`}>
      <Head ko={brand.ko} en={brand.en} url={brand.url} external={external} note={fromKo && `${fromKo}에서 디깅해 찾은 브랜드`} onClose={onClose} />
      {brand.tags.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{brand.tags.map(t => <span key={t} className="rounded-full bg-sky-soft px-2.5 py-0.5 text-[13px]">{t}</span>)}</div>}
      {external ? <Links url={brand.url} instagram={brand.instagram} /> : <Products info={info} />}
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={onDig}
          disabled={digging}
          className="jelly jelly--sky jelly--sm"
        >
          <Pickaxe className="h-4 w-4" strokeWidth={2.5} />
          {digging ? '파 보는 중…' : '비슷한 브랜드 더 파보기'}
        </button>
        {external && <RequestStatus info={request} onRequest={onRequest} />}
        <button type="button" onClick={onUnsave} className="min-h-[44px] rounded-full px-3 text-[15px] text-ink-soft hover:text-ink hover:underline">저장 취소</button>
      </div>
      {external && <RequestNote info={request} />}
    </PanelShell>
  )
}

/**
 * 디깅 후보(점선 동그라미)를 눌렀을 때 미리보기. "지도에 추가"를 눌러야 저장되고, "괜찮아요"·닫기·지도 빈 곳을 누르면 후보가 사라진다.
 * 수집 브랜드는 대표 상품 캐러셀, 미수록 브랜드는 자사몰·인스타 링크와 "추가 요청".
 */
export function CandidatePanel({ ko, en, url, instagram, external, fromKo, info, reason, mood, request, onRequest, onAdd, onDismiss }: {
  ko: string
  en: string
  url: string
  instagram?: string
  external: boolean
  fromKo: string
  info?: BrandInfo
  reason?: string
  mood?: string[]
  request?: RequestInfo
  onRequest: () => void
  onAdd: () => void
  onDismiss: () => void
}) {
  return (
    <PanelShell label={`디깅 후보 ${ko}`}>
      <Head ko={ko} en={en} url={url} external={external} note={`${fromKo}에서 파 본 후보${external ? ' · 웹 검색' : ''}`} onClose={onDismiss} />
      <Why reason={reason} mood={mood} />
      {external ? <Links url={url} instagram={instagram} /> : <Products info={info} />}
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button type="button" onClick={onAdd} className="jelly jelly--sky jelly--sm">
          <Plus className="h-4 w-4" strokeWidth={3} strokeLinecap="round" />
          지도에 추가
        </button>
        {external && <RequestStatus info={request} onRequest={onRequest} />}
        <button type="button" onClick={onDismiss} className="min-h-[44px] rounded-full px-3 text-[15px] text-ink-soft hover:text-ink hover:underline">괜찮아요</button>
      </div>
      {external && <RequestNote info={request} />}
    </PanelShell>
  )
}
