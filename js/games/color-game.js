import { createRng, generateNewSeed, normalizeSeed } from '../prng.js';
import {
  buildBestRecordShareText,
  buildChallengeUrl,
  renderNewRecordBanner,
  shareChallengeLink,
  shareGameResult,
} from '../share.js';
import { sound } from '../sound.js';
import { loadState, saveBestRecord } from '../storage.js';

export const COLOR_TIME_LIMIT_SEC = 45;
const COLOR_TIME_LIMIT_MS = COLOR_TIME_LIMIT_SEC * 1000;
const CORRECT_BONUS_MS = 1000;
const WRONG_PENALTY_MS = 2000;

export function getColorGridSize(stage) {
  const s = Math.max(1, Math.floor(Number(stage) || 1));
  if (s <= 2) return 2;
  if (s <= 5) return 3;
  if (s <= 10) return 4;
  if (s <= 16) return 5;
  return 6;
}

function getLightnessDelta(stage) {
  const s = Math.max(1, Math.floor(Number(stage) || 1));
  const table = [
    24, 21, // 1~2 (2x2)
    18, 16.5, 15, // 3~5 (3x3)
    13.5, 12.5, 11.5, 10.5, 9.5, // 6~10 (4x4)
    8.8, 8.2, 7.6, 7.0, 6.5, 6.0, // 11~16 (5x5)
  ];
  if (s <= table.length) return table[s - 1];
  return Math.max(4.5, Number((5.6 - (s - 17) * 0.2).toFixed(2)));
}

export function generateColorStage(stage, seed) {
  const safeStage = Math.max(1, Math.floor(Number(stage) || 1));
  const normalizedSeed = normalizeSeed(seed);
  const rng = createRng(`color:${normalizedSeed}:stage:${safeStage}`);

  const gridSize = getColorGridSize(safeStage);
  const tileCount = gridSize * gridSize;
  const targetIndex = Math.floor(rng() * tileCount);

  const hue = Math.floor(rng() * 360);
  const sat = 58 + Math.floor(rng() * 20); // 58..77%
  const light = 44 + Math.floor(rng() * 14); // 44..57%
  const lightDelta = getLightnessDelta(safeStage);

  let dir = rng() >= 0.5 ? 1 : -1;
  if (light + dir * lightDelta > 84 || light + dir * lightDelta < 20) {
    dir *= -1;
  }

  const targetLight = Number((light + dir * lightDelta).toFixed(1));
  const targetSat = Math.max(30, Math.min(92, Math.round(sat + dir * lightDelta * 0.35)));

  return {
    stage: safeStage,
    seed: normalizedSeed,
    gridSize,
    tileCount,
    targetIndex,
    lightDelta,
    baseColor: `hsl(${hue}, ${sat}%, ${light}%)`,
    targetColor: `hsl(${hue}, ${targetSat}%, ${targetLight}%)`,
  };
}

function formatCountdown(ms) {
  const safe = Math.max(0, ms);
  return `${(safe / 1000).toFixed(1)}초`;
}

function getColorGrade(clearedStages) {
  if (clearedStages >= 20) {
    return { badge: '🦅 매의 눈 달인', message: '미세한 색 차이까지 단번에 찾아내셨어요! 정말 놀라워요!' };
  }
  if (clearedStages >= 14) {
    return { badge: '🌈 색채 명탐정', message: '뛰어난 시각 집중력을 보여 주셨어요! 참 멋져요!' };
  }
  if (clearedStages >= 8) {
    return { badge: '👏 반짝 집중왕', message: '차분하게 여러 단계를 돌파하셨어요! 한 번 더 도전해 보세요.' };
  }
  return { badge: '🌼 즐거운 도전자', message: '눈을 환기하며 재미있게 즐겨 주셨어요! 다시 도전하면 더 높이 올라갈 수 있어요.' };
}

