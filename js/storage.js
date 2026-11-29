export const STORAGE_KEY = 'banjjak_brain_playground_v1';
export const STORAGE_VERSION = 2;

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

const VALID_FONT_SIZES = new Set(['normal', 'large', 'xlarge']);

const DIRECT_RECORD_KEYS = new Set([
  'bestSeconds',
  'bestAttempts',
  'bestScore',
  'bestTotal',
  'bestMs',
  'bestStage',
  'bestAccuracy',
  'bestCorrect',
]);

function createEmptyRecords() {
  return {
    sudoku: {},
    hwatu: {},
    proverb: {},
    choseong: {},
    numrush: {},
    color: {},
    math: {},
    memory: {},
    rps: {},
  };
}

export function createDefaultState() {
  return {
    version: STORAGE_VERSION,
    settings: {
      fontSize: 'normal', // 'normal' | 'large' | 'xlarge'
      soundOn: true,
    },
    records: createEmptyRecords(),
  };
}

function safeParse(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function toFiniteNumber(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return null;
}

function toAchievedAt(value) {
  if (typeof value === 'string' && value.trim().length > 0) {
    return value.trim();
  }
  return null;
}

function sanitizeRecordEntry(gameKey, entry) {
  if (!entry || typeof entry !== 'object') return null;
  const achievedAt = toAchievedAt(entry.achievedAt);

  if (gameKey === 'sudoku') {
    const secs = toFiniteNumber(entry.bestSeconds);
    if (secs === null || secs <= 0) return null;
    return {
      bestSeconds: Math.max(1, Math.floor(secs)),
      achievedAt,
    };
  }

  if (gameKey === 'hwatu') {
    const secs = toFiniteNumber(entry.bestSeconds);
    if (secs === null || secs <= 0) return null;
    const attempts = toFiniteNumber(entry.bestAttempts);
    return {
      bestSeconds: Math.max(1, Math.floor(secs)),
      bestAttempts: attempts !== null && attempts > 0 ? Math.max(1, Math.floor(attempts)) : null,
      achievedAt,
    };
  }

  if (gameKey === 'proverb') {
    const score = toFiniteNumber(entry.bestScore);
    if (score === null || score < 0) return null;
    const total = toFiniteNumber(entry.bestTotal);
    const safeTotal = total !== null && total > 0 ? Math.floor(total) : 10;
    return {
      bestScore: Math.max(0, Math.min(safeTotal, Math.floor(score))),
      bestTotal: safeTotal,
      achievedAt,
    };
  }

  if (gameKey === 'choseong') {
    const score = toFiniteNumber(entry.bestScore);
    if (score === null || score < 0) return null;
    const total = toFiniteNumber(entry.bestTotal);
    const safeTotal = total !== null && total > 0 ? Math.floor(total) : 10;
    const secs = toFiniteNumber(entry.bestSeconds);
    return {
      bestScore: Math.max(0, Math.min(safeTotal, Math.floor(score))),
      bestTotal: safeTotal,
      bestSeconds: secs !== null && secs > 0 ? Math.max(1, Math.floor(secs)) : null,
      achievedAt,
    };
  }

  if (gameKey === 'numrush') {
    const ms = toFiniteNumber(entry.bestMs);
    if (ms === null || ms <= 0) return null;
    return {
      bestMs: Math.max(10, Math.round(ms)),
      achievedAt,
    };
  }

  if (gameKey === 'color') {
    const stage = toFiniteNumber(entry.bestStage);
    if (stage === null || stage <= 0) return null;
    const acc = toFiniteNumber(entry.bestAccuracy);
    return {
      bestStage: Math.floor(stage),
      bestAccuracy: acc !== null ? Math.max(0, Math.min(100, Math.round(acc))) : 0,
      achievedAt,
    };
  }

  if (gameKey === 'math') {
    const correct = toFiniteNumber(entry.bestCorrect);
    const ms = toFiniteNumber(entry.bestMs);
    if (correct === null || correct < 0 || ms === null || ms <= 0) return null;
    const total = toFiniteNumber(entry.bestTotal);
    const safeTotal = total !== null && total > 0 ? Math.floor(total) : 15;
    const safeCorrect = Math.max(0, Math.min(safeTotal, Math.floor(correct)));
    const acc = toFiniteNumber(entry.bestAccuracy);
    return {
      bestCorrect: safeCorrect,
      bestTotal: safeTotal,
      bestAccuracy:
        acc !== null
          ? Math.max(0, Math.min(100, Math.round(acc)))
          : Math.round((safeCorrect / safeTotal) * 100),
      bestMs: Math.max(10, Math.round(ms)),
      achievedAt,
    };
  }

  if (gameKey === 'memory') {
    const stage = toFiniteNumber(entry.bestStage);
    if (stage === null || stage <= 0) return null;
    return {
      bestStage: Math.floor(stage),
      achievedAt,
    };
  }

  if (gameKey === 'rps') {
    const correct = toFiniteNumber(entry.bestCorrect);
    const ms = toFiniteNumber(entry.bestMs);
    if (correct === null || correct < 0 || ms === null || ms <= 0) return null;
    const total = toFiniteNumber(entry.bestTotal);
    const safeTotal = total !== null && total > 0 ? Math.floor(total) : 20;
    const safeCorrect = Math.max(0, Math.min(safeTotal, Math.floor(correct)));
    return {
      bestCorrect: safeCorrect,
      bestTotal: safeTotal,
      bestMs: Math.max(10, Math.round(ms)),
      achievedAt,
    };
  }

  return null;
}

function sanitizeGameRecords(gameKey, rawGameRecords) {
  if (!rawGameRecords || typeof rawGameRecords !== 'object') return {};

  const keys = Object.keys(rawGameRecords);
  const looksLikeDirectRecord = keys.some((k) => DIRECT_RECORD_KEYS.has(k));
  if (looksLikeDirectRecord) {
    const sanitized = sanitizeRecordEntry(gameKey, rawGameRecords);
    return sanitized ? { classic: sanitized } : {};
  }

  const out = {};
  for (const [levelKey, entry] of Object.entries(rawGameRecords)) {
    const sanitized = sanitizeRecordEntry(gameKey, entry);
    if (sanitized) {
      out[String(levelKey)] = sanitized;
    }
  }
  return out;
}

function sanitizeSettings(rawSettings) {
  const fontSize = VALID_FONT_SIZES.has(rawSettings?.fontSize) ? rawSettings.fontSize : 'normal';
  let soundOn = true;
  if (typeof rawSettings?.soundOn === 'boolean') {
    soundOn = rawSettings.soundOn;
  } else if (typeof rawSettings?.soundEnabled === 'boolean') {
    soundOn = rawSettings.soundEnabled;
  }
  return { fontSize, soundOn };
}

/**
 * 레거시(v1: attendance/daily/completedDates/plays/soundEnabled 포함) 및
 * 현재(v2) 데이터를 모두 최고 기록 전용 슬림 스키마로 안전하게 마이그레이션합니다.
 */
export function migrateState(saved) {
  const base = createDefaultState();
  if (!saved || typeof saved !== 'object') {
    return base;
  }

  const records = createEmptyRecords();
  const rawRecords = saved.records && typeof saved.records === 'object' ? saved.records : {};
  for (const key of ALL_GAME_KEYS) {
    records[key] = sanitizeGameRecords(key, rawRecords[key]);
  }

  return {
    version: STORAGE_VERSION,
    settings: sanitizeSettings(saved.settings),
    records,
  };
}

export const mergeState = migrateState;

function needsStorageCleanup(rawSaved, migrated) {
  if (!rawSaved || typeof rawSaved !== 'object') return false;
  if (rawSaved.version !== STORAGE_VERSION) return true;
  if (
    'attendance' in rawSaved ||
    'daily' in rawSaved ||
    'today' in rawSaved ||
    'completedDates' in rawSaved
  ) {
    return true;
  }
  if (rawSaved.settings && 'soundEnabled' in rawSaved.settings) {
    return true;
  }
  try {
    return JSON.stringify(rawSaved) !== JSON.stringify(migrated);
  } catch {
    return true;
  }
}

export function loadState() {
  let rawSaved = null;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      rawSaved = raw ? safeParse(raw) : null;
    }
  } catch {
    rawSaved = null;
  }

  const state = migrateState(rawSaved);

  if (rawSaved && needsStorageCleanup(rawSaved, state)) {
    saveState(state);
  }

  return state;
}

