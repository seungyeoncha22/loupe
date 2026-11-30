'use client'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { tiltOf } from '@/components/loupe/felt'
import type { NoMatchPayload } from './payload'

interface WebBrand { name: string, en: string, url: string, domain: string, reason: string, mood: string[] }

/**
 * 맞는 상품이 없다는 답변 + "브랜드 웹 디깅" 버튼. 누르면 /api/dig(브랜드 웹 디깅 워크플로)로 비슷한 브랜드를 웹에서 찾는다.
 * 모르는 브랜드면 그 이름을, 후보가 없었으면 스타일·카테고리를 출발점으로 쓴다. 웹 검색이 10~25초 걸려서 누를 때만 부른다.
 */
export function NoMatchAnswer({ data, body }: { data: NoMatchPayload, body: string }) {
  const seed = data.brand || [...data.styles, data.category || ''].filter(Boolean).join(' ')
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [brands, setBrands] = useState<WebBrand[]>([])

  const dig = () => {
    setState('loading')
    fetch('/api/dig', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: `no_match:${seed}`, brand: seed, tags: data.styles.join(',') }),
    })
      .then(res => res.ok ? res.json() : Promise.reject(res.status))
      .then((res) => {
        setBrands(res.candidates || [])
        setState('done')
      })
      .catch(() => setState('error'))
  }

  return (
    <div className="max-w-[92%] space-y-4 text-[15px] leading-relaxed">
      <p className="bubble-bot">{body || data.text}</p>
      {seed && state !== 'done' && (
        <button
          type="button"
          onClick={dig}
          disabled={state === 'loading'}
          className="jelly jelly--sky"
        >
          <Search className="h-4 w-4" strokeWidth={2.75} strokeLinecap="round" />
          {state === 'loading' ? '웹에서 찾는 중… (10~25초)' : state === 'error' ? '다시 찾아보기' : '비슷한 브랜드 웹에서 찾아보기'}
        </button>
      )}
      {state === 'done' && brands.length === 0 && <p className="font-gaegu text-[16px] font-bold text-ink-soft">웹에서도 비슷한 브랜드를 찾지 못했어요.</p>}
      {brands.length > 0 && (
        <ul className="space-y-3">
          {brands.map((b, i) => (
            <li key={b.domain} className="rounded-[18px] border-[3px] border-white bg-white px-4 py-3 shadow-[0_4px_0_rgba(43,27,36,.12)]" style={{ rotate: tiltOf(i) }}>
              <a href={b.url} target="_blank" rel="noopener noreferrer" className="font-jua text-[18px] hover:underline">{b.name}</a>
              {b.en && <span className="ml-2 font-gaegu text-[14px] font-bold text-ink-soft">{b.en}</span>}
              {b.reason && <p className="font-gaegu text-[16px] font-bold leading-snug text-ink-soft">{b.reason}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