export function mountColorGame({ container, seed, isChallenge, onExit, onStateUpdated }) {
  let currentSeed = normalizeSeed(seed);
  let challengeActive = Boolean(isChallenge);

  let currentStage = 1;
  let clearedStages = 0;
  let stageData = null;
  let correctTaps = 0;
  let wrongTaps = 0;
  let remainingMs = COLOR_TIME_LIMIT_MS;
  let started = false;
  let lastTickMs = null;
  let timerId = null;
  let completed = false;
  let lastCompletionMeta = null;

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    lastTickMs = null;
  }

  function updateTimerDisplay() {
    const timerEl = container.querySelector('[data-color-timer]');
    if (timerEl) {
      timerEl.textContent = formatCountdown(remainingMs);
      timerEl.classList.toggle('is-urgent', remainingMs <= 10000);
    }
    const barEl = container.querySelector('[data-color-timebar]');
    if (barEl) {
      const pct = Math.max(0, Math.min(100, (remainingMs / COLOR_TIME_LIMIT_MS) * 100));
      barEl.style.width = `${pct.toFixed(1)}%`;
      barEl.classList.toggle('is-urgent', remainingMs <= 10000);
    }
  }

  function finishGame() {
    if (completed) return;
    completed = true;
    stopTimer();

    const totalTaps = correctTaps + wrongTaps;
    const accuracy = totalTaps > 0 ? Math.round((correctTaps / totalTaps) * 100) : 0;

    const { isNewRecord, previousBest, bestRecord } = saveBestRecord('color', 'classic', {
      stage: clearedStages,
      accuracy,
    });
    if (isNewRecord) {
      sound.playNewRecord();
    } else {
      sound.playComplete();
    }
    const bestStage = bestRecord?.bestStage ?? clearedStages;
    lastCompletionMeta = { isNewRecord, previousBest, bestRecord, bestStage, accuracy };
    if (onStateUpdated) onStateUpdated();
    renderCompletion();
  }

  function startTimer() {
    if (started) return;
    started = true;
    lastTickMs = performance.now();
    timerId = setInterval(() => {
      if (completed) return;
      const now = performance.now();
      const delta = now - (lastTickMs || now);
      lastTickMs = now;
      remainingMs = Math.max(0, remainingMs - delta);
      updateTimerDisplay();
      if (remainingMs <= 0) {
        finishGame();
      }
    }, 100);
  }

  function startRound(newSeed, keepChallenge = false) {
    stopTimer();
    currentSeed = normalizeSeed(newSeed);
    challengeActive = keepChallenge;

    currentStage = 1;
    clearedStages = 0;
    correctTaps = 0;
    wrongTaps = 0;
    remainingMs = COLOR_TIME_LIMIT_MS;
    started = false;
    completed = false;
    lastCompletionMeta = null;

    stageData = generateColorStage(currentStage, currentSeed);
    renderPlaying();
  }

  function setFeedback(text, type = 'info') {
    const fb = container.querySelector('[data-color-feedback]');
    if (!fb) return;
    fb.textContent = text;
    fb.className = `feedback-bar is-${type}`;
  }

  function renderStageGrid() {
    const gridEl = container.querySelector('[data-color-grid]');
    if (!gridEl) return;

    gridEl.style.gridTemplateColumns = `repeat(${stageData.gridSize}, 1fr)`;
    gridEl.className = `color-grid color-grid-${stageData.gridSize}`;
    gridEl.setAttribute(
      'aria-label',
      `${currentStage}단계 ${stageData.gridSize}×${stageData.gridSize} 색깔 판`
    );

    const tilesHtml = Array.from({ length: stageData.tileCount }, (_, idx) => {
      const isTarget = idx === stageData.targetIndex;
      const bg = isTarget ? stageData.targetColor : stageData.baseColor;
      return `
        <button
          type="button"
          class="color-tile"
          data-tile-index="${idx}"
          data-is-target="${isTarget ? 'true' : 'false'}"
          style="background-color: ${bg};"
          aria-label="${idx + 1}번 색깔 칸"
        ></button>
      `;
    }).join('');

    gridEl.innerHTML = tilesHtml;

    gridEl.querySelectorAll('.color-tile').forEach((tileEl) => {
      tileEl.addEventListener('click', () => {
        const idx = Number(tileEl.getAttribute('data-tile-index'));
        handleTileTap(idx, tileEl);
      });
    });

    const stageEl = container.querySelector('[data-color-stage]');
    if (stageEl) stageEl.textContent = `${currentStage}단계 (${stageData.gridSize}×${stageData.gridSize})`;
    const clearedEl = container.querySelector('[data-color-cleared]');
    if (clearedEl) clearedEl.textContent = `${clearedStages}단계`;

    const finishBtn = container.querySelector('[data-action="finish-early"]');
    if (finishBtn) {
      finishBtn.disabled = !started;
    }
  }

  function handleTileTap(index, tileEl) {
    if (completed) return;
    if (!started) {
      startTimer();
    }

    if (index === stageData.targetIndex) {
      correctTaps += 1;
      clearedStages += 1;
      currentStage += 1;
      remainingMs = Math.min(COLOR_TIME_LIMIT_MS, remainingMs + CORRECT_BONUS_MS);
      sound.playSuccess();
      stageData = generateColorStage(currentStage, currentSeed);
      renderStageGrid();
      updateTimerDisplay();
      setFeedback(`정답! ${clearedStages}단계 돌파 (+1초 보너스)! 다음 다른 색을 찾아 보세요.`, 'success');
    } else {
      wrongTaps += 1;
      remainingMs = Math.max(0, remainingMs - WRONG_PENALTY_MS);
      sound.playError();
      updateTimerDisplay();

      tileEl.classList.remove('is-shake');
      void tileEl.offsetWidth;
      tileEl.classList.add('is-shake');
      setTimeout(() => {
        tileEl.classList.remove('is-shake');
      }, 360);

      if (remainingMs <= 0) {
        finishGame();
        return;
      }
      setFeedback('앗, 같은 색깔이에요! (-2초) 조금 더 밝거나 진한 칸을 찾아 보세요.', 'error');
    }
  }

  function renderCompletion() {
    const grade = getColorGrade(clearedStages);
    const challengeUrl = buildChallengeUrl({
      game: 'color',
      seed: currentSeed,
    });
    const isNewRecord = Boolean(lastCompletionMeta?.isNewRecord);
    const prevBest = lastCompletionMeta?.previousBest || null;
    const accuracy = lastCompletionMeta?.accuracy ?? 0;
    const bestStage = lastCompletionMeta?.bestStage ?? clearedStages;
    const bestText = bestStage > 0 ? `${bestStage}단계` : '기록 없음';

    let improvementText = '';
    if (isNewRecord && prevBest) {
      if (bestStage > prevBest.bestStage) {
        improvementText = `이전 최고 ${prevBest.bestStage}단계보다 +${bestStage - prevBest.bestStage}단계 돌파했어요!`;
      } else if (accuracy > (prevBest.bestAccuracy ?? 0)) {
        improvementText = `같은 ${bestStage}단계에서 정확도를 +${accuracy - (prevBest.bestAccuracy ?? 0)}% 끌어올렸어요!`;
      }
    }

    const summaryText = buildBestRecordShareText({
      gameTitle: '다른 색깔 찾기',
      resultLine: `45초 타임어택에서 ${clearedStages}단계 달성! (정확도 ${accuracy}%, ${grade.badge})`,
      bestRecordText: bestStage > 0 ? `${bestStage}단계` : '',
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
          <span class="game-seed-pill">문제 번호 #${currentSeed}</span>
        </div>

        <div class="celebration-card ${isNewRecord ? 'is-new-record' : ''}">
          ${newRecordBannerHtml}
          <div class="celebration-badge">${grade.badge}</div>
          <h2 class="celebration-title">${clearedStages}단계 달성!</h2>
          <p class="celebration-subtitle">${grade.message}</p>

          <div class="result-stats-grid">
            <div class="result-stat">
              <span class="result-stat-label">달성 단계</span>
              <strong class="result-stat-value">${clearedStages}단계</strong>
            </div>
            <div class="result-stat">
              <span class="result-stat-label">정확도</span>
              <strong class="result-stat-value">${accuracy}%</strong>
            </div>
            <div class="result-stat is-best-stat">
              <span class="result-stat-label">🏆 최고 단계</span>
              <strong class="result-stat-value">${bestText}</strong>
            </div>
          </div>

          <div class="share-actions">
            <button type="button" class="btn btn-kakao btn-block" data-action="share-result">
              💬 카카오톡 · 문자로 결과 공유하기
            </button>
            <button
              type="button"
              class="btn btn-challenge btn-block"
              data-action="share-challenge"
              data-challenge-url="${challengeUrl}"
            >
              🤝 같은 문제 친구에게 도전 보내기
            </button>
          </div>

          <div class="next-actions">
            <button type="button" class="btn btn-color" data-action="new-round">새 색깔로 다시 도전</button>
            <button type="button" class="btn btn-outline" data-action="home">다른 놀이 고르기</button>
          </div>
        </div>
      </section>
    `;

    container.querySelector('[data-action="share-result"]').addEventListener('click', () => {
      sound.playTap();
      shareGameResult({
        title: '반짝 두뇌 놀이터 - 다른 색깔 찾기 완료!',
        summaryText,
        challengeUrl,
      });
    });

    container.querySelector('[data-action="share-challenge"]').addEventListener('click', () => {
      sound.playTap();
      shareChallengeLink({ game: 'color', seed: currentSeed });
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
    const prevBestStage = savedState.records?.color?.classic?.bestStage ?? null;

    container.innerHTML = `
      <section class="game-shell">
        <div class="game-topbar">
          <button type="button" class="btn btn-outline" data-action="home">← 홈으로</button>
          <div class="color-topbar-actions">
            <button type="button" class="btn btn-soft" data-action="finish-early" disabled>⏹️ 결과 보기</button>
            <button type="button" class="btn btn-soft" data-action="new-round">🔄 새로 시작</button>
          </div>
        </div>

        ${
          challengeActive
            ? `<div class="challenge-banner" role="status">🤝 친구가 보낸 같은 색깔 문제에 도전 중!</div>`
            : ''
        }

        <div class="game-heading">
          <h2>다른 색깔 찾기</h2>
          <p class="game-desc">45초 동안 살짝 다른 색깔 칸 하나를 찾아 최대한 높은 단계에 도전해 보세요.</p>
        </div>

        <div class="status-strip">
          <div class="status-pill"><span>⏱ 남은 시간</span> <strong data-color-timer>${formatCountdown(remainingMs)}</strong></div>
          <div class="status-pill"><span>🎨 현재</span> <strong data-color-stage>${currentStage}단계 (${stageData.gridSize}×${stageData.gridSize})</strong></div>
          <div class="status-pill"><span>⭐ 통과</span> <strong data-color-cleared>${clearedStages}단계</strong></div>
          ${
            prevBestStage !== null
              ? `<div class="status-pill"><span>🏆 최고</span> <strong>${prevBestStage}단계</strong></div>`
              : ''
          }
        </div>

        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill progress-fill-color" data-color-timebar style="width: 100%"></div>
        </div>

        <div class="feedback-bar is-info" data-color-feedback role="status" aria-live="polite">
          살짝 다른 색깔 칸을 누르면 45초 타임어택이 시작됩니다!
        </div>

        <div class="color-board-wrap">
          <div class="color-grid" data-color-grid role="group" aria-label="다른 색깔 찾기 판"></div>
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

    container.querySelector('[data-action="finish-early"]').addEventListener('click', () => {
      sound.playTap();
      finishGame();
    });

    renderStageGrid();
  }

  startRound(currentSeed, challengeActive);

  return function destroy() {
    stopTimer();
  };
}
