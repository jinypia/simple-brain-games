import { mountHwatuGame } from './games/hwatu-game.js';
import { mountProverbGame } from './games/proverb-game.js';
import { mountSudokuGame } from './games/sudoku-game.js';
import { formatTime, getTodaySeed } from './prng.js';
import { sound } from './sound.js';
import { getDailyCompletedCount, loadState, updateSettings } from './storage.js';

const FONT_SIZES = ['normal', 'large', 'xlarge'];
const VALID_GAMES = new Set(['sudoku', 'hwatu', 'proverb']);

let appState = loadState();
let activeDestroy = null;
let currentRoute = { view: 'home' };

const appRoot = document.getElementById('app-main');
const brandHomeBtn = document.getElementById('brand-home-btn');
const soundToggleBtn = document.getElementById('sound-toggle-btn');
const fontSizeBtns = Array.from(document.querySelectorAll('[data-font-size]'));

function formatKoreanDate(date = new Date()) {
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일 (${days[date.getDay()]})`;
}

function applySettingsToDom() {
  const { fontSize, soundEnabled } = appState.settings;
  const safeSize = FONT_SIZES.includes(fontSize) ? fontSize : 'normal';
  document.documentElement.setAttribute('data-font-size', safeSize);

  fontSizeBtns.forEach((btn) => {
    const active = btn.getAttribute('data-font-size') === safeSize;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  sound.setEnabled(soundEnabled);
  if (soundToggleBtn) {
    soundToggleBtn.setAttribute('aria-pressed', String(soundEnabled));
    soundToggleBtn.classList.toggle('is-muted', !soundEnabled);
    soundToggleBtn.innerHTML = soundEnabled
      ? '<span aria-hidden="true">🔊</span> 소리 켜기'
      : '<span aria-hidden="true">🔇</span> 소리 끄기';
  }
}

function formatBestRecord(gameKey) {
  const rec = appState.records[gameKey] || {};
  if (gameKey === 'sudoku') {
    const entries = Object.entries(rec).filter(([, v]) => v && v.bestSeconds != null);
    if (entries.length === 0) return '아직 기록 없음 · 지금 시작해 보세요';
    const [lvl, best] = entries[0];
    return `최고 기록 (${lvl}×${lvl}): ${formatTime(best.bestSeconds)}`;
  }
  if (gameKey === 'hwatu') {
    const entries = Object.entries(rec).filter(([, v]) => v && v.bestSeconds != null);
    if (entries.length === 0) return '아직 기록 없음 · 지금 시작해 보세요';
    const [lvl, best] = entries[0];
    return `최고 기록 (${lvl}장): ${formatTime(best.bestSeconds)} · ${best.bestAttempts}회`;
  }
  if (gameKey === 'proverb') {
    const entries = Object.entries(rec).filter(([, v]) => v && v.bestScore != null);
    if (entries.length === 0) return '아직 기록 없음 · 지금 시작해 보세요';
    const modeNames = { proverb: '속담', idiom: '사자성어', mixed: '종합' };
    const [mode, best] = entries[0];
    return `최고 점수 (${modeNames[mode] || mode}): ${best.bestScore} / ${best.bestTotal}점`;
  }
  return '';
}

function cleanupActiveView() {
  if (typeof activeDestroy === 'function') {
    activeDestroy();
    activeDestroy = null;
  }
}

function renderHome() {
  cleanupActiveView();
  appState = loadState();
  currentRoute = { view: 'home' };

  const completed = appState.daily.completed;
  const completedCount = getDailyCompletedCount(appState);
  const streak = Math.max(1, appState.attendance.streak || 1);

  const stampItems = [
    { key: 'sudoku', label: '스도쿠', icon: '🔢', done: completed.sudoku },
    { key: 'hwatu', label: '화투 짝맞추기', icon: '🌸', done: completed.hwatu },
    { key: 'proverb', label: '속담·사자성어', icon: '📖', done: completed.proverb },
  ];

  const stampsHtml = stampItems
    .map(
      (item) => `
      <div class="stamp-item ${item.done ? 'is-done' : ''}">
        <div class="stamp-circle" aria-hidden="true">
          ${item.done ? '<span class="stamp-mark">완료</span>' : `<span class="stamp-icon">${item.icon}</span>`}
        </div>
        <span class="stamp-label">${item.label}</span>
        <span class="stamp-state">${item.done ? '도장 쾅!' : '도전 전'}</span>
      </div>
    `
    )
    .join('');

  appRoot.innerHTML = `
    <section class="home-shell">
      <div class="hero-card">
        <div class="hero-top-row">
          <span class="today-date">${formatKoreanDate()}</span>
          <span class="streak-badge">🔥 연속 ${streak}일째 출석 중</span>
        </div>
        <h1 class="hero-title">오늘의 두뇌 놀이, 가볍게 한 판!</h1>
        <p class="hero-desc">
          회원가입 없이 바로 즐기는 반짝 두뇌 놀이터예요. 오늘 도장 3개를 모아 볼까요?
        </p>

        <div class="stamps-board" aria-label="오늘의 3종 놀이 완료 현황">
          <div class="stamps-header">
            <strong>오늘의 완료 도장</strong>
            <span class="stamps-counter">${completedCount} / 3 완료</span>
          </div>
          <div class="stamps-grid">
            ${stampsHtml}
          </div>
          ${
            completedCount === 3
              ? '<p class="all-clear-note">🎉 오늘의 두뇌 놀이 3종을 모두 완주하셨어요! 정말 멋져요!</p>'
              : ''
          }
        </div>
      </div>

      <div class="games-section-header">
        <h2>재미있는 하루 한 판 고르기</h2>
        <p>원하시는 놀이를 한 번만 누르면 바로 시작합니다.</p>
      </div>

      <div class="game-cards-grid">
        <article class="game-card card-sudoku">
          <div class="game-card-head">
            <span class="game-card-icon" aria-hidden="true">🔢</span>
            <div>
              <span class="game-card-tag">두뇌 깨우기 · 숫자 놀이</span>
              <h3 class="game-card-title">큰글씨 쉬운 스도쿠</h3>
            </div>
          </div>
          <p class="game-card-desc">
            시원한 큰 숫자로 4×4 쉬움부터 6×6, 9×9까지 차근차근 빈칸을 채워 보세요.
          </p>
          <p class="game-card-record">${formatBestRecord('sudoku')}</p>
          <button type="button" class="btn btn-primary btn-block" data-start-game="sudoku" data-level="4">
            바로 시작하기 →
          </button>
        </article>

        <article class="game-card card-hwatu">
          <div class="game-card-head">
            <span class="game-card-icon" aria-hidden="true">🌸</span>
            <div>
              <span class="game-card-tag">즐거운 기억력 훈련</span>
              <h3 class="game-card-title">화투 그림 짝맞추기</h3>
            </div>
          </div>
          <p class="game-card-desc">
            정겨운 민화투 그림과 큰 이름표를 보며 같은 그림 짝을 찾아 뒤집어 보세요.
          </p>
          <p class="game-card-record">${formatBestRecord('hwatu')}</p>
          <button type="button" class="btn btn-hwatu btn-block" data-start-game="hwatu" data-level="8">
            바로 시작하기 →
          </button>
        </article>

        <article class="game-card card-proverb">
          <div class="game-card-head">
            <span class="game-card-icon" aria-hidden="true">📖</span>
            <div>
              <span class="game-card-tag">우리말 지혜 퀴즈</span>
              <h3 class="game-card-title">속담 · 사자성어 빈칸 완성하기</h3>
            </div>
          </div>
          <p class="game-card-desc">
            친숙한 속담과 사자성어 빈칸을 채우고, 친절한 뜻풀이도 함께 읽어 보세요.
          </p>
          <p class="game-card-record">${formatBestRecord('proverb')}</p>
          <button type="button" class="btn btn-proverb btn-block" data-start-game="proverb" data-level="mixed">
            바로 시작하기 →
          </button>
        </article>
      </div>
    </section>
  `;

  appRoot.querySelectorAll('[data-start-game]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const game = btn.getAttribute('data-start-game');
      const level = btn.getAttribute('data-level');
      sound.playTap();
      startGame({ game, level, seed: getTodaySeed(), isChallenge: false });
    });
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function exitToHome() {
  if (window.location.search) {
    window.history.replaceState({}, '', window.location.pathname);
  }
  renderHome();
}

function startGame({ game, level, seed, isChallenge = false }) {
  cleanupActiveView();
  currentRoute = { view: 'game', game, level, seed, isChallenge };

  const mountProps = {
    container: appRoot,
    level,
    seed: seed || getTodaySeed(),
    isChallenge,
    onExit: exitToHome,
    onStateUpdated: () => {
      appState = loadState();
    },
  };

  if (game === 'sudoku') {
    activeDestroy = mountSudokuGame(mountProps);
  } else if (game === 'hwatu') {
    activeDestroy = mountHwatuGame(mountProps);
  } else if (game === 'proverb') {
    activeDestroy = mountProverbGame(mountProps);
  } else {
    renderHome();
    return;
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function initHeaderControls() {
  if (brandHomeBtn) {
    brandHomeBtn.addEventListener('click', () => {
      sound.playTap();
      exitToHome();
    });
  }

  fontSizeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const size = btn.getAttribute('data-font-size');
      if (!FONT_SIZES.includes(size)) return;
      appState = updateSettings({ fontSize: size });
      applySettingsToDom();
      sound.playTap();
    });
  });

  if (soundToggleBtn) {
    soundToggleBtn.addEventListener('click', () => {
      const next = !appState.settings.soundEnabled;
      appState = updateSettings({ soundEnabled: next });
      applySettingsToDom();
      if (next) sound.playTap();
    });
  }
}

function registerServiceWorker() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  const isSecure =
    window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';
  if (!isSecure) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
      // 일부 인앱 브라우저에서 Service Worker 미지원 시 조용히 무시
    });
  });
}

function boot() {
  applySettingsToDom();
  initHeaderControls();
  registerServiceWorker();

  const params = new URLSearchParams(window.location.search);
  const gameParam = params.get('game');
  const levelParam = params.get('level');
  const seedParam = params.get('seed');

  if (gameParam && VALID_GAMES.has(gameParam)) {
    startGame({
      game: gameParam,
      level: levelParam || undefined,
      seed: seedParam || getTodaySeed(),
      isChallenge: Boolean(seedParam),
    });
  } else {
    renderHome();
  }
}

boot();
