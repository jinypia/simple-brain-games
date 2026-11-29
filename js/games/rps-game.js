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

export const RPS_TOTAL = 20;

export const RPS_HANDS = {
  scissors: { id: 'scissors', emoji: '✌️', label: '가위' },
  rock: { id: 'rock', emoji: '✊', label: '바위' },
  paper: { id: 'paper', emoji: '🖐️', label: '보' },
};

const HAND_KEYS = ['scissors', 'rock', 'paper'];

export function getRpsCorrectHand(cpuHand, directive) {
  if (directive === 'win') {
    if (cpuHand === 'scissors') return 'rock';
    if (cpuHand === 'rock') return 'paper';
    if (cpuHand === 'paper') return 'scissors';
  }
  if (directive === 'lose') {
    if (cpuHand === 'scissors') return 'paper';
    if (cpuHand === 'rock') return 'scissors';
    if (cpuHand === 'paper') return 'rock';
  }
  throw new Error(`유효하지 않은 가위바위보 입력: ${cpuHand}, ${directive}`);
}

export function judgeRpsAnswer(cpuHand, directive, playerHand) {
  return playerHand === getRpsCorrectHand(cpuHand, directive);
}

export function generateRpsRound(seed) {
  const normalizedSeed = normalizeSeed(seed);
  const rng = createRng(`rps:${normalizedSeed}`);

  const directives = shuffle(
    [
      'win', 'win', 'win', 'win', 'win', 'win', 'win', 'win', 'win', 'win',
      'lose', 'lose', 'lose', 'lose', 'lose', 'lose', 'lose', 'lose', 'lose', 'lose',
    ],
    rng
  );

  const questions = [];
  for (let i = 0; i < RPS_TOTAL; i += 1) {
    const directive = directives[i];
    let cpuHand = HAND_KEYS[Math.floor(rng() * HAND_KEYS.length)];

    // 직전 문제와 완전히 같은 조합(손+지시)이 연속되지 않도록 조정
    if (
      i > 0 &&
      questions[i - 1].cpuHand === cpuHand &&
      questions[i - 1].directive === directive
    ) {
      const idx = HAND_KEYS.indexOf(cpuHand);
      cpuHand = HAND_KEYS[(idx + 1 + Math.floor(rng() * 2)) % HAND_KEYS.length];
    }

    questions.push({
      index: i,
      cpuHand,
      directive,
      correctHand: getRpsCorrectHand(cpuHand, directive),
    });
  }

  return {
    seed: normalizedSeed,
    questions,
  };
}

function getRpsBadge(correctCount, ms) {
  const secs = ms / 1000;
  if (correctCount === RPS_TOTAL && secs <= 28) {
    return { badge: '🐸 청개구리 대왕', message: '이길 땐 이기고 질 땐 딱 져 주시네요! 눈부신 반전 감각이에요!' };
  }
  if (correctCount >= 17) {
    return { badge: '🌟 반전 순발력 달인', message: '헷갈리는 지시도 척척 구별해 내셨어요! 정말 멋져요!' };
  }
  if (correctCount >= 13) {
    return { badge: '👏 유쾌한 재치왕', message: '지는 게 은근히 헷갈리죠? 아주 즐겁게 잘 풀어 주셨어요!' };
  }
  return { badge: '🌼 솔직한 승부사', message: '이기고 싶은 본능이 강하시네요! 한 판 더 하면 금방 익숙해져요!' };
}

