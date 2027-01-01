/**
 * Signature LifeOS harmonic notification chimes synthesized via Web Audio API.
 * Zero external audio files — instant playback, crisp & instantly recognizable as LifeOS.
 */

let sharedCtx = null;

const getAudioContext = () => {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) sharedCtx = new AudioCtx();
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
};

const playTone = (ctx, { freq, start, duration, gainPeak = 0.08, type = 'sine', endFreq = null }) => {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
};

export const SOUND_PROFILES = [
  { id: 'signature', label: 'LifeOS Signature', desc: 'Distinct chime per category' },
  { id: 'gentle', label: 'Gentle Bell', desc: 'Single soft calm tone' },
  { id: 'silent', label: 'Silent', desc: 'Visual alerts only' },
];

export const playLifeOsChime = (category = 'focus', profile = 'signature') => {
  if (profile === 'silent') return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const t = ctx.currentTime + 0.01;

    if (profile === 'gentle') {
      playTone(ctx, { freq: 587.33, start: t, duration: 0.45, gainPeak: 0.06, type: 'sine' });
      playTone(ctx, { freq: 880, start: t + 0.06, duration: 0.5, gainPeak: 0.03, type: 'sine' });
      return;
    }

    // Signature distinct LifeOS motifs per module
    switch (category) {
      case 'water':
        // Sparkling double water-drop pluck
        playTone(ctx, { freq: 620, endFreq: 980, start: t, duration: 0.14, gainPeak: 0.07, type: 'sine' });
        playTone(ctx, { freq: 820, endFreq: 1320, start: t + 0.13, duration: 0.18, gainPeak: 0.065, type: 'sine' });
        break;
      case 'habit':
        // Motivating ascending triad
        playTone(ctx, { freq: 523.25, start: t, duration: 0.18, gainPeak: 0.065, type: 'triangle' });
        playTone(ctx, { freq: 659.25, start: t + 0.1, duration: 0.18, gainPeak: 0.07, type: 'triangle' });
        playTone(ctx, { freq: 783.99, start: t + 0.2, duration: 0.34, gainPeak: 0.075, type: 'sine' });
        break;
      case 'finance':
        // Warm executive two-note chime
        playTone(ctx, { freq: 493.88, start: t, duration: 0.26, gainPeak: 0.07, type: 'sine' });
        playTone(ctx, { freq: 739.99, start: t + 0.12, duration: 0.38, gainPeak: 0.075, type: 'sine' });
        break;
      case 'invest':
        // Crisp upward fifth
        playTone(ctx, { freq: 587.33, start: t, duration: 0.2, gainPeak: 0.06, type: 'triangle' });
        playTone(ctx, { freq: 880, start: t + 0.11, duration: 0.36, gainPeak: 0.07, type: 'sine' });
        break;
      case 'alert':
        // Clear gentle double pulse
        playTone(ctx, { freq: 740, start: t, duration: 0.14, gainPeak: 0.075, type: 'triangle' });
        playTone(ctx, { freq: 740, start: t + 0.18, duration: 0.2, gainPeak: 0.075, type: 'triangle' });
        break;
      default:
        // Focus / Task soft bell
        playTone(ctx, { freq: 523.25, start: t, duration: 0.25, gainPeak: 0.065, type: 'sine' });
        playTone(ctx, { freq: 1046.5, start: t + 0.04, duration: 0.42, gainPeak: 0.04, type: 'sine' });
        break;
    }
  } catch {
    // Ignore Web Audio autoplay restrictions silently
  }
};
