import type { RegionMeta } from '@energia/game-core';

/**
 * Música ambiente GENERATIVA e original: cada região tem uma "personalidade" (escala, andamento,
 * progressão de acordes, timbres). Um agendador com antecipação toca pad, baixo, arpejos e ruídos
 * de ambiente — nunca a mesma sequência exata duas vezes. Sem arquivos de terceiros.
 */
export type MusicMood = RegionMeta['musicMood'];

interface MoodDef {
  bpm: number;
  /** nota raiz em Hz */
  root: number;
  /** intervalos da escala em semitons */
  scale: number[];
  /** progressão: graus da escala (0-based) que formam a tríade/tétrade de cada compasso */
  chords: number[][];
  pad: OscillatorType;
  padGain: number;
  arpProb: number;
  arpWave: OscillatorType;
  arpOctave: number;
  bass: boolean;
  /** ruído de fundo (chuva/zumbido industrial) */
  bed?: { kind: 'rain' | 'hum' | 'wind'; gain: number };
  /** pings metálicos aleatórios */
  ping?: number;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];

export const MOODS: Record<MusicMood, MoodDef> = {
  vila: { bpm: 84, root: 130.81, scale: MAJOR, chords: [[0, 2, 4], [5, 0, 2], [3, 5, 0], [4, 6, 1]], pad: 'triangle', padGain: 0.07, arpProb: 0.4, arpWave: 'triangle', arpOctave: 2, bass: true },
  rede: { bpm: 72, root: 146.83, scale: LYDIAN, chords: [[0, 2, 4], [1, 3, 5], [0, 2, 4], [4, 6, 1]], pad: 'sine', padGain: 0.09, arpProb: 0.3, arpWave: 'sine', arpOctave: 2, bass: true, bed: { kind: 'wind', gain: 0.012 } },
  campo: { bpm: 64, root: 110, scale: DORIAN, chords: [[0, 2, 4], [3, 5, 0], [0, 2, 4], [6, 1, 3]], pad: 'triangle', padGain: 0.075, arpProb: 0.22, arpWave: 'sine', arpOctave: 2, bass: true, bed: { kind: 'rain', gain: 0.05 } },
  subestacao: { bpm: 56, root: 82.41, scale: MINOR, chords: [[0, 4], [5, 2], [0, 4], [3, 6]], pad: 'sawtooth', padGain: 0.035, arpProb: 0.08, arpWave: 'sine', arpOctave: 3, bass: false, bed: { kind: 'hum', gain: 0.03 }, ping: 0.18 },
  cidade: { bpm: 100, root: 164.81, scale: DORIAN, chords: [[0, 2, 4], [3, 5, 0], [5, 0, 2], [4, 6, 1]], pad: 'triangle', padGain: 0.055, arpProb: 0.55, arpWave: 'square', arpOctave: 2, bass: true },
};

const semitone = (root: number, semis: number) => root * Math.pow(2, semis / 12);
const degreeFreq = (def: MoodDef, degree: number, octave = 0) => {
  const len = def.scale.length;
  const oct = Math.floor(degree / len) + octave;
  const idx = ((degree % len) + len) % len;
  return semitone(def.root, def.scale[idx]! + 12 * oct);
};

export class MusicPlayer {
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextTime = 0;
  private step = 0;
  private bar = 0;
  private def: MoodDef | null = null;
  private bus: GainNode;
  private delay: DelayNode;
  private bed: { stop: () => void } | null = null;

  constructor(private ctx: AudioContext, out: AudioNode) {
    this.bus = ctx.createGain();
    this.bus.gain.value = 1;
    // eco discreto para dar espaço
    this.delay = ctx.createDelay(1);
    this.delay.delayTime.value = 0.33;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1800;
    this.bus.connect(out);
    this.bus.connect(this.delay);
    this.delay.connect(lp).connect(fb).connect(this.delay);
    lp.connect(out);
  }

  start(mood: MusicMood) {
    this.stop();
    this.def = MOODS[mood];
    this.step = 0;
    this.bar = 0;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.bed = this.def.bed ? this.startBed(this.def.bed) : null;
    this.timer = setInterval(() => this.schedule(), 40);
    this.schedule();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.bed?.stop();
    this.bed = null;
    this.def = null;
  }

