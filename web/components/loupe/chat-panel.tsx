'use client'
import { ArrowUp, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import StreamdownMarkdown from '@/app/components/base/streamdown-markdown'
import { BrandAnswer } from '@/app/components/fashion/brand-answer'
import { ProductAnswer } from '@/app/components/fashion/product-answer'
import { NoMatchAnswer } from '@/app/components/fashion/no-match-answer'
import { OutfitAnswer } from '@/app/components/fashion/outfit-answer'
import type { ParsedMessage } from './derive'
import { FeltLoupe, tiltOf } from './felt'
import { PhotoButton, PhotoJobView, PhotoUserMessage, usePhotoSearch } from './photo-search'
import { imageFrom } from './photo-store'

const SUGGESTIONS = ['빈티지한 아우터 추천해줘', '코이세이오랑 비슷한 브랜드', '페미닌한 브랜드 뭐 있어?']

function Pending() {
  return (
    <div className="bubble-bot inline-flex items-center gap-1.5" role="status" aria-label="답변을 찾는 중">
      {[0, 1, 2].map(i => <span key={i} className="h-2.5 w-2.5 rounded-full bg-pink [animation:hop_1s_ease-in-out_infinite]" style={{ animationDelay: `${i * 160}ms` }} />)}
    </div>
  )
}

/** 답을 못 받았을 때 (오류·시간 초과). 원래 오류는 콘솔에만 남기고, 화면엔 짧은 안내와 다시 보내기 */
function FailedAnswer({ onRetry, disabled }: { onRetry: () => void, disabled: boolean }) {
  return (
    <div className="bubble-bot max-w-[92%] space-y-3 text-[15px] leading-relaxed" role="alert">
      <p>지금 답을 가져오지 못했어요. 잠시 후 다시 보내 주세요.</p>
      <button type="button" onClick={onRetry} disabled={disabled} className="jelly jelly--sky jelly--sm">
        <RotateCcw className="h-4 w-4" strokeWidth={2.75} strokeLinecap="round" />
        다시 보내기
      </button>
    </div>
  )
}

function Message({ m, onRetry, responding, annotate }: { m: ParsedMessage, onRetry: (id: string) => void, responding: boolean, /** 손그림 강조를 켤 메시지 (가장 최근 코디) */ annotate: boolean }) {
  if (m.role === 'user') {
    if (m.photo)
      return <PhotoUserMessage text={m.text} photo={m.photo} />
    return (
      <div className="flex justify-end">
        <p className="bubble-me max-w-[85%] text-[15px] leading-relaxed">{m.text}</p>
      </div>
    )
  }
  if (m.error)
    return <FailedAnswer onRetry={() => onRetry(m.id)} disabled={responding} />
  const p = m.payload
  if (p?.type === 'products')
    return <ProductAnswer data={p} />
  if (p?.type === 'brands')
    return <BrandAnswer data={p} />
  if (p?.type === 'outfit')
    return <OutfitAnswer data={p} annotate={annotate} />
  if (p?.type === 'no_match')
    return <NoMatchAnswer data={p} body={m.body} />
  // 응답 중에는 데이터 블록이 오기 전 마크다운이 잠깐 보이지 않게 로딩만 표시
  if (m.pending || !m.body)
    return <Pending />
  return (
    <div className="bubble-bot max-w-[92%] text-[15px] leading-relaxed [&_p]:my-1">
      <StreamdownMarkdown content={m.body} />
    </div>
  )
}

export function ChatPanel({ messages, responding, restoring, onSend, onRetry }: {
  messages: ParsedMessage[]
  responding: boolean
  restoring: boolean
  onSend: (text: string) => void
  /** 실패한 답변(id)의 질문을 다시 보낸다 */
  onRetry: (answerId: string) => void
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

  // 손그림 강조는 한 화면 3개 이하라 가장 최근 코디 하나에만 (기준 동그라미 + 메모 형광펜 = 2개)
  const latestOutfit = [...messages].reverse().find(m => m.payload?.type === 'outfit')?.id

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
        <div className="pointer-events-none absolute inset-2 z-20 grid place-items-center rounded-[26px] border-[3px] border-dashed border-ink bg-sky-soft/85" aria-hidden>
          <span className="sticker sticker--lemon rotate-[-3deg] text-[18px]">{photoBlocked ? '답변이 끝나면 놓아 주세요' : '여기에 사진을 놓으면 찾아 줄게요'}</span>
        </div>
      )}
      <div ref={listRef} className="min-h-0 flex-1 space-y-7 overflow-y-auto overscroll-contain [scrollbar-gutter:stable] px-4 pb-6 pt-6 sm:px-5">
        {/* 첫 사진을 분석하는 동안에는 인사 대신 사진 미리보기가 보이게 */}
        {!restoring && messages.length === 0 && !photo.job && (
          <div className="flex h-full flex-col justify-end gap-5 pb-4">
            <FeltLoupe size={64} className="rotate-[-6deg]" />
            <p className="font-jua text-[32px] leading-[1.15]">
              무엇을
              <br />
              디깅해 볼까요?
            </p>
            <p className="font-gaegu text-[18px] font-bold leading-relaxed text-ink-soft">원하는 옷이나 좋아하는 스타일, 브랜드를 말해 주세요. 좋아요를 누를수록 취향 보드가 채워져요.</p>
            <div className="flex flex-wrap gap-3">
              {SUGGESTIONS.map((s, i) => (
                <button key={s} type="button" onClick={() => onSend(s)} style={{ rotate: tiltOf(i + 1) }}
                  className="sticker min-h-[44px] text-[16px] transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-ink"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map(m => <Message key={m.id} m={m} onRetry={onRetry} responding={responding} annotate={m.id === latestOutfit} />)}
        {photo.job && <PhotoJobView job={photo.job} onRetry={photo.retry} onPick={photo.start} retryDisabled={photoBlocked} />}
      </div>
      {/* 입력창은 기울이지 않는다 */}
      <form
        className="border-t-[3px] border-ink bg-sheet p-3"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <div className="flex items-end gap-2">
          <PhotoButton onFile={photo.start} disabled={photoBlocked} />
          <div className="flex min-w-0 flex-1 items-end gap-2 rounded-[26px] border-[3px] border-ink bg-white py-1.5 pl-4 pr-1.5 focus-within:shadow-[0_0_0_3px_var(--pink-soft)]">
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
            className="max-h-32 min-h-[44px] min-w-0 flex-1 resize-none bg-transparent py-2.5 text-[16px] leading-relaxed outline-none placeholder:text-ink-soft/70"
          />
          <button type="submit" aria-label="보내기" disabled={!draft.trim() || responding} className="jelly jelly--round jelly--sm shrink-0">
            <ArrowUp className="h-5 w-5" strokeWidth={3} strokeLinecap="round" />
          </button>
          </div>
        </div>
      </form>
    </div>
  )
}
