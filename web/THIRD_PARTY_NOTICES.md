# Third-party notices

loupe 웹사이트에 가져다 쓴 오픈소스와 쓴 곳. 코드를 복사해 다듬은 것은 파일 머리 주석에도 출처를 적었다.

| 저장소 | 라이선스 | 방식 | 쓴 곳 |
|---|---|---|---|
| [langgenius/webapp-conversation](https://github.com/langgenius/webapp-conversation) | MIT | 템플릿 | 프로젝트 시작점. Dify API 라우트(`app/api/*`), SSE 스트리밍 서비스(`service/`) |
| [d3/d3-force](https://github.com/d3/d3-force) | ISC | npm `d3-force@3.0.0` | `components/loupe/taste-map.tsx` 취향 지도 배치(상의·하의·아우터·브랜드 4구역으로 끌어당김, 링크·충돌·반발력, 같은 스타일끼리 뭉침) |
| [d3/d3-zoom](https://github.com/d3/d3-zoom) · [d3-selection](https://github.com/d3/d3-selection) · [d3-transition](https://github.com/d3/d3-transition) | ISC | npm `d3-zoom@3.0.0`, `d3-selection@3.0.0`, `d3-transition@3.0.1` | `components/loupe/taste-map.tsx` 취향 지도 휠·핀치 확대, 드래그 이동, '전체 보기' 되돌리기 |
| [motiondivision/motion](https://github.com/motiondivision/motion) | MIT | npm `motion@13.4.6` | 시작 버튼에서 동그라미가 퍼지며 채팅 열기(`clip-path`), 지도 동그라미 등장·위치 이동, 카드에서 취향 보드로 날아가기(`fly-layer.tsx`), 모바일 취향 보드 시트, 카드·확인 다이얼로그 |
| [shadcn-ui/ui](https://github.com/shadcn-ui/ui) | MIT | 코드 복사 | `components/ui/card.tsx`, `carousel.tsx`, `button.tsx` (톤은 `app/styles/globals.css` 토큰으로) |
| [vercel/commerce](https://github.com/vercel/commerce) | MIT | 디자인 참고 | `app/components/fashion/product-card.tsx` 정사각형 이미지 타일·가격 칩 라벨 구성 |
| [Jua](https://fonts.google.com/specimen/Jua) | SIL OFL 1.1 | Google Fonts, `next/font/google` (빌드 때 받아 자체 호스팅) | 제목, 버튼, 가격 |
| [Gaegu](https://fonts.google.com/specimen/Gaegu) | SIL OFL 1.1 | Google Fonts, `next/font/google` (빌드 때 받아 자체 호스팅) | 손글씨 캡션, 브랜드명, 추천 이유 |
| [Gowun Dodum](https://fonts.google.com/specimen/Gowun+Dodum) | SIL OFL 1.1 | Google Fonts, `next/font/google` (빌드 때 받아 자체 호스팅) | 본문 |
| [Rubik Bubbles](https://fonts.google.com/specimen/Rubik+Bubbles) | SIL OFL 1.1 | Google Fonts, `next/font/google` (빌드 때 받아 자체 호스팅) | 영문 로고 |

## shadcn/ui, motion, vercel/commerce, webapp-conversation (MIT)

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.

Copyright: shadcn/ui (c) 2023 shadcn · motion (c) 2018 Framer B.V. / Motion Division · vercel/commerce (c) 2023 Vercel, Inc. · webapp-conversation (c) LangGenius

## d3-force, d3-zoom, d3-selection, d3-transition (ISC)

Copyright 2010-2021 Mike Bostock. Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.

## Jua, Gaegu, Gowun Dodum, Rubik Bubbles (SIL Open Font License 1.1)

네 글꼴 모두 Google Fonts에서 SIL Open Font License, Version 1.1로 배포된다. 글꼴 파일은 저장소에 넣지 않고, 빌드할 때 `next/font/google`이 받아 사이트와 함께 제공한다. 저작권은 각 글꼴의 저작자에게 있으며(위 링크의 Google Fonts 페이지 참고), 라이선스 전문은 https://openfontlicense.org 에 있다.
