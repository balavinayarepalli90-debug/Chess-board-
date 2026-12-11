// Zero-latency Web Audio API chess sound synthesizer

export type SoundEvent =
  | 'move'
  | 'capture'
  | 'check'
  | 'castle'
  | 'promote'
  | 'gameover'
  | 'lowtime'
  | 'brilliant'
  | 'blunder';

class ChessSoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.14,
    startOffset = 0,
    endFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  public play(event: SoundEvent) {
    if (!this.enabled) return;
    switch (event) {
      case 'move':
        this.tone(210, 0.065, 'triangle', 0.16, 0, 140);
        break;
      case 'capture':
        this.tone(320, 0.08, 'sawtooth', 0.13, 0, 110);
        this.tone(150, 0.07, 'triangle', 0.15, 0.015, 90);
        break;
      case 'castle':
        this.tone(210, 0.055, 'triangle', 0.14, 0, 145);
        this.tone(250, 0.065, 'triangle', 0.14, 0.07, 175);
        break;
      case 'check':
        this.tone(540, 0.09, 'sine', 0.14, 0, 480);
        this.tone(720, 0.11, 'sine', 0.12, 0.06, 620);
        break;
      case 'promote':
        this.tone(392, 0.08, 'triangle', 0.14, 0);
        this.tone(523, 0.08, 'triangle', 0.14, 0.07);
        this.tone(659, 0.14, 'triangle', 0.15, 0.14);
        break;
      case 'gameover':
        this.tone(392, 0.14, 'triangle', 0.14, 0);
        this.tone(330, 0.14, 'triangle', 0.14, 0.13);
        this.tone(261, 0.24, 'triangle', 0.15, 0.26);
        break;
      case 'lowtime':
        this.tone(880, 0.05, 'sine', 0.09, 0);
        break;
      case 'brilliant':
        this.tone(587, 0.09, 'sine', 0.13, 0);
        this.tone(880, 0.16, 'sine', 0.14, 0.08);
        break;
      case 'blunder':
        this.tone(220, 0.12, 'sawtooth', 0.1, 0, 155);
        this.tone(155, 0.16, 'sawtooth', 0.09, 0.1, 115);
        break;
    }
  }
}

export const soundEngine = new ChessSoundEngine();
