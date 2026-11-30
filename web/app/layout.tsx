import type { Metadata, Viewport } from 'next'
import { Gaegu, Gowun_Dodum, Jua, Rubik_Bubbles } from 'next/font/google'
import { FeltDefs } from '@/components/loupe/felt'

import './styles/globals.css'
import './styles/markdown.scss'

// 제목·버튼 Jua, 손글씨 캡션 Gaegu, 본문 Gowun Dodum, 영문 로고 Rubik Bubbles. 빌드 때 받아서 자체 호스팅된다
const jua = Jua({ weight: '400', subsets: ['latin'], variable: '--font-jua', display: 'swap' })
const gaegu = Gaegu({ weight: ['400', '700'], subsets: ['latin'], variable: '--font-gaegu', display: 'swap' })
const gowun = Gowun_Dodum({ weight: '400', subsets: ['latin'], variable: '--font-gowun', display: 'swap' })
const bubbles = Rubik_Bubbles({ weight: '400', subsets: ['latin'], variable: '--font-bubbles', display: 'swap' })

export const metadata: Metadata = {
  title: 'loupe',
  description: '내 취향대로 숨은 브랜드를 대신 찾아 주는 디깅 다이어리',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FFF6EC',
}

const RootLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <html lang="ko" className={`${jua.variable} ${gaegu.variable} ${gowun.variable} ${bubbles.variable}`}>
      <body className="bg-paper font-body text-ink">
        <FeltDefs />
        {children}
      </body>
    </html>
  )
}

export default RootLayout
