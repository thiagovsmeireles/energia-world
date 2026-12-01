/**
 * Efeitos sonoros sintetizados com WebAudio (originais, sem arquivos de terceiros).
 * Cada receita agenda nós no contexto e se desconecta sozinha ao terminar.
 */
export type SfxName = 'step' | 'interact' | 'success' | 'error' | 'levelup' | 'notify' | 'door' | 'ui' | 'horn' | 'hurt' | 'heal' | 'eat';

export const SFX_NAMES: SfxName[] = ['step', 'interact', 'success', 'error', 'levelup', 'notify', 'door', 'ui', 'horn', 'hurt', 'heal', 'eat'];

function noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * seconds)), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function tone(ctx: AudioContext, out: AudioNode, type: OscillatorType, freq: number, start: number, dur: number, peak: number, endFreq?: number) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + Math.min(0.015, dur / 3));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g).connect(out);
  osc.start(start);
  osc.stop(start + dur + 0.05);
  osc.onended = () => { osc.disconnect(); g.disconnect(); };
}

function noiseBurst(ctx: AudioContext, out: AudioNode, start: number, dur: number, peak: number, filter: { type: BiquadFilterType; from: number; to?: number; q?: number }) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, dur + 0.05);
  const f = ctx.createBiquadFilter();
  f.type = filter.type;
  f.Q.value = filter.q ?? 0.8;
  f.frequency.setValueAtTime(filter.from, start);
  if (filter.to) f.frequency.exponentialRampToValueAtTime(filter.to, start + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + Math.min(0.02, dur / 3));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(f).connect(g).connect(out);
  src.start(start);
  src.stop(start + dur + 0.05);
  src.onended = () => { src.disconnect(); f.disconnect(); g.disconnect(); };
}

const N = (semi: number) => 440 * Math.pow(2, (semi - 9) / 12); // semitons a partir de C4

export function playSynth(ctx: AudioContext, out: AudioNode, name: SfxName, variant = 0): void {
  const t = ctx.currentTime + 0.005;
  switch (name) {
    case 'step': {
      const base = 380 + (variant % 3) * 90 + Math.random() * 60;
      noiseBurst(ctx, out, t, 0.07, 0.35, { type: 'lowpass', from: base, to: base * 0.5 });
      tone(ctx, out, 'sine', 90 + Math.random() * 15, t, 0.06, 0.18, 55);
      break;
    }
    case 'interact':
      tone(ctx, out, 'triangle', N(7 + 12), t, 0.09, 0.28);
      tone(ctx, out, 'triangle', N(11 + 12), t + 0.07, 0.14, 0.26);
      break;
    case 'success':
      [0, 4, 7, 12].forEach((s, i) => tone(ctx, out, 'triangle', N(s + 12), t + i * 0.085, 0.3, 0.26));
      tone(ctx, out, 'sine', N(24), t + 0.34, 0.5, 0.12);
      break;
    case 'error':
      tone(ctx, out, 'sawtooth', 160, t, 0.16, 0.22, 120);
      tone(ctx, out, 'sawtooth', 130, t + 0.19, 0.26, 0.22, 90);
      break;
    case 'levelup':
      [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone(ctx, out, 'triangle', N(s + 12), t + i * 0.075, 0.34, 0.24));
      tone(ctx, out, 'sine', N(36), t + 0.55, 0.9, 0.14);
      break;
    case 'notify':
      tone(ctx, out, 'sine', 988, t, 0.5, 0.26);
      tone(ctx, out, 'sine', 1480, t, 0.32, 0.1);
      break;
    case 'door':
      noiseBurst(ctx, out, t, 0.45, 0.42, { type: 'bandpass', from: 260, to: 1900, q: 1.1 });
      tone(ctx, out, 'sine', 120, t, 0.25, 0.3, 60);
      break;
    case 'ui':
      tone(ctx, out, 'square', 740, t, 0.04, 0.09);
      break;
    case 'horn': {
      const heavy = variant > 0;
      const f1 = heavy ? 195 : 330;
      const f2 = heavy ? 245 : 415;
      tone(ctx, out, 'sawtooth', f1, t, 0.11, 0.16);
      tone(ctx, out, 'sawtooth', f2, t, 0.11, 0.12);
      tone(ctx, out, 'sawtooth', f1, t + 0.15, 0.17, 0.16);
      tone(ctx, out, 'sawtooth', f2, t + 0.15, 0.17, 0.12);
      break;
    }
    case 'hurt':
      tone(ctx, out, 'sawtooth', 190, t, 0.12, 0.25, 78);
      noiseBurst(ctx, out, t, 0.11, 0.25, { type: 'lowpass', from: 600, to: 180 });
      break;
    case 'heal':
      [0, 5, 9, 12].forEach((s, i) => tone(ctx, out, 'sine', N(s + 14), t + i * 0.07, 0.24, 0.2));
      break;
    case 'eat':
      noiseBurst(ctx, out, t, 0.08, 0.22, { type: 'bandpass', from: 900, to: 420, q: 1.5 });
      tone(ctx, out, 'triangle', N(12), t + 0.09, 0.1, 0.18);
      tone(ctx, out, 'triangle', N(16), t + 0.15, 0.12, 0.18);
      break;
  }
}

/** Motor contínuo de veículo: retorna controle de velocidade (0..1) e parada. */
export function createEngine(ctx: AudioContext, out: AudioNode) {
  const osc = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const lp = ctx.createBiquadFilter();
  const g = ctx.createGain();
  osc.type = 'sawtooth';
  osc2.type = 'square';
  osc.frequency.value = 48;
  osc2.frequency.value = 24;
  lp.type = 'lowpass';
  lp.frequency.value = 260;
  g.gain.value = 0.0001;
  osc.connect(lp); osc2.connect(lp);
  lp.connect(g).connect(out);
  osc.start(); osc2.start();
  g.gain.exponentialRampToValueAtTime(0.1, ctx.currentTime + 0.3);
  return {
    setSpeed(norm: number) {
      const n = Math.max(0, Math.min(1, norm));
      const now = ctx.currentTime;
      osc.frequency.setTargetAtTime(46 + n * 72, now, 0.08);
      osc2.frequency.setTargetAtTime(23 + n * 36, now, 0.08);
      lp.frequency.setTargetAtTime(230 + n * 520, now, 0.08);
      g.gain.setTargetAtTime(0.085 + n * 0.07, now, 0.1);
    },
    stop() {
      const now = ctx.currentTime;
      g.gain.setTargetAtTime(0.0001, now, 0.08);
      osc.stop(now + 0.4); osc2.stop(now + 0.4);
      osc.onended = () => { osc.disconnect(); osc2.disconnect(); lp.disconnect(); g.disconnect(); };
    },
  };
}
