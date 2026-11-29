import { getTodayKey } from './prng.js';

const STORAGE_KEY = 'banjjak_brain_playground_v1';

export const ALL_GAME_KEYS = [
  'sudoku',
  'hwatu',
  'proverb',
  'choseong',
  'numrush',
  'color',
  'math',
  'memory',
  'rps',
];

function createEmptyCompleted() {
  return {
    sudoku: false,
    hwatu: false,
    proverb: false,
    choseong: false,
    numrush: false,
    color: false,
    math: false,
    memory: false,
    rps: false,
  };
}

const DEFAULT_STATE = {
  settings: {
    fontSize: 'normal', // 'normal' | 'large' | 'xlarge'
    soundEnabled: true,
  },
  attendance: {
    streak: 0,
    lastVisitDate: null,
    lastCompletedDate: null,
    completedDates: [],
  },
  daily: {
    date: null,
    completed: createEmptyCompleted(),
    completedOrder: [],
  },
  records: {
    sudoku: {
      // level: { bestSeconds, plays }
    },
    hwatu: {
      // level: { bestSeconds, bestAttempts, plays }
    },
    proverb: {
      // mode: { bestScore, bestTotal, plays }
    },
    choseong: {
      // mode: { bestScore, bestTotal, bestSeconds, plays }
    },
    numrush: {
      // classic: { bestMs, plays }
    },
    color: {
      // classic: { bestStage, bestAccuracy, plays }
    },
    math: {
      // level: { bestCorrect, bestTotal, bestAccuracy, bestMs, plays }
    },
    memory: {
      // classic: { bestStage, plays }
    },
    rps: {
      // classic: { bestCorrect, bestTotal, bestMs, plays }
    },
  },
};

function safeParse(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function getYesterdayKey(todayKey) {
  const [y, m, d] = todayKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return getTodayKey(dt);
}

export function mergeState(saved) {
  const completed = {
    ...createEmptyCompleted(),
    ...(saved?.daily?.completed || {}),
  };

  const savedOrder = Array.isArray(saved?.daily?.completedOrder)
    ? saved.daily.completedOrder.filter((k) => ALL_GAME_KEYS.includes(k) && completed[k])
    : [];
  const completedOrder = [...new Set(savedOrder)];
  for (const key of ALL_GAME_KEYS) {
    if (completed[key] && !completedOrder.includes(key)) {
      completedOrder.push(key);
    }
  }

  return {
    settings: {
      ...DEFAULT_STATE.settings,
      ...(saved?.settings || {}),
    },
    attendance: {
      ...DEFAULT_STATE.attendance,
      ...(saved?.attendance || {}),
      completedDates: Array.isArray(saved?.attendance?.completedDates)
        ? saved.attendance.completedDates
        : [],
    },
    daily: {
      date: saved?.daily?.date || null,
      completed,
      completedOrder,
    },
    records: {
      sudoku: { ...(saved?.records?.sudoku || {}) },
      hwatu: { ...(saved?.records?.hwatu || {}) },
      proverb: { ...(saved?.records?.proverb || {}) },
      choseong: { ...(saved?.records?.choseong || {}) },
      numrush: { ...(saved?.records?.numrush || {}) },
      color: { ...(saved?.records?.color || {}) },
      math: { ...(saved?.records?.math || {}) },
      memory: { ...(saved?.records?.memory || {}) },
      rps: { ...(saved?.records?.rps || {}) },
    },
  };
}

export function loadState() {
  let saved = null;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      saved = raw ? safeParse(raw) : null;
    }
  } catch {
    saved = null;
  }

  const state = mergeState(saved);
  const today = getTodayKey();
  const yesterday = getYesterdayKey(today);

  // 날짜가 바뀌면 오늘의 도장 초기화
  if (state.daily.date !== today) {
    state.daily = {
      date: today,
      completed: createEmptyCompleted(),
      completedOrder: [],
    };
  }

  // 연속 출석일 계산 (방문 기준)
  if (state.attendance.lastVisitDate !== today) {
    if (state.attendance.lastVisitDate === yesterday) {
      state.attendance.streak = Math.max(1, (state.attendance.streak || 0) + 1);
    } else if (!state.attendance.lastVisitDate) {
      state.attendance.streak = 1;
    } else {
      state.attendance.streak = 1;
    }
    state.attendance.lastVisitDate = today;
    saveState(state);
  }

  return state;
}

