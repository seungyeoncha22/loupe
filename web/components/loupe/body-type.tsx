'use client'
import { useCallback, useEffect, useState } from 'react'

/** 골격 체형 (사용자가 직접 고름). 진단은 하지 않는다. 'none'이면 체형을 반영하지 않는다. */
export type BodyType = 'straight' | 'wave' | 'natural' | 'none'
export const BODY_LABEL: Record<Exclude<BodyType, 'none'>, string> = { straight: '스트레이트', wave: '웨이브', natural: '내추럴' }
const KEY = 'loupe:body'
const OPTIONS: [BodyType, string, string][] = [
  ['straight', '스트레이트', '상체에 두께감, 탄탄한 질감'],
  ['wave', '웨이브', '상체가 얇고 하체에 볼륨'],
  ['natural', '내추럴', '뼈대가 드러나고 프레임이 큼'],
  ['none', '선택 안 함', '체형 없이 추천'],
]

export function useBodyType() {
  const [body, setBody] = useState<BodyType>('none')
  useEffect(() => {
    try {
      const v = localStorage.getItem(KEY) as BodyType | null
      if (v && ['straight', 'wave', 'natural', 'none'].includes(v))
        setBody(v)
    }
    catch {}
  }, [])
  const choose = useCallback((v: BodyType) => {
    setBody(v)
    try { localStorage.setItem(KEY, v) }
    catch {}
  }, [])
  return { body, choose }
}

/** 워크플로에 넘기는 taste JSON에 체형을 더한다 (taste가 비어 있어도 체형만 보낼 수 있게). */
export function withBody(taste: string, body: BodyType) {
  if (body === 'none')
    return taste
  let obj: Record<string, unknown> = {}
  try { obj = taste ? JSON.parse(taste) : {} }
  catch {}
  return JSON.stringify({ ...obj, body })
}

export function BodyPicker({ body, onChange, className = '' }: { body: BodyType, onChange: (b: BodyType) => void, className?: string }) {
  const hint = OPTIONS.find(([id]) => id === body)?.[2]
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <div className="flex items-baseline gap-2 text-[12px]">
        <span id="body-picker-label" className="font-medium text-ink">내 체형</span>
        {body !== 'none' && hint && <span className="truncate text-ink/50">{hint}</span>}
      </div>
      <div role="radiogroup" aria-labelledby="body-picker-label" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {OPTIONS.map(([id, label, optHint]) => (
          <button key={id} type="button" role="radio" aria-checked={body === id} title={optHint} onClick={() => onChange(id)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-[12.5px] transition-colors ${body === id
              ? 'border-ink bg-ink text-paper'
              : 'border-dashed border-ink/30 text-ink/75 hover:border-ink/60 hover:text-ink'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="text-[11.5px] text-ink/50">체형은 새 대화부터 반영돼요. 추천 순서와 이유만 바뀌고, 빼는 상품은 없어요.</p>
    </div>
  )
}

/** 상품 카드 배지: '잘 맞음'일 때만 보인다 ('피하면 좋음'은 이유 문장으로만 알린다). 사진 왼쪽 아래에 붙인다 */
export function BodyBadge({ body, className = '' }: { body?: { level: 'good' | 'avoid', type: string } | null, className?: string }) {
  if (!body || body.level !== 'good')
    return null
  const name = BODY_LABEL[body.type as keyof typeof BODY_LABEL]
  if (!name)
    return null
  return (
    <span className={`inline-flex w-fit items-center whitespace-nowrap rounded-full border border-brass/60 bg-paper/90 px-2 py-0.5 text-[11px] font-medium text-brass backdrop-blur-sm ${className}`}>
      {name} 잘 맞음
    </span>
  )
}
