import { mountChoseongGame } from './games/choseong-game.js';
import { mountColorGame } from './games/color-game.js';
import { mountHwatuGame } from './games/hwatu-game.js';
import { mountMathGame } from './games/math-game.js';
import { mountMemoryGame } from './games/memory-game.js';
import { formatCentiseconds, mountNumrushGame } from './games/numrush-game.js';
import { mountProverbGame } from './games/proverb-game.js';
import { mountRpsGame } from './games/rps-game.js';
import { mountSudokuGame } from './games/sudoku-game.js';
import { formatTime, getTodaySeed } from './prng.js';
import { sound } from './sound.js';
import {
  getDailyCompletedCount,
  getDailyCompletedGames,
  loadState,
  updateSettings,
} from './storage.js';

const FONT_SIZES = ['normal', 'large', 'xlarge'];
const FEATURED_COUNT = 3;

export const GAME_CATALOG = [
  {
    key: 'sudoku',
    title: '큰글씨 쉬운 스도쿠',
    shortTitle: '스도쿠',
    icon: '🔢',
    tag: '두뇌 깨우기 · 숫자 놀이',
    desc: '시원한 큰 숫자로 4×4 쉬움부터 6×6, 9×9까지 차근차근 빈칸을 채워 보세요.',
    defaultLevel: '4',
    cardClass: 'card-sudoku',
    btnClass: 'btn-primary',
  },
  {
    key: 'hwatu',
    title: '화투 그림 짝맞추기',
    shortTitle: '화투 짝맞추기',
    icon: '🌸',
    tag: '즐거운 기억력 훈련',
    desc: '정겨운 민화투 그림과 큰 이름표를 보며 같은 그림 짝을 찾아 뒤집어 보세요.',
    defaultLevel: '8',
    cardClass: 'card-hwatu',
    btnClass: 'btn-hwatu',
  },
  {
    key: 'proverb',
    title: '속담 · 사자성어 빈칸 완성하기',
    shortTitle: '속담·사자성어',
    icon: '📖',
    tag: '우리말 지혜 퀴즈',
    desc: '친숙한 속담과 사자성어 빈칸을 채우고, 친절한 뜻풀이도 함께 읽어 보세요.',
    defaultLevel: 'mixed',
    cardClass: 'card-proverb',
    btnClass: 'btn-proverb',
  },
  {
    key: 'choseong',
    title: '초성 퀴즈',
    shortTitle: '초성 퀴즈',
    icon: '🔤',
    tag: '말랑말랑 어휘 퀴즈',
    desc: '주제와 커다란 초성 글자를 보고 친숙한 우리말 단어를 맞혀 보세요.',
    defaultLevel: 'all',
    cardClass: 'card-choseong',
    btnClass: 'btn-choseong',
  },
  {
    key: 'numrush',
    title: '숫자 순발력 1 to 25',
    shortTitle: '숫자 1 to 25',
    icon: '⚡',
    tag: '짜릿한 순발력 대결',
    desc: '5×5 판에 섞인 1부터 25까지 순서대로 빠르게 눌러 내 최고 기록에 도전해 보세요.',
    defaultLevel: 'classic',
    cardClass: 'card-numrush',
    btnClass: 'btn-numrush',
  },
  {
    key: 'color',
    title: '다른 색깔 찾기',
    shortTitle: '다른 색깔 찾기',
    icon: '🎨',
    tag: '시각 집중력 도전',
    desc: '45초 동안 살짝 다른 색깔 칸 하나를 찾아 단계를 높여 가는 집중력 놀이예요.',
    defaultLevel: 'classic',
    cardClass: 'card-color',
    btnClass: 'btn-color',
  },
  {
    key: 'math',
    title: '스피드 암산',
    shortTitle: '스피드 암산',
    icon: '🧮',
    tag: '빠른 암산 놀이 · 15문항',
    desc: '시원한 큰 수식을 보고 15문제를 빠르게 풀어 내 암산 기록에 도전해 보세요.',
    defaultLevel: 'easy',
    cardClass: 'card-math',
    btnClass: 'btn-math',
  },
  {
    key: 'memory',
    title: '깜빡 기억력',
    shortTitle: '깜빡 기억력',
    icon: '💡',
    tag: '반짝 기억력 · 도형과 소리',
    desc: '반짝이는 색·도형·음계 순서를 잘 보고 똑같이 따라 눌러 최고 단계에 도전해 보세요.',
    defaultLevel: 'classic',
    cardClass: 'card-memory',
    btnClass: 'btn-memory',
  },
  {
    key: 'rps',
    title: '청개구리 가위바위보',
    shortTitle: '청개구리 가위바위보',
    icon: '🐸',
    tag: '재치 만점 반전 순발력',
    desc: '이기세요! 지세요! 지시에 맞춰 20문제를 빠르게 맞히는 유쾌한 반전 가위바위보예요.',
    defaultLevel: 'classic',
    cardClass: 'card-rps',
    btnClass: 'btn-rps',
  },
];

