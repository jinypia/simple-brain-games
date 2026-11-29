# 정적 무료 배포 가이드 (Cloudflare Pages / GitHub Pages)

`반짝 두뇌 놀이터`는 외부 CDN·유료 API·서버 DB가 전혀 없는 순수 정적 웹앱(PWA)입니다.  
아래 명령으로 `dist/` 배포 패키지를 만든 뒤 **Cloudflare Pages** 또는 **GitHub Pages**에 비용 0원으로 즉시 공개 출시할 수 있습니다.

## 0. 배포 패키지 빌드 및 사전 검증

```bash
cd /Users/superarchi/projects/simple-brain-games
npm test
npm run build:static
```

빌드가 완료되면 `dist/` 폴더에 배포 필수 정적 파일(`index.html`, `css/`, `js/`, `assets/`, `manifest.webmanifest`, `sw.js`, `_headers`, `robots.txt`, `sitemap.xml`, `.nojekyll`)만 깔끔하게 생성됩니다.

---

## 방법 1. Cloudflare Pages 배포 (추천 · 가장 빠름)

### A. 10초 드래그 앤 드롭 즉시 출시 (Git 연결 없이 바로 공개)
1. [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Pages** → **Upload assets** 선택
2. 프로젝트 이름 입력 (예: `simple-brain-games`)
3. 로컬의 `dist/` 폴더를 그대로 드래그 앤 드롭 → **Deploy site** 클릭
4. 완료 후 발급된 `https://simple-brain-games.pages.dev` 주소로 즉시 접속 가능합니다. (`_headers` 보안/캐시 설정 자동 적용)

### B. GitHub 연동 자동 배포
1. Cloudflare Pages → **Connect to Git** → 리포지토리 선택
2. 빌드 설정 입력:
   - **Framework preset**: `None`
   - **Build command**: `npm run build:static`
   - **Build output directory**: `dist`
3. **Save and Deploy** 클릭 → 이후 `main` 브랜치에 push할 때마다 자동 배포됩니다.

---

## 방법 2. GitHub Pages 원클릭 자동 배포 (3줄 명령)

프로젝트에는 `.github/workflows/deploy-pages.yml` 워크플로우가 이미 포함되어 있어 `main` 브랜치에 푸시하면 `npm test` → `npm run build:static` → GitHub Pages 배포가 자동으로 실행됩니다.

```bash
gh auth login
gh repo create simple-brain-games --public --source=. --remote=origin --push
gh api -X POST repos/:owner/simple-brain-games/pages -f build_type=workflow
```

> 웹 UI에서 설정할 경우: GitHub 리포지토리 → **Settings** → **Pages** → **Build and deployment Source**를 **GitHub Actions**로 선택하면 됩니다.  
> 모든 자산 경로가 상대 경로(`./...`)로 설계되어 서브패스(`/simple-brain-games/`)에서도 깨지지 않고 동작합니다.

---

## 출시 후 1분 체크 (카카오톡 공유 미리보기 최적화)

1. 실제 배포 도메인(예: `https://simple-brain-games.pages.dev` 또는 `https://<아이디>.github.io/simple-brain-games`)이 확정되면 `index.html`의 `og:image`와 `twitter:image` 값을 절대 URL(`https://<배포도메인>/assets/og-image.png`)로 갱신하고 `sitemap.xml` / `robots.txt`의 도메인도 함께 맞춰 주세요.
2. 카카오톡 공유 미리보기가 바로 반영되지 않을 경우 카카오 개발자 도구(OG 캐시 초기화)에서 URL을 한 번 갱신하면 고화질 1200×630 미리보기 카드가 즉시 표시됩니다.
3. 스마트폰 브라우저에서 **홈 화면에 추가**를 누르면 아이콘(`두뇌놀이터`)으로 설치되어 오프라인에서도 인기 두뇌 놀이 6종을 그대로 즐길 수 있습니다.