  private schedule() {
    const def = this.def;
    if (!def) return;
    const eighth = 60 / def.bpm / 2;
    while (this.nextTime < this.ctx.currentTime + 0.25) {
      this.playStep(def, this.nextTime, this.step, this.bar, eighth);
      this.nextTime += eighth;
      this.step++;
      if (this.step % 8 === 0) this.bar++;
    }
  }

  private playStep(def: MoodDef, t: number, step: number, bar: number, eighth: number) {
    const chord = def.chords[bar % def.chords.length]!;
    const inBar = step % 8;
    if (inBar === 0) {
      // pad: notas do acorde com ataque lento
      chord.forEach((deg, i) => {
        this.note(def.pad, degreeFreq(def, deg, 0) * (i === 0 ? 1 : 1), t, eighth * 8.5, def.padGain, 0.9, 1.4, i * 3 - 3);
        if (def.pad !== 'sawtooth') this.note(def.pad, degreeFreq(def, deg, 1), t, eighth * 8.5, def.padGain * 0.5, 1.1, 1.6, 4 - i * 2);
      });
      if (def.bass) this.note('sine', degreeFreq(def, chord[0]!, -1), t, eighth * 3.6, 0.16, 0.02, 0.6, 0);
    }
    if (def.bass && inBar === 4) this.note('sine', degreeFreq(def, chord[0]!, -1) * (Math.random() < 0.3 ? 1.5 : 1), t, eighth * 2, 0.11, 0.02, 0.4, 0);
    if (Math.random() < def.arpProb && inBar % 2 === (bar % 2)) {
      const deg = chord[Math.floor(Math.random() * chord.length)]! + (Math.random() < 0.35 ? 2 : 0);
      this.note(def.arpWave, degreeFreq(def, deg, def.arpOctave), t, eighth * 1.6, def.arpWave === 'square' ? 0.03 : 0.07, 0.005, 0.9, 0);
    }
    if (def.ping && inBar === 0 && Math.random() < def.ping) {
      this.note('sine', degreeFreq(def, chord[1] ?? 4, 3), t + eighth * (1 + Math.floor(Math.random() * 5)), 1.8, 0.05, 0.003, 1.6, 0);
    }
  }

  private note(type: OscillatorType, freq: number, t: number, dur: number, peak: number, attack: number, release: number, detune: number) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    osc.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + Math.max(0.005, attack));
    g.gain.setTargetAtTime(0.0001, t + Math.max(0.01, dur - release), Math.max(0.05, release / 3));
    osc.connect(g).connect(this.bus);
    osc.start(t);
    osc.stop(t + dur + release + 0.2);
    osc.onended = () => { osc.disconnect(); g.disconnect(); };
  }

  private startBed(bed: { kind: 'rain' | 'hum' | 'wind'; gain: number }) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = 0.0001;
    g.gain.exponentialRampToValueAtTime(bed.gain, ctx.currentTime + 2);
    g.connect(this.bus);
    const stops: (() => void)[] = [];
    if (bed.kind === 'hum') {
      for (const [f, a] of [[60, 1], [120, 0.5], [180, 0.25]] as const) {
        const o = ctx.createOscillator(); const og = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f; og.gain.value = a;
        o.connect(og).connect(g); o.start();
        stops.push(() => { o.stop(); o.disconnect(); og.disconnect(); });
      }
    } else {
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = bed.kind === 'rain' ? 'highpass' : 'bandpass';
      f.frequency.value = bed.kind === 'rain' ? 2400 : 500;
      f.Q.value = 0.6;
      src.connect(f).connect(g); src.start();
      stops.push(() => { src.stop(); src.disconnect(); f.disconnect(); });
    }
    return {
      stop: () => {
        g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3);
        setTimeout(() => { stops.forEach((s) => s()); g.disconnect(); }, 1200);
      },
    };
  }

  dispose() {
    this.stop();
    this.bus.disconnect();
    this.delay.disconnect();
  }
}