const GAME_MAP = new Map(GAME_CATALOG.map((g) => [g.key, g]));
const ALL_KEYS = GAME_CATALOG.map((g) => g.key);
const VALID_GAMES = new Set(ALL_KEYS);

export function pickRandomFeaturedGames(
  allKeys = ALL_KEYS,
  count = FEATURED_COUNT,
  previousKeys = [],
  rng = Math.random
) {
  const uniqueKeys = [...new Set(allKeys)];
  const targetCount = Math.min(count, uniqueKeys.length);
  const prevSet = new Set(previousKeys);
  const hasComparablePrev = prevSet.size === targetCount && uniqueKeys.length > targetCount;

  const isSameSet = (picked) =>
    picked.length === prevSet.size && picked.every((k) => prevSet.has(k));

  for (let attempt = 0; attempt < 20; attempt += 1) {
    const arr = [...uniqueKeys];
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    const picked = arr.slice(0, targetCount);
    if (!hasComparablePrev || !isSameSet(picked)) {
      return picked;
    }
  }

  // 결정론적 폴백: 이전 조합에 없던 항목을 최소 1개 포함
  const notInPrev = uniqueKeys.filter((k) => !prevSet.has(k));
  const inPrev = uniqueKeys.filter((k) => prevSet.has(k));
  return [...notInPrev.slice(0, 1), ...inPrev.slice(0, targetCount - 1)];
}

let appState = null;
let activeDestroy = null;
let currentRoute = { view: 'home' };
let featuredGameKeys = [];
let allGamesExpanded = false;

let appRoot = null;
let brandHomeBtn = null;
let soundToggleBtn = null;
let fontSizeBtns = [];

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
  if (gameKey === 'choseong') {
    const entries = Object.entries(rec).filter(([, v]) => v && v.bestScore != null);
    if (entries.length === 0) return '아직 기록 없음 · 지금 시작해 보세요';
    const modeNames = { all: '전체', food_nature: '음식·자연', object_life: '사물·생활' };
    const [mode, best] = entries[0];
    return `최고 점수 (${modeNames[mode] || mode}): ${best.bestScore} / ${best.bestTotal}점`;
  }
  if (gameKey === 'numrush') {
    const best = rec.classic;
    if (!best || best.bestMs == null) return '아직 기록 없음 · 지금 시작해 보세요';
    return `최고 기록: ${formatCentiseconds(best.bestMs)}`;
  }
  if (gameKey === 'color') {
    const best = rec.classic;
    if (!best || best.bestStage == null) return '아직 기록 없음 · 지금 시작해 보세요';
    return `최고 단계: ${best.bestStage}단계 (정확도 ${best.bestAccuracy ?? 0}%)`;
  }
  if (gameKey === 'math') {
    const entries = Object.entries(rec).filter(([, v]) => v && v.bestMs != null);
    if (entries.length === 0) return '아직 기록 없음 · 지금 시작해 보세요';
    const levelNames = { easy: '쉬움', normal: '보통' };
    const [lvl, best] = entries[0];
    return `최고 기록 (${levelNames[lvl] || lvl}): ${formatCentiseconds(best.bestMs)} · ${best.bestAccuracy ?? 0}%`;
  }
  if (gameKey === 'memory') {
    const best = rec.classic;
    if (!best || best.bestStage == null) return '아직 기록 없음 · 지금 시작해 보세요';
    return `최고 기록: ${best.bestStage}단계 기억 성공`;
  }
  if (gameKey === 'rps') {
    const best = rec.classic;
    if (!best || best.bestCorrect == null) return '아직 기록 없음 · 지금 시작해 보세요';
    return `최고 기록: ${best.bestCorrect}/${best.bestTotal || 20} (${formatCentiseconds(best.bestMs)})`;
  }
  return '';
}

function cleanupActiveView() {
  if (typeof activeDestroy === 'function') {
    activeDestroy();
    activeDestroy = null;
  }
}

