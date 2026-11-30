'use client'
import { Camera, Check, RotateCcw, Search } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { useFashion } from '@/app/components/fashion/context'
import {
  PHOTO_OPTIONS, type PhotoAnalysis, type PhotoChip, type PhotoKey,
  photoAgainMessage, photoMessage, photoValueLabel,
} from '@/app/components/fashion/payload'
import { cn } from '@/lib/utils'
import { tiltOf } from './felt'
import { PhotoTooLargeError, type StoredPhoto, imageFrom, preparePhoto, savePhoto, usePhotos } from './photo-store'

// ── 사진 받기 → 분석 → 채팅으로 보내기 ──

/** 실패 이유: down = 사진 서버 꺼짐, too_large = 원본 12MB 초과(또는 서버가 크다고 거절), error = 그 밖 */
type FailReason = 'down' | 'too_large' | 'error'
type Job =
  | { status: 'analyzing', thumb: string, image: string }
  | { status: 'failed', thumb: string, image: string, reason: FailReason }

const FAIL_TEXT: Record<FailReason, string> = {
  down: '사진 분석 서버가 꺼져 있어요. 잠시 후 다시 보내 주세요.',
  // 원본 12MB가 브라우저 한도지만, 원본은 base64로 커져서 사진 서버(본문 12MB)에선 약 9MB부터 막힌다 — 숫자는 말하지 않는다
  too_large: '사진이 너무 커요. 더 작은 사진으로 다시 보내 주세요.',
  error: '지금 사진을 분석하지 못했어요. 잠시 후 다시 보내 주세요.',
}

/**
 * 사진 한 장을 받아(파일 선택·끌어놓기·붙여넣기) 브라우저에서 줄이고 /api/photo로 분석한 뒤,
 * 결과를 저장하고 "이 사진으로 찾아줘 [사진:id]"를 보낸다. 실패하면 실패 말풍선 규칙대로 안내 + 다시 보내기.
 */
export function usePhotoSearch(onSend: (text: string) => void) {
  const [job, setJob] = useState<Job | null>(null)
  const busy = job?.status === 'analyzing'

  const analyze = useCallback(async (image: string, thumb: string) => {
    setJob({ status: 'analyzing', thumb, image })
    try {
      const res = await fetch('/api/photo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data?.id) {
        console.error('[loupe] 사진 분석 실패:', data?.error || `HTTP ${res.status}`, data?.code ? `(${data.code})` : '')
        const reason: FailReason = data?.code === 'photo_service_down' ? 'down' : data?.code === 'too_large' || res.status === 413 ? 'too_large' : 'error'
        // 너무 큰 사진은 다시 보내도 같으니 들고 있지 않는다
        setJob({ status: 'failed', thumb, image: reason === 'too_large' ? '' : image, reason })
        return
      }
      savePhoto({ ...(data as PhotoAnalysis), thumb, at: Date.now() })
      setJob(null)
      onSend(photoMessage(data.id))
    }
    catch (e) {
      console.error('[loupe] 사진 분석 실패:', e)
      setJob({ status: 'failed', thumb, image, reason: 'error' })
    }
  }, [onSend])

  const start = useCallback(async (file: File) => {
    if (busy)
      return
    let prepared
    try {
      prepared = await preparePhoto(file)
    }
    catch (e) {
      console.error('[loupe] 사진을 보낼 수 없어요:', e instanceof Error ? e.message : e)
      setJob({ status: 'failed', thumb: '', image: '', reason: e instanceof PhotoTooLargeError ? 'too_large' : 'error' })
      return
    }
    await analyze(prepared.image, prepared.thumb)
  }, [busy, analyze])

  const retry = useCallback(() => {
    if (job?.status === 'failed' && job.image)
      analyze(job.image, job.thumb)
    else
      setJob(null)
  }, [job, analyze])

  return { job, busy, start, retry, dismiss: () => setJob(null) }
}

/** 입력창 옆 "사진으로 찾기" 버튼 (카메라 젤리). 숨은 파일 입력을 연다 */
export function PhotoButton({ onFile, disabled }: { onFile: (file: File) => void, disabled: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <button type="button" onClick={() => input.current?.click()} disabled={disabled} aria-label="사진으로 찾기" title="사진으로 찾기 (끌어놓기·붙여넣기도 돼요)"
        className="jelly jelly--lemon jelly--round jelly--sm shrink-0"
      >
        <Camera className="h-5 w-5" strokeWidth={2.75} strokeLinecap="round" />
      </button>
      <input ref={input} type="file" accept="image/*,.heic,.heif" hidden
        onChange={(e) => {
          const f = imageFrom(e.target.files)
          e.target.value = '' // 같은 사진을 다시 골라도 바뀜 이벤트가 오게
          if (f)
            onFile(f)
        }}
      />
    </>
  )
}

