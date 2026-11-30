# loupe 코드 조각

목차: 1. 토큰(CSS·Tailwind) · 2. 젤리(.jelly) · 3. 스티커·폴라로이드·테이프 · 4. 펠트 필터(<FeltDefs/>) · 5. 표지 열기(CSS 3D) · 6. 룩북 페이지 넘기기(react-pageflip) · 7. 손그림 강조(react-rough-notation) · 8. 움직임 줄이기

## 1. 토큰

`app/globals.css`
```css
:root{
  --paper:#FFF6EC; --sheet:#FFFDF8; --ink:#2B1B24; --ink-soft:#5C3A48;
  --pink:#E94B8A; --pink-deep:#A8235A; --pink-felt:#FF8DC0; --pink-soft:#FFD1E6;
  --sky:#5AB4EE; --sky-deep:#2A77AE; --sky-soft:#CDEBFF;
  --lemon:#FFE66D; --lemon-deep:#E0B93A; --lime-soft:#DDF7C6; --lime-ink:#1F4A12;
  --felt-brown:#8A5544;
}
body{background:var(--paper);color:var(--ink)}
```
`tailwind.config.ts` (theme.extend)
```ts
colors: {
  paper: 'var(--paper)', sheet: 'var(--sheet)', ink: 'var(--ink)', 'ink-soft': 'var(--ink-soft)',
  pink: { DEFAULT: 'var(--pink)', deep: 'var(--pink-deep)', felt: 'var(--pink-felt)', soft: 'var(--pink-soft)' },
  sky: { DEFAULT: 'var(--sky)', deep: 'var(--sky-deep)', soft: 'var(--sky-soft)' },
  lemon: { DEFAULT: 'var(--lemon)', deep: 'var(--lemon-deep)' },
  lime: { soft: 'var(--lime-soft)', ink: 'var(--lime-ink)' },
  felt: 'var(--felt-brown)',
},
fontFamily: { jua: ['var(--font-jua)'], gaegu: ['var(--font-gaegu)'], body: ['var(--font-gowun)'], bubble: ['var(--font-bubbles)'] },
```
`app/layout.tsx`
```tsx
import { Jua, Gaegu, Gowun_Dodum, Rubik_Bubbles } from 'next/font/google'
const jua = Jua({ weight: '400', subsets: ['latin'], variable: '--font-jua', display: 'swap' })
const gaegu = Gaegu({ weight: ['400', '700'], subsets: ['latin'], variable: '--font-gaegu', display: 'swap' })
const gowun = Gowun_Dodum({ weight: '400', subsets: ['latin'], variable: '--font-gowun', display: 'swap' })
const bubbles = Rubik_Bubbles({ weight: '400', subsets: ['latin'], variable: '--font-bubbles', display: 'swap' })
// <html className={`${jua.variable} ${gaegu.variable} ${gowun.variable} ${bubbles.variable}`}>
```

## 2. 젤리 (.jelly)

```css
.jelly{
  --j:var(--pink); --jd:var(--pink-deep);
  font-family:var(--font-jua); color:#fff; background:var(--j);
  border:3px solid #fff; border-radius:999px; min-height:44px; padding:10px 22px;
  box-shadow:
    0 6px 0 var(--jd),                      /* 아래 두께 */
    0 12px 20px -6px color-mix(in srgb, var(--jd) 55%, transparent),
    inset 0 8px 10px rgba(255,255,255,.45), /* 위 하이라이트 */
    inset 0 -8px 12px rgba(0,0,0,.08);      /* 아래 그늘 */
  transition:transform .12s, box-shadow .12s; cursor:pointer;
}
.jelly:active{ transform:translateY(3px); box-shadow:0 3px 0 var(--jd), inset 0 8px 10px rgba(255,255,255,.45), inset 0 -8px 12px rgba(0,0,0,.08); }
.jelly:focus-visible{ outline:3px solid var(--ink); outline-offset:3px; }
.jelly--sky{ --j:var(--sky-deep); --jd:#1E5C87; }  /* 흰 글자 대비 4.83:1 (--sky는 2.3:1) */
.jelly--soft{ --j:var(--sky-soft); --jd:#7FBFE6; color:var(--ink); }  /* 밝은 바탕엔 잉크 글자 */
.jelly--lemon{ --j:var(--lemon); --jd:var(--lemon-deep); color:var(--ink); }
.jelly--round{ width:48px; height:48px; padding:0; display:grid; place-items:center; }  /* 하트·보내기 */
@keyframes pop{0%{transform:scale(1)}40%{transform:scale(1.25)}100%{transform:scale(1)}}
.jelly[aria-pressed="true"]{ animation:pop .4s ease; }
```