function renderGameCardHtml(game, isDoneToday) {
  return `
    <article class="game-card ${game.cardClass}" data-featured-card="${game.key}">
      <div class="game-card-head">
        <span class="game-card-icon" aria-hidden="true">${game.icon}</span>
        <div class="game-card-title-wrap">
          <div class="game-card-meta-row">
            <span class="game-card-tag">${game.tag}</span>
            ${isDoneToday ? '<span class="done-today-badge">✓ 오늘 완료</span>' : ''}
          </div>
          <h3 class="game-card-title">${game.title}</h3>
        </div>
      </div>
      <p class="game-card-desc">${game.desc}</p>
      <p class="game-card-record">${formatBestRecord(game.key)}</p>
      <button
        type="button"
        class="btn ${game.btnClass} btn-block"
        data-start-game="${game.key}"
        data-level="${game.defaultLevel}"
      >
        바로 시작하기 →
      </button>
    </article>
  `;
}

function renderCompactGameRowHtml(game, isDoneToday) {
  return `
    <div class="all-game-item ${game.cardClass}" data-all-game-item="${game.key}">
      <div class="all-game-info">
        <span class="all-game-icon" aria-hidden="true">${game.icon}</span>
        <div class="all-game-text">
          <div class="all-game-title-row">
            <strong class="all-game-title">${game.title}</strong>
            ${isDoneToday ? '<span class="done-today-badge">✓ 완료</span>' : ''}
          </div>
          <span class="all-game-record">${formatBestRecord(game.key)}</span>
        </div>
      </div>
      <button
        type="button"
        class="btn ${game.btnClass} all-game-play-btn"
        data-start-game="${game.key}"
        data-level="${game.defaultLevel}"
      >
        시작 →
      </button>
    </div>
  `;
}