export function saveState(state) {
  const slim = migrateState(state);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
    }
  } catch {
    // 저장 공간 부족 또는 사생활 보호 모드일 때 조용히 무시
  }
  return slim;
}

export function updateSettings(partial) {
  const state = loadState();
  const nextRaw = { ...state.settings, ...(partial || {}) };
  if (partial && 'soundEnabled' in partial && !('soundOn' in partial)) {
    nextRaw.soundOn = Boolean(partial.soundEnabled);
  }
  state.settings = sanitizeSettings(nextRaw);
  return saveState(state);
}

export function clearAllRecords() {
  const state = loadState();
  state.records = createEmptyRecords();
  return saveState(state);
}

/**
 * 9종 게임의 최고 기록을 비교·갱신하고 일관된 결과를 반환합니다.
 * @returns {{ state: object, isNewRecord: boolean, previousBest: object|null, bestRecord: object|null }}
 */
export function saveBestRecord(gameKey, levelKey, result, nowIso = new Date().toISOString()) {
  const state = loadState();
  if (!ALL_GAME_KEYS.includes(gameKey)) {
    return { state, isNewRecord: false, previousBest: null, bestRecord: null };
  }

  const lvl = String(levelKey || 'classic');
  const prev = state.records[gameKey]?.[lvl] ? { ...state.records[gameKey][lvl] } : null;
  const achievedAt = toAchievedAt(nowIso) || new Date().toISOString();

  let isNewRecord = false;
  let candidate = null;

  if (gameKey === 'sudoku') {
    const secs = Math.max(1, Math.floor(result?.seconds || 0));
    if (!prev || secs < prev.bestSeconds) {
      isNewRecord = true;
      candidate = { bestSeconds: secs, achievedAt };
    }
  } else if (gameKey === 'hwatu') {
    const secs = Math.max(1, Math.floor(result?.seconds || 0));
    const attempts = Math.max(1, Math.floor(result?.attempts || 0));
    if (
      !prev ||
      secs < prev.bestSeconds ||
      (secs === prev.bestSeconds && (prev.bestAttempts === null || attempts < prev.bestAttempts))
    ) {
      isNewRecord = true;
      candidate = { bestSeconds: secs, bestAttempts: attempts, achievedAt };
    }
  } else if (gameKey === 'proverb') {
    const total = Math.max(1, Math.floor(result?.total || 10));
    const score = Math.max(0, Math.min(total, Math.floor(result?.score ?? 0)));
    if (!prev || score > prev.bestScore) {
      isNewRecord = true;
      candidate = { bestScore: score, bestTotal: total, achievedAt };
    }
  } else if (gameKey === 'choseong') {
    const total = Math.max(1, Math.floor(result?.total || 10));
    const score = Math.max(0, Math.min(total, Math.floor(result?.score ?? 0)));
    const secs = Math.max(1, Math.floor(result?.seconds || 0));
    if (
      !prev ||
      score > prev.bestScore ||
      (score === prev.bestScore && (prev.bestSeconds === null || secs < prev.bestSeconds))
    ) {
      isNewRecord = true;
      candidate = { bestScore: score, bestTotal: total, bestSeconds: secs, achievedAt };
    }
  } else if (gameKey === 'numrush') {
    const ms = Math.max(10, Math.round(result?.ms || 0));
    if (!prev || ms < prev.bestMs) {
      isNewRecord = true;
      candidate = { bestMs: ms, achievedAt };
    }
  } else if (gameKey === 'color') {
    const stage = Math.max(0, Math.floor(result?.stage || 0));
    const accuracy = Math.max(0, Math.min(100, Math.round(result?.accuracy || 0)));
    if (
      stage > 0 &&
      (!prev ||
        stage > prev.bestStage ||
        (stage === prev.bestStage && accuracy > (prev.bestAccuracy ?? 0)))
    ) {
      isNewRecord = true;
      candidate = { bestStage: stage, bestAccuracy: accuracy, achievedAt };
    }
  } else if (gameKey === 'math') {
    const total = Math.max(1, Math.floor(result?.total || 15));
    const correct = Math.max(0, Math.min(total, Math.floor(result?.correct ?? 0)));
    const accuracy = Math.max(
      0,
      Math.min(100, Math.round(result?.accuracy ?? (correct / total) * 100))
    );
    const ms = Math.max(10, Math.round(result?.ms || 0));
    if (
      !prev ||
      correct > prev.bestCorrect ||
      (correct === prev.bestCorrect && ms < prev.bestMs)
    ) {
      isNewRecord = true;
      candidate = {
        bestCorrect: correct,
        bestTotal: total,
        bestAccuracy: accuracy,
        bestMs: ms,
        achievedAt,
      };
    }
  } else if (gameKey === 'memory') {
    const stage = Math.max(0, Math.floor(result?.stage || 0));
    if (stage > 0 && (!prev || stage > prev.bestStage)) {
      isNewRecord = true;
      candidate = { bestStage: stage, achievedAt };
    }
  } else if (gameKey === 'rps') {
    const total = Math.max(1, Math.floor(result?.total || 20));
    const correct = Math.max(0, Math.min(total, Math.floor(result?.correct ?? 0)));
    const ms = Math.max(10, Math.round(result?.ms || 0));
    if (
      !prev ||
      correct > prev.bestCorrect ||
      (correct === prev.bestCorrect && ms < prev.bestMs)
    ) {
      isNewRecord = true;
      candidate = {
        bestCorrect: correct,
        bestTotal: total,
        bestMs: ms,
        achievedAt,
      };
    }
  }

  let savedState = state;
  if (isNewRecord && candidate) {
    state.records[gameKey][lvl] = candidate;
    savedState = saveState(state);
  }

  const bestRecord = savedState.records[gameKey]?.[lvl]
    ? { ...savedState.records[gameKey][lvl] }
    : null;

  return {
    state: savedState,
    isNewRecord,
    previousBest: prev,
    bestRecord,
  };
}

