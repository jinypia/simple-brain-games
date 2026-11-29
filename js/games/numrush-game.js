import { createRng, generateNewSeed, normalizeSeed, shuffle } from '../prng.js';
import {
  buildBestRecordShareText,
  buildChallengeUrl,
  renderNewRecordBanner,
  shareChallengeLink,
  shareGameResult,
} from '../share.js';
import { sound } from '../sound.js';
import { loadState, saveBestRecord } from '../storage.js';

export const NUMRUSH_TOTAL = 25;

export function generateNumrushBoard(seed) {
  const normalizedSeed = normalizeSeed(seed);
  const rng = createRng(`numrush:${normalizedSeed}`);
  const base = Array.from({ length: NUMRUSH_TOTAL }, (_, idx) => idx + 1);
  return {
    seed: normalizedSeed,
    numbers: shuffle(base, rng),
  };
}

export function formatCentiseconds(ms) {
  const safeMs = Math.max(0, Number(ms) || 0);
  const secStr = (safeMs / 1000).toFixed(2);
  const [whole, frac] = secStr.split('.');
  return `${whole.padStart(2, '0')}.${frac}초`;
}

function getSpeedBadge(ms) {
  const secs = ms / 1000;
  if (secs <= 15) return { badge: '⚡ 번개 손가락', message: '눈보다 손이 빠르시네요! 놀라운 순발력이에요!' };
  if (secs <= 25) return { badge: '🌟 순발력 달인', message: '막힘없이 척척 찾아내셨어요! 정말 멋져요!' };
  if (secs <= 40) return { badge: '👏 반짝 집중왕', message: '차분하고 정확하게 25까지 완주하셨어요!' };
  return { badge: '🌼 꾸준한 도전자', message: '끝까지 집중해서 모두 찾으셨어요! 다시 도전해 기록을 줄여 보세요.' };
}