function renderHome({ reshuffle = false, preserveScroll = false } = {}) {
  cleanupActiveView();
  appState = loadState();
  currentRoute = { view: 'home' };

  if (featuredGameKeys.length !== FEATURED_COUNT || reshuffle) {
    featuredGameKeys = pickRandomFeaturedGames(
      ALL_KEYS,
      FEATURED_COUNT,
      reshuffle ? featuredGameKeys : []
    );
  }

  const completed = appState.daily.completed;
  const completedGames = getDailyCompletedGames(appState);
  const completedCount = getDailyCompletedCount(appState);
  const stampedCount = Math.min(completedCount, 3);
  const streak = Math.max(1, appState.attendance.streak || 1);

  const stampSlots = [0, 1, 2].map((idx) => {
    const doneKey = completedGames[idx];
    const doneGame = doneKey ? GAME_MAP.get(doneKey) : null;
    return {
      slotNum: idx + 1,
      done: Boolean(doneGame),
      icon: doneGame ? doneGame.icon : '⭐',
      label: doneGame ? doneGame.shortTitle : `${idx + 1}번째 놀이`,
      stateText: doneGame ? '도장 쾅!' : '아무 놀이 도전',
    };
  });

  const stampsHtml = stampSlots
    .map(
      (item) => `
      <div class="stamp-item ${item.done ? 'is-done' : ''}">
        <div class="stamp-circle" aria-hidden="true">
          ${item.done ? '<span class="stamp-mark">완료</span>' : `<span class="stamp-icon">${item.icon}</span>`}
        </div>
        <span class="stamp-label">${item.label}</span>
        <span class="stamp-state">${item.stateText}</span>
      </div>
    `
    )
    .join('');

  const featuredCardsHtml = featuredGameKeys
    .map((key) => {
      const game = GAME_MAP.get(key);
      return renderGameCardHtml(game, Boolean(completed[key]));
    })
    .join('');

  const allGamesHtml = GAME_CATALOG.map((game) =>
    renderCompactGameRowHtml(game, Boolean(completed[game.key]))
  ).join('');

  let clearNoteHtml = '';
  if (completedCount >= GAME_CATALOG.length) {
    clearNoteHtml =
      '<p class="all-clear-note">🏆 오늘 준비된 두뇌 놀이 9종을 모두 완주하셨어요! 정말 대단해요!</p>';
  } else if (completedCount >= 3) {
    clearNoteHtml =
      '<p class="all-clear-note">🎉 오늘의 두뇌 놀이 3판을 모두 달성하셨어요! 정말 멋져요!</p>';
  }

  appRoot.innerHTML = `
    <section class="home-shell">
      <div class="hero-card">
        <div class="hero-top-row">
          <span class="today-date">${formatKoreanDate()}</span>
          <span class="streak-badge">🔥 연속 ${streak}일째 출석 중</span>
        </div>
        <h1 class="hero-title">오늘의 두뇌 놀이, 가볍게 한 판!</h1>
        <p class="hero-desc">
          회원가입 없이 바로 즐기는 인기 두뇌 놀이 9종이에요. 마음에 드는 놀이 3판을 골라 오늘의 도장을 모아 보세요!
        </p>

        <div class="stamps-board" aria-label="오늘 완료한 놀이 현황">
          <div class="stamps-header">
            <strong>오늘 완료한 놀이 (아무 3종)</strong>
            <span class="stamps-counter">${stampedCount} / 3 완료${
              completedCount > 3 ? ` · 총 ${completedCount}종` : ''
            }</span>
          </div>
          <div class="stamps-grid">
            ${stampsHtml}
          </div>
          ${clearNoteHtml}
        </div>
      </div>

      <div class="games-section-header">
        <div class="games-section-title-group">
          <h2>오늘의 추천 놀이 3종</h2>
          <p>9종 중 오늘 즐길 3가지를 골라 드렸어요. 원하시는 놀이를 눌러 바로 시작하세요.</p>
        </div>
        <button
          type="button"
          class="btn btn-shuffle"
          id="shuffle-featured-btn"
          data-action="shuffle-featured"
        >
          🎲 다른 게임 추천받기
        </button>
      </div>

      <div class="game-cards-grid" data-featured-grid>
        ${featuredCardsHtml}
      </div>

      <section class="all-games-section" aria-label="전체 놀이 보기 총 9종">
        <button
          type="button"
          class="btn btn-outline btn-block all-games-toggle-btn"
          id="toggle-all-games-btn"
          data-action="toggle-all-games"
          aria-expanded="${String(allGamesExpanded)}"
          aria-controls="all-games-panel"
        >
          <span>📋 전체 게임 보기 (총 ${GAME_CATALOG.length}종)</span>
          <span class="toggle-chevron" aria-hidden="true">${allGamesExpanded ? '▲ 접기' : '▼ 펼치기'}</span>
        </button>

        <div
          id="all-games-panel"
          class="all-games-panel ${allGamesExpanded ? 'is-open' : ''}"
          ${allGamesExpanded ? '' : 'hidden'}
        >
          <p class="all-games-panel-desc">원하는 놀이를 아래 전체 목록에서 바로 찾아 시작할 수 있어요.</p>
          <div class="all-games-list">
            ${allGamesHtml}
          </div>
        </div>
      </section>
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

  const shuffleBtn = appRoot.querySelector('[data-action="shuffle-featured"]');
  if (shuffleBtn) {
    shuffleBtn.addEventListener('click', () => {
      sound.playTap();
      renderHome({ reshuffle: true, preserveScroll: true });
    });
  }

  const toggleAllBtn = appRoot.querySelector('[data-action="toggle-all-games"]');
  const allGamesPanel = appRoot.querySelector('#all-games-panel');
  if (toggleAllBtn && allGamesPanel) {
    toggleAllBtn.addEventListener('click', () => {
      sound.playTap();
      allGamesExpanded = !allGamesExpanded;
      toggleAllBtn.setAttribute('aria-expanded', String(allGamesExpanded));
      const chev = toggleAllBtn.querySelector('.toggle-chevron');
      if (chev) chev.textContent = allGamesExpanded ? '▲ 접기' : '▼ 펼치기';
      allGamesPanel.hidden = !allGamesExpanded;
      allGamesPanel.classList.toggle('is-open', allGamesExpanded);
    });
  }

  if (!preserveScroll) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function exitToHome() {
  if (window.location.search) {
    window.history.replaceState({}, '', window.location.pathname);
  }
  renderHome({ reshuffle: false, preserveScroll: false });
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
  } else if (game === 'choseong') {
    activeDestroy = mountChoseongGame(mountProps);
  } else if (game === 'numrush') {
    activeDestroy = mountNumrushGame(mountProps);
  } else if (game === 'color') {
    activeDestroy = mountColorGame(mountProps);
  } else if (game === 'math') {
    activeDestroy = mountMathGame(mountProps);
  } else if (game === 'memory') {
    activeDestroy = mountMemoryGame(mountProps);
  } else if (game === 'rps') {
    activeDestroy = mountRpsGame(mountProps);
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
  appState = loadState();
  appRoot = document.getElementById('app-main');
  brandHomeBtn = document.getElementById('brand-home-btn');
  soundToggleBtn = document.getElementById('sound-toggle-btn');
  fontSizeBtns = Array.from(document.querySelectorAll('[data-font-size]'));

  if (!appRoot) return;

  applySettingsToDom();
  initHeaderControls();
  registerServiceWorker();

  const params = new URLSearchParams(window.location.search);
  const gameParam = params.get('game');
  const modeOrLevelParam = params.get('mode') || params.get('level');
  const seedParam = params.get('seed');

  if (gameParam && VALID_GAMES.has(gameParam)) {
    startGame({
      game: gameParam,
      level: modeOrLevelParam || undefined,
      seed: seedParam || getTodaySeed(),
      isChallenge: Boolean(seedParam),
    });
  } else {
    renderHome({ reshuffle: true });
  }
}

if (typeof document !== 'undefined') {
  boot();
}
