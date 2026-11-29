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
import { showToast } from './share.js';
import { sound } from './sound.js';
import {
  clearAllRecords,
  getGamePrimaryBest,
  getRecordedGameCount,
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
let clearModalOpen = false;

let appRoot = null;
let brandHomeBtn = null;
let soundToggleBtn = null;
let fontSizeBtns = [];

function formatKoreanDate(date = new Date()) {
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일 (${days[date.getDay()]})`;
}

function applySettingsToDom() {
  const { fontSize, soundOn } = appState.settings;
  const safeSize = FONT_SIZES.includes(fontSize) ? fontSize : 'normal';
  document.documentElement.setAttribute('data-font-size', safeSize);

  fontSizeBtns.forEach((btn) => {
    const active = btn.getAttribute('data-font-size') === safeSize;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  sound.setEnabled(soundOn);
  if (soundToggleBtn) {
    soundToggleBtn.setAttribute('aria-pressed', String(soundOn));
    soundToggleBtn.classList.toggle('is-muted', !soundOn);
    soundToggleBtn.innerHTML = soundOn
      ? '<span aria-hidden="true">🔊</span> 소리 켜기'
      : '<span aria-hidden="true">🔇</span> 소리 끄기';
  }
}

export function getBestRecordDisplay(state, gameKey) {
  const primary = getGamePrimaryBest(state, gameKey);
  if (!primary) {
    return {
      hasRecord: false,
      level: null,
      shortValue: '기록 없음 · 도전하기',
      badgeText: '첫 기록 도전',
    };
  }

  const { level, record } = primary;

  if (gameKey === 'sudoku') {
    const t = formatTime(record.bestSeconds);
    return {
      hasRecord: true,
      level,
      shortValue: `${t} (${level}×${level})`,
      badgeText: `최고 기록 (${level}×${level}): ${t}`,
    };
  }

  if (gameKey === 'hwatu') {
    const t = formatTime(record.bestSeconds);
    const att = record.bestAttempts ? ` · ${record.bestAttempts}회` : '';
    return {
      hasRecord: true,
      level,
      shortValue: `${t} (${level}장)`,
      badgeText: `최고 기록 (${level}장): ${t}${att}`,
    };
  }

  if (gameKey === 'proverb') {
    const modeNames = { proverb: '속담', idiom: '사자성어', mixed: '종합' };
    const modeLabel = modeNames[level] || level;
    const scoreStr = `${record.bestScore}/${record.bestTotal}점`;
    return {
      hasRecord: true,
      level,
      shortValue: scoreStr,
      badgeText: `최고 기록 (${modeLabel}): ${scoreStr}`,
    };
  }

  if (gameKey === 'choseong') {
    const modeNames = { all: '전체', food_nature: '음식·자연', object_life: '사물·생활' };
    const modeLabel = modeNames[level] || level;
    const scoreStr = `${record.bestScore}/${record.bestTotal}점`;
    const timeStr = record.bestSeconds ? ` · ${formatTime(record.bestSeconds)}` : '';
    return {
      hasRecord: true,
      level,
      shortValue: scoreStr,
      badgeText: `최고 기록 (${modeLabel}): ${scoreStr}${timeStr}`,
    };
  }

  if (gameKey === 'numrush') {
    const t = formatCentiseconds(record.bestMs);
    return {
      hasRecord: true,
      level,
      shortValue: t,
      badgeText: `최고 기록: ${t}`,
    };
  }

  if (gameKey === 'color') {
    return {
      hasRecord: true,
      level,
      shortValue: `${record.bestStage}단계`,
      badgeText: `최고 기록: ${record.bestStage}단계 (정확도 ${record.bestAccuracy ?? 0}%)`,
    };
  }

  if (gameKey === 'math') {
    const levelNames = { easy: '쉬움', normal: '보통' };
    const levelLabel = levelNames[level] || level;
    const t = formatCentiseconds(record.bestMs);
    return {
      hasRecord: true,
      level,
      shortValue: `${t} (${record.bestCorrect}/${record.bestTotal})`,
      badgeText: `최고 기록 (${levelLabel}): ${t} · ${record.bestAccuracy ?? 0}%`,
    };
  }

  if (gameKey === 'memory') {
    return {
      hasRecord: true,
      level,
      shortValue: `${record.bestStage}단계`,
      badgeText: `최고 기록: ${record.bestStage}단계 기억 성공`,
    };
  }

  if (gameKey === 'rps') {
    const t = formatCentiseconds(record.bestMs);
    const total = record.bestTotal || 20;
    return {
      hasRecord: true,
      level,
      shortValue: `${record.bestCorrect}/${total} · ${t}`,
      badgeText: `최고 기록: ${record.bestCorrect}/${total} (${t})`,
    };
  }

  return {
    hasRecord: false,
    level: null,
    shortValue: '기록 없음 · 도전하기',
    badgeText: '첫 기록 도전',
  };
}

function cleanupActiveView() {
  if (typeof activeDestroy === 'function') {
    activeDestroy();
    activeDestroy = null;
  }
}

function renderBestBadgeHtml(gameKey, display, compact = false) {
  if (display.hasRecord) {
    return `
      <div class="best-record-badge has-record ${compact ? 'is-compact' : ''}" data-best-badge="${gameKey}">
        <span class="best-record-icon" aria-hidden="true">🏆</span>
        <span class="best-record-text">${display.badgeText}</span>
      </div>
    `;
  }
  return `
    <div class="best-record-badge is-first ${compact ? 'is-compact' : ''}" data-best-badge="${gameKey}">
      <span class="best-record-icon" aria-hidden="true">✨</span>
      <span class="best-record-text">${display.badgeText}</span>
    </div>
  `;
}

function renderHallChipHtml(game, display) {
  const targetLevel = display.level || game.defaultLevel;
  return `
    <button
      type="button"
      class="hall-chip ${display.hasRecord ? 'has-record' : 'is-empty'} ${game.cardClass}"
      data-hall-item="${game.key}"
      data-start-game="${game.key}"
      data-level="${targetLevel}"
      aria-label="${game.shortTitle} ${display.hasRecord ? `최고 기록 ${display.shortValue} - 다시 도전하기` : '기록 없음 - 도전하기'}"
    >
      <span class="hall-chip-top">
        <span class="hall-chip-icon" aria-hidden="true">${game.icon}</span>
        <span class="hall-chip-name">${game.shortTitle}</span>
      </span>
      <span class="hall-chip-value">
        ${display.hasRecord ? `<span class="hall-trophy" aria-hidden="true">🏆</span> ${display.shortValue}` : '기록 없음 · 도전하기'}
      </span>
    </button>
  `;
}

function renderGameCardHtml(game, display) {
  return `
    <article class="game-card ${game.cardClass}" data-featured-card="${game.key}">
      <div class="game-card-head">
        <span class="game-card-icon" aria-hidden="true">${game.icon}</span>
        <div class="game-card-title-wrap">
          <div class="game-card-meta-row">
            <span class="game-card-tag">${game.tag}</span>
          </div>
          <h3 class="game-card-title">${game.title}</h3>
        </div>
      </div>
      <p class="game-card-desc">${game.desc}</p>
      ${renderBestBadgeHtml(game.key, display, false)}
      <button
        type="button"
        class="btn ${game.btnClass} btn-block"
        data-start-game="${game.key}"
        data-level="${display.level || game.defaultLevel}"
      >
        바로 시작하기 →
      </button>
    </article>
  `;
}

function renderCompactGameRowHtml(game, display) {
  return `
    <div class="all-game-item ${game.cardClass}" data-all-game-item="${game.key}">
      <div class="all-game-info">
        <span class="all-game-icon" aria-hidden="true">${game.icon}</span>
        <div class="all-game-text">
          <div class="all-game-title-row">
            <strong class="all-game-title">${game.title}</strong>
          </div>
          ${renderBestBadgeHtml(game.key, display, true)}
        </div>
      </div>
      <button
        type="button"
        class="btn ${game.btnClass} all-game-play-btn"
        data-start-game="${game.key}"
        data-level="${display.level || game.defaultLevel}"
      >
        시작 →
      </button>
    </div>
  `;
}

function renderClearModalHtml() {
  if (!clearModalOpen) return '';
  return `
    <div class="modal-backdrop" data-clear-modal role="dialog" aria-modal="true" aria-labelledby="clear-modal-title">
      <div class="modal-card">
        <h3 id="clear-modal-title" class="modal-title">🗑️ 모든 최고 기록을 비울까요?</h3>
        <p class="modal-desc">
          저장된 9종 두뇌 놀이의 최고 기록이 모두 초기화되며 되돌릴 수 없어요. (글자 크기·소리 설정은 그대로 유지됩니다.)
        </p>
        <div class="modal-actions">
          <button type="button" class="btn btn-outline" data-action="cancel-clear">취소</button>
          <button type="button" class="btn btn-danger" data-action="confirm-clear">기록 비우기</button>
        </div>
      </div>
    </div>
  `;
}

function handleModalEscape(e) {
  if (e.key === 'Escape' && clearModalOpen && currentRoute.view === 'home') {
    clearModalOpen = false;
    renderHome({ reshuffle: false, preserveScroll: true });
  }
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

  const recordedCount = getRecordedGameCount(appState);
  const displayMap = new Map(
    GAME_CATALOG.map((game) => [game.key, getBestRecordDisplay(appState, game.key)])
  );

  const hallChipsHtml = GAME_CATALOG.map((game) =>
    renderHallChipHtml(game, displayMap.get(game.key))
  ).join('');

  const featuredCardsHtml = featuredGameKeys
    .map((key) => {
      const game = GAME_MAP.get(key);
      return renderGameCardHtml(game, displayMap.get(key));
    })
    .join('');

  const allGamesHtml = GAME_CATALOG.map((game) =>
    renderCompactGameRowHtml(game, displayMap.get(game.key))
  ).join('');

  const allClearedNoteHtml =
    recordedCount >= GAME_CATALOG.length
      ? '<p class="all-clear-note">👑 9종 모든 두뇌 놀이의 최고 기록을 달성하셨어요! 정말 대단해요!</p>'
      : '';

  appRoot.innerHTML = `
    <section class="home-shell">
      <div class="hero-card">
        <div class="hero-top-row">
          <span class="today-date">${formatKoreanDate()}</span>
          <span class="records-progress-pill" data-hero-record-count>🏆 ${recordedCount} / ${GAME_CATALOG.length}종 기록 달성</span>
        </div>
        <h1 class="hero-title">오늘의 두뇌 놀이, 가볍게 한 판!</h1>
        <p class="hero-desc">
          회원가입 없이 바로 즐기는 인기 두뇌 놀이 9종이에요. 마음에 드는 놀이를 골라 나만의 최고 기록에 도전해 보세요!
        </p>
      </div>

      <section class="records-hall-card" aria-label="내 최고 기록 전당" data-records-hall>
        <div class="records-hall-header">
          <div class="records-hall-title-row">
            <h2 class="records-hall-title">🏆 내 최고 기록 전당</h2>
            <span class="records-hall-counter" data-hall-counter>🏆 ${recordedCount} / ${GAME_CATALOG.length}종 기록 달성</span>
          </div>
          <p class="records-hall-subtitle">원하는 놀이를 누르면 바로 시작해 내 최고 기록을 세우거나 경신할 수 있어요.</p>
        </div>

        ${allClearedNoteHtml}

        <div class="records-hall-grid" data-records-hall-grid>
          ${hallChipsHtml}
        </div>

        <div class="records-hall-footer">
          <span class="records-hall-note">최고 기록만 내 기기에 가볍게 보관됩니다.</span>
          <button
            type="button"
            class="btn-clear-records"
            data-action="open-clear-modal"
            ${recordedCount === 0 ? 'disabled' : ''}
          >
            🗑️ 기록 비우기
          </button>
        </div>
      </section>

      <div class="games-section-header">
        <div class="games-section-title-group">
          <h2>오늘의 추천 놀이 3종</h2>
          <p>9종 중 지금 즐기기 좋은 3가지를 골라 드렸어요. 원하시는 놀이를 눌러 바로 시작하세요.</p>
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

      ${renderClearModalHtml()}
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

  const openClearBtn = appRoot.querySelector('[data-action="open-clear-modal"]');
  if (openClearBtn) {
    openClearBtn.addEventListener('click', () => {
      sound.playTap();
      clearModalOpen = true;
      renderHome({ reshuffle: false, preserveScroll: true });
    });
  }

  const modalBackdrop = appRoot.querySelector('[data-clear-modal]');
  if (modalBackdrop) {
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) {
        sound.playTap();
        clearModalOpen = false;
        renderHome({ reshuffle: false, preserveScroll: true });
      }
    });

    const cancelBtn = modalBackdrop.querySelector('[data-action="cancel-clear"]');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        sound.playTap();
        clearModalOpen = false;
        renderHome({ reshuffle: false, preserveScroll: true });
      });
    }

    const confirmBtn = modalBackdrop.querySelector('[data-action="confirm-clear"]');
    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        sound.playTap();
        appState = clearAllRecords();
        clearModalOpen = false;
        renderHome({ reshuffle: false, preserveScroll: true });
        showToast('모든 최고 기록이 깔끔하게 비워졌어요.');
      });
    }
  }

  if (!preserveScroll) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function exitToHome() {
  clearModalOpen = false;
  if (window.location.search) {
    window.history.replaceState({}, '', window.location.pathname);
  }
  renderHome({ reshuffle: false, preserveScroll: false });
}

function startGame({ game, level, seed, isChallenge = false }) {
  clearModalOpen = false;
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
      const next = !appState.settings.soundOn;
      appState = updateSettings({ soundOn: next });
      applySettingsToDom();
      if (next) sound.playTap();
    });
  }

  document.addEventListener('keydown', handleModalEscape);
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
