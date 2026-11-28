/**
 * 결정론적 시드 난수 생성기 (FNV-1a 해시 + Mulberry32)
 * 같은 시드 문자열을 넣으면 항상 동일한 난수 열을 반환합니다.
 */

export function normalizeSeed(seed) {
  if (seed === undefined || seed === null || String(seed).trim() === '') {
    return getTodaySeed();
  }
  return String(seed).trim();
}

export function hashSeed(seedStr) {
  let h = 2166136261 >>> 0;
  const str = String(seedStr);
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seed) {
  let a = hashSeed(normalizeSeed(seed)) || 1;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(items, rng) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function pickInt(maxExclusive, rng) {
  return Math.floor(rng() * maxExclusive);
}

export function getTodayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodaySeed(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

export function generateNewSeed(previousSeed = '') {
  const now = new Date();
  const base = getTodaySeed(now);
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const rand = Math.floor(1000 + Math.random() * 9000);
    const candidate = `${base}${rand}`;
    if (candidate !== String(previousSeed)) {
      return candidate;
    }
  }
  return `${base}${Date.now() % 10000}`;
}

export function formatTime(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
