/**
 * 외부 패키지 없이 로컬 Chrome(CDP)을 이용해
 * 고해상도 OG 이미지(1200x630) 및 PWA 아이콘(192x192, 512x512)을 생성합니다.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const assetsDir = path.join(projectRoot, 'assets');

const CHROME_BIN =
  process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DEBUG_PORT = 9235;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForDevTools(port, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const list = await res.json();
        const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) return page.webSocketDebuggerUrl;
      }
    } catch {
      // retry
    }
    await sleep(120);
  }
  throw new Error('Chrome DevTools 연결 시간 초과');
}

function buildOgHtml() {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1200px;
    height: 630px;
    overflow: hidden;
    background: linear-gradient(135deg, #FFFDF7 0%, #FBF3E2 100%);
    font-family: 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif;
    color: #1A1A1A;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
  }
  .frame {
    width: 1120px;
    height: 550px;
    background: #FFFFFF;
    border: 6px solid #1B6B4A;
    border-radius: 36px;
    padding: 34px 46px 32px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    box-shadow: 0 20px 50px rgba(27, 107, 74, 0.14);
    position: relative;
    overflow: hidden;
  }
  .decor-circle-1 {
    position: absolute;
    top: -80px;
    right: -60px;
    width: 280px;
    height: 280px;
    border-radius: 50%;
    background: #FEF3C7;
    opacity: 0.75;
  }
  .decor-circle-2 {
    position: absolute;
    bottom: -90px;
    right: 120px;
    width: 210px;
    height: 210px;
    border-radius: 50%;
    background: #DCFCE7;
    opacity: 0.7;
  }
  .header-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    position: relative;
    z-index: 2;
  }
  .brand-left {
    display: flex;
    align-items: center;
    gap: 18px;
  }
  .sun-badge {
    width: 72px;
    height: 72px;
    border-radius: 20px;
    background: linear-gradient(135deg, #1B6B4A, #114C34);
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 8px 18px rgba(27, 107, 74, 0.28);
    flex-shrink: 0;
  }
  .pill {
    display: inline-flex;
    align-items: center;
    padding: 10px 24px;
    border-radius: 999px;
    background: #FEF3C7;
    border: 3px solid #F59E0B;
    color: #78350F;
    font-size: 25px;
    font-weight: 900;
    letter-spacing: -0.01em;
    white-space: nowrap;
  }
  .title-block {
    position: relative;
    z-index: 2;
  }
  .main-title {
    font-size: 56px;
    font-weight: 900;
    letter-spacing: -0.03em;
    color: #1A1A1A;
    line-height: 1.08;
    margin-bottom: 4px;
  }
  .main-title span {
    color: #1B6B4A;
  }
  .subtitle {
    font-size: 23px;
    font-weight: 700;
    color: #3F3A34;
    line-height: 1.3;
    letter-spacing: -0.02em;
  }
  .cards-row {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 16px 18px;
    position: relative;
    z-index: 2;
    margin-top: 14px;
  }
  .mini-card {
    border-radius: 18px;
    padding: 16px 16px;
    border: 3px solid;
    display: flex;
    align-items: center;
    gap: 14px;
    background: #FFFDF7;
  }
  .mini-sudoku { border-color: #1B6B4A; background: #ECFDF5; }
  .mini-hwatu { border-color: #B91C1C; background: #FEF2F2; }
  .mini-proverb { border-color: #23468C; background: #EFF6FF; }
  .mini-choseong { border-color: #6D28D9; background: #F5F3FF; }
  .mini-numrush { border-color: #C2410C; background: #FFF7ED; }
  .mini-color { border-color: #0F766E; background: #F0FDFA; }
  .mini-math { border-color: #0369A1; background: #F0F9FF; }
  .mini-memory { border-color: #B45309; background: #FFFBEB; }
  .mini-rps { border-color: #15803D; background: #F0FDF4; }
  .mini-icon {
    width: 46px;
    height: 46px;
    border-radius: 13px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 19px;
    font-weight: 900;
    color: #FFFFFF;
    flex-shrink: 0;
  }
  .mini-sudoku .mini-icon { background: #1B6B4A; }
  .mini-hwatu .mini-icon { background: #B91C1C; }
  .mini-proverb .mini-icon { background: #23468C; }
  .mini-choseong .mini-icon { background: #6D28D9; }
  .mini-numrush .mini-icon { background: #C2410C; }
  .mini-color .mini-icon { background: #0F766E; }
  .mini-math .mini-icon { background: #0369A1; }
  .mini-memory .mini-icon { background: #B45309; }
  .mini-rps .mini-icon { background: #15803D; }
  .mini-label {
    font-size: 21px;
    font-weight: 900;
    color: #1A1A1A;
    line-height: 1.2;
  }
  .mini-sub {
    font-size: 15px;
    font-weight: 700;
    color: #4B453D;
    margin-top: 2px;
  }
</style>
</head>
<body>
  <div class="frame">
    <div class="decor-circle-1"></div>
    <div class="decor-circle-2"></div>
    <div class="header-row">
      <div class="brand-left">
        <div class="sun-badge">
          <svg viewBox="0 0 64 64" width="50" height="50">
            <g stroke="#FDE68A" stroke-width="4" stroke-linecap="round">
              <line x1="32" y1="4" x2="32" y2="11" />
              <line x1="32" y1="53" x2="32" y2="60" />
              <line x1="4" y1="32" x2="11" y2="32" />
              <line x1="53" y1="32" x2="60" y2="32" />
              <line x1="12" y1="12" x2="17" y2="17" />
              <line x1="47" y1="47" x2="52" y2="52" />
              <line x1="52" y1="12" x2="47" y2="17" />
              <line x1="17" y1="47" x2="12" y2="52" />
            </g>
            <circle cx="32" cy="32" r="16" fill="#FBBF24" stroke="#FFFDF7" stroke-width="3" />
            <path d="M32 20 L34.8 29.2 L44 32 L34.8 34.8 L32 44 L29.2 34.8 L20 32 L29.2 29.2 Z" fill="#FFFDF7" />
          </svg>
        </div>
        <div class="title-block">
          <h1 class="main-title"><span>반짝</span> 두뇌 놀이터</h1>
          <p class="subtitle">로그인 없이 1초 시작 · 매일 새로 즐기는 큰글씨 두뇌 놀이</p>
        </div>
      </div>
      <div class="pill">무료 인기 두뇌 놀이 9종</div>
    </div>

    <div class="cards-row">
      <div class="mini-card mini-sudoku">
        <div class="mini-icon">4×4</div>
        <div>
          <div class="mini-label">큰글씨 스도쿠</div>
          <div class="mini-sub">4×4 · 6×6 · 9×9</div>
        </div>
      </div>
      <div class="mini-card mini-hwatu">
        <div class="mini-icon">光</div>
        <div>
          <div class="mini-label">화투 짝맞추기</div>
          <div class="mini-sub">민화투 그림 8쌍</div>
        </div>
      </div>
      <div class="mini-card mini-proverb">
        <div class="mini-icon">말</div>
        <div>
          <div class="mini-label">속담·사자성어</div>
          <div class="mini-sub">우리말 빈칸 퀴즈</div>
        </div>
      </div>
      <div class="mini-card mini-choseong">
        <div class="mini-icon">초성</div>
        <div>
          <div class="mini-label">초성 퀴즈</div>
          <div class="mini-sub">6개 주제 66문항</div>
        </div>
      </div>
      <div class="mini-card mini-numrush">
        <div class="mini-icon">25</div>
        <div>
          <div class="mini-label">숫자 1 to 25</div>
          <div class="mini-sub">5×5 순발력 기록</div>
        </div>
      </div>
      <div class="mini-card mini-color">
        <div class="mini-icon">색</div>
        <div>
          <div class="mini-label">다른 색깔 찾기</div>
          <div class="mini-sub">45초 시각 집중력</div>
        </div>
      </div>
      <div class="mini-card mini-math">
        <div class="mini-icon">+×</div>
        <div>
          <div class="mini-label">스피드 암산</div>
          <div class="mini-sub">15문항 빠른 계산</div>
        </div>
      </div>
      <div class="mini-card mini-memory">
        <div class="mini-icon">●▲</div>
        <div>
          <div class="mini-label">깜빡 기억력</div>
          <div class="mini-sub">도형·음계 순서 기억</div>
        </div>
      </div>
      <div class="mini-card mini-rps">
        <div class="mini-icon">승패</div>
        <div>
          <div class="mini-label">청개구리 가위바위보</div>
          <div class="mini-sub">20문항 반전 순발력</div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function buildIconHtml(size) {
  const radius = Math.round(size * 0.22);
  const titleSize = Math.round(size * 0.175);
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: ${size}px;
    height: ${size}px;
    overflow: hidden;
    background: linear-gradient(145deg, #1B6B4A 0%, #114C34 100%);
    font-family: 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    position: relative;
  }
  .inner {
    width: ${Math.round(size * 0.88)}px;
    height: ${Math.round(size * 0.88)}px;
    border-radius: ${radius}px;
    border: ${Math.max(3, Math.round(size * 0.018))}px solid rgba(254, 243, 199, 0.55);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: ${Math.round(size * 0.04)}px;
  }
  .label {
    color: #FFFDF7;
    font-size: ${titleSize}px;
    font-weight: 900;
    letter-spacing: -0.02em;
    line-height: 1;
  }
</style>
</head>
<body>
  <div class="inner">
    <svg viewBox="0 0 120 120" width="${Math.round(size * 0.54)}" height="${Math.round(size * 0.54)}">
      <g stroke="#FDE68A" stroke-width="7" stroke-linecap="round">
        <line x1="60" y1="8" x2="60" y2="20" />
        <line x1="60" y1="100" x2="60" y2="112" />
        <line x1="8" y1="60" x2="20" y2="60" />
        <line x1="100" y1="60" x2="112" y2="60" />
        <line x1="23" y1="23" x2="31" y2="31" />
        <line x1="89" y1="89" x2="97" y2="97" />
        <line x1="97" y1="23" x2="89" y2="31" />
        <line x1="31" y1="89" x2="23" y2="97" />
      </g>
      <circle cx="60" cy="60" r="32" fill="#FBBF24" stroke="#FFFDF7" stroke-width="5" />
      <path d="M60 36 L65.5 54.5 L84 60 L65.5 65.5 L60 84 L54.5 65.5 L36 60 L54.5 54.5 Z" fill="#FFFDF7" />
    </svg>
    <div class="label">두뇌놀이터</div>
  </div>
</body>
</html>`;
}

async function run() {
  fs.mkdirSync(assetsDir, { recursive: true });

  const chrome = spawn(
    CHROME_BIN,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      `--remote-debugging-port=${DEBUG_PORT}`,
      '--user-data-dir=/tmp/sbg-asset-gen',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );

  try {
    const wsUrl = await waitForDevTools(DEBUG_PORT);
    const ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', reject, { once: true });
    });

    let nextId = 1;
    const pending = new Map();
    ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(evt.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });

    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = nextId++;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });

    await send('Page.enable');

    async function renderPng(html, width, height, outFile) {
      await send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: false,
      });
      const dataUrl = `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
      await send('Page.navigate', { url: dataUrl });
      await sleep(300);
      const { data } = await send('Page.captureScreenshot', {
        format: 'png',
        clip: { x: 0, y: 0, width, height, scale: 1 },
      });
      const buf = Buffer.from(data, 'base64');
      fs.writeFileSync(outFile, buf);
      console.log(`생성 완료: ${path.relative(projectRoot, outFile)} (${width}x${height}, ${(buf.length / 1024).toFixed(1)} KB)`);
    }

    await renderPng(buildOgHtml(), 1200, 630, path.join(assetsDir, 'og-image.png'));
    await renderPng(buildIconHtml(192), 192, 192, path.join(assetsDir, 'icon-192.png'));
    await renderPng(buildIconHtml(512), 512, 512, path.join(assetsDir, 'icon-512.png'));

    ws.close();
  } finally {
    chrome.kill('SIGTERM');
    await new Promise((resolve) => {
      chrome.once('exit', resolve);
      setTimeout(resolve, 1000);
    });
    try {
      fs.rmSync('/tmp/sbg-asset-gen', { recursive: true, force: true });
    } catch {
      // ignore temp cleanup error
    }
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
