# 반짝 두뇌 놀이터 (Simple Brain Games)

누구나 쉽고 편하게 로그인·설치 없이 1초 만에 바로 즐길 수 있는 **무료 정적 두뇌 놀이 웹앱(PWA) 3종**입니다.  
외부 CDN, 유료 API, 서버 DB 없이 순수 HTML5 + CSS3 + Vanilla ES Modules만으로 구성되어 Cloudflare Pages, GitHub Pages 등 정적 호스팅에 비용 0원으로 즉시 배포할 수 있습니다.

## 주요 특징

- **비용 0원 정적 아키텍처 + PWA 오프라인 지원**:
  - 외부 폰트·이미지·오디오·라이브러리 의존성 0개
  - `manifest.webmanifest` + 경량 Service Worker(`sw.js`)로 홈화면 앱 설치 및 오프라인 3종 플레이 지원
  - 고화질 Open Graph 공유 이미지(`assets/og-image.png`, 1200×630) 및 앱 아이콘(`assets/favicon.svg`, `icon-192.png`, `icon-512.png`) 포함
- **누구나 편한 큰글씨·고대비 접근성**:
  - 기본 본문 `19px`, 상단 고정 헤더에서 **글자 크기 3단계 (`보통` / `크게` / `아주 크게`)** 및 **소리 (`켜기` / `끄기`)** 즉시 전환 (`localStorage` 영구 저장)
  - 모든 버튼·숫자패드·선택지 최소 터치 영역 `54px × 54px` 이상, 버튼 간격 `10px+`, 따뜻한 고대비 미색 팔레트 (`#FFFDF7` / `#1A1A1A`)
  - Web Audio API 자체 합성 부드러운 효과음
  - 전면 팝업 없는 클린 하단 배너 영역 1개 및 로컬 저장 안내
- **오늘의 출석 및 기록 (`localStorage`)**: 로그인·서버 저장 없이 내 기기에만 연속 출석일, 오늘의 3종 완료 도장, 게임별 최고 기록 저장
- **카카오톡·문자 공유 & 같은 문제 친구 도전 (URL 시드)**:
  - `?game=sudoku&level=4&seed=20261128` (또는 `hwatu`, `proverb`) 링크로 접속하면 동일한 시드의 문제로 바로 시작합니다.

## 3종 게임 구성

1. **큰글씨 쉬운 스도쿠 (`sudoku`)**: `쉬움 4×4 (2×2)` / `보통 6×6 (2×3)` / `도전 9×9 (3×3)` — 시드 기반 유일해 보장 퍼즐, 대형 숫자 패드, 오답 안내, 힌트, 되돌리기
2. **화투 그림 짝맞추기 (`hwatu`)**: `쉬움 8장 (4×2)` / `보통 12장 (4×3)` / `도전 16장 (4×4)` — 자체 인라인 SVG 민화투 8쌍(송학광·매조홍단·벚꽃광·난초·보름달·국화·오동광·비광) + 큰 패 이름 병기
3. **속담 · 사자성어 빈칸 완성하기 (`proverb`)**: `속담` / `사자성어` / `종합 10문제` — 내장 정적 데이터 62문항(속담 36 + 사자성어 26), 즉시 정답 피드백 및 뜻풀이 카드

## 로컬 실행 · 검증 · 정적 빌드

```bash
cd /Users/superarchi/projects/simple-brain-games
npm start         # 로컬 미리보기 서버 (http://localhost:8090)
npm test          # 데이터 무결성 · 배포 자산 · 금기어 0건 자동 검증
npm run build:static  # dist/ 정적 배포 패키지 생성
```

## 무료 공개 출시 (Cloudflare Pages / GitHub Pages)

상세 배포 단계는 [DEPLOY.md](./DEPLOY.md)를 참고하세요.
- **라이브 서비스 (GitHub Pages)**: https://jinypia.github.io/simple-brain-games/
- **Cloudflare Pages**: `npm run build:static` 후 생성된 `dist/` 폴더를 그대로 업로드하거나 Git 연동(`Build command: npm run build:static`, `Output: dist`)
- **GitHub Pages**: `.github/workflows/deploy-pages.yml` 포함 (`main` 브랜치 push 시 자동 검증 및 배포)