export function mountRpsGame({ container, seed, isChallenge, onExit, onStateUpdated }) {
  let currentSeed = normalizeSeed(seed);
  let challengeActive = Boolean(isChallenge);

  let round = null;
  let currentIndex = 0;
  let correctCount = 0;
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
      const timerEl = container.querySelector('[data-rps-timer]');
      if (timerEl) timerEl.textContent = formatCentiseconds(elapsedMs);
    }, 50);
  }

  function setFeedback(text, type = 'info') {
    const fb = container.querySelector('[data-rps-feedback]');
    if (!fb) return;
    fb.textContent = text;
    fb.className = `feedback-bar is-${type}`;
  }

  function startRound(newSeed, keepChallenge = false) {
    clearTimers();
    currentSeed = normalizeSeed(newSeed);
    challengeActive = keepChallenge;

    round = generateRpsRound(currentSeed);
    currentIndex = 0;
    correctCount = 0;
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

    const { isNewRecord, previousBest, bestRecord } = saveBestRecord('rps', 'classic', {
      correct: correctCount,
      total: RPS_TOTAL,
      ms: elapsedMs,
    });
    if (isNewRecord) {
      sound.playNewRecord();
    } else {
      sound.playComplete();
    }
    const bestRec = bestRecord || {
      bestCorrect: correctCount,
      bestTotal: RPS_TOTAL,
      bestMs: elapsedMs,
    };
    lastCompletionMeta = { isNewRecord, previousBest, bestRecord, bestRec };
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

  function handleHandTap(playerHand, btnEl) {
    if (completed || isTransitioning) return;
    isTransitioning = true;

    const q = round.questions[currentIndex];
    const isCorrect = judgeRpsAnswer(q.cpuHand, q.directive, playerHand);
    const chosenInfo = RPS_HANDS[playerHand];
    const correctInfo = RPS_HANDS[q.correctHand];

    const allBtns = Array.from(container.querySelectorAll('[data-rps-hand]'));
    allBtns.forEach((b) => b.setAttribute('disabled', ''));

    const correctBtn = container.querySelector(`[data-rps-hand="${q.correctHand}"]`);

    if (isCorrect) {
      correctCount += 1;
      btnEl.classList.add('is-correct');
      sound.playSuccess();
      const actionWord = q.directive === 'win' ? '멋지게 이겼어요!' : '완벽하게 져 주셨어요!';
      setFeedback(`⭕ 정답! ${chosenInfo.emoji} ${chosenInfo.label}로 ${actionWord}`, 'success');
    } else {
      btnEl.classList.add('is-wrong', 'is-shake');
      if (correctBtn) correctBtn.classList.add('is-correct');
      sound.playError();
      const needWord = q.directive === 'win' ? '이기는' : '지는';
      setFeedback(
        `앗! ${needWord} 손은 '${correctInfo.emoji} ${correctInfo.label}'였어요!`,
        'error'
      );
    }

    const correctEl = container.querySelector('[data-rps-correct]');
    if (correctEl) correctEl.textContent = `${correctCount}개`;

    const fillEl = container.querySelector('[data-rps-fill]');
    if (fillEl) {
      fillEl.style.width = `${Math.round(((currentIndex + 1) / RPS_TOTAL) * 100)}%`;
    }

    nextTimerId = setTimeout(advanceQuestion, isCorrect ? 300 : 760);
  }

  function renderQuestionArea() {
    const q = round.questions[currentIndex];
    const cpu = RPS_HANDS[q.cpuHand];
    const isWin = q.directive === 'win';

    const progEl = container.querySelector('[data-rps-progress]');
    if (progEl) progEl.textContent = `${currentIndex + 1} / ${RPS_TOTAL}`;

    const fillEl = container.querySelector('[data-rps-fill]');
    if (fillEl) fillEl.style.width = `${Math.round((currentIndex / RPS_TOTAL) * 100)}%`;

    const directiveEl = container.querySelector('[data-rps-directive]');
    if (directiveEl) {
      directiveEl.textContent = isWin ? '🏆 이기세요!' : '🐸 지세요!';
      directiveEl.className = `rps-directive-badge ${isWin ? 'is-win' : 'is-lose'}`;
      directiveEl.setAttribute('data-directive', q.directive);
    }

    const stageEl = container.querySelector('[data-rps-stage]');
    if (stageEl) {
      stageEl.className = `rps-stage-card ${isWin ? 'is-win' : 'is-lose'}`;
      stageEl.setAttribute('data-cpu-hand', q.cpuHand);
      stageEl.setAttribute('data-correct-hand', q.correctHand);
    }

    const cpuEmojiEl = container.querySelector('[data-rps-cpu-emoji]');
    if (cpuEmojiEl) cpuEmojiEl.textContent = cpu.emoji;

    const cpuLabelEl = container.querySelector('[data-rps-cpu-label]');
    if (cpuLabelEl) cpuLabelEl.textContent = `컴퓨터: ${cpu.label}`;

    container.querySelectorAll('[data-rps-hand]').forEach((btn) => {
      btn.disabled = false;
      btn.classList.remove('is-correct', 'is-wrong', 'is-shake');
    });

    setFeedback(
      isWin ? '컴퓨터를 이기는 손을 골라 눌러 주세요!' : '이번엔 청개구리처럼 지는 손을 골라 눌러 주세요!',
      'info'
    );
  }

  function renderCompletion() {
    const grade = getRpsBadge(correctCount, elapsedMs);
    const isNewRecord = Boolean(lastCompletionMeta?.isNewRecord);
    const prevBest = lastCompletionMeta?.previousBest || null;
    const bestRec = lastCompletionMeta?.bestRec;
    const bestText =
      bestRec && bestRec.bestCorrect != null
        ? `${bestRec.bestCorrect}/${RPS_TOTAL} (${formatCentiseconds(bestRec.bestMs)})`
        : `${correctCount}/${RPS_TOTAL} (${formatCentiseconds(elapsedMs)})`;

    let improvementText = '';
    if (isNewRecord && prevBest && bestRec) {
      if (bestRec.bestCorrect > prevBest.bestCorrect) {
        improvementText = `이전 최고 ${prevBest.bestCorrect}/${prevBest.bestTotal}보다 +${bestRec.bestCorrect - prevBest.bestCorrect}개 상승했어요!`;
      } else if (bestRec.bestMs < prevBest.bestMs) {
        improvementText = `같은 ${bestRec.bestCorrect}개 정답, 이전보다 ${((prevBest.bestMs - bestRec.bestMs) / 1000).toFixed(2)}초 단축했어요!`;
      }
    }

    const challengeUrl = buildChallengeUrl({
      game: 'rps',
      seed: currentSeed,
    });

    const summaryText = buildBestRecordShareText({
      gameTitle: '청개구리 가위바위보',
      resultLine: `20문제 중 ${correctCount}개 정답 (${formatCentiseconds(elapsedMs)})! 🐸`,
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
          <span class="game-seed-pill">문제 번호 #${currentSeed}</span>
        </div>

        <div class="celebration-card ${isNewRecord ? 'is-new-record' : ''}">
          ${newRecordBannerHtml}
          <div class="celebration-badge">${grade.badge}</div>
          <h2 class="celebration-title">20문제 중 ${correctCount}개 정답!</h2>
          <p class="celebration-subtitle">${grade.message}</p>

          <div class="result-stats-grid">
            <div class="result-stat">
              <span class="result-stat-label">정답 수</span>
              <strong class="result-stat-value">${correctCount} / ${RPS_TOTAL}</strong>
            </div>
            <div class="result-stat">
              <span class="result-stat-label">소요 시간</span>
              <strong class="result-stat-value">${formatCentiseconds(elapsedMs)}</strong>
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
              🤝 같은 20문제 친구에게 도전 보내기
            </button>
          </div>

          <div class="next-actions">
            <button type="button" class="btn btn-rps" data-action="new-round">새 20문제 다시 도전</button>
            <button type="button" class="btn btn-outline" data-action="home">다른 놀이 고르기</button>
          </div>
        </div>
      </section>
    `;

    container.querySelector('[data-action="share-result"]').addEventListener('click', () => {
      sound.playTap();
      shareGameResult({
        title: '반짝 두뇌 놀이터 - 청개구리 가위바위보 완료!',
        summaryText,
        challengeUrl,
      });
    });

    container.querySelector('[data-action="share-challenge"]').addEventListener('click', () => {
      sound.playTap();
      shareChallengeLink({ game: 'rps', seed: currentSeed });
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
    const prevBest = savedState.records?.rps?.classic || null;

    const handButtonsHtml = HAND_KEYS.map((key) => {
      const h = RPS_HANDS[key];
      return `
        <button
          type="button"
          class="rps-hand-btn"
          data-rps-hand="${h.id}"
          aria-label="${h.label} 내기"
        >
          <span class="rps-hand-emoji" aria-hidden="true">${h.emoji}</span>
          <span class="rps-hand-label">${h.label}</span>
        </button>
      `;
    }).join('');

    container.innerHTML = `
      <section class="game-shell">
        <div class="game-topbar">
          <button type="button" class="btn btn-outline" data-action="home">← 홈으로</button>
          <button type="button" class="btn btn-soft" data-action="new-round">🔄 새 20문제</button>
        </div>

        ${
          challengeActive
            ? `<div class="challenge-banner" role="status">🤝 친구가 보낸 같은 20문제에 도전 중!</div>`
            : ''
        }

        <div class="game-heading">
          <h2>청개구리 가위바위보</h2>
          <p class="game-desc">이기세요! 지세요! 지시에 딱 맞는 손을 빠르게 눌러 20문제에 도전해 보세요.</p>
        </div>

        <div class="status-strip">
          <div class="status-pill"><span>⏱ 시간</span> <strong data-rps-timer>${formatCentiseconds(elapsedMs)}</strong></div>
          <div class="status-pill"><span>🐸 진행</span> <strong data-rps-progress>1 / ${RPS_TOTAL}</strong></div>
          <div class="status-pill"><span>⭐ 정답</span> <strong data-rps-correct>0개</strong></div>
          ${
            prevBest && prevBest.bestCorrect != null
              ? `<div class="status-pill"><span>🏆 최고</span> <strong>${prevBest.bestCorrect}/${RPS_TOTAL}</strong></div>`
              : ''
          }
        </div>

        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill progress-fill-rps" data-rps-fill style="width: 0%"></div>
        </div>

        <div class="rps-stage-card is-win" data-rps-stage aria-live="polite">
          <div class="rps-directive-badge is-win" data-rps-directive>🏆 이기세요!</div>
          <div class="rps-cpu-box">
            <span class="rps-cpu-emoji" data-rps-cpu-emoji aria-hidden="true">✌️</span>
            <strong class="rps-cpu-label" data-rps-cpu-label>컴퓨터: 가위</strong>
          </div>
        </div>

        <div class="feedback-bar is-info" data-rps-feedback role="status" aria-live="polite">
          지시에 맞는 손을 아래에서 빠르게 눌러 주세요!
        </div>

        <div class="rps-buttons-grid" role="group" aria-label="가위 바위 보 선택 버튼">
          ${handButtonsHtml}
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

    container.querySelectorAll('[data-rps-hand]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const hand = btn.getAttribute('data-rps-hand');
        handleHandTap(hand, btn);
      });
    });

    renderQuestionArea();
  }

  startRound(currentSeed, challengeActive);

  return function destroy() {
    clearTimers();
  };
}
