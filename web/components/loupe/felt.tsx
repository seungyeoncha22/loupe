/**
 * 펠트 질감 SVG 필터와 손그림 소품 (loupe-design 스킬 4·5장).
 * FeltDefs는 레이아웃에 한 번만 둔다. #fuzz는 펠트로 그린 도형(마스코트·아이콘)에만, #felt는 큰 면(표지)에만 건다.
 */
export function FeltDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <filter id="fuzz" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves={2} seed={3} />
          <feDisplacementMap in="SourceGraphic" scale={7} />
        </filter>
        <filter id="felt" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={3} seed={8} result="n" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.55 0" result="g" />
          <feComposite in="g" in2="SourceGraphic" operator="in" result="g2" />
          <feBlend in="SourceGraphic" in2="g2" mode="soft-light" />
        </filter>
        <pattern id="stars" width="64" height="64" patternUnits="userSpaceOnUse">
          <path d="M16 8l2.4 5.6 6 .6-4.6 4 1.4 5.9L16 21l-5.2 3.1 1.4-5.9-4.6-4 6-.6z" fill="var(--sky)" />
          <path d="M48 40l2.4 5.6 6 .6-4.6 4 1.4 5.9L48 53l-5.2 3.1 1.4-5.9-4.6-4 6-.6z" fill="var(--sky)" />
        </pattern>
        <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="6" cy="6" r="3.2" fill="var(--ink)" />
          <circle cx="17" cy="17" r="3.2" fill="var(--ink)" />
        </pattern>
      </defs>
    </svg>
  )
}

/** 마스코트: 펠트로 만든 돋보기 인형 (loupe = 확대경). 갈색 펠트 손잡이 + 분홍 렌즈 + 눈 */
export function FeltLoupe({ className = '', size = 72 }: { className?: string, size?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} aria-hidden="true">
      <g filter="url(#fuzz)">
        <rect x="60" y="62" width="16" height="36" rx="8" transform="rotate(-40 68 80)" fill="var(--felt-brown)" />
        <circle cx="44" cy="42" r="34" fill="var(--felt-brown)" />
        <circle cx="44" cy="42" r="25" fill="var(--pink-felt)" />
      </g>
      <circle cx="35" cy="40" r="3.6" fill="var(--ink)" />
      <circle cx="53" cy="40" r="3.6" fill="var(--ink)" />
      <path d="M39 49q5 4 10 0" fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" />
      <ellipse cx="30" cy="48" rx="4" ry="2.4" fill="var(--pink)" opacity=".55" />
      <ellipse cx="58" cy="48" rx="4" ry="2.4" fill="var(--pink)" opacity=".55" />
      <path d="M30 26q6-6 14-6" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".7" />
    </svg>
  )
}

/** 장식 별 스티커 (2D, 흰 테두리) */
export function StarSticker({ className = '', color = 'var(--sky)', size = 34 }: { className?: string, color?: string, size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className={className} aria-hidden="true">
      <path d="M20 3l4.6 10.6 11.4 1.1-8.7 7.6 2.6 11.3L20 27.7l-9.9 5.9 2.6-11.3L4 14.7l11.4-1.1z" fill={color} stroke="#fff" strokeWidth="3.5" strokeLinejoin="round" paintOrder="stroke" />
    </svg>
  )
}

/** 장식 하트 스티커 (펠트) */
export function FeltHeart({ className = '', size = 40 }: { className?: string, size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className={className} aria-hidden="true">
      <path filter="url(#fuzz)" d="M20 34S5 25 5 14.5C5 9 9 6 13 6c3.2 0 5.6 1.8 7 4.2C21.4 7.8 23.8 6 27 6c4 0 8 3 8 8.5C35 25 20 34 20 34z" fill="var(--pink-felt)" />
      <path d="M11 13q1.5-3 5-3" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" opacity=".75" />
    </svg>
  )
}

/** 좋아요 하트 아이콘 (선 굵기 2.5, 둥근 끝) */
export function HeartIcon({ filled = false, className = 'h-5 w-5' }: { filled?: boolean, className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M12 20s-7.5-4.6-7.5-10.2C4.5 6.9 6.6 5 8.9 5c1.4 0 2.5.7 3.1 1.8C12.6 5.7 13.7 5 15.1 5c2.3 0 4.4 1.9 4.4 4.8C19.5 15.4 12 20 12 20z"
        fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

/** 같은 줄에서 같은 각도를 반복하지 않게 인덱스로 돌려 쓰는 기울기 */
export const TILTS = ['-3deg', '2deg', '-1deg', '3deg', '-2deg', '1deg']
export const tiltOf = (i: number) => TILTS[i % TILTS.length]