export function mountNumrushGame({ container, seed, isChallenge, onExit, onStateUpdated }) {
  let currentSeed = normalizeSeed(seed);
  let challengeActive = Boolean(isChallenge);

  let board = null;
  let nextNumber = 1;
  let mistakes = 0;
  let startTimeMs = null;
  let elapsedMs = 0;
  let timerId = null;
  let completed = false;
  let lastCompletionMeta = null;

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function startTimer() {
    stopTimer();
    startTimeMs = performance.now();
    timerId = setInterval(() => {
      if (completed || startTimeMs === null) return;
      elapsedMs = Math.max(0, performance.now() - startTimeMs);
      const timerEl = container.querySelector('[data-numrush-timer]');
      if (timerEl) timerEl.textContent = formatCentiseconds(elapsedMs);
    }, 50);
  }

  function startRound(newSeed, keepChallenge = false) {
    stopTimer();
    currentSeed = normalizeSeed(newSeed);
    challengeActive = keepChallenge;

    board = generateNumrushBoard(currentSeed);
    nextNumber = 1;
    mistakes = 0;
    startTimeMs = null;
    elapsedMs = 0;
    completed = false;
    lastCompletionMeta = null;
    renderPlaying();
  }

  function setFeedback(text, type = 'info') {
    const fb = container.querySelector('[data-numrush-feedback]');
    if (!fb) return;
    fb.textContent = text;
    fb.className = `feedback-bar is-${type}`;
  }

  function handleTileTap(num, tileEl) {
    if (completed) return;

    if (num === nextNumber) {
      if (nextNumber === 1 && startTimeMs === null) {
        startTimer();
      }

      tileEl.classList.add('is-cleared');
      tileEl.setAttribute('disabled', '');
      tileEl.setAttribute('aria-label', `${num}번 완료`);

      const doneCount = nextNumber;
      nextNumber += 1;

      if (doneCount === NUMRUSH_TOTAL) {
        elapsedMs =
          startTimeMs !== null ? Math.max(10, Math.round(performance.now() - startTimeMs)) : 10;
        completed = true;
        stopTimer();

        const { isNewRecord, previousBest, bestRecord } = saveBestRecord('numrush', 'classic', {
          ms: elapsedMs,
        });
        if (isNewRecord) {
          sound.playNewRecord();
        } else {
          sound.playComplete();
        }
        const bestMs = bestRecord?.bestMs ?? elapsedMs;
        lastCompletionMeta = { isNewRecord, previousBest, bestRecord, bestMs };
        if (onStateUpdated) onStateUpdated();
        renderCompletion();
        return;
      }

      sound.playTap();
      const nextEl = container.querySelector('[data-numrush-next]');
      if (nextEl) nextEl.textContent = String(nextNumber);
      const progEl = container.querySelector('[data-numrush-progress]');
      if (progEl) progEl.textContent = `${doneCount} / ${NUMRUSH_TOTAL}`;
      const fillEl = container.querySelector('[data-numrush-fill]');
      if (fillEl) fillEl.style.width = `${Math.round((doneCount / NUMRUSH_TOTAL) * 100)}%`;

      setFeedback(`좋아요! 다음 숫자 ${nextNumber}번을 찾아 눌러 주세요.`, 'success');
    } else {
      mistakes += 1;
      sound.playError();
      tileEl.classList.remove('is-shake');
      // Force reflow so repeated wrong taps replay shake smoothly
      void tileEl.offsetWidth;
      tileEl.classList.add('is-shake');
      setTimeout(() => {
        tileEl.classList.remove('is-shake');
      }, 380);
      setFeedback(`지금은 숫자 ${nextNumber}번 차례예요! (${num}번을 누르셨어요)`, 'error');
    }
  }

  function renderCompletion() {
    const speedInfo = getSpeedBadge(elapsedMs);
    const challengeUrl = buildChallengeUrl({
      game: 'numrush',
      seed: currentSeed,
    });
    const isNewRecord = Boolean(lastCompletionMeta?.isNewRecord);
    const prevBest = lastCompletionMeta?.previousBest || null;
    const bestMs = lastCompletionMeta?.bestMs ?? elapsedMs;
    const bestText = formatCentiseconds(bestMs);
    const improvementText =
      isNewRecord && prevBest
        ? `이전 최고 ${formatCentiseconds(prevBest.bestMs)}보다 ${((prevBest.bestMs - bestMs) / 1000).toFixed(2)}초 단축했어요!`
        : '';

    const summaryText = buildBestRecordShareText({
      gameTitle: '숫자 순발력 1 to 25',
      resultLine: `를 ${formatCentiseconds(elapsedMs)} 만에 완주했어요! (${speedInfo.badge})`,
      bestRecordText: bestText,
      isNewRecord,
      isBeatPrevious: Boolean(prevBest),
      challengePrompt: '너도 깨볼래?',
    });

    const newRecordBannerHtml = renderNewRecordBanner({
      isNewRecord,
      isBeatPrevious: Boolean(prevBest),
      improvementText,
      currentBestText: bestText,
    });

    container.innerHTML = `
      <section class="game-shell">
        <div class="game-topbar">
          <button type="button" class="btn btn-outline" data-action="home">← 홈으로</button>
          <span class="game-seed-pill">배치 번호 #${currentSeed}</span>
        </div>

        <div class="celebration-card ${isNewRecord ? 'is-new-record' : ''}">
          ${newRecordBannerHtml}
          <div class="celebration-badge">${speedInfo.badge}</div>
          <h2 class="celebration-title">1부터 25까지 ${formatCentiseconds(elapsedMs)} 클리어!</h2>
          <p class="celebration-subtitle">${speedInfo.message}</p>

          <div class="result-stats-grid">
            <div class="result-stat">
              <span class="result-stat-label">이번 기록</span>
              <strong class="result-stat-value">${formatCentiseconds(elapsedMs)}</strong>
            </div>
            <div class="result-stat is-best-stat">
              <span class="result-stat-label">🏆 최고 기록</span>
              <strong class="result-stat-value">${bestText}</strong>
            </div>
            <div class="result-stat">
              <span class="result-stat-label">실수 횟수</span>
              <strong class="result-stat-value">${mistakes}회</strong>
            </div>
          </div>

          <div class="share-actions">
            <button type="button" class="btn btn-kakao btn-block" data-action="share-result">
              💬 내 순발력 기록 자랑하기
            </button>
            <button
              type="button"
              class="btn btn-challenge btn-block"
              data-action="share-challenge"
              data-challenge-url="${challengeUrl}"
            >
              🤝 같은 배치 친구에게 도전 보내기
            </button>
          </div>

          <div class="next-actions">
            <button type="button" class="btn btn-numrush" data-action="new-round">새 배치로 다시 도전</button>
            <button type="button" class="btn btn-outline" data-action="home">다른 놀이 고르기</button>
          </div>
        </div>
      </section>
    `;

    container.querySelector('[data-action="share-result"]').addEventListener('click', () => {
      sound.playTap();
      shareGameResult({
        title: '반짝 두뇌 놀이터 - 숫자 순발력 1 to 25 완료!',
        summaryText,
        challengeUrl,
      });
    });

    container.querySelector('[data-action="share-challenge"]').addEventListener('click', () => {
      sound.playTap();
      shareChallengeLink({ game: 'numrush', seed: currentSeed });
    });

    container.querySelector('[data-action="new-round"]').addEventListener('click', () => {
      sound.playTap();
      startRound(generateNewSeed(currentSeed), false);
    });

    container.querySelectorAll('[data-action="home"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.playTap();
        onExit();
      });
    });
  }

  function renderPlaying() {
    const savedState = loadState();
    const prevBestMs = savedState.records?.numrush?.classic?.bestMs ?? null;

    const tilesHtml = board.numbers
      .map(
        (num) => `
        <button
          type="button"
          class="numrush-tile"
          data-num="${num}"
          aria-label="숫자 ${num}"
        >
          <span class="numrush-tile-num">${num}</span>
        </button>
      `
      )
      .join('');

    container.innerHTML = `
      <section class="game-shell">
        <div class="game-topbar">
          <button type="button" class="btn btn-outline" data-action="home">← 홈으로</button>
          <button type="button" class="btn btn-soft" data-action="new-round">🔄 새 배치</button>
        </div>

        ${
          challengeActive
            ? `<div class="challenge-banner" role="status">🤝 친구가 보낸 같은 배치에 도전 중!</div>`
            : ''
        }

        <div class="game-heading">
          <h2>숫자 순발력 1 to 25</h2>
          <p class="game-desc">1부터 25까지 순서대로 빠르게 눌러 기록에 도전해 보세요.</p>
        </div>

        <div class="numrush-target-banner" role="status" aria-live="polite">
          <span class="numrush-target-label">다음 숫자</span>
          <strong class="numrush-target-badge" data-numrush-next>${nextNumber}</strong>
        </div>

        <div class="status-strip">
          <div class="status-pill"><span>⏱ 기록</span> <strong data-numrush-timer>${formatCentiseconds(elapsedMs)}</strong></div>
          <div class="status-pill"><span>🎯 진행도</span> <strong data-numrush-progress>0 / ${NUMRUSH_TOTAL}</strong></div>
          ${
            prevBestMs !== null
              ? `<div class="status-pill"><span>🏆 최고</span> <strong>${formatCentiseconds(prevBestMs)}</strong></div>`
              : ''
          }
        </div>

        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill progress-fill-numrush" data-numrush-fill style="width: 0%"></div>
        </div>

        <div class="feedback-bar is-info" data-numrush-feedback role="status" aria-live="polite">
          숫자 1번을 누르면 타이머가 바로 시작됩니다!
        </div>

        <div class="numrush-board-wrap">
          <div class="numrush-grid" role="group" aria-label="1부터 25까지 숫자 판">
            ${tilesHtml}
          </div>
        </div>
      </section>
    `;

    container.querySelector('[data-action="home"]').addEventListener('click', () => {
      sound.playTap();
      onExit();
    });

    container.querySelector('[data-action="new-round"]').addEventListener('click', () => {
      sound.playTap();
      startRound(generateNewSeed(currentSeed), false);
    });

    container.querySelectorAll('.numrush-tile').forEach((tileEl) => {
      tileEl.addEventListener('click', () => {
        const num = Number(tileEl.getAttribute('data-num'));
        handleTileTap(num, tileEl);
      });
    });
  }

  startRound(currentSeed, challengeActive);

  return function destroy() {
    stopTimer();
  };
}
