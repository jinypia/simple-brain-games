import {
  CHOSEONG_MODES,
  generateChoseongRound,
  normalizeChoseongMode,
} from '../data/choseong.js';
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

const CHOICE_CIRCLES = ['①', '②', '③', '④'];

function getGradeInfo(score, total) {
  const ratio = score / total;
  if (ratio === 1) {
    return { badge: '🏆 초성 천재', message: '열 문제를 모두 맞히셨어요! 어휘 감각이 정말 눈부셔요!' };
  }
  if (ratio >= 0.8) {
    return { badge: '🌟 말랑 달인', message: '초성만 보고도 척척 맞히시네요! 참 잘하셨어요.' };
  }
  if (ratio >= 0.6) {
    return { badge: '👏 반짝 우등생', message: '차분하게 잘 풀어 주셨어요! 한 판 더 즐겨 보세요.' };
  }
  return { badge: '🌼 멋진 도전자', message: '끝까지 즐겁게 완주하셨어요! 힌트를 활용하며 다시 도전해 보세요.' };
}

export function mountChoseongGame({ container, level, seed, isChallenge, onExit, onStateUpdated }) {
  let currentMode = normalizeChoseongMode(level);
  let currentSeed = seed;
  let challengeActive = Boolean(isChallenge);

  let round = null;
  let currentIndex = 0;
  let score = 0;
  let selectedChoice = null; // null | 0..3
  let hintVisible = false;
  let elapsedSeconds = 0;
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
    timerId = setInterval(() => {
      if (completed) return;
      elapsedSeconds += 1;
      const el = container.querySelector('[data-choseong-timer]');
      if (el) el.textContent = formatTime(elapsedSeconds);
    }, 1000);
  }

  function startRound(newMode, newSeed, keepChallenge = false) {
    stopTimer();
    currentMode = normalizeChoseongMode(newMode);
    currentSeed = newSeed;
    challengeActive = keepChallenge;

    round = generateChoseongRound(currentMode, currentSeed);
    currentIndex = 0;
    score = 0;
    selectedChoice = null;
    hintVisible = false;
    elapsedSeconds = 0;
    completed = false;
    lastCompletionMeta = null;

    startTimer();
    render();
  }

  function handleSelectChoice(choiceIdx) {
    if (completed || selectedChoice !== null) return;
    selectedChoice = choiceIdx;

    const q = round.questions[currentIndex];
    if (choiceIdx === q.answerIndex) {
      score += 1;
      sound.playSuccess();
    } else {
      sound.playError();
    }
    render();
  }

  function handleShowHint() {
    if (completed || selectedChoice !== null || hintVisible) return;
    hintVisible = true;
    sound.playHint();
    render();
  }

  function handleNext() {
    if (selectedChoice === null) return;
    sound.playTap();
    if (currentIndex + 1 < round.questions.length) {
      currentIndex += 1;
      selectedChoice = null;
      hintVisible = false;
      render();
    } else {
      completed = true;
      stopTimer();
      const { isNewRecord, previousBest, bestRecord } = saveBestRecord('choseong', currentMode, {
        score,
        total: round.questions.length,
        seconds: elapsedSeconds,
      });
      if (isNewRecord) {
        sound.playNewRecord();
      } else {
        sound.playComplete();
      }
      lastCompletionMeta = { isNewRecord, previousBest, bestRecord };
      if (onStateUpdated) onStateUpdated();
      render();
    }
  }

  function renderCompletion() {
    const total = round.questions.length;
    const grade = getGradeInfo(score, total);
    const challengeUrl = buildChallengeUrl({
      game: 'choseong',
      mode: currentMode,
      seed: currentSeed,
    });

    const isNewRecord = Boolean(lastCompletionMeta?.isNewRecord);
    const prevBest = lastCompletionMeta?.previousBest || null;
    const bestRec = lastCompletionMeta?.bestRecord || {
      bestScore: score,
      bestTotal: total,
      bestSeconds: Math.max(1, elapsedSeconds),
    };
    const bestText = `${bestRec.bestScore}/${bestRec.bestTotal}점${bestRec.bestSeconds ? ` (${formatTime(bestRec.bestSeconds)})` : ''}`;

    let improvementText = '';
    if (isNewRecord && prevBest) {
      if (bestRec.bestScore > prevBest.bestScore) {
        improvementText = `이전 최고 ${prevBest.bestScore}/${prevBest.bestTotal}점보다 +${bestRec.bestScore - prevBest.bestScore}점 상승했어요!`;
      } else if (prevBest.bestSeconds && bestRec.bestSeconds < prevBest.bestSeconds) {
        improvementText = `같은 ${bestRec.bestScore}점, 이전보다 ${prevBest.bestSeconds - bestRec.bestSeconds}초 단축했어요!`;
      }
    }

    const summaryText = buildBestRecordShareText({
      gameTitle: `초성 퀴즈 (${round.config.label})`,
      resultLine: `에서 ${total}문제 중 ${score}문제 정답 (${formatTime(elapsedSeconds)}, ${grade.badge})!`,
      bestRecordText: bestText,
      isNewRecord,
      isBeatPrevious: Boolean(prevBest),
      challengePrompt: '너도 깨볼래?',
    });

    const newRecordBannerHtml = renderNewRecordBanner({
      isNewRecord,
      isBeatPrevious: Boolean(prevBest),
      improvementText,
      currentBestText: `${round.config.label} ${bestText}`,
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
          <h2 class="celebration-title">${total}문제 중 ${score}문제 정답!</h2>
          <p class="celebration-subtitle">${grade.message}</p>

          <div class="result-stats-grid">
            <div class="result-stat">
              <span class="result-stat-label">이번 점수</span>
              <strong class="result-stat-value">${score} / ${total}점</strong>
            </div>
            <div class="result-stat">
              <span class="result-stat-label">소요 시간</span>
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
            <button type="button" class="btn btn-choseong" data-action="new-round">새 10문제 풀기</button>
            <button type="button" class="btn btn-outline" data-action="home">다른 놀이 고르기</button>
          </div>
        </div>
      </section>
    `;

    container.querySelector('[data-action="share-result"]').addEventListener('click', () => {
      sound.playTap();
      shareGameResult({
        title: '반짝 두뇌 놀이터 - 초성 퀴즈 완료!',
        summaryText,
        challengeUrl,
      });
    });

    container.querySelector('[data-action="share-challenge"]').addEventListener('click', () => {
      sound.playTap();
      shareChallengeLink({ game: 'choseong', mode: currentMode, seed: currentSeed });
    });

    container.querySelector('[data-action="new-round"]').addEventListener('click', () => {
      sound.playTap();
      startRound(currentMode, generateNewSeed(currentSeed), false);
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

    const q = round.questions[currentIndex];
    const total = round.questions.length;
    const isAnswered = selectedChoice !== null;
    const isCorrect = isAnswered && selectedChoice === q.answerIndex;
    const progressPct = Math.round(((currentIndex + (isAnswered ? 1 : 0)) / total) * 100);

    const modeTabsHtml = Object.values(CHOSEONG_MODES)
      .map(
        (m) => `
        <button
          type="button"
          class="level-tab ${m.mode === currentMode ? 'is-active' : ''}"
          data-mode="${m.mode}"
          aria-pressed="${m.mode === currentMode}"
        >
          ${m.label}
        </button>
      `
      )
      .join('');

    const tilesHtml = Array.from(q.initials)
      .map(
        (ch, idx) => `
        <span class="choseong-tile ${isAnswered ? 'is-revealed' : ''}" aria-hidden="true">
          ${isAnswered ? q.answer[idx] || ch : ch}
        </span>
      `
      )
      .join('');

    const choicesHtml = q.choices
      .map((choiceText, idx) => {
        const classes = ['choice-btn', 'choice-btn-choseong'];
        if (isAnswered) {
          if (idx === q.answerIndex) {
            classes.push('is-correct');
          } else if (idx === selectedChoice) {
            classes.push('is-wrong');
          } else {
            classes.push('is-dimmed');
          }
        }
        return `
          <button
            type="button"
            class="${classes.join(' ')}"
            data-choice="${idx}"
            ${isAnswered ? 'disabled' : ''}
          >
            <span class="choice-circle">${CHOICE_CIRCLES[idx]}</span>
            <span class="choice-text">${choiceText}</span>
          </button>
        `;
      })
      .join('');

    container.innerHTML = `
      <section class="game-shell">
        <div class="game-topbar">
          <button type="button" class="btn btn-outline" data-action="home">← 홈으로</button>
          <button type="button" class="btn btn-soft" data-action="new-round">🔄 새 문제</button>
        </div>

        ${
          challengeActive
            ? `<div class="challenge-banner" role="status">🤝 친구가 보낸 같은 문제에 도전 중!</div>`
            : ''
        }

        <div class="game-heading">
          <h2>초성 퀴즈</h2>
          <p class="game-desc">주제와 큰 초성 글자를 보고 알맞은 단어를 골라 보세요.</p>
        </div>

        <div class="level-tabs" role="group" aria-label="초성 퀴즈 주제 선택">
          ${modeTabsHtml}
        </div>

        <div class="status-strip">
          <div class="status-pill"><span>📝 진행</span> <strong>${currentIndex + 1} / ${total}</strong></div>
          <div class="status-pill"><span>⭐ 맞힌 수</span> <strong>${score}개</strong></div>
          <div class="status-pill"><span>⏱ 시간</span> <strong data-choseong-timer>${formatTime(elapsedSeconds)}</strong></div>
        </div>

        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill progress-fill-choseong" style="width: ${progressPct}%"></div>
        </div>

        <div class="quiz-card quiz-card-choseong">
          <span class="quiz-type-badge is-choseong">주제: ${q.category}</span>
          <div class="choseong-tiles-row" aria-label="초성 ${q.initials}">
            ${tilesHtml}
          </div>
          ${
            hintVisible || isAnswered
              ? `<p class="choseong-hint-box" role="status">💡 힌트: ${q.hint}</p>`
              : `<button type="button" class="btn btn-hint choseong-hint-btn" data-action="show-hint">💡 힌트 한 줄 보기</button>`
          }
        </div>

        <div class="choices-list" role="group" aria-label="정답 선택지">
          ${choicesHtml}
        </div>

        ${
          isAnswered
            ? `
          <div class="explanation-card ${isCorrect ? 'is-correct' : 'is-wrong'}" role="status" aria-live="polite">
            <div class="explanation-header">
              ${
                isCorrect
                  ? `⭕ 정답입니다! '${q.answer}' 맞혔어요!`
                  : `아쉬워요! 정답은 '${q.answer}' (${q.initials}) 입니다.`
              }
            </div>
            <p class="explanation-body">${q.hint}</p>
            <button type="button" class="btn btn-choseong btn-block" data-action="next-question">
              ${currentIndex + 1 < total ? '다음 문제 →' : '결과 확인하기 →'}
            </button>
          </div>
        `
            : ''
        }
      </section>
    `;

    container.querySelector('[data-action="home"]').addEventListener('click', () => {
      sound.playTap();
      onExit();
    });

    container.querySelector('[data-action="new-round"]').addEventListener('click', () => {
      sound.playTap();
      startRound(currentMode, generateNewSeed(currentSeed), false);
    });

    container.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-mode');
        if (nextMode === currentMode) return;
        sound.playTap();
        startRound(nextMode, generateNewSeed(currentSeed), false);
      });
    });

    const hintBtn = container.querySelector('[data-action="show-hint"]');
    if (hintBtn) {
      hintBtn.addEventListener('click', handleShowHint);
    }

    container.querySelectorAll('[data-choice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-choice'));
        handleSelectChoice(idx);
      });
    });

    const nextBtn = container.querySelector('[data-action="next-question"]');
    if (nextBtn) {
      nextBtn.addEventListener('click', handleNext);
    }
  }

  startRound(currentMode, currentSeed, challengeActive);

  return function destroy() {
    stopTimer();
  };
}
