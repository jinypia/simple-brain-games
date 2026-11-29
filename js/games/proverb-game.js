import {
  PROVERB_MODES,
  generateProverbRound,
  normalizeProverbMode,
} from '../data/proverbs.js';
import { generateNewSeed } from '../prng.js';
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
    return { badge: '🏆 으뜸 박사님', message: '열 문제를 모두 맞히셨어요! 정말 대단하십니다!' };
  }
  if (ratio >= 0.8) {
    return { badge: '🌟 척척박사님', message: '우리말 지혜가 아주 풍부하시네요! 참 잘하셨어요.' };
  }
  if (ratio >= 0.6) {
    return { badge: '👏 반짝 우등생', message: '차분하게 잘 풀어 주셨어요! 내일도 한 판 즐겨 보세요.' };
  }
  return { badge: '🌼 멋진 도전자', message: '끝까지 즐겁게 풀어 주셨어요! 뜻풀이를 보며 한 번 더 도전해 보세요.' };
}

export function mountProverbGame({ container, level, seed, isChallenge, onExit, onStateUpdated }) {
  let currentMode = normalizeProverbMode(level);
  let currentSeed = seed;
  let challengeActive = Boolean(isChallenge);

  let round = null;
  let currentIndex = 0;
  let score = 0;
  let selectedChoice = null; // null | 0..3
  let completed = false;
  let lastCompletionMeta = null;

  function startRound(newMode, newSeed, keepChallenge = false) {
    currentMode = normalizeProverbMode(newMode);
    currentSeed = newSeed;
    challengeActive = keepChallenge;

    round = generateProverbRound(currentMode, currentSeed);
    currentIndex = 0;
    score = 0;
    selectedChoice = null;
    completed = false;
    lastCompletionMeta = null;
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

  function handleNext() {
    if (selectedChoice === null) return;
    sound.playTap();
    if (currentIndex + 1 < round.questions.length) {
      currentIndex += 1;
      selectedChoice = null;
      render();
    } else {
      completed = true;
      const { isNewRecord, previousBest, bestRecord } = saveBestRecord('proverb', currentMode, {
        score,
        total: round.questions.length,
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

  function renderQuestionText(questionWithBlank, answerText, revealed) {
    const parts = questionWithBlank.split('____');
    if (parts.length < 2) return questionWithBlank;
    const blankHtml = revealed
      ? `<span class="blank-box is-filled">${answerText}</span>`
      : `<span class="blank-box" aria-label="빈칸">?</span>`;
    return `${parts[0]}${blankHtml}${parts.slice(1).join('____')}`;
  }

  function renderCompletion() {
    const total = round.questions.length;
    const grade = getGradeInfo(score, total);
    const challengeUrl = buildChallengeUrl({
      game: 'proverb',
      level: currentMode,
      seed: currentSeed,
    });

    const isNewRecord = Boolean(lastCompletionMeta?.isNewRecord);
    const prevBest = lastCompletionMeta?.previousBest || null;
    const bestRec = lastCompletionMeta?.bestRecord || { bestScore: score, bestTotal: total };
    const bestText = `${bestRec.bestScore}/${bestRec.bestTotal}점`;
    const improvementText =
      isNewRecord && prevBest
        ? `이전 최고 ${prevBest.bestScore}/${prevBest.bestTotal}점보다 +${bestRec.bestScore - prevBest.bestScore}점 상승했어요!`
        : '';

    const summaryText = buildBestRecordShareText({
      gameTitle: `속담 · 사자성어 (${round.config.label})`,
      resultLine: `에서 ${total}문제 중 ${score}문제 정답 (${grade.badge})!`,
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
              <span class="result-stat-label">선택 모드</span>
              <strong class="result-stat-value">${round.config.label}</strong>
            </div>
            <div class="result-stat">
              <span class="result-stat-label">이번 점수</span>
              <strong class="result-stat-value">${score} / ${total}점</strong>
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
            <button type="button" class="btn btn-primary" data-action="new-round">새 10문제 풀기</button>
            <button type="button" class="btn btn-outline" data-action="home">다른 놀이 고르기</button>
          </div>
        </div>
      </section>
    `;

    container.querySelector('[data-action="share-result"]').addEventListener('click', () => {
      sound.playTap();
      shareGameResult({
        title: '반짝 두뇌 놀이터 - 속담·사자성어 완료!',
        summaryText,
        challengeUrl,
      });
    });

    container.querySelector('[data-action="share-challenge"]').addEventListener('click', () => {
      sound.playTap();
      shareChallengeLink({ game: 'proverb', level: currentMode, seed: currentSeed });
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

    const modeTabsHtml = Object.values(PROVERB_MODES)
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

    const choicesHtml = q.choices
      .map((choiceText, idx) => {
        const classes = ['choice-btn'];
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
          <h2>속담 · 사자성어 빈칸 완성하기</h2>
          <p class="game-desc">빈칸에 알맞은 말을 골라 우리말을 완성해 보세요.</p>
        </div>

        <div class="level-tabs" role="group" aria-label="문제 종류 선택">
          ${modeTabsHtml}
        </div>

        <div class="status-strip">
          <div class="status-pill"><span>📝 진행</span> <strong>${currentIndex + 1} / ${total}문제</strong></div>
          <div class="status-pill"><span>⭐ 맞힌 수</span> <strong>${score}개</strong></div>
        </div>

        <div class="progress-track" aria-hidden="true">
          <div class="progress-fill" style="width: ${progressPct}%"></div>
        </div>

        <div class="quiz-card">
          <span class="quiz-type-badge ${q.type === 'idiom' ? 'is-idiom' : 'is-proverb'}">
            ${q.type === 'idiom' ? '사자성어' : '우리 속담'}
          </span>
          <p class="quiz-question">
            ${renderQuestionText(q.questionWithBlank, q.blankAnswer, isAnswered)}
          </p>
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
                  ? '⭕ 정답입니다! 참 잘하셨어요.'
                  : `아쉬워요! 정답은 '${q.blankAnswer}' 입니다.`
              }
            </div>
            <p class="explanation-body">${q.explanation}</p>
            <button type="button" class="btn btn-primary btn-block" data-action="next-question">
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
    // 정리할 타이머 없음
  };
}
