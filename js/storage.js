import { getTodayKey } from './prng.js';

const STORAGE_KEY = 'banjjak_brain_playground_v1';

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
    completed: {
      sudoku: false,
      hwatu: false,
      proverb: false,
    },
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

function mergeState(saved) {
  const merged = {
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
      completed: {
        ...DEFAULT_STATE.daily.completed,
        ...(saved?.daily?.completed || {}),
      },
    },
    records: {
      sudoku: { ...(saved?.records?.sudoku || {}) },
      hwatu: { ...(saved?.records?.hwatu || {}) },
      proverb: { ...(saved?.records?.proverb || {}) },
    },
  };
  return merged;
}

export function loadState() {
  let saved = null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    saved = raw ? safeParse(raw) : null;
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
      completed: {
        sudoku: false,
        hwatu: false,
        proverb: false,
      },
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
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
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
      completed: { sudoku: false, hwatu: false, proverb: false },
    };
  }
  state.daily.completed[gameKey] = true;

  if (!state.attendance.completedDates.includes(today)) {
    state.attendance.completedDates.push(today);
    if (state.attendance.completedDates.length > 60) {
      state.attendance.completedDates = state.attendance.completedDates.slice(-60);
    }
  }
  state.attendance.lastCompletedDate = today;

  let isNewBest = false;
  const lvl = String(levelKey);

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
  }

  saveState(state);
  return { state, isNewBest };
}

export function getDailyCompletedCount(state) {
  const c = state.daily.completed;
  return (c.sudoku ? 1 : 0) + (c.hwatu ? 1 : 0) + (c.proverb ? 1 : 0);
}
