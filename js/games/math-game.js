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
import { formatCentiseconds } from './numrush-game.js';

export const MATH_TOTAL = 15;

export const MATH_LEVELS = {
  easy: {
    level: 'easy',
    label: '쉬움 (덧셈·뺄셈)',
    shortLabel: '쉬움',
  },
  normal: {
    level: 'normal',
    label: '보통 (덧셈·뺄셈·곱셈)',
    shortLabel: '보통',
  },
};

export function normalizeMathLevel(level) {
  return level === 'normal' ? 'normal' : 'easy';
}

function randRange(min, max, rng) {
  return min + Math.floor(rng() * (max - min + 1));
}

function buildMathChoices(answer, op, a, b, rng) {
  const candidates = new Set();
  const baseOffsets = [-10, -4, -3, -2, -1, 1, 2, 3, 4, 10];

  if (op === '×') {
    for (const delta of [-a, a, -b, b, -2, -1, 1, 2, -10, 10]) {
      const val = answer + delta;
      if (val >= 0 && val !== answer) candidates.add(val);
    }
  } else {
    for (const delta of baseOffsets) {
      const val = answer + delta;
      if (val >= 0 && val !== answer) candidates.add(val);
    }
  }

  const pool = shuffle(Array.from(candidates), rng);
  const distractors = [];
  for (const val of pool) {
    if (distractors.length >= 3) break;
    if (val !== answer && val >= 0 && !distractors.includes(val)) {
      distractors.push(val);
    }
  }

  let fallbackOffset = 1;
  while (distractors.length < 3) {
    const up = answer + fallbackOffset;
    if (!distractors.includes(up) && up !== answer) {
      distractors.push(up);
    } else if (answer - fallbackOffset >= 0 && !distractors.includes(answer - fallbackOffset)) {
      distractors.push(answer - fallbackOffset);
    }
    fallbackOffset += 1;
  }

  const choices = shuffle([answer, ...distractors.slice(0, 3)], rng);
  return {
    choices,
    answerIndex: choices.indexOf(answer),
  };
}

export function generateMathRound(level, seed) {
  const safeLevel = normalizeMathLevel(level);
  const normalizedSeed = normalizeSeed(seed);
  const rng = createRng(`math:${safeLevel}:${normalizedSeed}`);

  const opPattern =
    safeLevel === 'easy'
      ? shuffle(
          [
            '+', '+', '+', '+', '+', '+', '+', '+',
            '-', '-', '-', '-', '-', '-', '-',
          ],
          rng
        )
      : shuffle(
          [
            '+', '+', '+', '+', '+',
            '-', '-', '-', '-', '-',
            '×', '×', '×', '×', '×',
          ],
          rng
        );

  const questions = [];
  const usedExpressions = new Set();

  for (let i = 0; i < MATH_TOTAL; i += 1) {
    const op = opPattern[i];
    let a = 0;
    let b = 0;
    let answer = 0;
    let exprKey = '';

    for (let attempt = 0; attempt < 25; attempt += 1) {
      if (safeLevel === 'easy') {
        if (op === '+') {
          if (i < 4) {
            a = randRange(3, 18, rng);
            b = randRange(2, 12, rng);
          } else {
            a = randRange(9, 48, rng);
            b = randRange(4, 34, rng);
          }
          answer = a + b;
        } else {
          if (i < 4) {
            a = randRange(9, 25, rng);
            b = randRange(2, a - 1, rng);
          } else {
            a = randRange(16, 68, rng);
            b = randRange(4, a - 2, rng);
          }
          answer = a - b;
        }
      } else if (op === '+') {
        a = randRange(14, 69, rng);
        b = randRange(9, 48, rng);
        answer = a + b;
      } else if (op === '-') {
        a = randRange(24, 96, rng);
        b = randRange(8, a - 4, rng);
        answer = a - b;
      } else {
        // 보통 난이도 곱셈: 친숙한 구구단 중심 + 가끔 쉬운 두 자리×한 자리
        if (rng() < 0.78) {
          a = randRange(2, 9, rng);
          b = randRange(2, 9, rng);
        } else {
          a = randRange(11, 16, rng);
          b = randRange(2, 5, rng);
        }
        answer = a * b;
      }

      exprKey = `${a}${op}${b}`;
      if (!usedExpressions.has(exprKey)) {
        usedExpressions.add(exprKey);
        break;
      }
    }

    const { choices, answerIndex } = buildMathChoices(answer, op, a, b, rng);
    questions.push({
      index: i,
      a,
      b,
      op,
      expression: `${a} ${op} ${b} = ?`,
      solvedExpression: `${a} ${op} ${b} = ${answer}`,
      answer,
      choices,
      answerIndex,
    });
  }

  return {
    level: safeLevel,
    config: MATH_LEVELS[safeLevel],
    seed: normalizedSeed,
    questions,
  };
}

