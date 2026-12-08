import type { BossAudioConfig } from './types';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Procedural Web Audio synthesizer & dynamic ZZZ-inspired electro-funk sequencer.
 * Zero external sound files needed; crisp low-latency SFX + reactive boss BGM.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private bgmTimer: number | null = null;
  private currentStep = 0;
  private activeConfig: BossAudioConfig | null = null;
  private phase2Active = false;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.bgmFilter = this.ctx.createBiquadFilter();
      this.bgmFilter.type = 'lowpass';
      this.bgmFilter.frequency.value = 8500;
      this.bgmFilter.Q.value = 1.2;

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.24;
      this.bgmGain.connect(this.bgmFilter);
      this.bgmFilter.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.masterGain);

      // Create reusable crisp white-noise buffer for percussive hits & shatters
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, Math.floor(sr * 0.5), sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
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
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.03);
    }
    return this.muted;
  }

  public setSlowMoFilter(active: boolean): void {
    if (!this.bgmFilter || !this.ctx) return;
    this.bgmFilter.frequency.setTargetAtTime(active ? 520 : 8500, this.ctx.currentTime, 0.06);
  }

  public setPhase2(active: boolean): void {
    this.phase2Active = active;
  }

  public startBgm(config: BossAudioConfig): void {
    this.unlock();
    this.stopBgm();
    this.activeConfig = config;
    this.currentStep = 0;
    this.phase2Active = false;

    const stepMs = (60 / config.bpm / 4) * 1000;
    this.bgmTimer = window.setInterval(() => {
      this.tickBgm();
    }, stepMs);
  }

  public stopBgm(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.activeConfig = null;
  }

  private tickBgm(): void {
    if (!this.ctx || !this.bgmGain || !this.activeConfig || this.muted || this.ctx.state !== 'running') {
      return;
    }

    const cfg = this.activeConfig;
    const now = this.ctx.currentTime;
    const step = this.currentStep % 16;
    this.currentStep++;

    // Punchy ZZZ-style 4-on-the-floor / syncopated electro kick
    if (step === 0 || step === 4 || step === 8 || step === 12 || (this.phase2Active && step === 14)) {
      this.playKick(now, this.bgmGain, 0.62);
    }

    // Crisp clap/snare on 4 & 12
    if (step === 4 || step === 12) {
      this.playSnare(now, this.bgmGain, 0.34);
    }

    // Driving 16th hi-hats
    if (step % 2 === 0 || this.phase2Active) {
      const accent = step % 4 === 2 ? 0.16 : 0.08;
      this.playHat(now, this.bgmGain, accent, step % 4 === 2 ? 0.07 : 0.03);
    }

    // Funky acid-synth bassline
    const bassNote = cfg.bassPattern[step];
    if (bassNote !== undefined && bassNote >= 0) {
      const freq = midiToFreq(cfg.rootMidi + bassNote);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = this.ctx.createBiquadFilter();
      osc.type = cfg.waveform;
      osc.frequency.setValueAtTime(freq, now);

      f.type = 'lowpass';
      f.frequency.setValueAtTime(this.phase2Active ? 1600 : 1050, now);
      f.frequency.exponentialRampToValueAtTime(220, now + 0.14);

      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

      osc.connect(f);
      f.connect(g);
      g.connect(this.bgmGain);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    // Phase 2 electric lead stab layer (or occasional accent in Phase 1)
    const leadNote = cfg.leadPattern[step];
    if (leadNote !== undefined && leadNote >= 0 && (this.phase2Active || step % 4 === 0)) {
      const freq = midiToFreq(cfg.rootMidi + 12 + leadNote);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = this.phase2Active ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(this.phase2Active ? 0.14 : 0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g);
      g.connect(this.bgmGain);
      osc.start(now);
      osc.stop(now + 0.15);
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

  /** Iconic ZZZ Golden Star Flash SHING! */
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

  /** Crimson Unparryable Warning Siren */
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

  /** Ultra-juicy Sekiro x ZZZ Perfect Parry CLANG + Sub Punch + Shatter */
  public playPerfectParry(chainIndex = 0): void {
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

    // 3. Text shatter glass burst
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

  /** Early/Partial Guard metallic thud */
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

  /** ZZZ Extreme Evasion Time-Warp Whoosh */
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

    // Shimmer chime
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

  /** Quick blade swing / slash */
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

  /** Player took damage */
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

  /** Boss Daze hits 100%: massive glass-shatter + brass boom! */
  public playDazeBreak(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Deep cinematic brass drop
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

    // High crystalline break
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

  /** Execution Slash Hit */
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

  /** Massive Anime Finisher / WIPEOUT explosion */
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

  /** Boss Ultimate Activation Siren & Power-Up Drop */
  public playBossUltStart(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Dramatic low synth swell + dual alarm pulse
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

  /** Boss Ultimate Interrupted / Broken! */
  public playBossUltBreak(): void {
    this.playDazeBreak();
    this.playPerfectParry(6);
  }

  /** UI TV channel switch click */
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
}

export const sound = new SoundEngine();