/** 사용자 쪽 작은 폴라로이드 사진 */
function PhotoPolaroid({ thumb, label, tilt = 1, className }: { thumb: string, label?: string, tilt?: number, className?: string }) {
  return (
    <div className={cn('polaroid w-[136px] !p-1.5 !pb-2', className)} style={{ rotate: tiltOf(tilt) }}>
      <div className="grid aspect-square place-items-center overflow-hidden rounded-[4px] bg-sky-soft">
        {thumb
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={thumb} alt={label || '올린 사진'} className="h-full w-full object-cover" />
          : (
            // 브라우저가 못 여는 사진(HEIC 등)은 미리보기 대신 카메라 자리표시
            <span role="img" aria-label="미리보기를 만들 수 없는 사진" className="grid h-12 w-12 place-items-center rounded-full bg-white/80 text-ink-soft">
              <Camera className="h-6 w-6" strokeWidth={2.5} strokeLinecap="round" aria-hidden />
            </span>
          )}
      </div>
    </div>
  )
}

/** 분석 중·실패 상태: 사용자 쪽 폴라로이드 미리보기 + "사진 보는 중..." / 실패 말풍선 */
export function PhotoJobView({ job, onRetry, onPick, retryDisabled }: { job: Job, onRetry: () => void, onPick: (file: File) => void, retryDisabled: boolean }) {
  const picker = useRef<HTMLInputElement>(null)
  return (
    <div className="space-y-5">
      {(job.status === 'analyzing' || job.reason !== 'too_large') && (
        <div className="flex justify-end pr-1">
          <div className="relative">
            <PhotoPolaroid thumb={job.thumb} />
            {job.status === 'analyzing' && (
              <span className="sticker sticker--lemon absolute -bottom-3 -left-6 rotate-[-4deg] text-[15px]" role="status">
                사진 보는 중
                <span className="inline-flex w-5">
                  {[0, 1, 2].map(i => <span key={i} className="[animation:hop_1s_ease-in-out_infinite]" style={{ animationDelay: `${i * 160}ms` }}>.</span>)}
                </span>
              </span>
            )}
          </div>
        </div>
      )}
      {job.status === 'failed' && (
        <div className="bubble-bot max-w-[92%] space-y-3 text-[15px] leading-relaxed" role="alert">
          <p>{FAIL_TEXT[job.reason]}</p>
          {job.image
            ? (
              <button type="button" onClick={onRetry} disabled={retryDisabled} className="jelly jelly--sky jelly--sm">
                <RotateCcw className="h-4 w-4" strokeWidth={2.75} strokeLinecap="round" />
                다시 보내기
              </button>
            )
            : (
              // 같은 사진은 다시 보내도 소용없으니(너무 큼·읽을 수 없음) 다른 사진을 고르게 한다
              <>
                <button type="button" onClick={() => picker.current?.click()} disabled={retryDisabled} className="jelly jelly--sky jelly--sm">
                  <Camera className="h-4 w-4" strokeWidth={2.75} strokeLinecap="round" />
                  다른 사진 고르기
                </button>
                <input ref={picker} type="file" accept="image/*,.heic,.heif" hidden
                  onChange={(e) => {
                    const f = imageFrom(e.target.files)
                    e.target.value = ''
                    if (f)
                      onPick(f)
                  }}
                />
              </>
            )}
        </div>
      )}
    </div>
  )
}

// ── 대화 속 사진 메시지 ──

/** 사진으로 찾기 사용자 말풍선: 올린 사진 썸네일 + 꼬리표를 뺀 글. 다시 찾기면 바꾼 조건을 같이 */
export function PhotoUserMessage({ text, photo }: { text: string, photo: { id: string, adjust: Record<string, string> } }) {
  const stored = usePhotos()[photo.id]
  const changed = Object.entries(photo.adjust).map(([k, v]) => photoValueLabel(k, v))
  const first = !changed.length
  return (
    <div className="space-y-5">
      <div className="flex flex-col items-end gap-3">
        {stored && <PhotoPolaroid thumb={stored.thumb} className={first ? '' : 'w-[88px]'} />}
        <p className="bubble-me max-w-[85%] text-[15px] leading-relaxed">
          {text}
          {!first && <span className="mt-1 block text-[14px] text-white/80">{changed.join(' · ')}</span>}
        </p>
      </div>
      {first && stored && <PhotoAnalysisCard photo={stored} />}
    </div>
  )
}

