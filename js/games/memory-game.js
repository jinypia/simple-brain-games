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

export const MEMORY_PADS = [
  {
    index: 0,
    key: 'red',
    num: '1',
    shape: '●',
    shortLabel: '1 ●',
    name: '빨강 동그라미',
    noteName: '도',
    freq: 523.25,
  },
  {
    index: 1,
    key: 'blue',
    num: '2',
    shape: '▲',
    shortLabel: '2 ▲',
    name: '파랑 세모',
    noteName: '미',
    freq: 659.25,
  },
  {
    index: 2,
    key: 'yellow',
    num: '3',
    shape: '■',
    shortLabel: '3 ■',
    name: '노랑 네모',
    noteName: '솔',
    freq: 783.99,
  },
  {
    index: 3,
    key: 'green',
    num: '4',
    shape: '★',
    shortLabel: '4 ★',
    name: '초록 별',
    noteName: '높은도',
    freq: 1046.5,
  },
];

export function generateMemorySequence(seed, length = 20) {
  const normalizedSeed = normalizeSeed(seed);
  const safeLen = Math.max(1, Math.floor(Number(length) || 20));
  const rng = createRng(`memory:${normalizedSeed}`);
  const sequence = [];

  for (let i = 0; i < safeLen; i += 1) {
    let pick = Math.floor(rng() * MEMORY_PADS.length);
    // 같은 패드가 3번 연속 나오지 않도록 부드럽게 조정 (시드 결정론적)
    if (i >= 2 && sequence[i - 1] === pick && sequence[i - 2] === pick) {
      pick = (pick + 1 + Math.floor(rng() * (MEMORY_PADS.length - 1))) % MEMORY_PADS.length;
    }
    sequence.push(pick);
  }

  return sequence;
}

function getMemoryBadge(clearedStages) {
  if (clearedStages >= 10) {
    return { badge: '🧠 기억력 천재', message: '10단계 이상을 정확하게 기억해 내셨어요! 정말 대단해요!' };
  }
  if (clearedStages >= 7) {
    return { badge: '🌟 반짝 기억 달인', message: '긴 순서도 놓치지 않고 착착 따라 누르셨어요!' };
  }
  if (clearedStages >= 4) {
    return { badge: '👏 집중 기억왕', message: '도형과 소리를 잘 기억해 주셨어요! 한 번 더 도전해 보세요.' };
  }
  return { badge: '🌼 즐거운 도전자', message: '색·도형·소리를 함께 기억하면 더 높은 단계까지 갈 수 있어요!' };
}

