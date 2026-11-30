'use client'
import { useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { FeltHeart, FeltLoupe, StarSticker } from './felt'

export interface LensRect { x: number, y: number, r: number }

const EASE = 'cubic-bezier(.45,.05,.2,1)'

/** 앞표지: 분홍 펠트 + 땡땡이 테이프 + 로고 라벨 + 펠트 돋보기 인형 */
function Cover() {
  return (
    <div className="absolute inset-0 overflow-hidden rounded-[14px_26px_26px_14px] border-[3px] border-ink [backface-visibility:hidden]">
      <svg className="absolute inset-0 h-full w-full" aria-hidden="true" preserveAspectRatio="none">
        <rect width="100%" height="100%" fill="var(--pink-felt)" filter="url(#felt)" />
      </svg>
      {/* 바느질 점선 */}
      <div aria-hidden className="absolute inset-3 rounded-[10px_20px_20px_10px] border-[3px] border-dashed border-white/80" />
      {/* 책등 쪽 땡땡이 천 */}
      <div aria-hidden className="bg-dots absolute inset-y-0 left-0 w-[11%] border-r-[3px] border-ink bg-pink-soft opacity-90" />
      <div className="relative flex h-full flex-col items-center justify-center gap-4 pl-[11%] text-center">
        <div className="sticker rotate-[-3deg] px-5 py-3">
          <span className="block font-bubble text-[clamp(44px,9vw,76px)] leading-none text-pink-deep">loupe</span>
        </div>
        <p className="sticker sticker--lemon rotate-[2deg] text-[17px]">내 취향 디깅 다이어리</p>
        <FeltLoupe size={96} className="mt-1 rotate-[-6deg]" />
      </div>
    </div>
  )
}

/** 표지 안쪽 = 왼쪽 페이지 (데스크톱에서 펼치면 보인다) */
function LeftPage() {
  return (
    <div className="bg-lines absolute inset-0 hidden rounded-[26px_14px_14px_26px] border-[3px] border-ink p-[8%] [backface-visibility:hidden] [transform:rotateY(180deg)] md:block">
      <p className="font-gaegu text-[20px] font-bold leading-[32px] text-ink-soft">
        인스타 넘기다 우연히 만난
        <br />
        작은 브랜드들,
        <br />
        이제 내 취향대로 모아 볼래요.
      </p>
      <div className="relative mx-auto mt-6 w-[62%] rotate-[-3deg]">
        <div className="polaroid">
          <span className="tape tape--dots" />
          <div className="polaroid__photo grid place-items-center bg-sky-soft">
            <FeltHeart size={72} />
          </div>
          <p className="mt-2 text-center font-gaegu text-[17px] font-bold">오늘의 디깅</p>
        </div>
      </div>
    </div>
  )
}

/** 오른쪽 페이지: 시작 버튼 */
function RightPage({ open, onStart, startRef }: { open: boolean, onStart: () => void, startRef: React.RefObject<HTMLButtonElement> }) {
  return (
    <div className="bg-lines absolute inset-0 flex flex-col justify-center gap-5 rounded-[14px_26px_26px_14px] border-[3px] border-ink p-[9%]">
      <h1 className="font-jua text-[clamp(26px,4.4vw,38px)] leading-tight">
        무엇을
        <br />
        디깅해 볼까요?
      </h1>
      <p className="max-w-[22rem] text-[16px] leading-[32px] text-ink-soft">
        원하는 옷이나 좋아하는 브랜드를 말해 주면, 내 취향에 맞는 작은 국내 브랜드를 대신 찾아 줘요.
      </p>
      <div>
        <button ref={startRef} type="button" onClick={onStart} tabIndex={open ? 0 : -1} className="jelly">
          디깅 시작하기
        </button>
      </div>
      <span className="sticker sticker--pink absolute bottom-[7%] right-[8%] rotate-[3deg] text-[15px]">좋아요할수록 내 취향 보드가 채워져요</span>
    </div>
  )
}

/**
 * 첫 화면: 펠트 다이어리 표지 → "책 펼치기"를 누르면 표지가 CSS 3D(rotateY)로 넘어가고, 안쪽 페이지의 "디깅 시작하기"로 채팅에 들어간다.
 * 데스크톱은 양면 펼침, 모바일(좁은 화면)은 한 장씩 — 표지가 왼쪽으로 넘어가며 오른쪽 페이지가 드러난다.
 * startAtLens: 채팅에서 돌아올 때는 펼친 상태로 바로 보여 준다.
 */
export function Landing({ onEnter, startAtLens = false }: { onEnter: (lens: LensRect) => void, startAtLens?: boolean }) {
  const [open, setOpen] = useState(startAtLens)
  const startRef = useRef<HTMLButtonElement>(null)
  const reduce = useReducedMotion()

  useEffect(() => {
    if (open)
      startRef.current?.focus({ preventScroll: true })
  }, [open])

  const enter = () => {
    const rect = startRef.current?.getBoundingClientRect()
    if (rect)
      onEnter({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, r: rect.height / 2 })
  }

  const dur = (ms: number) => (reduce ? '0ms' : `${ms}ms`)

  return (
    <div className="bg-grid relative flex min-h-[100svh] flex-col items-center justify-center gap-10 overflow-hidden px-4 py-10">
      {/* 떠다니는 장식 스티커 4개 (움직이는 건 2개) */}
      <StarSticker className="anim-twinkle absolute left-[6%] top-[9%]" size={40} />
      <StarSticker className="absolute bottom-[12%] right-[7%] rotate-12" color="var(--lemon)" size={34} />
      <FeltHeart className="anim-bob absolute right-[12%] top-[12%] hidden sm:block" size={44} />
      <span className="sticker absolute bottom-[8%] left-[7%] hidden rotate-[-4deg] text-[15px] md:inline-block">since 2026 · seoul</span>

      <div className="w-full max-w-[min(1000px,100%)]" style={{ perspective: 2400 }}>
        <div
          className={`relative mx-auto aspect-[500/640] w-full max-w-[420px] transition-transform md:aspect-[1000/640] md:max-w-none ${open ? '' : 'md:-translate-x-1/4'}`}
          style={{ transitionDuration: dur(1200), transitionTimingFunction: EASE }}
        >
          <div className="absolute inset-0 md:left-1/2 md:w-1/2" aria-hidden={!open}>
            <RightPage open={open} onStart={enter} startRef={startRef} />
          </div>
          <div
            className="absolute inset-0 transition-transform [transform-style:preserve-3d] md:left-1/2 md:w-1/2"
            style={{
              transformOrigin: 'left center',
              transform: open ? 'rotateY(-178deg)' : 'rotateY(0deg)',
              transitionDuration: dur(1400),
              transitionTimingFunction: EASE,
              pointerEvents: open ? 'none' : undefined,
            }}
            aria-hidden={open}
          >
            <Cover />
            <LeftPage />
          </div>
        </div>
      </div>

      <div className="relative z-10 flex h-14 items-center">
        {!open && (
          <button type="button" onClick={() => setOpen(true)} className="jelly jelly--lemon">
            다이어리 펼치기
          </button>
        )}
      </div>
    </div>
  )
}
