'use client'
import { ArrowUp, ChevronDown, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import StreamdownMarkdown from '@/app/components/base/streamdown-markdown'
import { BrandAnswer } from '@/app/components/fashion/brand-answer'
import { ProductAnswer } from '@/app/components/fashion/product-answer'
import { NoMatchAnswer } from '@/app/components/fashion/no-match-answer'
import { OutfitAnswer } from '@/app/components/fashion/outfit-answer'
import { BODY_LABEL, BodyPicker, type BodyType } from './body-type'
import type { ParsedMessage } from './derive'
import { PhotoButton, PhotoJobView, PhotoUserMessage, usePhotoSearch } from './photo-search'
import { imageFrom } from './photo-store'
import { FailNote, failButton } from './fail-note'
import { TrackScope } from './track'

const SUGGESTIONS = ['빈티지한 아우터 추천해줘', '코이세이오랑 비슷한 브랜드', '페미닌한 브랜드 뭐 있어?']

function Pending() {
  return (
    <div className="flex items-center gap-1.5 py-2" role="status" aria-label="답변을 찾는 중">
      {[0, 1, 2].map(i => <span key={i} className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink/40" style={{ animationDelay: `${i * 160}ms` }} />)}
    </div>
  )
}

/** 답을 못 받았을 때 (오류 이벤트·HTTP 오류·60초 무응답) */
function FailedAnswer({ onRetry, disabled }: { onRetry: () => void, disabled: boolean }) {
  return (
    <FailNote text="지금 답을 가져오지 못했어요. 잠시 후 다시 보내 주세요.">
      <button type="button" onClick={onRetry} disabled={disabled} className={failButton}>
        <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
        다시 보내기
      </button>
    </FailNote>
  )
}

function Message({ m, onRetry, responding, afterPhoto }: { m: ParsedMessage, onRetry: (id: string) => void, responding: boolean, /** 바로 앞 질문이 사진으로 찾기 (상품 답의 기록 종류 = photo) */ afterPhoto: boolean }) {
  if (m.role === 'user') {
    if (m.photo)
      return <PhotoUserMessage text={m.text} photo={m.photo} />
    return (
      <div className="flex justify-end">
        <p className="max-w-[85%] rounded-[18px] rounded-br-[4px] bg-ink px-4 py-2.5 text-[14px] leading-relaxed text-paper">
          {m.text}
          {/* 코디 일부 바꾸기에 적은 말 (사진 다시 찾기의 바꾼 조건과 같은 모양) */}
          {m.outfitEdit?.words && <span className="mt-0.5 block text-[12.5px] text-paper/65">{m.outfitEdit.words}</span>}
        </p>
      </div>
    )
  }
  if (m.error)
    return <FailedAnswer onRetry={() => onRetry(m.id)} disabled={responding} />
  const p = m.payload
  // 기록 종류(kind): 상품 추천 rec · 사진으로 찾기 결과 photo · 코디 outfit · 브랜드 brand
  if (p?.type === 'products')
    return <TrackScope kind={afterPhoto ? 'photo' : 'rec'}><ProductAnswer data={p} /></TrackScope>
  if (p?.type === 'brands')
    return <TrackScope kind="brand"><BrandAnswer data={p} /></TrackScope>
  if (p?.type === 'outfit')
    return <TrackScope kind="outfit"><OutfitAnswer data={p} /></TrackScope>
  if (p?.type === 'no_match')
    return <TrackScope kind="brand"><NoMatchAnswer data={p} body={m.body} /></TrackScope>
  // 응답 중에는 데이터 블록이 오기 전 마크다운이 잠깐 보이지 않게 로딩만 표시
  if (m.pending || !m.body)
    return <Pending />
  return (
    <div className="max-w-[92%] text-[14px] leading-relaxed [&_p]:my-1">
      <StreamdownMarkdown content={m.body} />
    </div>
  )
}

/** 입력창 위 작은 칩: 지금 체형. 누르면 체형 고르기가 열린다 (취향 지도의 고르기와 같은 값) */
function BodyChip({ body, onBody }: { body: BodyType, onBody: (b: BodyType) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open)
      return
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  const label = body === 'none' ? '선택 안 함' : BODY_LABEL[body]
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(o => !o)}
        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11.5px] transition-colors ${body === 'none' ? 'border-dashed border-ink/25 text-ink/55' : 'border-ink/25 text-ink/75'} hover:border-ink hover:text-ink`}
      >
        <span className="text-ink/45">체형</span>
        {' · '}
        {label}
        <ChevronDown className="h-3 w-3" strokeWidth={1.75} />
      </button>
      {open && (
        <div role="dialog" aria-label="체형 고르기" className="absolute bottom-full left-0 z-30 mb-2 w-[min(320px,calc(100vw-40px))] rounded-[6px] border border-ink/15 bg-paper p-3 shadow-[0_20px_50px_-30px_hsl(var(--ink)/0.5)]">
          <BodyPicker body={body} onChange={(b) => {
            onBody(b)
            setOpen(false)
          }}
          />
        </div>
      )}
    </div>
  )
}

export function ChatPanel({ messages, responding, restoring, onSend, onRetry, body, onBody }: {
  messages: ParsedMessage[]
  responding: boolean
  restoring: boolean
  onSend: (text: string) => void
  /** 실패한 답변(id)의 질문을 다시 보낸다 */
  onRetry: (answerId: string) => void
  /** 지금 체형 (입력창 위 칩) */
  body: BodyType
  onBody: (b: BodyType) => void
}) {
  const [draft, setDraft] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const composing = useRef(false)
  // 사진으로 찾기: 파일 선택·끌어놓기·붙여넣기 → 분석 → "[사진:id]" 메시지
  const photo = usePhotoSearch(onSend)
  const photoBlocked = responding || photo.busy
  const [dragging, setDragging] = useState(false)
  const dragDepth = useRef(0)

  // 붙여넣기(Ctrl+V): 클립보드에 사진이 있을 때만 가로챈다 (글 붙여넣기는 그대로). 채팅 화면이 보일 때만
  const startRef = useRef(photo.start)
  startRef.current = photo.start
  const blockedRef = useRef(photoBlocked)
  blockedRef.current = photoBlocked
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (!rootRef.current?.offsetParent && rootRef.current?.getClientRects().length === 0)
        return
      const file = imageFrom(e.clipboardData?.items)
      if (!file || blockedRef.current)
        return
      e.preventDefault()
      startRef.current(file)
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  }, [])

  useEffect(() => {
    const el = listRef.current
    if (el)
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [messages.length, messages[messages.length - 1]?.pending, messages[messages.length - 1]?.error, photo.job?.status])

  const submit = () => {
    if (!draft.trim() || responding)
      return
    onSend(draft)
    setDraft('')
  }

  return (
    <div ref={rootRef} className="relative flex h-full min-h-0 flex-col"
      onDragEnter={(e) => {
        if (![...e.dataTransfer.types].includes('Files'))
          return
        dragDepth.current++
        setDragging(true)
      }}
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1)
        if (!dragDepth.current)
          setDragging(false)
      }}
      onDragOver={(e) => {
        if ([...e.dataTransfer.types].includes('Files'))
          e.preventDefault()
      }}
      onDrop={(e) => {
        e.preventDefault()
        dragDepth.current = 0
        setDragging(false)
        const file = imageFrom(e.dataTransfer.items) ?? imageFrom(e.dataTransfer.files)
        if (file && !photoBlocked)
          photo.start(file)
      }}
    >
      {dragging && (
        <div className="pointer-events-none absolute inset-2 z-20 grid place-items-center rounded-[6px] border border-dashed border-ink/50 bg-paper/90" aria-hidden>
          <span className="font-serif text-2xl italic">{photoBlocked ? '답변이 끝나면 놓아 주세요' : '여기에 사진을 놓으면 찾아 줄게요'}</span>
        </div>
      )}
      <div ref={listRef} className="min-h-0 flex-1 space-y-7 overflow-y-auto overscroll-contain px-5 pb-6 pt-6">
        {/* 첫 사진을 분석하는 동안에는 인사 대신 사진 미리보기가 보이게 */}
        {!restoring && messages.length === 0 && !photo.job && (
          <div className="flex h-full flex-col justify-end gap-5 pb-4">
            <p className="font-serif text-4xl leading-[1.05]">
              무엇을
              <br />
              <span className="italic">들여다볼까요?</span>
            </p>
            <p className="text-[13px] leading-relaxed text-ink/60">원하는 옷이나 좋아하는 스타일, 브랜드를 말해 주세요. 좋아요를 누를수록 취향 지도가 채워져요. 사진으로도 찾을 수 있어요.</p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map(s => (
                <button key={s} type="button" onClick={() => onSend(s)} className="rounded-full border border-ink/25 px-3.5 py-1.5 text-[12.5px] transition-colors hover:border-ink hover:bg-ink hover:text-paper">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => <Message key={m.id} m={m} onRetry={onRetry} responding={responding} afterPhoto={!!messages[i - 1]?.photo} />)}
        {photo.job && <PhotoJobView job={photo.job} onRetry={photo.retry} onPick={photo.start} retryDisabled={photoBlocked} />}
      </div>
      <form
        className="space-y-2 border-t border-ink/10 p-3"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <BodyChip body={body} onBody={onBody} />
        <div className="flex items-end gap-2 rounded-[22px] border border-ink/20 bg-card py-2 pl-2 pr-4 focus-within:border-ink">
          <PhotoButton onFile={photo.start} disabled={photoBlocked} />
          <textarea
            value={draft}
            rows={1}
            placeholder="예: 빈티지한 아우터 추천해줘"
            aria-label="메시지"
            onChange={e => setDraft(e.target.value)}
            onCompositionStart={() => { composing.current = true }}
            onCompositionEnd={() => { composing.current = false }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !composing.current) {
                e.preventDefault()
                submit()
              }
            }}
            className="max-h-32 min-h-[28px] min-w-0 flex-1 resize-none bg-transparent py-1 text-[14px] leading-relaxed outline-none placeholder:text-ink/35"
          />
          <button type="submit" aria-label="보내기" disabled={!draft.trim() || responding} className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink text-paper transition-opacity disabled:opacity-25">
            <ArrowUp className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </form>
    </div>
  )
}
