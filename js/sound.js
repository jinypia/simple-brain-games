/**
 * Web Audio API 기반 부드러운 효과음 모듈 (외부 오디오 파일 0개)
 */

class SoundManager {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
  }

  isEnabled() {
    return this.enabled;
  }

  ensureContext() {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone({ freq, type = 'sine', startOffset = 0, duration = 0.14, gain = 0.14, endFreq = null }) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNote(freq, duration = 0.28, gain = 0.16) {
    this.playTone({ freq, type: 'sine', startOffset: 0, duration, gain });
    this.playTone({ freq: freq * 1.5, type: 'triangle', startOffset: 0, duration: duration * 0.6, gain: gain * 0.18 });
  }

  playTap() {
    this.playTone({ freq: 520, endFreq: 420, type: 'triangle', duration: 0.07, gain: 0.1 });
  }

  playFlip() {
    this.playTone({ freq: 380, endFreq: 560, type: 'sine', duration: 0.09, gain: 0.09 });
  }

  playHint() {
    this.playTone({ freq: 587.33, type: 'sine', startOffset: 0, duration: 0.14, gain: 0.12 });
    this.playTone({ freq: 880, type: 'sine', startOffset: 0.09, duration: 0.2, gain: 0.12 });
  }

  playSuccess() {
    this.playTone({ freq: 523.25, type: 'sine', startOffset: 0, duration: 0.14, gain: 0.13 });
    this.playTone({ freq: 659.25, type: 'sine', startOffset: 0.09, duration: 0.18, gain: 0.13 });
    this.playTone({ freq: 783.99, type: 'triangle', startOffset: 0.18, duration: 0.24, gain: 0.11 });
  }

  playError() {
    this.playTone({ freq: 293.66, type: 'triangle', startOffset: 0, duration: 0.16, gain: 0.11 });
    this.playTone({ freq: 246.94, type: 'triangle', startOffset: 0.12, duration: 0.2, gain: 0.1 });
  }

  playComplete() {
    const notes = [
      { freq: 523.25, offset: 0, dur: 0.16 },
      { freq: 659.25, offset: 0.12, dur: 0.16 },
      { freq: 783.99, offset: 0.24, dur: 0.16 },
      { freq: 1046.5, offset: 0.38, dur: 0.42 },
    ];
    for (const n of notes) {
      this.playTone({
        freq: n.freq,
        type: 'sine',
        startOffset: n.offset,
        duration: n.dur,
        gain: 0.14,
      });
    }
  }

  playNewRecord() {
    const notes = [
      { freq: 523.25, offset: 0, dur: 0.13, type: 'triangle' },
      { freq: 659.25, offset: 0.1, dur: 0.13, type: 'triangle' },
      { freq: 783.99, offset: 0.2, dur: 0.14, type: 'triangle' },
      { freq: 1046.5, offset: 0.31, dur: 0.18, type: 'sine' },
      { freq: 1318.51, offset: 0.45, dur: 0.44, type: 'sine' },
    ];
    for (const n of notes) {
      this.playTone({
        freq: n.freq,
        type: n.type,
        startOffset: n.offset,
        duration: n.dur,
        gain: 0.15,
      });
    }
    // 황금 화음 하모니 레이어
    this.playTone({
      freq: 1046.5,
      type: 'triangle',
      startOffset: 0.45,
      duration: 0.44,
      gain: 0.08,
    });
  }
}

export const sound = new SoundManager();