export function mountMemoryGame({ container, seed, isChallenge, onExit, onStateUpdated }) {
  let currentSeed = normalizeSeed(seed);
  let challengeActive = Boolean(isChallenge);

  let sequence = [];
  let currentStage = 1; // 현재 도전 중인 시퀀스 길이 (1부터 시작)
  let clearedStages = 0;
  let userStep = 0;
  let phase = 'ready'; // 'ready' | 'playback' | 'input' | 'transition' | 'done'
  let activeTimers = new Set();
  let lastCompletionMeta = null;

  function schedule(fn, delayMs) {
    const id = setTimeout(() => {
      activeTimers.delete(id);
      fn();
    }, delayMs);
    activeTimers.add(id);
    return id;
  }

  function clearAllTimers() {
    for (const id of activeTimers) {
      clearTimeout(id);
    }
    activeTimers.clear();
  }

  function ensureSequenceLength(minLen) {
    if (sequence.length < minLen) {
      sequence = generateMemorySequence(currentSeed, Math.max(minLen + 10, 30));
    }
  }

  function setPadsDisabled(disabled) {
    container.querySelectorAll('[data-memory-pad]').forEach((btn) => {
      btn.disabled = disabled;
    });
  }

  function clearLitPads() {
    container.querySelectorAll('[data-memory-pad]').forEach((btn) => {
      btn.classList.remove('is-lit', 'is-shake', 'is-correct-hint');
    });
  }

  function flashPad(padIndex, durationMs, playAudio = true) {
    const padEl = container.querySelector(`[data-memory-pad="${padIndex}"]`);
    const pad = MEMORY_PADS[padIndex];
    if (padEl) {
      padEl.classList.add('is-lit');
      schedule(() => {
        padEl.classList.remove('is-lit');
      }, durationMs);
    }
    if (playAudio && pad) {
      sound.playNote(pad.freq, Math.max(0.18, durationMs / 1000));
    }
  }

  function updatePhaseBanner(text, modeClass) {
    const badge = container.querySelector('[data-memory-phase]');
    if (!badge) return;
    badge.textContent = text;
    badge.className = `memory-phase-badge ${modeClass}`;
  }

  function setFeedback(text, type = 'info') {
    const fb = container.querySelector('[data-memory-feedback]');
    if (!fb) return;
    fb.textContent = text;
    fb.className = `feedback-bar is-${type}`;
  }

  function updateStatusNumbers() {
    const stageEl = container.querySelector('[data-memory-stage]');
    if (stageEl) stageEl.textContent = `${currentStage}단계`;
    const clearedEl = container.querySelector('[data-memory-cleared]');
    if (clearedEl) clearedEl.textContent = `${clearedStages}단계`;

    const finishBtn = container.querySelector('[data-action="finish-early"]');
    if (finishBtn) {
      finishBtn.disabled = clearedStages < 1 || phase === 'done';
    }

    const startBtn = container.querySelector('[data-action="start-memory"]');
    if (startBtn) {
      startBtn.hidden = phase !== 'ready';
    }
  }

  function playCurrentSequence() {
    if (phase === 'done') return;
    clearAllTimers();
    clearLitPads();
    ensureSequenceLength(currentStage);

    phase = 'playback';
    userStep = 0;
    setPadsDisabled(true);
    updateStatusNumbers();
    updatePhaseBanner(`👀 잘 보세요! (재생 중 · ${currentStage}개)`, 'is-watch');
    setFeedback(`${currentStage}단계 순서가 반짝입니다. 색·도형·음계를 잘 기억해 보세요!`, 'info');

    const onMs = Math.max(300, 460 - (currentStage - 1) * 14);
    const gapMs = Math.max(140, 210 - (currentStage - 1) * 6);
    const stepMs = onMs + gapMs;

    for (let i = 0; i < currentStage; i += 1) {
      const padIdx = sequence[i];
      schedule(() => {
        flashPad(padIdx, onMs, true);
      }, 360 + i * stepMs);
    }

    schedule(() => {
      if (phase !== 'playback') return;
      phase = 'input';
      setPadsDisabled(false);
      updatePhaseBanner(`👆 이제 따라 눌러 보세요! (0 / ${currentStage})`, 'is-input');
      setFeedback('방금 본 순서대로 1개씩 천천히 눌러 보세요!', 'info');
    }, 360 + currentStage * stepMs + 120);
  }

  function finishGame() {
    if (phase === 'done') return;
    phase = 'done';
    clearAllTimers();

    const { isNewRecord, previousBest, bestRecord } = saveBestRecord('memory', 'classic', {
      stage: clearedStages,
    });
    if (isNewRecord) {
      sound.playNewRecord();
    } else {
      sound.playComplete();
    }
    const bestStage = bestRecord?.bestStage ?? clearedStages;
    lastCompletionMeta = { isNewRecord, previousBest, bestRecord, bestStage };
    if (onStateUpdated) onStateUpdated();
    renderCompletion();
  }

  function handlePadTap(padIndex, padEl) {
    if (phase !== 'input') return;

    const expectedIndex = sequence[userStep];
    const tappedPad = MEMORY_PADS[padIndex];

    if (padIndex === expectedIndex) {
      flashPad(padIndex, 220, true);
      userStep += 1;

      if (userStep >= currentStage) {
        phase = 'transition';
        setPadsDisabled(true);
        clearedStages = currentStage;
        const finishedStage = currentStage;
        currentStage += 1;
        updateStatusNumbers();
        updatePhaseBanner(`🎉 ${finishedStage}단계 기억 성공!`, 'is-success');
        setFeedback(`정확해요! ${finishedStage}단계 통과! 잠시 후 ${currentStage}단계가 시작됩니다.`, 'success');

        schedule(() => {
          sound.playSuccess();
        }, 180);

        schedule(() => {
          playCurrentSequence();
        }, 820);
      } else {
        updatePhaseBanner(`👆 이제 따라 눌러 보세요! (${userStep} / ${currentStage})`, 'is-input');
        setFeedback(`좋아요! (${tappedPad.shortLabel} 정답) 다음 패드를 눌러 주세요.`, 'success');
      }
    } else {
      phase = 'transition';
      setPadsDisabled(true);
      sound.playError();

      padEl.classList.remove('is-shake');
      void padEl.offsetWidth;
      padEl.classList.add('is-shake');

      const correctPad = MEMORY_PADS[expectedIndex];
      const correctEl = container.querySelector(`[data-memory-pad="${expectedIndex}"]`);
      if (correctEl) {
        correctEl.classList.add('is-correct-hint');
      }

      updatePhaseBanner('앗! 순서가 살짝 달랐어요', 'is-error');
      setFeedback(
        `아쉬워요! 이번 차례는 '${correctPad.shortLabel} ${correctPad.name}'였어요. 결과를 정리해 드릴게요.`,
        'error'
      );

      schedule(() => {
        finishGame();
      }, 900);
    }
  }

  function startRound(newSeed, keepChallenge = false) {
    clearAllTimers();
    currentSeed = normalizeSeed(newSeed);
    challengeActive = keepChallenge;

    sequence = generateMemorySequence(currentSeed, 30);
    currentStage = 1;
    clearedStages = 0;
    userStep = 0;
    phase = 'ready';
    lastCompletionMeta = null;

    renderPlaying();
  }

  function renderCompletion() {
    const grade = getMemoryBadge(clearedStages);
    const isNewRecord = Boolean(lastCompletionMeta?.isNewRecord);
    const prevBest = lastCompletionMeta?.previousBest || null;
    const bestStage = lastCompletionMeta?.bestStage ?? clearedStages;
    const bestText = bestStage > 0 ? `${bestStage}단계` : '기록 없음';
    const challengeUrl = buildChallengeUrl({
      game: 'memory',
      seed: currentSeed,
    });

    const improvementText =
      isNewRecord && prevBest
        ? `이전 최고 ${prevBest.bestStage}단계보다 +${bestStage - prevBest.bestStage}단계 돌파했어요!`
        : '';

    const headline =
      clearedStages > 0 ? `${clearedStages}단계 기억 성공!` : '아쉽게 1단계에서 멈췄어요!';
    const summaryText = buildBestRecordShareText({
      gameTitle: '깜빡 기억력',
      resultLine: `에서 ${clearedStages}단계 기억 성공! (${grade.badge})`,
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
          <span class="game-seed-pill">순서 번호 #${currentSeed}</span>
        </div>

        <div class="celebration-card ${isNewRecord ? 'is-new-record' : ''}">
          ${newRecordBannerHtml}
          <div class="celebration-badge">${grade.badge}</div>
          <h2 class="celebration-title">${headline}</h2>
          <p class="celebration-subtitle">${grade.message}</p>

          <div class="result-stats-grid">
            <div class="result-stat">
              <span class="result-stat-label">최종 도달 단계</span>
              <strong class="result-stat-value">${clearedStages}단계</strong>
            </div>
            <div class="result-stat is-best-stat">
              <span class="result-stat-label">🏆 최고 단계</span>
              <strong class="result-stat-value">${bestText}</strong>
            </div>
            <div class="result-stat">
              <span class="result-stat-label">도전한 순서</span>
              <strong class="result-stat-value">${currentStage}개 길이</strong>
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
              🤝 같은 순서 친구에게 도전 보내기
            </button>
          </div>

          <div class="next-actions">
            <button type="button" class="btn btn-memory" data-action="new-round">새 순서로 다시 도전</button>
            <button type="button" class="btn btn-outline" data-action="home">다른 놀이 고르기</button>
          </div>
        </div>
      </section>
    `;

    container.querySelector('[data-action="share-result"]').addEventListener('click', () => {
      sound.playTap();
      shareGameResult({
        title: '반짝 두뇌 놀이터 - 깜빡 기억력 완료!',
        summaryText,
        challengeUrl,
      });
    });

    container.querySelector('[data-action="share-challenge"]').addEventListener('click', () => {
      sound.playTap();
      shareChallengeLink({ game: 'memory', seed: currentSeed });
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
    const prevBestStage = savedState.records?.memory?.classic?.bestStage ?? null;

    const padsHtml = MEMORY_PADS.map(
      (pad) => `
      <button
        type="button"
        class="memory-pad memory-pad-${pad.key}"
        data-memory-pad="${pad.index}"
        aria-label="${pad.num}번 ${pad.name} (${pad.noteName} 음)"
        disabled
      >
        <span class="memory-pad-symbol" aria-hidden="true">${pad.num} ${pad.shape}</span>
        <span class="memory-pad-note">${pad.noteName}</span>
      </button>
    `
    ).join('');

    container.innerHTML = `
      <section class="game-shell">
        <div class="game-topbar">
          <button type="button" class="btn btn-outline" data-action="home">← 홈으로</button>
          <div class="color-topbar-actions">
            <button type="button" class="btn btn-soft" data-action="finish-early" disabled>⏹️ 결과 보기</button>
            <button type="button" class="btn btn-soft" data-action="new-round">🔄 새 순서</button>
          </div>
        </div>

        ${
          challengeActive
            ? `<div class="challenge-banner" role="status">🤝 친구가 보낸 같은 순서에 도전 중!</div>`
            : ''
        }

        <div class="game-heading">
          <h2>깜빡 기억력</h2>
          <p class="game-desc">반짝이는 색·도형·음계 순서를 잘 보고 똑같이 따라 눌러 보세요.</p>
        </div>

        <div class="status-strip">
          <div class="status-pill"><span>💡 현재</span> <strong data-memory-stage>1단계</strong></div>
          <div class="status-pill"><span>⭐ 성공</span> <strong data-memory-cleared>0단계</strong></div>
          ${
            prevBestStage !== null
              ? `<div class="status-pill"><span>🏆 최고</span> <strong>${prevBestStage}단계</strong></div>`
              : ''
          }
        </div>

        <div class="memory-phase-badge is-ready" data-memory-phase role="status" aria-live="polite">
          아래 시작 버튼을 누르면 1단계 불빛이 반짝입니다!
        </div>

        <button type="button" class="btn btn-memory btn-block memory-start-btn" data-action="start-memory">
          ▶ 게임 시작하기 (1단계 불빛 보기)
        </button>

        <div class="memory-board-wrap">
          <div class="memory-grid" role="group" aria-label="4색 도형 기억력 패드">
            ${padsHtml}
          </div>
        </div>

        <div class="feedback-bar is-info" data-memory-feedback role="status" aria-live="polite">
          각 패드마다 고유한 숫자·도형(1 ●, 2 ▲, 3 ■, 4 ★)과 음계(도·미·솔·높은도)가 들어 있어요.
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

    container.querySelector('[data-action="start-memory"]').addEventListener('click', () => {
      sound.playTap();
      playCurrentSequence();
    });

    container.querySelectorAll('[data-memory-pad]').forEach((padEl) => {
      padEl.addEventListener('click', () => {
        const idx = Number(padEl.getAttribute('data-memory-pad'));
        handlePadTap(idx, padEl);
      });
    });
  }

  startRound(currentSeed, challengeActive);

  return function destroy() {
    clearAllTimers();
  };
}
