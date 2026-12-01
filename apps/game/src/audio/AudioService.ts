import { ASSET_BASE, ASSET_FILES } from 'virtual:energia-assets';
import { MusicPlayer, type MusicMood } from './music';
import { SFX_NAMES, createEngine, playSynth, type SfxName } from './synth';

/**
 * Serviço de áudio do jogo (volume, mudo, música por região, efeitos e motor de veículo).
 *
 * - Tudo é sintetizado via WebAudio (original). Arquivos em assets/audio/ SUBSTITUEM os sons:
 *     assets/audio/<efeito>.(ogg|mp3|wav)        — ex.: step.ogg, success.wav
 *     assets/audio/music_<humor>.(ogg|mp3|wav)   — ex.: music_vila.ogg (toca em loop)
 * - Política de autoplay: o contexto só é criado/retomado após o primeiro gesto do usuário.
 * - As preferências (volumes/mudo) ficam em localStorage (apenas conveniência do usuário).
 */
export interface AudioSettings { music: number; sfx: number; muted: boolean }

const STORAGE_KEY = 'energia.audio.v1';
const DEFAULTS: AudioSettings = { music: 0.5, sfx: 0.8, muted: false };
const EXTENSIONS = ['ogg', 'mp3', 'wav'];

export class AudioService {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private music: MusicPlayer | null = null;
  private fileMusic: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private engine: ReturnType<typeof createEngine> | null = null;
  private wantedMood: MusicMood | null = null;
  private unlocked = false;
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private settings: AudioSettings = { ...DEFAULTS };
  private listeners = new Set<(s: AudioSettings) => void>();
  private stepCount = 0;

  constructor() {
    this.settings = this.load();
    const onGesture = () => this.unlock();
    for (const ev of ['pointerdown', 'keydown', 'touchstart'] as const) window.addEventListener(ev, onGesture, { once: false, passive: true });
  }

  // ── configurações ──────────────────────────────────────────────
  getSettings(): AudioSettings { return { ...this.settings }; }

  setMusicVolume(v: number) { this.update({ music: clamp01(v) }); }
  setSfxVolume(v: number) { this.update({ sfx: clamp01(v) }); }
  setMuted(m: boolean) { this.update({ muted: m }); }
  toggleMuted() { this.setMuted(!this.settings.muted); }

  onChange(fn: (s: AudioSettings) => void): () => void {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  }

  private update(patch: Partial<AudioSettings>) {
    this.settings = { ...this.settings, ...patch };
    this.applyVolumes();
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings)); } catch { /* armazenamento indisponível */ }
    for (const l of this.listeners) l(this.getSettings());
  }

  private load(): AudioSettings {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULTS };
      const o = JSON.parse(raw) as Partial<AudioSettings>;
      return { music: clamp01(Number(o.music ?? DEFAULTS.music)), sfx: clamp01(Number(o.sfx ?? DEFAULTS.sfx)), muted: o.muted === true };
    } catch { return { ...DEFAULTS }; }
  }

  private applyVolumes() {
    if (!this.ctx || !this.master || !this.musicBus || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.settings.muted ? 0 : 0.9, now, 0.03);
    this.musicBus.gain.setTargetAtTime(this.settings.music * 0.8, now, 0.05);
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx, now, 0.05);
  }

  // ── contexto ───────────────────────────────────────────────────
  /** Cria/retoma o AudioContext (chamado no primeiro gesto do usuário). */
  unlock() {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.musicBus = this.ctx.createGain();
      this.sfxBus = this.ctx.createGain();
      this.musicBus.connect(this.master);
      this.sfxBus.connect(this.master);
      this.master.connect(this.ctx.destination);
      this.music = new MusicPlayer(this.ctx, this.musicBus);
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (!this.unlocked) {
      this.unlocked = true;
      if (this.wantedMood) this.startMusic(this.wantedMood);
    }
  }

  isUnlocked() { return this.unlocked; }

  // ── efeitos ────────────────────────────────────────────────────
  play(name: SfxName, variant?: number) {
    if (!this.ctx || !this.sfxBus || !this.unlocked || this.settings.muted) return;
    const v = variant ?? this.stepCount++;
    const buf = this.fileBuffer(name);
    if (buf) {
      void buf.then((b) => { if (b) this.playBuffer(b, this.sfxBus!); else playSynth(this.ctx!, this.sfxBus!, name, v); });
      return;
    }
    playSynth(this.ctx, this.sfxBus, name, v);
  }

  // ── música ─────────────────────────────────────────────────────
  startMusic(mood: MusicMood) {
    this.wantedMood = mood;
    if (!this.ctx || !this.unlocked || !this.musicBus) return;
    this.stopMusicNodes();
    const file = this.fileBuffer(`music_${mood}`);
    if (file) {
      void file.then((b) => {
        if (b && this.wantedMood === mood) this.playLoop(b);
        else if (this.wantedMood === mood) this.music?.start(mood);
      });
      return;
    }
    this.music?.start(mood);
  }

  stopMusic() {
    this.wantedMood = null;
    this.stopMusicNodes();
  }

  private stopMusicNodes() {
    this.music?.stop();
    if (this.fileMusic) {
      try { this.fileMusic.src.stop(); } catch { /* já parado */ }
      this.fileMusic.gain.disconnect();
      this.fileMusic = null;
    }
  }

  private playLoop(buffer: AudioBuffer) {
    if (!this.ctx || !this.musicBus) return;
    const src = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    src.buffer = buffer;
    src.loop = true;
    src.connect(gain).connect(this.musicBus);
    src.start();
    this.fileMusic = { src, gain };
  }

  // ── motor de veículo ───────────────────────────────────────────
  startEngine() {
    if (!this.ctx || !this.sfxBus || !this.unlocked || this.engine) return;
    this.engine = createEngine(this.ctx, this.sfxBus);
  }
  setEngineSpeed(norm: number) { this.engine?.setSpeed(norm); }
  stopEngine() {
    this.engine?.stop();
    this.engine = null;
  }

  // ── substituições por arquivo ──────────────────────────────────
  private fileBuffer(name: string): Promise<AudioBuffer | null> | null {
    const ext = EXTENSIONS.find((e) => ASSET_FILES.includes(`audio/${name}.${e}`));
    if (!ext) return null;
    let p = this.buffers.get(name);
    if (!p) {
      p = fetch(`${ASSET_BASE}audio/${name}.${ext}`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((ab) => this.ctx!.decodeAudioData(ab))
        .catch(() => null);
      this.buffers.set(name, p);
    }
    return p;
  }

  private playBuffer(b: AudioBuffer, out: AudioNode) {
    if (!this.ctx) return;
    const src = this.ctx.createBufferSource();
    src.buffer = b;
    src.connect(out);
    src.start();
    src.onended = () => src.disconnect();
  }

  /** Nomes de efeitos sintetizados disponíveis (documentação/testes). */
  static sfxNames(): SfxName[] { return [...SFX_NAMES]; }
}

const clamp01 = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

export const audio = new AudioService();