export function markGameCompleted(gameKey, levelKey, result, nowIso) {
  const res = saveBestRecord(gameKey, levelKey, result, nowIso);
  return {
    ...res,
    isNewBest: res.isNewRecord,
  };
}

function getLevelPriorityScore(gameKey, level, record) {
  if (gameKey === 'sudoku') return Number(level) || 0;
  if (gameKey === 'hwatu') return Number(level) || 0;
  if (gameKey === 'math') return (record.bestCorrect || 0) * 10 + (level === 'normal' ? 1 : 0);
  if (gameKey === 'proverb') return (record.bestScore || 0) * 10 + (level === 'mixed' ? 2 : 1);
  if (gameKey === 'choseong') return (record.bestScore || 0) * 10 + (level === 'all' ? 2 : 1);
  return 0;
}

/**
 * 특정 게임의 대표 최고 기록({ level, record })을 반환합니다.
 * 여러 난이도/모드에 기록이 있는 경우 가장 최근에 경신된 최고 기록을 우선 표시합니다.
 */
export function getGamePrimaryBest(state, gameKey) {
  const gameRec = state?.records?.[gameKey];
  if (!gameRec || typeof gameRec !== 'object') return null;

  const entries = Object.entries(gameRec).filter(([, rec]) => rec && typeof rec === 'object');
  if (entries.length === 0) return null;
  if (entries.length === 1) {
    return { level: entries[0][0], record: entries[0][1] };
  }

  entries.sort(([lvlA, recA], [lvlB, recB]) => {
    const timeA = recA.achievedAt ? Date.parse(recA.achievedAt) || 0 : 0;
    const timeB = recB.achievedAt ? Date.parse(recB.achievedAt) || 0 : 0;
    if (timeA !== timeB) return timeB - timeA;
    return getLevelPriorityScore(gameKey, lvlB, recB) - getLevelPriorityScore(gameKey, lvlA, recA);
  });

  return { level: entries[0][0], record: entries[0][1] };
}

export function getRecordedGameCount(state) {
  let count = 0;
  for (const key of ALL_GAME_KEYS) {
    if (getGamePrimaryBest(state, key)) {
      count += 1;
    }
  }
  return count;
}