type Edit = { value: string, chip: number }
const EDITABLE = new Set(['color', 'material', 'fit', 'length'])
const KEY_NAME: Record<string, string> = { color: '색', material: '소재', fit: '핏', length: '기장' }

/**
 * 분석 결과 카드 (loupe 말풍선 안): 한 줄 요약 + 칩.
 * - 색·소재·핏·기장 칩: 눌러서 값 바꾸기 (소재는 직접 입력)
 * - 스타일: 분석된 스타일 중 하나 고르기
 * - 다른 아이템으로: 사진 속 다른 아이템(카테고리)으로 바꿔 찾기
 * "이 조건으로 다시 찾기"는 바꾼 칩만 key=value로 붙여 보낸다.
 */
export function PhotoAnalysisCard({ photo }: { photo: StoredPhoto }) {
  const { send, isResponding, savedPhotos, togglePhotoTaste } = useFashion()
  const [edits, setEdits] = useState<Partial<Record<PhotoKey, Edit>>>({})
  const [open, setOpen] = useState<number | null>(null)
  const [draft, setDraft] = useState('')
  const saved = savedPhotos.has(photo.id)

  const chips = photo.chips.map((c, i) => ({ ...c, i }))
  const main = chips.filter(c => !c.alt && c.key !== 'style')
  const styles = chips.filter(c => c.key === 'style')
  const alts = chips.filter(c => c.alt)
  const openChip = open !== null ? chips[open] : null

  const shown = (c: PhotoChip & { i: number }) => {
    const e = edits[c.key as PhotoKey]
    return e && e.chip === c.i ? photoValueLabel(c.key, e.value) : c.label
  }
  const isChanged = (c: { key: string, i: number }) => edits[c.key as PhotoKey]?.chip === c.i
  const setEdit = (c: PhotoChip & { i: number }, value: string) => {
    setEdits((prev) => {
      const next = { ...prev }
      if (!value || value === c.value)
        delete next[c.key as PhotoKey]
      else
        next[c.key as PhotoKey] = { value, chip: c.i }
      return next
    })
    setOpen(null)
  }
  // 스타일·다른 아이템: 하나만 고르는 토글
  const pick = (c: PhotoChip & { i: number }, key: 'style' | 'category') => setEdits((prev) => {
    const next = { ...prev }
    if (prev[key]?.chip === c.i)
      delete next[key]
    else
      next[key] = { value: c.value, chip: c.i }
    return next
  })
  const changed = Object.fromEntries(Object.entries(edits).map(([k, e]) => [k, e!.value])) as Partial<Record<PhotoKey, string>>
  const hasChanges = Object.keys(changed).length > 0

  const chipCls = (active: boolean) => cn(
    'min-h-[44px] rounded-full border-[3px] px-3.5 text-[15px] transition-transform focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink',
    active ? 'border-white bg-pink-soft font-jua shadow-[0_0_0_2px_var(--pink-deep)]' : 'border-ink/25 border-dashed bg-white hover:-translate-y-0.5',
  )

  return (
    <div className="bubble-bot max-w-[96%] space-y-3 text-[15px] leading-relaxed sm:max-w-[92%]">
      <p className="flex items-start gap-2">
        <Search className="mt-1 h-4 w-4 shrink-0 text-pink-deep" strokeWidth={3} aria-hidden />
        <span>{photo.summary || '사진 속 아이템을 찾아볼게요.'}</span>
      </p>

      <div role="group" aria-label="사진에서 찾은 조건" className="flex flex-wrap items-center gap-2">
        {main.map(c => c.key === 'item'
          ? <span key={c.i} className="sticker sticker--lemon rotate-[-2deg] text-[15px]">{c.label}</span>
          : EDITABLE.has(c.key)
            ? (
              <button key={c.i} type="button" aria-expanded={open === c.i} aria-label={`${KEY_NAME[c.key]} ${shown(c)} 바꾸기`}
                onClick={() => {
                  setOpen(open === c.i ? null : c.i)
                  setDraft(c.key === 'material' ? (edits.material?.value ?? c.value) : '')
                }}
                className={chipCls(isChanged(c) || open === c.i)}
              >
                <span className="mr-1 font-gaegu text-[14px] font-bold text-ink-soft">{KEY_NAME[c.key]}</span>
                {shown(c)}
              </button>
            )
            : null)}
      </div>

      {openChip && (
        <div className="rounded-[18px] bg-sky-soft/60 p-3" role="group" aria-label={`${KEY_NAME[openChip.key]} 고르기`}>
          {openChip.key === 'material'
            ? (
              <form className="flex items-center gap-2" onSubmit={(e) => {
                e.preventDefault()
                setEdit(openChip, draft.trim())
              }}
              >
                <input autoFocus value={draft} onChange={e => setDraft(e.target.value)} aria-label="소재 직접 입력" placeholder="예: 울, 린넨"
                  className="min-h-[44px] min-w-0 flex-1 rounded-full border-[3px] border-ink bg-white px-4 text-[16px] outline-none"
                />
                <button type="submit" className="jelly jelly--sky jelly--sm shrink-0">적용</button>
              </form>
            )
            : (
              <div className="flex flex-wrap gap-2">
                {(PHOTO_OPTIONS[openChip.key as 'fit' | 'length' | 'color'] ?? []).map(([value, label]) => {
                  const current = (edits[openChip.key as PhotoKey]?.chip === openChip.i ? edits[openChip.key as PhotoKey]!.value : openChip.value) === value
                  return (
                    <button key={value} type="button" aria-pressed={current} onClick={() => setEdit(openChip, value)}
                      className={cn('min-h-[44px] rounded-full border-[3px] px-3.5 text-[15px]', current ? 'border-ink bg-ink text-white' : 'border-white bg-white')}
                    >
                      {current && <Check className="-ml-1 mr-1 inline h-4 w-4" strokeWidth={3} aria-hidden />}
                      {label}
                    </button>
                  )
                })}
              </div>
            )}
        </div>
      )}

      {styles.length > 0 && (
        <div className="space-y-1.5">
          <p className="font-gaegu text-[15px] font-bold text-ink-soft">스타일 하나로 좁히기</p>
          <div role="group" aria-label="스타일" className="flex flex-wrap gap-2">
            {styles.map(c => (
              <button key={c.i} type="button" aria-pressed={isChanged(c)} onClick={() => pick(c, 'style')} className={chipCls(isChanged(c))}>{c.label}</button>
            ))}
          </div>
        </div>
      )}

      {alts.length > 0 && (
        <div className="space-y-1.5">
          <p className="font-gaegu text-[15px] font-bold text-ink-soft">다른 아이템으로</p>
          <div role="group" aria-label="사진 속 다른 아이템으로 찾기" className="flex flex-wrap gap-2">
            {alts.map(c => (
              <button key={c.i} type="button" aria-pressed={isChanged(c)} onClick={() => pick(c, 'category')} className={chipCls(isChanged(c))}>
                {c.label}
                <span className="ml-1 font-gaegu text-[14px] font-bold text-ink-soft">{c.value}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <button type="button" disabled={!hasChanges || isResponding} onClick={() => send(photoAgainMessage(photo.id, changed))} className="jelly jelly--sky jelly--sm">
          이 조건으로 다시 찾기
        </button>
        <button type="button" aria-pressed={saved} onClick={() => togglePhotoTaste(photo)} className={cn('jelly jelly--sm', saved ? 'jelly--lemon' : 'jelly--white')}>
          {saved && <Check className="h-4 w-4" strokeWidth={3} aria-hidden />}
          {saved ? '취향에 저장됨' : '이 취향 저장'}
        </button>
      </div>
    </div>
  )
}

/** 취향 보드: 사진에서 저장한 취향 (사진 썸네일 + 스타일·색). 빼면 다음 새 대화의 taste에서도 빠진다 */
export function PhotoTasteShelf({ items, onRemove }: { items: { id: string, styles: string[], colors: string[] }[], onRemove: (id: string) => void }) {
  const thumbs = usePhotos()
  if (!items.length)
    return null
  return (
    <div className="space-y-1.5">
      <p className="font-jua text-[16px]">사진에서 저장한 취향</p>
      <ul className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-2 pt-1 [scrollbar-width:none]">
        {items.map((ph, i) => (
          <li key={ph.id} className="flex shrink-0 items-center gap-2 rounded-full border-[3px] border-white bg-white py-1 pl-1 pr-1 shadow-[0_4px_0_rgba(43,27,36,.12)]" style={{ rotate: tiltOf(i) }}>
            <span className="h-9 w-9 overflow-hidden rounded-full bg-sky-soft">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {thumbs[ph.id]?.thumb && <img src={thumbs[ph.id].thumb} alt="" className="h-full w-full object-cover" />}
            </span>
            <span className="max-w-[180px] truncate text-[14px]">{[...ph.styles, ...ph.colors].join(' · ') || '사진 취향'}</span>
            <button type="button" onClick={() => onRemove(ph.id)} aria-label={`사진 취향 ${[...ph.styles, ...ph.colors].join(' ')} 빼기`}
              className="grid h-11 w-11 place-items-center rounded-full text-ink-soft hover:bg-pink-soft hover:text-ink"
            >
              <span aria-hidden className="text-[18px] leading-none">×</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
