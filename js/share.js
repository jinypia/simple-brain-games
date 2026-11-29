/**
 * 카카오톡·문자 결과 공유, 신기록 축하 배지 렌더링 및 URL 시드 도전 링크 생성/복사 유틸리티
 */

let toastTimer = null;

export function showToast(message, durationMs = 3600) {
  const toastEl = document.getElementById('app-toast');
  if (!toastEl) return;

  toastEl.textContent = message;
  toastEl.classList.add('is-visible');

  if (toastTimer) {
    clearTimeout(toastTimer);
  }
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('is-visible');
  }, durationMs);
}

export function renderNewRecordBanner({
  isNewRecord = false,
  isBeatPrevious = false,
  improvementText = '',
  currentBestText = '',
} = {}) {
  if (!isNewRecord) return '';

  const title = isBeatPrevious ? '🎉 신기록 경신!' : '🎉 최고 기록 달성!';
  const detail = improvementText
    ? improvementText
    : currentBestText
      ? `내 최고 기록 전당에 등록되었어요! (${currentBestText})`
      : '내 최고 기록 전당에 첫 기록이 등록되었어요!';

  return `
    <div class="new-record-banner ${isBeatPrevious ? 'is-beat-prev' : 'is-first-record'}" data-new-record-badge role="status" aria-live="polite">
      <div class="new-record-banner-title">${title}</div>
      <p class="new-record-banner-detail">${detail}</p>
    </div>
  `;
}

export function buildBestRecordShareText({
  gameTitle,
  resultLine,
  bestRecordText,
  isNewRecord = false,
  isBeatPrevious = false,
  challengePrompt = '너도 깨볼래?',
}) {
  const recordPrefix = isNewRecord
    ? isBeatPrevious
      ? '🎉 신기록 경신! '
      : '🎉 최고 기록 달성! '
    : '';
  const bestLine = bestRecordText
    ? `${recordPrefix}🏆 내 최고 기록: ${bestRecordText}! ${challengePrompt}`
    : challengePrompt;

  return `[반짝 두뇌 놀이터]\n'${gameTitle}' ${resultLine}\n${bestLine}`;
}

export function buildChallengeUrl({ game, level, mode, seed }) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('game', String(game));
  if (mode !== undefined && mode !== null && String(mode) !== '') {
    url.searchParams.set('mode', String(mode));
  } else if (level !== undefined && level !== null && String(level) !== '') {
    url.searchParams.set('level', String(level));
  }
  url.searchParams.set('seed', String(seed));
  return url.toString();
}

export async function copyTextToClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fallback 아래에서 수행
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export async function shareGameResult({ title, summaryText, challengeUrl }) {
  const fullText = `${summaryText}\n\n나도 기록 깨러 도전하기:\n${challengeUrl}`;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title,
        text: summaryText,
        url: challengeUrl,
      });
      return { method: 'web-share', copiedText: fullText };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return { method: 'cancelled', copiedText: fullText };
      }
      // 공유 시트 실패 시 클립보드 복사로 자동 전환
    }
  }

  const copied = await copyTextToClipboard(fullText);
  if (copied) {
    showToast('복사되었습니다! 카카오톡 대화창에 붙여넣기 하세요');
    return { method: 'clipboard', copiedText: fullText };
  }

  showToast('아래 도전 주소를 길게 눌러 복사해 주세요');
  return { method: 'manual', copiedText: fullText };
}

export async function shareChallengeLink({ game, level, mode, seed }) {
  const challengeUrl = buildChallengeUrl({ game, level, mode, seed });
  const copied = await copyTextToClipboard(challengeUrl);
  if (copied) {
    showToast('복사되었습니다! 카카오톡 대화창에 붙여넣기 하세요');
    return { ok: true, url: challengeUrl };
  }
  showToast('도전 링크를 직접 복사해 주세요');
  return { ok: false, url: challengeUrl };
}
