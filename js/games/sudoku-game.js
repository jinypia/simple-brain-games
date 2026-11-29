import {
  SUDOKU_LEVELS,
  cloneGrid,
  generateSudokuPuzzle,
  getConflictReason,
  normalizeSudokuLevel,
} from '../data/sudoku.js';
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

export function mountSudokuGame({ container, level, seed, isChallenge, onExit, onStateUpdated }) {
  let currentLevel = normalizeSudokuLevel(level);
  let currentSeed = seed;
  let challengeActive = Boolean(isChallenge);

  let data = null;
  let board = null;
  let fixed = null;
  let wrongCells = new Set();
  let selected = null; // { r, c }
  let history = [];
  let hintsUsed = 0;
  let elapsedSeconds = 0;
  let timerId = null;
  let completed = false;
  let feedbackText = '빈칸을 누른 뒤 아래에서 알맞은 숫자를 눌러 보세요.';
  let feedbackType = 'info'; // 'info' | 'error' | 'success'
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
      const timerEl = container.querySelector('[data-sudoku-timer]');
      if (timerEl) {
        timerEl.textContent = formatTime(elapsedSeconds);
      }
    }, 1000);
  }

  function findFirstBlank() {
    for (let r = 0; r < data.config.size; r += 1) {
      for (let c = 0; c < data.config.size; c += 1) {
        if (!fixed[r][c] && board[r][c] === 0) {
          return { r, c };
        }
      }
    }
    return null;
  }

  function startPuzzle(newLevel, newSeed, keepChallenge = false) {
    currentLevel = normalizeSudokuLevel(newLevel);
    currentSeed = newSeed;
    challengeActive = keepChallenge;

    data = generateSudokuPuzzle(currentLevel, currentSeed);
    board = cloneGrid(data.puzzle);
    fixed = data.puzzle.map((row) => row.map((v) => v !== 0));
    wrongCells = new Set();
    history = [];
    hintsUsed = 0;
    elapsedSeconds = 0;
    completed = false;
    lastCompletionMeta = null;
    feedbackText = '빈칸을 누른 뒤 아래 숫자 버튼을 눌러 채워 보세요.';
    feedbackType = 'info';
    selected = findFirstBlank();

    startTimer();
    render();
  }

  function cellKey(r, c) {
    return `${r},${c}`;
  }

  function countRemaining() {
    let remain = 0;
    for (let r = 0; r < data.config.size; r += 1) {
      for (let c = 0; c < data.config.size; c += 1) {
        if (board[r][c] !== data.solution[r][c]) {
          remain += 1;
        }
      }
    }
    return remain;
  }

  function handleSelectCell(r, c) {
    if (completed) return;
    sound.playTap();
    selected = { r, c };
    if (fixed[r][c]) {
      feedbackText = '진한 바탕의 숫자는 처음부터 정해진 숫자예요. 흰 빈칸을 눌러 보세요.';
      feedbackType = 'info';
    }
    render();
  }

  function checkCompletion() {
    if (countRemaining() === 0) {
      completed = true;
      stopTimer();
      const { isNewRecord, previousBest, bestRecord } = saveBestRecord('sudoku', currentLevel, {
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

  function handleNumberInput(num) {
    if (completed) return;
    if (!selected) {
      selected = findFirstBlank();
      if (!selected) return;
    }

    const { r, c } = selected;
    if (fixed[r][c]) {
      sound.playError();
      feedbackText = '처음부터 정해진 칸은 바꿀 수 없어요. 흰 빈칸을 눌러 주세요.';
      feedbackType = 'error';
      render();
      return;
    }

    const prevVal = board[r][c];
    if (prevVal === num) return;

    history.push({ r, c, prevVal });
    board[r][c] = num;

    const key = cellKey(r, c);
    if (num === 0) {
      wrongCells.delete(key);
      sound.playTap();
      feedbackText = '숫자를 깨끗이 지웠어요.';
      feedbackType = 'info';
      render();
      return;
    }

    if (num === data.solution[r][c]) {
      wrongCells.delete(key);
      sound.playSuccess();
      feedbackText = `좋아요! ${num}이(가) 알맞게 들어갔어요.`;
      feedbackType = 'success';

      // 다음 빈칸으로 자연스럽게 이동
      const next = findFirstBlank();
      if (next) {
        selected = next;
      }
      render();
      checkCompletion();
    } else {
      wrongCells.add(key);
      sound.playError();
      feedbackText = getConflictReason(board, r, c, num, data.config);
      feedbackType = 'error';
      render();
    }
  }

  function handleUndo() {
    if (completed || history.length === 0) return;
    const last = history.pop();
    board[last.r][last.c] = last.prevVal;
    const key = cellKey(last.r, last.c);
    if (last.prevVal === 0 || last.prevVal === data.solution[last.r][last.c]) {
      wrongCells.delete(key);
    } else {
      wrongCells.add(key);
    }
    selected = { r: last.r, c: last.c };
    sound.playTap();
    feedbackText = '방금 입력을 되돌렸어요.';
    feedbackType = 'info';
    render();
  }

  function handleHint() {
    if (completed) return;
    let target = selected;
    if (!target || fixed[target.r][target.c] || board[target.r][target.c] === data.solution[target.r][target.c]) {
      target = findFirstBlank();
      if (!target) {
        // 틀리게 적은 칸이 있으면 그 칸을 고쳐줌
        for (let r = 0; r < data.config.size; r += 1) {
          for (let c = 0; c < data.config.size; c += 1) {
            if (board[r][c] !== data.solution[r][c]) {
              target = { r, c };
              break;
            }
          }
          if (target) break;
        }
      }
    }

    if (!target) return;

    const { r, c } = target;
    const answer = data.solution[r][c];
    history.push({ r, c, prevVal: board[r][c] });
    board[r][c] = answer;
    wrongCells.delete(cellKey(r, c));
    hintsUsed += 1;
    selected = { r, c };
    sound.playHint();
    feedbackText = `힌트로 ${r + 1}번째 줄 ${c + 1}번째 칸에 ${answer}을(를) 채워 드렸어요!`;
    feedbackType = 'success';
    render();
    checkCompletion();
  }

  function handleKeyDown(e) {
    if (completed) return;
    const size = data.config.size;
    if (e.key >= '1' && e.key <= String(size)) {
      e.preventDefault();
      handleNumberInput(Number(e.key));
    } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
      e.preventDefault();
      handleNumberInput(0);
    } else if (selected && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      const dr = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
      const dc = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
      const nr = (selected.r + dr + size) % size;
      const nc = (selected.c + dc + size) % size;
      selected = { r: nr, c: nc };
      render();
    }
  }

  document.addEventListener('keydown', handleKeyDown);

  function renderCompletion() {
    const challengeUrl = buildChallengeUrl({
      game: 'sudoku',
      level: currentLevel,
      seed: currentSeed,
    });

    const isNewRecord = Boolean(lastCompletionMeta?.isNewRecord);
    const prevBest = lastCompletionMeta?.previousBest || null;
    const bestSeconds = lastCompletionMeta?.bestRecord?.bestSeconds ?? Math.max(1, elapsedSeconds);
    const bestText = formatTime(bestSeconds);
    const improvementText =
      isNewRecord && prevBest
        ? `이전 최고 ${formatTime(prevBest.bestSeconds)}보다 ${Math.max(1, prevBest.bestSeconds - bestSeconds)}초 단축했어요!`
        : '';

    const summaryText = buildBestRecordShareText({
      gameTitle: `큰글씨 쉬운 스도쿠 (${data.config.label})`,
      resultLine: `를 ${formatTime(elapsedSeconds)} 만에 완성했어요!${hintsUsed > 0 ? ` (힌트 ${hintsUsed}회)` : ''}`,
      bestRecordText: `${data.config.label} ${bestText}`,
      isNewRecord,
      isBeatPrevious: Boolean(prevBest),
      challengePrompt: '너도 깨볼래?',
    });

    const newRecordBannerHtml = renderNewRecordBanner({
      isNewRecord,
      isBeatPrevious: Boolean(prevBest),
      improvementText,
      currentBestText: `${data.config.label} ${bestText}`,
    });

    container.innerHTML = `
      <section class="game-shell">
        <div class="game-topbar">
          <button type="button" class="btn btn-outline" data-action="home">← 홈으로</button>
          <span class="game-seed-pill">문제 번호 #${currentSeed}</span>
        </div>

        <div class="celebration-card ${isNewRecord ? 'is-new-record' : ''}">
          ${newRecordBannerHtml}
          <div class="celebration-badge">🎉 참 잘하셨어요!</div>
          <h2 class="celebration-title">스도쿠를 멋지게 완성했어요!</h2>
          <p class="celebration-subtitle">
            차분하게 숫자를 모두 채우셨어요!${isNewRecord ? ' 최고 기록 전당에 멋지게 올라갔어요.' : ' 다음엔 최고 기록 경신에 도전해 보세요!'}
          </p>

          <div class="result-stats-grid">
            <div class="result-stat">
              <span class="result-stat-label">난이도</span>
              <strong class="result-stat-value">${data.config.label}</strong>
            </div>
            <div class="result-stat">
              <span class="result-stat-label">이번 기록</span>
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
            <button type="button" class="btn btn-primary" data-action="new-puzzle">새 문제 풀기</button>
            <button type="button" class="btn btn-outline" data-action="home">다른 놀이 고르기</button>
          </div>
        </div>
      </section>
    `;

    container.querySelector('[data-action="share-result"]').addEventListener('click', () => {
      sound.playTap();
      shareGameResult({
        title: '반짝 두뇌 놀이터 - 스도쿠 완성!',
        summaryText,
        challengeUrl,
      });
    });

    container.querySelector('[data-action="share-challenge"]').addEventListener('click', () => {
      sound.playTap();
      shareChallengeLink({ game: 'sudoku', level: currentLevel, seed: currentSeed });
    });

    container.querySelector('[data-action="new-puzzle"]').addEventListener('click', () => {
      sound.playTap();
      startPuzzle(currentLevel, generateNewSeed(currentSeed), false);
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

    const { size, boxRows, boxCols } = data.config;
    const remaining = countRemaining();
    const selectedVal = selected ? board[selected.r][selected.c] : 0;

    const levelTabsHtml = Object.values(SUDOKU_LEVELS)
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

    let cellsHtml = '';
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        const val = board[r][c];
        const isFixed = fixed[r][c];
        const isSelected = selected && selected.r === r && selected.c === c;
        const isWrong = wrongCells.has(cellKey(r, c));

        let isPeer = false;
        if (selected && !isSelected) {
          const sameRow = selected.r === r;
          const sameCol = selected.c === c;
          const sameBox =
            Math.floor(selected.r / boxRows) === Math.floor(r / boxRows) &&
            Math.floor(selected.c / boxCols) === Math.floor(c / boxCols);
          isPeer = sameRow || sameCol || sameBox;
        }
        const isSameDigit = selectedVal > 0 && val === selectedVal && !isSelected;

        const classes = ['sudoku-cell'];
        if (isFixed) classes.push('is-fixed');
        else if (val !== 0) classes.push('is-user');
        if (isSelected) classes.push('is-selected');
        if (isPeer) classes.push('is-peer');
        if (isSameDigit) classes.push('is-same-digit');
        if (isWrong) classes.push('is-wrong');
        if ((c + 1) % boxCols === 0 && c !== size - 1) classes.push('box-right');
        if ((r + 1) % boxRows === 0 && r !== size - 1) classes.push('box-bottom');

        const ariaLabel = `${r + 1}행 ${c + 1}열 ${val ? val : '빈칸'}${isFixed ? ' 고정 숫자' : ''}`;

        cellsHtml += `
          <button
            type="button"
            class="${classes.join(' ')}"
            data-r="${r}"
            data-c="${c}"
            aria-label="${ariaLabel}"
          >${val === 0 ? '' : val}</button>
        `;
      }
    }

    const numButtonsHtml = Array.from({ length: size }, (_, i) => i + 1)
      .map(
        (num) => `
        <button type="button" class="numpad-btn" data-num="${num}" aria-label="숫자 ${num} 입력">
          ${num}
        </button>
      `
      )
      .join('');

    container.innerHTML = `
      <section class="game-shell">
        <div class="game-topbar">
          <button type="button" class="btn btn-outline" data-action="home">← 홈으로</button>
          <button type="button" class="btn btn-soft" data-action="new-puzzle">🔄 새 문제</button>
        </div>

        ${
          challengeActive
            ? `<div class="challenge-banner" role="status">🤝 친구가 보낸 같은 문제에 도전 중!</div>`
            : ''
        }

        <div class="game-heading">
          <h2>큰글씨 쉬운 스도쿠</h2>
          <p class="game-desc">가로·세로·작은 네모 안에 1부터 ${size}까지 겹치지 않게 채워 보세요.</p>
        </div>

        <div class="level-tabs" role="group" aria-label="스도쿠 난이도 선택">
          ${levelTabsHtml}
        </div>

        <div class="status-strip">
          <div class="status-pill"><span>⏱ 시간</span> <strong data-sudoku-timer>${formatTime(elapsedSeconds)}</strong></div>
          <div class="status-pill"><span>✏️ 남은 칸</span> <strong>${remaining}칸</strong></div>
          <div class="status-pill"><span>💡 힌트</span> <strong>${hintsUsed}회</strong></div>
        </div>

        <div class="sudoku-board-wrap">
          <div class="sudoku-grid sudoku-size-${size}" role="grid" aria-label="${size}x${size} 스도쿠 판">
            ${cellsHtml}
          </div>
        </div>

        <div class="feedback-bar is-${feedbackType}" role="status" aria-live="polite">
          ${feedbackText}
        </div>

        <div class="sudoku-controls">
          <div class="numpad-grid numpad-size-${size}">
            ${numButtonsHtml}
            <button type="button" class="numpad-btn numpad-erase" data-num="0" aria-label="선택한 칸 지우기">
              지우기
            </button>
          </div>

          <div class="tool-buttons-row">
            <button
              type="button"
              class="btn btn-outline"
              data-action="undo"
              ${history.length === 0 ? 'disabled' : ''}
            >
              ↩️ 되돌리기
            </button>
            <button type="button" class="btn btn-hint" data-action="hint">
              💡 힌트 (1칸 채우기)
            </button>
          </div>
        </div>
      </section>
    `;

    container.querySelector('[data-action="home"]').addEventListener('click', () => {
      sound.playTap();
      onExit();
    });

    container.querySelector('[data-action="new-puzzle"]').addEventListener('click', () => {
      sound.playTap();
      startPuzzle(currentLevel, generateNewSeed(currentSeed), false);
    });

    container.querySelectorAll('[data-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextLevel = btn.getAttribute('data-level');
        if (nextLevel === currentLevel) return;
        sound.playTap();
        startPuzzle(nextLevel, generateNewSeed(currentSeed), false);
      });
    });

    container.querySelectorAll('.sudoku-cell').forEach((cellBtn) => {
      cellBtn.addEventListener('click', () => {
        const r = Number(cellBtn.getAttribute('data-r'));
        const c = Number(cellBtn.getAttribute('data-c'));
        handleSelectCell(r, c);
      });
    });

    container.querySelectorAll('.numpad-btn').forEach((numBtn) => {
      numBtn.addEventListener('click', () => {
        const num = Number(numBtn.getAttribute('data-num'));
        handleNumberInput(num);
      });
    });

    container.querySelector('[data-action="undo"]').addEventListener('click', handleUndo);
    container.querySelector('[data-action="hint"]').addEventListener('click', handleHint);
  }

  startPuzzle(currentLevel, currentSeed, challengeActive);

  return function destroy() {
    stopTimer();
    document.removeEventListener('keydown', handleKeyDown);
  };
}
