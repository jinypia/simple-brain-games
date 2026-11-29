import {
  HWATU_CARD_BACK_SVG,
  HWATU_LEVELS,
  generateHwatuDeck,
  normalizeHwatuLevel,
} from '../data/hwatu.js';
import { formatTime, generateNewSeed } from '../prng.js';
import {
  buildBestRecordShareText,
  buildChallengeUrl,
  renderNewRecordBanner,
  shareChallengeLink,
  shareGameResult,
} from '../share.js';
import { sound } from '../sound.js';
import { saveBestRecord } from '../storage.js';

export function mountHwatuGame({ container, level, seed, isChallenge, onExit, onStateUpdated }) {
  let currentLevel = normalizeHwatuLevel(level);
  let currentSeed = seed;
  let challengeActive = Boolean(isChallenge);

  let data = null;
  let flippedIndices = [];
  let matchedIds = new Set();
  let lockBoard = false;
  let attempts = 0;
  let elapsedSeconds = 0;
  let timerId = null;
  let mismatchTimerId = null;
  let completed = false;
  let feedbackText = '카드를 두 장 뒤집어 같은 화투 그림 짝을 찾아 보세요.';
  let feedbackType = 'info';
  let lastCompletionMeta = null;

  function stopTimers() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    if (mismatchTimerId) {
      clearTimeout(mismatchTimerId);
      mismatchTimerId = null;
    }
  }

  function startTimer() {
    if (timerId) clearInterval(timerId);
    timerId = setInterval(() => {
      if (completed) return;
      elapsedSeconds += 1;
      const el = container.querySelector('[data-hwatu-timer]');
      if (el) el.textContent = formatTime(elapsedSeconds);
    }, 1000);
  }

  function startRound(newLevel, newSeed, keepChallenge = false) {
    stopTimers();
    currentLevel = normalizeHwatuLevel(newLevel);
    currentSeed = newSeed;
    challengeActive = keepChallenge;

    data = generateHwatuDeck(currentLevel, currentSeed);
    flippedIndices = [];
    matchedIds = new Set();
    lockBoard = false;
    attempts = 0;
    elapsedSeconds = 0;
    completed = false;
    lastCompletionMeta = null;
    feedbackText = '카드를 두 장 뒤집어 같은 화투 그림 짝을 찾아 보세요.';
    feedbackType = 'info';

    startTimer();
    render();
  }

  function handleCardClick(index) {
    if (completed || lockBoard) return;
    if (flippedIndices.includes(index)) return;

    const card = data.deck[index];
    if (matchedIds.has(card.id)) return;

    sound.playFlip();
    flippedIndices.push(index);

    if (flippedIndices.length === 1) {
      feedbackText = `'${card.name}' 카드를 열었어요. 같은 그림을 한 장 더 찾아 보세요!`;
      feedbackType = 'info';
      render();
      return;
    }

    // 두 번째 카드 선택
    attempts += 1;
    const [firstIdx, secondIdx] = flippedIndices;
    const firstCard = data.deck[firstIdx];
    const secondCard = data.deck[secondIdx];

    if (firstCard.id === secondCard.id) {
      matchedIds.add(firstCard.id);
      flippedIndices = [];
      sound.playSuccess();
      feedbackText = `와! '${firstCard.name}' 짝을 찾았어요!`;
      feedbackType = 'success';

      if (matchedIds.size === data.config.pairs) {
        completed = true;
        stopTimers();
        const { isNewRecord, previousBest, bestRecord } = saveBestRecord('hwatu', currentLevel, {
          seconds: elapsedSeconds,
          attempts,
        });
        if (isNewRecord) {
          sound.playNewRecord();
        } else {
          sound.playComplete();
        }
        lastCompletionMeta = { isNewRecord, previousBest, bestRecord };
        if (onStateUpdated) onStateUpdated();
      }
      render();
    } else {
      lockBoard = true;
      sound.playError();
      feedbackText = `'${firstCard.name}'과(와) '${secondCard.name}'은(는) 다른 그림이에요. 위치를 기억해 두세요!`;
      feedbackType = 'error';
      render();

      mismatchTimerId = setTimeout(() => {
        flippedIndices = [];
        lockBoard = false;
        feedbackText = '다시 두 장을 골라 짝을 맞춰 보세요.';
        feedbackType = 'info';
        render();
      }, 950);
    }
  }

  function renderCompletion() {
    const challengeUrl = buildChallengeUrl({
      game: 'hwatu',
      level: currentLevel,
      seed: currentSeed,
    });

    const isNewRecord = Boolean(lastCompletionMeta?.isNewRecord);
    const prevBest = lastCompletionMeta?.previousBest || null;
    const bestRec = lastCompletionMeta?.bestRecord || {
      bestSeconds: Math.max(1, elapsedSeconds),
      bestAttempts: attempts,
    };
    const bestText = `${formatTime(bestRec.bestSeconds)}${bestRec.bestAttempts ? ` · ${bestRec.bestAttempts}회` : ''}`;

    let improvementText = '';
    if (isNewRecord && prevBest) {
      if (bestRec.bestSeconds < prevBest.bestSeconds) {
        improvementText = `이전 최고 ${formatTime(prevBest.bestSeconds)}보다 ${prevBest.bestSeconds - bestRec.bestSeconds}초 단축했어요!`;
      } else if (prevBest.bestAttempts && bestRec.bestAttempts < prevBest.bestAttempts) {
        improvementText = `같은 시간에 시도 횟수를 ${prevBest.bestAttempts - bestRec.bestAttempts}회 줄였어요!`;
      }
    }

    const summaryText = buildBestRecordShareText({
      gameTitle: `화투 그림 짝맞추기 (${data.config.shortLabel})`,
      resultLine: `를 ${attempts}번 시도, ${formatTime(elapsedSeconds)} 만에 모두 맞혔어요!`,
      bestRecordText: `${data.config.shortLabel} ${bestText}`,
      isNewRecord,
      isBeatPrevious: Boolean(prevBest),
      challengePrompt: '너도 깨볼래?',
    });

    const newRecordBannerHtml = renderNewRecordBanner({
      isNewRecord,
      isBeatPrevious: Boolean(prevBest),
      improvementText,
      currentBestText: `${data.config.shortLabel} ${bestText}`,
    });

    container.innerHTML = `
      <section class="game-shell">
        <div class="game-topbar">
          <button type="button" class="btn btn-outline" data-action="home">← 홈으로</button>
          <span class="game-seed-pill">배치 번호 #${currentSeed}</span>
        </div>

        <div class="celebration-card ${isNewRecord ? 'is-new-record' : ''}">
          ${newRecordBannerHtml}
          <div class="celebration-badge">🌸 모든 짝을 찾았어요!</div>
          <h2 class="celebration-title">화투 짝맞추기 대성공!</h2>
          <p class="celebration-subtitle">
            ${data.config.label}의 모든 짝을 정확하게 기억해 내셨어요!${isNewRecord ? ' 최고 기록 전당에 등록되었어요.' : ''}
          </p>

          <div class="result-stats-grid">
            <div class="result-stat">
              <span class="result-stat-label">시도 횟수</span>
              <strong class="result-stat-value">${attempts}회</strong>
            </div>
            <div class="result-stat">
              <span class="result-stat-label">걸린 시간</span>
              <strong class="result-stat-value">${formatTime(elapsedSeconds)}</strong>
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
              🤝 같은 문제 친구에게 도전 보내기
            </button>
          </div>

          <div class="next-actions">
            <button type="button" class="btn btn-primary" data-action="new-round">한 판 더 하기</button>
            <button type="button" class="btn btn-outline" data-action="home">다른 놀이 고르기</button>
          </div>
        </div>
      </section>
    `;

    container.querySelector('[data-action="share-result"]').addEventListener('click', () => {
      sound.playTap();
      shareGameResult({
        title: '반짝 두뇌 놀이터 - 화투 짝맞추기 성공!',
        summaryText,
        challengeUrl,
      });
    });

    container.querySelector('[data-action="share-challenge"]').addEventListener('click', () => {
      sound.playTap();
      shareChallengeLink({ game: 'hwatu', level: currentLevel, seed: currentSeed });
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

  function render() {
    if (completed) {
      renderCompletion();
      return;
    }

    const levelTabsHtml = Object.values(HWATU_LEVELS)
      .map(
        (lvl) => `
        <button
          type="button"
          class="level-tab ${lvl.level === currentLevel ? 'is-active' : ''}"
          data-level="${lvl.level}"
          aria-pressed="${lvl.level === currentLevel}"
        >
          ${lvl.label}
        </button>
      `
      )
      .join('');

    const cardsHtml = data.deck
      .map((card, idx) => {
        const isMatched = matchedIds.has(card.id);
        const isFlipped = isMatched || flippedIndices.includes(idx);

        return `
          <button
            type="button"
            class="hwatu-card ${isFlipped ? 'is-flipped' : ''} ${isMatched ? 'is-matched' : ''}"
            data-index="${idx}"
            aria-label="${isFlipped ? `${card.name} (${isMatched ? '짝 완성' : '열림'})` : `${idx + 1}번 뒤집힌 화투 카드`}"
            aria-pressed="${isFlipped}"
          >
            <span class="hwatu-card-inner">
              <span class="hwatu-face hwatu-back">
                ${HWATU_CARD_BACK_SVG}
              </span>
              <span class="hwatu-face hwatu-front">
                <span class="hwatu-art">${card.svg}</span>
                <span class="hwatu-label">${card.name}</span>
                ${isMatched ? '<span class="hwatu-matched-badge" aria-hidden="true">✓</span>' : ''}
              </span>
            </span>
          </button>
        `;
      })
      .join('');

    container.innerHTML = `
      <section class="game-shell">
        <div class="game-topbar">
          <button type="button" class="btn btn-outline" data-action="home">← 홈으로</button>
          <button type="button" class="btn btn-soft" data-action="new-round">🔄 새로 섞기</button>
        </div>

        ${
          challengeActive
            ? `<div class="challenge-banner" role="status">🤝 친구가 보낸 같은 문제에 도전 중!</div>`
            : ''
        }

        <div class="game-heading">
          <h2>화투 그림 짝맞추기</h2>
          <p class="game-desc">정겨운 민화투 그림과 이름을 보며 같은 패 2장을 찾아 보세요.</p>
        </div>

        <div class="level-tabs" role="group" aria-label="화투 짝맞추기 난이도 선택">
          ${levelTabsHtml}
        </div>

        <div class="status-strip">
          <div class="status-pill"><span>🃏 찾은 짝</span> <strong>${matchedIds.size} / ${data.config.pairs}짝</strong></div>
          <div class="status-pill"><span>👆 시도</span> <strong>${attempts}회</strong></div>
          <div class="status-pill"><span>⏱ 시간</span> <strong data-hwatu-timer>${formatTime(elapsedSeconds)}</strong></div>
        </div>

        <div class="feedback-bar is-${feedbackType}" role="status" aria-live="polite">
          ${feedbackText}
        </div>

        <div class="hwatu-grid" role="group" aria-label="화투 카드 판">
          ${cardsHtml}
        </div>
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

    container.querySelectorAll('[data-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextLevel = btn.getAttribute('data-level');
        if (nextLevel === currentLevel) return;
        sound.playTap();
        startRound(nextLevel, generateNewSeed(currentSeed), false);
      });
    });

    container.querySelectorAll('.hwatu-card').forEach((cardBtn) => {
      cardBtn.addEventListener('click', () => {
        const idx = Number(cardBtn.getAttribute('data-index'));
        handleCardClick(idx);
      });
    });
  }

  startRound(currentLevel, currentSeed, challengeActive);

  return function destroy() {
    stopTimers();
  };
}