function getMathBadge(accuracy, ms) {
  const secs = ms / 1000;
  if (accuracy === 100 && secs <= 35) {
    return { badge: '⚡ 암산 초고수', message: '15문제를 하나도 안 틀리고 번개처럼 푸셨어요!' };
  }
  if (accuracy >= 93) {
    return { badge: '🌟 암산 달인', message: '빠르고 정확한 계산 실력이 정말 눈부셔요!' };
  }
  if (accuracy >= 75) {
    return { badge: '👏 반짝 계산왕', message: '차분하고 꾸준하게 15문제를 잘 풀어내셨어요!' };
  }
  return { badge: '🌼 즐거운 도전자', message: '끝까지 15문제를 완주하셨어요! 한 판 더 도전해 기록을 줄여 보세요.' };
}

export function mountMathGame({ container, level, seed, isChallenge, onExit, onStateUpdated }) {
  let currentLevel = normalizeMathLevel(level);
  let currentSeed = normalizeSeed(seed);
  let challengeActive = Boolean(isChallenge);

  let round = null;
  let currentIndex = 0;
  let correctCount = 0;
  let wrongCount = 0;
  let isTransitioning = false;
  let startTimeMs = null;
  let elapsedMs = 0;
  let timerId = null;
  let nextTimerId = null;
  let completed = false;
  let lastCompletionMeta = null;

  function clearTimers() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    if (nextTimerId) {
      clearTimeout(nextTimerId);
      nextTimerId = null;
    }
  }

  function startTimer() {
    if (timerId) clearInterval(timerId);
    startTimeMs = performance.now();
    timerId = setInterval(() => {
      if (completed || startTimeMs === null) return;
      elapsedMs = Math.max(0, performance.now() - startTimeMs);
      const timerEl = container.querySelector('[data-math-timer]');
      if (timerEl) timerEl.textContent = formatCentiseconds(elapsedMs);
    }, 50);
  }

  function setFeedback(text, type = 'info') {
    const fb = container.querySelector('[data-math-feedback]');
    if (!fb) return;
    fb.textContent = text;
    fb.className = `feedback-bar is-${type}`;
  }

  function startRound(newLevel, newSeed, keepChallenge = false) {
    clearTimers();
    currentLevel = normalizeMathLevel(newLevel);
    currentSeed = normalizeSeed(newSeed);
    challengeActive = keepChallenge;

    round = generateMathRound(currentLevel, currentSeed);
    currentIndex = 0;
    correctCount = 0;
    wrongCount = 0;
    isTransitioning = false;
    elapsedMs = 0;
    completed = false;
    lastCompletionMeta = null;

    renderPlaying();
    startTimer();
  }

  function finishGame() {
    completed = true;
    isTransitioning = false;
    elapsedMs =
      startTimeMs !== null ? Math.max(10, Math.round(performance.now() - startTimeMs)) : Math.max(10, Math.round(elapsedMs));
    clearTimers();

    const accuracy = Math.round((correctCount / MATH_TOTAL) * 100);
    const { isNewRecord, previousBest, bestRecord } = saveBestRecord('math', currentLevel, {
      correct: correctCount,
      total: MATH_TOTAL,
      accuracy,
      ms: elapsedMs,
    });
    if (isNewRecord) {
      sound.playNewRecord();
    } else {
      sound.playComplete();
    }
    const bestRec = bestRecord || {
      bestMs: elapsedMs,
      bestAccuracy: accuracy,
      bestCorrect: correctCount,
      bestTotal: MATH_TOTAL,
    };
    lastCompletionMeta = { isNewRecord, previousBest, bestRecord, accuracy, bestRec };
    if (onStateUpdated) onStateUpdated();
    renderCompletion();
  }

  function advanceQuestion() {
    isTransitioning = false;
    if (currentIndex + 1 < round.questions.length) {
      currentIndex += 1;
      renderQuestionArea();
    } else {
      finishGame();
    }
  }

  function handleChoiceTap(choiceIdx, btnEl) {
    if (completed || isTransitioning) return;
    isTransitioning = true;

    const q = round.questions[currentIndex];
    const allButtons = Array.from(container.querySelectorAll('[data-math-choice]'));
    allButtons.forEach((b) => b.setAttribute('disabled', ''));

    const exprEl = container.querySelector('[data-math-expr]');
    if (exprEl) {
      exprEl.textContent = q.solvedExpression;
    }

    const correctBtn = allButtons[q.answerIndex];
    const isCorrect = choiceIdx === q.answerIndex;

    if (isCorrect) {
      correctCount += 1;
      btnEl.classList.add('is-correct');
      sound.playSuccess();
      setFeedback(`⭕ 정답! ${q.solvedExpression}`, 'success');
    } else {
      wrongCount += 1;
      btnEl.classList.add('is-wrong', 'is-shake');
      if (correctBtn) correctBtn.classList.add('is-correct');
      sound.playError();
      setFeedback(`아쉬워요! 정답은 ${q.answer}이에요 (${q.solvedExpression})`, 'error');
    }

    const correctEl = container.querySelector('[data-math-correct]');
    if (correctEl) correctEl.textContent = `${correctCount}개`;

    const fillEl = container.querySelector('[data-math-fill]');
    if (fillEl) {
      fillEl.style.width = `${Math.round(((currentIndex + 1) / MATH_TOTAL) * 100)}%`;
    }

    nextTimerId = setTimeout(advanceQuestion, isCorrect ? 280 : 880);
  }

  function renderQuestionArea() {
    const q = round.questions[currentIndex];
    const progEl = container.querySelector('[data-math-progress]');
    if (progEl) progEl.textContent = `${currentIndex + 1} / ${MATH_TOTAL}`;

    const fillEl = container.querySelector('[data-math-fill]');
    if (fillEl) fillEl.style.width = `${Math.round((currentIndex / MATH_TOTAL) * 100)}%`;

    const exprEl = container.querySelector('[data-math-expr]');
    if (exprEl) exprEl.textContent = q.expression;

    const choicesWrap = container.querySelector('[data-math-choices]');
    if (choicesWrap) {
      choicesWrap.innerHTML = q.choices
        .map(
          (val, idx) => `
          <button
            type="button"
            class="math-choice-btn"
            data-math-choice="${idx}"
            data-choice-value="${val}"
            data-is-correct="${idx === q.answerIndex ? 'true' : 'false'}"
          >
            ${val}
          </button>
        `
        )
        .join('');

      choicesWrap.querySelectorAll('[data-math-choice]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-math-choice'));
          handleChoiceTap(idx, btn);
        });
      });
    }

    setFeedback('알맞은 정답 숫자를 빠르게 눌러 주세요!', 'info');
  }

  function renderCompletion() {
    const accuracy = lastCompletionMeta?.accuracy ?? Math.round((correctCount / MATH_TOTAL) * 100);
    const grade = getMathBadge(accuracy, elapsedMs);
    const isNewRecord = Boolean(lastCompletionMeta?.isNewRecord);
    const prevBest = lastCompletionMeta?.previousBest || null;
    const bestRec = lastCompletionMeta?.bestRec;
    const bestText =
      bestRec && bestRec.bestMs != null
        ? `${formatCentiseconds(bestRec.bestMs)} (${bestRec.bestAccuracy ?? accuracy}%)`
        : formatCentiseconds(elapsedMs);

    let improvementText = '';
    if (isNewRecord && prevBest && bestRec) {
      if (bestRec.bestCorrect > prevBest.bestCorrect) {
        improvementText = `이전 최고 ${prevBest.bestCorrect}/${prevBest.bestTotal}보다 +${bestRec.bestCorrect - prevBest.bestCorrect}문제 상승했어요!`;
      } else if (bestRec.bestMs < prevBest.bestMs) {
        improvementText = `이전 최고 ${formatCentiseconds(prevBest.bestMs)}보다 ${((prevBest.bestMs - bestRec.bestMs) / 1000).toFixed(2)}초 단축했어요!`;
      }
    }

    const challengeUrl = buildChallengeUrl({
      game: 'math',
      level: currentLevel,
      seed: currentSeed,
    });

    const summaryText = buildBestRecordShareText({
      gameTitle: `스피드 암산 (${round.config.shortLabel})`,
      resultLine: `15문제를 ${formatCentiseconds(elapsedMs)} 만에 완주! (정확도 ${accuracy}%, ${grade.badge})`,
      bestRecordText: `${round.config.shortLabel} ${bestText}`,
      isNewRecord,
      isBeatPrevious: Boolean(prevBest),
      challengePrompt: '너도 깨볼래?',
    });

    const newRecordBannerHtml = renderNewRecordBanner({
      isNewRecord,
      isBeatPrevious: Boolean(prevBest),
      improvementText,
      currentBestText: `${round.config.shortLabel} ${bestText}`,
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
          <h2 class="celebration-title">15문제 ${formatCentiseconds(elapsedMs)} 클리어!</h2>
          <p class="celebration-subtitle">${grade.message}</p>

          <div class="result-stats-grid">
            <div class="result-stat">
              <span class="result-stat-label">소요 시간</span>
              <strong class="result-stat-value">${formatCentiseconds(elapsedMs)}</strong>
            </div>
            <div class="result-stat">
              <span class="result-stat-label">정확도</span>
              <strong class="result-stat-value">${accuracy}% (${correctCount}/${MATH_TOTAL})</strong>
            </div>
            <div class="result-stat is-best-stat">
              <span class="result-stat-label">🏆 최고 기록</span>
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
              🤝 같은 15문제 친구에게 도전 보내기
            </button>
          </div>

          <div class="next-actions">
            <button type="button" class="btn btn-math" data-action="new-round">새 15문제 도전</button>
            <button type="button" class="btn btn-outline" data-action="home">다른 놀이 고르기</button>
          </div>
        </div>
      </section>
    `;

    container.querySelector('[data-action="share-result"]').addEventListener('click', () => {
      sound.playTap();
      shareGameResult({
        title: '반짝 두뇌 놀이터 - 스피드 암산 완료!',
        summaryText,
        challengeUrl,
      });
    });

    container.querySelector('[data-action="share-challenge"]').addEventListener('click', () => {
      sound.playTap();
      shareChallengeLink({ game: 'math', level: currentLevel, seed: currentSeed });
    });

    container.querySelector('[data-action="new-round"]').addEventListener('click', () => {
      sound.playTap();
      startRound(currentLevel, generateNewSeed(currentSeed), false);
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
    const prevBest = savedState.records?.math?.[currentLevel] || null;

    const levelTabsHtml = Object.values(MATH_LEVELS)
      .map(
        (lvl) => `
        <button
          type="button"
          class="level-tab ${lvl.level === currentLevel ? 'is-active' : ''}"
          data-level-tab="${lvl.level}"
          aria-pressed="${lvl.level === currentLevel}"
        >
          ${lvl.label}
        </button>
      `
      )
      .join('');

    container.innerHTML = `
      <section class="game-shell">
        <div class="game-topbar">
          <button type="button" class="btn btn-outline" data-action="home">← 홈으로</button>
          <button type="button" class="btn btn-soft" data-action="new-round">🔄 새 15문제</button>
        </div>

        ${
          challengeActive
            ? `<div class="challenge-banner" role="status">🤝 친구가 보낸 같은 15문제에 도전 중!</div>`
            : ''
        }

        <div class="game-heading">
          <h2>스피드 암산</h2>
          <p class="game-desc">큰 수식을 보고 15문제를 빠르고 정확하게 맞혀 보세요.</p>
        </div>

        <div class="level-tabs level-tabs-2" role="group" aria-label="스피드 암산 난이도 선택">
          ${levelTabsHtml}
        </div>

        <div class="status-strip">
          <div class="status-pill"><span>⏱ 시간</span> <strong data-math-timer>${formatCentiseconds(elapsedMs)}</strong></div>
          <div class="status-pill"><span>📝 진행</span> <strong data-math-progress>1 / ${MATH_TOTAL}</strong></div>
          <div class="status-pill"><span>⭐ 정답</span> <strong data-math-correct>0개</strong></div>
          ${
            prevBest && prevBest.bestMs != null
              ? `<div class="status-pill"><span>🏆 최고</span> <strong>${formatCentiseconds(prevBest.bestMs)}</strong></div>`
              : ''
          }
        </div>

        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill progress-fill-math" data-math-fill style="width: 0%"></div>
        </div>

        <div class="math-question-card" aria-live="polite">
          <span class="quiz-type-badge is-math">${round.config.label}</span>
          <div class="math-expression" data-math-expr></div>
        </div>

        <div class="feedback-bar is-info" data-math-feedback role="status" aria-live="polite">
          알맞은 정답 숫자를 빠르게 눌러 주세요!
        </div>

        <div class="math-choices-grid" data-math-choices role="group" aria-label="정답 선택지 4개"></div>
      </section>
    `;

    container.querySelector('[data-action="home"]').addEventListener('click', () => {
      sound.playTap();
      onExit();
    });

    container.querySelector('[data-action="new-round"]').addEventListener('click', () => {
      sound.playTap();
      startRound(currentLevel, generateNewSeed(currentSeed), false);
    });

    container.querySelectorAll('[data-level-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextLevel = btn.getAttribute('data-level-tab');
        if (nextLevel === currentLevel) return;
        sound.playTap();
        startRound(nextLevel, generateNewSeed(currentSeed), false);
      });
    });

    renderQuestionArea();
  }

  startRound(currentLevel, currentSeed, challengeActive);

  return function destroy() {
    clearTimers();
  };
}
