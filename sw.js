/**
 * 반짝 두뇌 놀이터 경량 Service Worker (오프라인 9종 게임 완전 지원)
 * 루트(/) 및 서브패스(/simple-brain-games/) 모두 동작하도록 상대 경로로 구성합니다.
 */
const CACHE_NAME = 'simple-brain-games-v6';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './css/styles.css',
  './manifest.webmanifest',
  './assets/favicon.svg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/og-image.png',
  './js/app.js',
  './js/prng.js',
  './js/storage.js',
  './js/sound.js',
  './js/share.js',
  './js/data/sudoku.js',
  './js/data/hwatu.js',
  './js/data/proverbs.js',
  './js/data/choseong.js',
  './js/games/sudoku-game.js',
  './js/games/hwatu-game.js',
  './js/games/proverb-game.js',
  './js/games/choseong-game.js',
  './js/games/numrush-game.js',
  './js/games/color-game.js',
  './js/games/math-game.js',
  './js/games/memory-game.js',
  './js/games/rps-game.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const scopePath = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scopePath)) return;

  // 페이지 이동 요청(?game=...&level=...&seed=... 포함): 네트워크 우선 + 오프라인 시 index.html 캐시 반환
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return response;
        })
        .catch(() =>
          caches
            .match('./index.html', { ignoreSearch: true })
            .then((cached) => cached || caches.match('./', { ignoreSearch: true }))
        )
    );
    return;
  }

  // 정적 자산: 캐시 우선 + 미캐시 시 네트워크 조회 및 캐시 저장
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) {
        return cached;
      }
      return fetch(request).then((response) => {
        if (response && response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