## 3. 스티커 · 폴라로이드 · 테이프

```css
.polaroid{ position:relative; background:#fff; border-radius:6px; padding:10px 10px 14px;
  box-shadow:0 0 0 5px #fff, 0 0 0 7px var(--ink), 0 14px 22px -8px rgba(90,30,60,.35); }
.polaroid__photo{ aspect-ratio:1/1; border-radius:4px; overflow:hidden; background:var(--pink-soft); }
.polaroid__photo img{ width:100%; height:100%; object-fit:cover; }
.tape{ position:absolute; left:50%; top:-14px; width:76px; height:24px; opacity:.85;
  transform:translateX(-50%) rotate(-4deg); background:var(--lemon); }
.sticker{ background:#fff; border:3px solid #fff; border-radius:14px; padding:4px 12px;
  font-family:var(--font-gaegu); font-weight:700; box-shadow:0 4px 0 rgba(43,27,36,.15); }
.bubble-bot{ background:#fff; border:3px solid var(--ink); border-radius:22px 22px 22px 6px; padding:12px 18px; box-shadow:4px 4px 0 #9BE36A; }
.bubble-me{ background:var(--ink); color:#fff; border-radius:22px 22px 6px 22px; padding:12px 18px; box-shadow:4px 4px 0 #FF9CC8; }
```
카드 기울기는 인덱스로 돌려가며: `const tilts = ['-3deg','2deg','-1deg','3deg']` → `style={{ rotate: tilts[i % 4] }}`.

## 4. 펠트 필터 (레이아웃에 한 번)

```tsx
export function FeltDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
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
          <circle cx="6" cy="6" r="3.2" fill="var(--ink)" /><circle cx="17" cy="17" r="3.2" fill="var(--ink)" />
        </pattern>
      </defs>
    </svg>
  )
}
// 쓰기: <path d="..." fill="var(--felt-brown)" filter="url(#fuzz)" />
```

## 5. 첫 화면 표지 열기 (CSS 3D, 라이브러리 없이)

```tsx
'use client'
const [open, setOpen] = useState(false)
// 무대: perspective, 닫혔을 땐 표지가 가운데 오게 -25% 이동
<div style={{ perspective: 2400 }}>
  <div className="relative w-full max-w-[1000px] aspect-[1000/640] transition-transform duration-[1200ms]"
       style={{ transform: open ? 'translateX(0)' : 'translateX(-25%)' }}>
    <RightPage className="absolute left-1/2 top-0 w-1/2 h-full" />
    <div className="absolute left-1/2 top-0 w-1/2 h-full [transform-style:preserve-3d] transition-transform duration-[1400ms]"
         style={{ transformOrigin: 'left center', transform: open ? 'rotateY(-178deg)' : 'rotateY(0deg)',
                  transitionTimingFunction: 'cubic-bezier(.45,.05,.2,1)' }}>
      <Cover className="absolute inset-0 [backface-visibility:hidden]" />                 {/* 앞표지 */}
      <LeftPage className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)]" /> {/* 표지 안쪽 = 왼쪽 페이지 */}
    </div>
  </div>
</div>
<button className="jelly" onClick={() => setOpen(true)}>책 펼치기</button>
```

## 6. 룩북 페이지 넘기기 (react-pageflip)

