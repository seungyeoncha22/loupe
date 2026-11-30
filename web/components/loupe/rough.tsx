'use client'
import { useReducedMotion } from 'motion/react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { RoughNotation } from 'react-rough-notation'

/**
 * 손그림 강조 (react-rough-notation). 화면에 들어올 때 한 번만 그린다. 한 화면 3개 이하로 쓴다 (loupe-design 스킬 6장).
 * on=false면 강조 없이 내용만 (같은 화면에 이미 강조가 있을 때).
 */
function useSeenOnce<T extends Element>() {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || seen)
      return
    // 손글씨 글꼴이 다 받아진 뒤에 그린다 — 대체 글꼴 폭으로 그리면 글꼴이 바뀐 뒤 형광펜이 글자와 어긋난다
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        io.disconnect()
        document.fonts.ready.then(() => setSeen(true))
      }
    }, { threshold: 0.5 })
    io.observe(el)
    return () => io.disconnect()
  }, [seen])
  return [ref, seen] as const
}

/** 손으로 그린 동그라미 (블록 요소를 감싼다) */
export function RoughCircle({ children, on = true, color = 'var(--pink)', className = '' }: { children: ReactNode, on?: boolean, color?: string, className?: string }) {
  const [ref, seen] = useSeenOnce<HTMLDivElement>()
  const reduce = useReducedMotion()
  if (!on)
    return <div className={className}>{children}</div>
  return (
    <div ref={ref} className={className}>
      <RoughNotation type="circle" customElement="div" color={color} strokeWidth={3} padding={10} iterations={1} animate={!reduce} animationDuration={700} show={seen}>
        {children}
      </RoughNotation>
    </div>
  )
}

/** 형광펜 (글자 뒤) */
export function RoughHighlight({ children, on = true, color = 'var(--lemon)' }: { children: ReactNode, on?: boolean, color?: string }) {
  const [ref, seen] = useSeenOnce<HTMLSpanElement>()
  const reduce = useReducedMotion()
  if (!on)
    return <b className="font-bold">{children}</b>
  return (
    <span ref={ref}>
      <RoughNotation type="highlight" color={color} iterations={1} multiline animate={!reduce} animationDuration={600} show={seen}>
        {children}
      </RoughNotation>
    </span>
  )
}
