import { SwitchProfile } from '../types';

export const SWITCH_PROFILE_LABELS: Record<SwitchProfile, string> = {
  blue: 'Blue Switch',
  brown: 'Brown Switch',
  red: 'Red Switch',
  muted: 'SFX Muted'
};

export const SWITCH_PROFILE_ORDER: SwitchProfile[] = ['blue', 'brown', 'red', 'muted'];

class MechanicalAudioEngine {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public playSwitch(profile: SwitchProfile, phase: 'down' | 'up' = 'down', isError = false): void {
    if (profile === 'muted') return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (isError && phase === 'down') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.06);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
      return;
    }

    if (profile === 'blue') {
      // Blue Switch: crisp high-pitch clicky snap
      osc.type = 'sine';
      osc.frequency.setValueAtTime(phase === 'down' ? 2200 : 1600, now);
      osc.frequency.exponentialRampToValueAtTime(300, now + 0.035);
      gain.gain.setValueAtTime(phase === 'down' ? 0.24 : 0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.035);
    } else if (profile === 'brown') {
      // Brown Switch: subtle tactile thud
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(phase === 'down' ? 650 : 400, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.04);
      gain.gain.setValueAtTime(phase === 'down' ? 0.2 : 0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.04);
    } else {
      // Red Switch: smooth linear bottom-out
      osc.type = 'sine';
      osc.frequency.setValueAtTime(phase === 'down' ? 380 : 250, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.05);
      gain.gain.setValueAtTime(phase === 'down' ? 0.16 : 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    }
  }
}

export const soundEngine = new MechanicalAudioEngine();