```tsx
// components/loupe/lookbook-book.tsx
'use client'
import HTMLFlipBook from 'react-pageflip'
import { forwardRef } from 'react'
const Page = forwardRef<HTMLDivElement, { children: React.ReactNode }>((p, ref) => (
  <div ref={ref} className="bg-sheet p-6">{p.children}</div>   // 페이지는 ref를 받는 div여야 함
))
Page.displayName = 'Page'
export default function LookbookBook({ outfits }: { outfits: Outfit[] }) {
  return (
    <HTMLFlipBook width={420} height={580} size="stretch" minWidth={300} maxWidth={520}
      minHeight={420} maxHeight={720} usePortrait mobileScrollSupport showCover drawShadow
      className="mx-auto" style={{}} startPage={0} flippingTime={900}>
      {outfits.map(o => <Page key={o.id}><OutfitSpread outfit={o} /></Page>)}
    </HTMLFlipBook>
  )
}
// 쓰는 쪽: 서버 렌더링 끄고 불러오기
const LookbookBook = dynamic(() => import('@/components/loupe/lookbook-book'), { ssr: false })
```
버전에 따라 필수 props가 다를 수 있으니 설치한 버전의 타입 정의를 확인할 것. 페이지 넘김 버튼(이전/다음)도 같이 둬서
드래그를 못 하는 사람도 넘길 수 있게(`ref.current.pageFlip().flipNext()`).

## 7. 손그림 강조 (react-rough-notation)

```tsx
'use client'
import { RoughNotation, RoughNotationGroup } from 'react-rough-notation'
<p className="font-gaegu">
  <RoughNotation type="highlight" color="var(--lemon)" show animationDuration={600} iterations={1}>셔링 디테일</RoughNotation>
  에 날렵한 앞코라 웨이브 체형에 잘 어울려요.
</p>
<RoughNotation type="circle" color="var(--pink)" padding={6} show>NEW</RoughNotation>
```
화면에 들어올 때 한 번만(`IntersectionObserver`로 `show` 켜기). 한 화면 3개 이하.

## 8. 움직임 줄이기

```css
@media (prefers-reduced-motion: reduce){
  *,*::before,*::after{ animation-duration:.001ms !important; animation-iteration-count:1 !important; transition-duration:.001ms !important; }
}
```

## 9. 실제 코드에 추가된 패턴

`web/app/styles/globals.css`의 `@layer components`(유틸리티로 덮어쓸 수 있게 components 층에 둔다):
- 젤리 변형: `.jelly--white`(흰 바탕 + 잉크 테두리, 보조 버튼), `.jelly--lime`, `.jelly--sm`(높이 44px 유지, 패딩만 줄임).
  `.jelly--sky`는 흰 글자 대비를 높이려고 면을 `--sky-deep`으로 칠한다 (4.83:1).
- `.note`: 노트 페이지 카드(시트 바탕 + 3px 잉크 외곽선 + 22px 둥글기 + 오프셋 그림자). 브랜드 카드·패널·확인창.
- 바탕 무늬: `.bg-grid`(분홍 모눈, 앱 바탕), `.bg-lines`(줄노트), `.bg-dots`(땡땡이).
- `.tape--pink` `.tape--sky` `.tape--dots`, `.sticker--lemon` `.sticker--pink`, `.anim-twinkle` `.anim-bob`.

Tailwind 색은 `color-mix(in srgb, var(--토큰) calc(<alpha-value> * 100%), transparent)`로 감싸 `text-ink/60`도 쓸 수 있다.

`web/components/loupe/felt.tsx`: `<FeltDefs/>`, 마스코트 `<FeltLoupe/>`(펠트 돋보기 인형), `<StarSticker/>`, `<FeltHeart/>`,
좋아요 `<HeartIcon/>`, 기울기 `tiltOf(i)`.

브랜드 글자색: 흰 바탕 작은 글씨에 `--pink`(#E94B8A)는 대비 3.6:1이라 `text-pink-deep`을 쓴다.
