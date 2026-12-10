import type { BgmSection, BossAudioConfig, GameSettings } from './types';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export interface BeatClockInfo {
  /** 0..1 progress within current quarter-note beat */
  beatPhase: number;
  /** Signed milliseconds to nearest quarter-note beat (-halfBeat..+halfBeat) */
  proximityMs: number;
  /** Current BPM */
  bpm: number;
}

/**
 * Procedural Web Audio synthesizer & bar-quantized ZZZ × Hi-Fi Rush electro-funk engine.
 * - Lookahead AudioContext.currentTime scheduling (tight timing, zero setInterval jitter)
 * - 5 dynamic sections (intro / phase1 / phase2 / ult / outro) switched on bar boundaries
 * - Exposes exact musical beat proximity for Hi-Fi Rush ON-BEAT parry harmony bonuses
 * - Separate Master / BGM / SFX volumes + safe no-op in headless Node/Vitest environments
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private masterVol = 0.72;
  private bgmVol = 0.45;
  private sfxVol = 0.88;
  private muted = false;

  private schedulerTimer: number | null = null;
  private nextStepAudioTime = 0;
  private bgmOriginAudioTime = 0;
  private currentStep = 0;
  private activeConfig: BossAudioConfig | null = null;
  private currentSection: BgmSection = 'intro';
  private queuedSection: BgmSection | null = null;

  public applySettings(settings: Pick<GameSettings, 'masterVolume' | 'bgmVolume' | 'sfxVolume' | 'muted'>): void {
    this.masterVol = settings.masterVolume;
    this.bgmVol = settings.bgmVolume;
    this.sfxVol = settings.sfxVolume;
    this.muted = settings.muted;
    this.syncGains();
  }

  private syncGains(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVol, t, 0.025);
    }
    if (this.bgmGain) {
      this.bgmGain.gain.setTargetAtTime(this.bgmVol * 0.55, t, 0.03);
    }
    if (this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVol, t, 0.025);
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.masterVol;
      this.masterGain.connect(this.ctx.destination);

      this.bgmFilter = this.ctx.createBiquadFilter();
      this.bgmFilter.type = 'lowpass';
      this.bgmFilter.frequency.value = 9000;
      this.bgmFilter.Q.value = 1.2;

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmVol * 0.55;
      this.bgmGain.connect(this.bgmFilter);
      this.bgmFilter.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVol;
      this.sfxGain.connect(this.masterGain);

      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, Math.floor(sr * 0.5), sr);
      const data = buf.getChannelData(0);
      let s = 0x12345678;
      for (let i = 0; i < data.length; i++) {
        // Deterministic LCG white noise buffer
        s = (Math.imul(1664525, s) + 1013904223) >>> 0;
        data[i] = (s / 4294967296) * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.syncGains();
    return this.muted;
  }

  public setSlowMoFilter(active: boolean): void {
    if (!this.bgmFilter || !this.ctx) return;
    this.bgmFilter.frequency.setTargetAtTime(active ? 520 : 9000, this.ctx.currentTime, 0.06);
  }

  public setPhase2(active: boolean): void {
    this.setBgmSection(active ? 'phase2' : 'phase1');
  }

  /**
   * Queues a layered section transition that snaps cleanly on the next bar boundary!
   * (Or switches immediately for urgent `ult` / `outro` cues.)
   */
  public setBgmSection(section: BgmSection, immediate = false): void {
    if (immediate || section === 'ult' || section === 'outro' || this.currentSection === 'intro') {
      this.currentSection = section;
      this.queuedSection = null;
    } else {
      this.queuedSection = section;
    }
  }

  public startBgm(config: BossAudioConfig, initialSection: BgmSection = 'intro'): void {
    this.unlock();
    this.stopBgm();
    this.activeConfig = config;
    this.currentStep = 0;
    this.currentSection = initialSection;
    this.queuedSection = null;

    if (typeof window === 'undefined' || !this.ctx) return;

    const now = this.ctx.currentTime + 0.04;
    this.bgmOriginAudioTime = now;
    this.nextStepAudioTime = now;

    // 25ms lookahead scheduler posting notes 100ms ahead on AudioContext clock
    this.schedulerTimer = window.setInterval(() => {
      this.pumpScheduler();
    }, 25);
  }

  public stopBgm(): void {
    if (this.schedulerTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.activeConfig = null;
  }

  /**
   * Computes musical quarter-note beat phase and signed proximity (ms) to nearest beat.
   * Uses hardware AudioContext clock when running, or falls back cleanly to simTimeSec.
   */
  public getBeatInfo(simTimeSec: number, fallbackBpm = 128): BeatClockInfo {
    const bpm = this.activeConfig?.bpm ?? fallbackBpm;
    const beatDurSec = 60 / bpm;

    let elapsed = simTimeSec;
    if (this.ctx && this.ctx.state === 'running' && this.activeConfig && this.bgmOriginAudioTime > 0) {
      elapsed = Math.max(0, this.ctx.currentTime - this.bgmOriginAudioTime);
    }

    const beatPos = elapsed / beatDurSec;
    const beatPhase = beatPos - Math.floor(beatPos);
    // Signed distance to nearest integer beat in [-0.5, +0.5] beats -> ms
    const distBeats = beatPhase <= 0.5 ? beatPhase : beatPhase - 1;
    const proximityMs = distBeats * beatDurSec * 1000;
    return { beatPhase, proximityMs, bpm };
  }

  private pumpScheduler(): void {
    if (!this.ctx || !this.activeConfig || this.ctx.state !== 'running') return;
    const stepDurSec = 60 / this.activeConfig.bpm / 4;
    const horizon = this.ctx.currentTime + 0.11;

    while (this.nextStepAudioTime < horizon) {
      const stepInBar = this.currentStep % 16;
      if (stepInBar === 0 && this.queuedSection) {
        this.currentSection = this.queuedSection;
        this.queuedSection = null;
      }
      this.scheduleStep(stepInBar, this.nextStepAudioTime);
      this.nextStepAudioTime += stepDurSec;
      this.currentStep++;
    }
  }

  private scheduleStep(step: number, when: number): void {
    if (!this.ctx || !this.bgmGain || !this.activeConfig || this.muted) return;

    const cfg = this.activeConfig;
    const sec = this.currentSection;
    const isPhase2 = sec === 'phase2' || sec === 'ult';
    const isIntro = sec === 'intro';
    const isOutro = sec === 'outro';

    // 1. Kick drum (filtered pulse in intro/outro, double-time urgency in ult!)
    if (!isOutro) {
      const kickHit =
        step === 0 ||
        step === 4 ||
        step === 8 ||
        step === 12 ||
        (isPhase2 && step === 14) ||
        (sec === 'ult' && (step === 6 || step === 10));
      if (kickHit) {
        this.playKick(when, this.bgmGain, isIntro ? 0.36 : sec === 'ult' ? 0.72 : 0.62);
      }
    }

    // 2. Crisp clap/snare
    if (!isIntro && !isOutro && (step === 4 || step === 12)) {
      this.playSnare(when, this.bgmGain, sec === 'ult' ? 0.42 : 0.34);
    }

    // 3. Hi-hats
    if (!isOutro && (step % 2 === 0 || isPhase2)) {
      const accent = step % 4 === 2 ? 0.16 : 0.08;
      this.playHat(when, this.bgmGain, isIntro ? accent * 0.55 : accent, step % 4 === 2 ? 0.07 : 0.03);
    }

    // 4. Acid-synth bassline
    const bassNote = cfg.bassPattern[step];
    if (bassNote !== undefined && bassNote >= 0 && (!isOutro || step % 4 === 0)) {
      const freq = midiToFreq(cfg.rootMidi + bassNote);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = this.ctx.createBiquadFilter();
      osc.type = isIntro ? 'triangle' : cfg.waveform;
      osc.frequency.setValueAtTime(freq, when);

      f.type = 'lowpass';
      f.frequency.setValueAtTime(sec === 'ult' ? 2100 : isPhase2 ? 1600 : isIntro ? 680 : 1050, when);
      f.frequency.exponentialRampToValueAtTime(220, when + 0.14);

      g.gain.setValueAtTime(isOutro ? 0.16 : isIntro ? 0.22 : 0.32, when);
      g.gain.exponentialRampToValueAtTime(0.001, when + 0.15);

      osc.connect(f);
      f.connect(g);
      g.connect(this.bgmGain);
      osc.start(when);
      osc.stop(when + 0.16);
    }

    // 5. Electric lead & harmonic arp layer for Phase 2 / Ult / Outro
    const leadNote = cfg.leadPattern[step];
    if (leadNote !== undefined && leadNote >= 0 && (isPhase2 || isOutro || step % 4 === 0)) {
      const octaveShift = sec === 'ult' ? 24 : 12;
      const freq = midiToFreq(cfg.rootMidi + octaveShift + leadNote);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = sec === 'ult' ? 'square' : isPhase2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, when);
      g.gain.setValueAtTime(sec === 'ult' ? 0.15 : isPhase2 ? 0.13 : 0.075, when);
      g.gain.exponentialRampToValueAtTime(0.001, when + 0.14);
      osc.connect(g);
      g.connect(this.bgmGain);
      osc.start(when);
      osc.stop(when + 0.15);
    }
  }

  private playKick(now: number, dest: AudioNode, vol: number): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  private playSnare(now: number, dest: AudioNode, vol: number): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1850;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(now);
    src.stop(now + 0.12);
  }

  private playHat(now: number, dest: AudioNode, vol: number, dur: number): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 7200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start(now);
    src.stop(now + dur + 0.01);
  }

  // ===================== COMBAT SFX =====================

  public playYellowFlash(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [1318, 1975, 2637];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f * 0.9, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.12, now + 0.09);
      g.gain.setValueAtTime(0.14 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.2);
    });
  }

  public playRedFlash(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.setValueAtTime(520, now + 0.06);
    osc.frequency.setValueAtTime(880, now + 0.12);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  /**
   * Sekiro × ZZZ × Hi-Fi Rush Perfect Parry CLANG!
   * When `onBeat` is true, layers an exhilarating harmonic chord in the boss's musical scale!
   */
  public playPerfectParry(chainIndex = 0, onBeat = false): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const pitchBoost = 1 + Math.min(chainIndex, 8) * 0.06;

    // 1. Sub-bass chest punch
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(160, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    subG.gain.setValueAtTime(0.7, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    sub.connect(subG);
    subG.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.22);

    // 2. Metallic inharmonic katana ring
    const ratios = [1, 1.49, 2.31, 3.17];
    const base = 690 * pitchBoost;
    ratios.forEach((r, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'square';
      osc.frequency.setValueAtTime(base * r, now);
      osc.frequency.exponentialRampToValueAtTime(base * r * 0.96, now + 0.34);
      g.gain.setValueAtTime(0.24 / (i + 1), now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.32 - i * 0.04);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.36);
    });

    // 3. Hi-Fi Rush On-Beat Musical Harmony Chord!
    if (onBeat) {
      const root = (this.activeConfig?.rootMidi ?? 42) + 24;
      const chordIntervals = [0, 7, 12, 15];
      chordIntervals.forEach((semi, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(midiToFreq(root + semi), now + idx * 0.015);
        g.gain.setValueAtTime(0.14, now + idx * 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.015 + 0.34);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(now + idx * 0.015);
        osc.stop(now + idx * 0.015 + 0.36);
      });
    }

    // 4. Text shatter glass burst
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3400;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.15);
    }
  }

  public playGuard(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.1);
    g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playPostureBreak(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [320, 210, 115].forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + i * 0.03);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + 0.35);
      g.gain.setValueAtTime(0.24, now + i * 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + i * 0.03);
      osc.stop(now + 0.4);
    });
  }

  public playStanceShift(toClose: boolean): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(toClose ? 320 : 520, now);
    osc.frequency.exponentialRampToValueAtTime(toClose ? 640 : 280, now + 0.07);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playExtremeEvasion(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.28);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3200, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.28);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.32);

    const chime = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(1568, now);
    chime.frequency.exponentialRampToValueAtTime(2093, now + 0.18);
    cg.gain.setValueAtTime(0.18, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    chime.connect(cg);
    cg.connect(this.sfxGain);
    chime.start(now);
    chime.stop(now + 0.25);
  }

  public playSlash(pitch = 1): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400 * pitch, now);
    bp.frequency.exponentialRampToValueAtTime(520 * pitch, now + 0.09);
    bp.Q.value = 2.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.11);
  }

  public playPlayerHit(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playDazeBreak(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    [55, 110, 165].forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * 1.15, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.85, now + 0.55);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1400, now);
      lp.frequency.exponentialRampToValueAtTime(240, now + 0.55);
      g.gain.setValueAtTime(0.32 / (i + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.62);
    });

    [1760, 2217, 2637, 3520].forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.025);
      g.gain.setValueAtTime(0.16, now + idx * 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.025 + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + idx * 0.025);
      osc.stop(now + idx * 0.025 + 0.3);
    });
  }

  public playExecuteSlash(hitNum: number): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const scale = 1 + Math.min(hitNum, 12) * 0.08;
    this.playSlash(scale);

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(440 * scale, now);
    osc.frequency.exponentialRampToValueAtTime(880 * scale, now + 0.08);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playFinisherBoom(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    const sub = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(130, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.65);
    g.gain.setValueAtTime(0.85, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    sub.connect(g);
    g.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 0.75);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(4800, now);
      lp.frequency.exponentialRampToValueAtTime(180, now + 0.5);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.55, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      src.connect(lp);
      lp.connect(ng);
      ng.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.56);
    }
  }

  public playBossUltStart(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const bass = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    bass.type = 'sawtooth';
    bass.frequency.setValueAtTime(65, now);
    bass.frequency.exponentialRampToValueAtTime(130, now + 0.35);
    bass.frequency.exponentialRampToValueAtTime(48, now + 0.85);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, now);
    lp.frequency.exponentialRampToValueAtTime(280, now + 0.85);
    bg.gain.setValueAtTime(0.36, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    bass.connect(lp);
    lp.connect(bg);
    bg.connect(this.sfxGain);
    bass.start(now);
    bass.stop(now + 0.92);

    [0, 0.24].forEach((offset) => {
      if (!this.ctx || !this.sfxGain) return;
      const siren = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      siren.type = 'square';
      siren.frequency.setValueAtTime(920, now + offset);
      siren.frequency.linearRampToValueAtTime(620, now + offset + 0.16);
      sg.gain.setValueAtTime(0.16, now + offset);
      sg.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
      siren.connect(sg);
      sg.connect(this.sfxGain);
      siren.start(now + offset);
      siren.stop(now + offset + 0.19);
    });
  }

  public playBossUltBreak(): void {
    this.playDazeBreak();
    this.playPerfectParry(6, true);
  }

  public playUiClick(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.045);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  /** Clean crisp woodblock/metronome pulse for the Latency Calibration Wizard */
  public playCalibrationBeat(accent = false): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(accent ? 660 : 440, now + 0.05);
    g.gain.setValueAtTime(accent ? 0.35 : 0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }
}

export const sound = new SoundEngine();