export function saveState(state) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // 저장 공간 부족 또는 사생활 보호 모드일 때 조용히 무시
  }
}

export function updateSettings(partial) {
  const state = loadState();
  state.settings = {
    ...state.settings,
    ...partial,
  };
  saveState(state);
  return state;
}

export function markGameCompleted(gameKey, levelKey, result) {
  const state = loadState();
  const today = getTodayKey();

  if (state.daily.date !== today) {
    state.daily = {
      date: today,
      completed: createEmptyCompleted(),
      completedOrder: [],
    };
  }

  if (ALL_GAME_KEYS.includes(gameKey)) {
    state.daily.completed[gameKey] = true;
    if (!state.daily.completedOrder.includes(gameKey)) {
      state.daily.completedOrder.push(gameKey);
    }
  }

  if (!state.attendance.completedDates.includes(today)) {
    state.attendance.completedDates.push(today);
    if (state.attendance.completedDates.length > 60) {
      state.attendance.completedDates = state.attendance.completedDates.slice(-60);
    }
  }
  state.attendance.lastCompletedDate = today;

  let isNewBest = false;
  const lvl = String(levelKey || 'classic');

  if (gameKey === 'sudoku') {
    const prev = state.records.sudoku[lvl] || { bestSeconds: null, plays: 0 };
    const secs = Math.max(1, Math.floor(result.seconds || 0));
    if (prev.bestSeconds === null || secs < prev.bestSeconds) {
      prev.bestSeconds = secs;
      isNewBest = true;
    }
    prev.plays += 1;
    state.records.sudoku[lvl] = prev;
  } else if (gameKey === 'hwatu') {
    const prev = state.records.hwatu[lvl] || { bestSeconds: null, bestAttempts: null, plays: 0 };
    const secs = Math.max(1, Math.floor(result.seconds || 0));
    const attempts = Math.max(1, Math.floor(result.attempts || 0));
    if (prev.bestSeconds === null || secs < prev.bestSeconds) {
      prev.bestSeconds = secs;
      isNewBest = true;
    }
    if (prev.bestAttempts === null || attempts < prev.bestAttempts) {
      prev.bestAttempts = attempts;
    }
    prev.plays += 1;
    state.records.hwatu[lvl] = prev;
  } else if (gameKey === 'proverb') {
    const prev = state.records.proverb[lvl] || { bestScore: null, bestTotal: 10, plays: 0 };
    const score = Math.max(0, Math.floor(result.score || 0));
    const total = Math.max(1, Math.floor(result.total || 10));
    if (prev.bestScore === null || score > prev.bestScore) {
      prev.bestScore = score;
      prev.bestTotal = total;
      isNewBest = true;
    }
    prev.plays += 1;
    state.records.proverb[lvl] = prev;
  } else if (gameKey === 'choseong') {
    const prev = state.records.choseong[lvl] || {
      bestScore: null,
      bestTotal: 10,
      bestSeconds: null,
      plays: 0,
    };
    const score = Math.max(0, Math.floor(result.score || 0));
    const total = Math.max(1, Math.floor(result.total || 10));
    const secs = Math.max(1, Math.floor(result.seconds || 0));
    if (
      prev.bestScore === null ||
      score > prev.bestScore ||
      (score === prev.bestScore && (prev.bestSeconds === null || secs < prev.bestSeconds))
    ) {
      prev.bestScore = score;
      prev.bestTotal = total;
      prev.bestSeconds = secs;
      isNewBest = true;
    }
    prev.plays += 1;
    state.records.choseong[lvl] = prev;
  } else if (gameKey === 'numrush') {
    const prev = state.records.numrush[lvl] || { bestMs: null, plays: 0 };
    const ms = Math.max(10, Math.round(result.ms || 0));
    if (prev.bestMs === null || ms < prev.bestMs) {
      prev.bestMs = ms;
      isNewBest = true;
    }
    prev.plays += 1;
    state.records.numrush[lvl] = prev;
  } else if (gameKey === 'color') {
    const prev = state.records.color[lvl] || { bestStage: null, bestAccuracy: null, plays: 0 };
    const stage = Math.max(0, Math.floor(result.stage || 0));
    const accuracy = Math.max(0, Math.min(100, Math.round(result.accuracy || 0)));
    if (
      prev.bestStage === null ||
      stage > prev.bestStage ||
      (stage === prev.bestStage && (prev.bestAccuracy === null || accuracy > prev.bestAccuracy))
    ) {
      prev.bestStage = stage;
      prev.bestAccuracy = accuracy;
      isNewBest = true;
    }
    prev.plays += 1;
    state.records.color[lvl] = prev;
  } else if (gameKey === 'math') {
    const prev = state.records.math[lvl] || {
      bestCorrect: null,
      bestTotal: 15,
      bestAccuracy: null,
      bestMs: null,
      plays: 0,
    };
    const total = Math.max(1, Math.floor(result.total || 15));
    const correct = Math.max(0, Math.min(total, Math.floor(result.correct ?? 0)));
    const accuracy = Math.max(0, Math.min(100, Math.round(result.accuracy ?? (correct / total) * 100)));
    const ms = Math.max(10, Math.round(result.ms || 0));
    if (
      prev.bestCorrect === null ||
      correct > prev.bestCorrect ||
      (correct === prev.bestCorrect && (prev.bestMs === null || ms < prev.bestMs))
    ) {
      prev.bestCorrect = correct;
      prev.bestTotal = total;
      prev.bestAccuracy = accuracy;
      prev.bestMs = ms;
      isNewBest = true;
    }
    prev.plays += 1;
    state.records.math[lvl] = prev;
  } else if (gameKey === 'memory') {
    const prev = state.records.memory[lvl] || { bestStage: null, plays: 0 };
    const stage = Math.max(0, Math.floor(result.stage || 0));
    if (prev.bestStage === null || stage > prev.bestStage) {
      prev.bestStage = stage;
      isNewBest = true;
    }
    prev.plays += 1;
    state.records.memory[lvl] = prev;
  } else if (gameKey === 'rps') {
    const prev = state.records.rps[lvl] || {
      bestCorrect: null,
      bestTotal: 20,
      bestMs: null,
      plays: 0,
    };
    const total = Math.max(1, Math.floor(result.total || 20));
    const correct = Math.max(0, Math.min(total, Math.floor(result.correct ?? 0)));
    const ms = Math.max(10, Math.round(result.ms || 0));
    if (
      prev.bestCorrect === null ||
      correct > prev.bestCorrect ||
      (correct === prev.bestCorrect && (prev.bestMs === null || ms < prev.bestMs))
    ) {
      prev.bestCorrect = correct;
      prev.bestTotal = total;
      prev.bestMs = ms;
      isNewBest = true;
    }
    prev.plays += 1;
    state.records.rps[lvl] = prev;
  }

  saveState(state);
  return { state, isNewBest };
}

export function getDailyCompletedGames(state) {
  const c = state?.daily?.completed || {};
  const order = Array.isArray(state?.daily?.completedOrder) ? state.daily.completedOrder : [];
  const result = order.filter((k) => ALL_GAME_KEYS.includes(k) && c[k]);
  for (const key of ALL_GAME_KEYS) {
    if (c[key] && !result.includes(key)) {
      result.push(key);
    }
  }
  return result;
}

export function getDailyCompletedCount(state) {
  return getDailyCompletedGames(state).length;
}
