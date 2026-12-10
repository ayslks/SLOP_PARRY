import type { SeededRng } from '../rng';

/**
 * Choreographed ZZZ-style Camera Director with:
 * - Directional hit-aligned screen shake + spring recoil
 * - Multi-stage execution camera angles (wide -> aggressive dutch tilt -> impact zoom)
 * - Photosensitivity (`reducedFlash`) & Comfort (`reducedMotion`) attenuation
 */
export class CameraRig {
  public shakeX = 0;
  public shakeY = 0;
  public zoom = 1;
  public tilt = 0;
  public panX = 0;
  public chromaticAmount = 0;
  public impactFrameTimer = 0;
  public impactAccent = '#D8FF00';

  private shakeMag = 0;
  private shakeDirX = 0;
  private shakeDirY = 0;
  private targetZoom = 1;
  private targetTilt = 0;
  private targetPanX = 0;

  private reducedFlash = false;
  private reducedMotion = false;
  private rng: SeededRng;

  public constructor(rng: SeededRng) {
    this.rng = rng;
  }

  public configureComfort(reducedFlash: boolean, reducedMotion: boolean): void {
    this.reducedFlash = reducedFlash;
    this.reducedMotion = reducedMotion;
  }

  public reset(): void {
    this.shakeMag = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.zoom = 1;
    this.targetZoom = 1;
    this.tilt = 0;
    this.targetTilt = 0;
    this.panX = 0;
    this.targetPanX = 0;
    this.chromaticAmount = 0;
    this.impactFrameTimer = 0;
  }

  /**
   * Directional camera shake: `dirX, dirY` bias the initial kick along the attack/slash vector!
   */
  public triggerShake(mag: number, dirX = 0, dirY = 0): void {
    const scaled = this.reducedMotion ? mag * 0.25 : mag;
    if (scaled >= this.shakeMag * 0.75) {
      this.shakeMag = Math.max(this.shakeMag, scaled);
      const len = Math.hypot(dirX, dirY);
      if (len > 0.01) {
        this.shakeDirX = dirX / len;
        this.shakeDirY = dirY / len;
      } else {
        this.shakeDirX = 0;
        this.shakeDirY = 0;
      }
    }
  }

  public triggerImpactFrame(durationSec: number, accent: string): void {
    if (this.reducedFlash) {
      // Photosensitivity protection: never flash full-screen solid monochrome!
      // Instead provide a crisp subtle chromatic pulse.
      this.chromaticAmount = Math.max(this.chromaticAmount, 0.32);
      return;
    }
    this.impactFrameTimer = Math.max(this.impactFrameTimer, durationSec);
    this.impactAccent = accent;
  }

  public punchZoom(targetZoom: number, targetTilt = 0, targetPanX = 0, chromatic = 0): void {
    const motionScale = this.reducedMotion ? 0.25 : 1;
    this.targetZoom = 1 + (targetZoom - 1) * motionScale;
    this.targetTilt = targetTilt * motionScale;
    this.targetPanX = targetPanX * motionScale;
    if (chromatic > 0) {
      const chromScale = this.reducedFlash ? 0.28 : 1;
      this.chromaticAmount = Math.max(this.chromaticAmount, chromatic * chromScale);
    }
  }

  /** 3-stage widescreen cinematic camera track during Execution */
  public applyExecutionStage(progress01: number): void {
    const motionScale = this.reducedMotion ? 0.2 : 1;
    if (progress01 < 0.35) {
      // Stage 1: Wide low-angle push toward Boss
      this.targetZoom = 1 + 0.1 * motionScale;
      this.targetTilt = -0.028 * motionScale;
      this.targetPanX = -32 * motionScale;
    } else if (progress01 < 0.72) {
      // Stage 2: Tight opposing Dutch angle
      this.targetZoom = 1 + 0.16 * motionScale;
      this.targetTilt = 0.036 * motionScale;
      this.targetPanX = -54 * motionScale;
    } else {
      // Stage 3: Final dramatic zoom lock before cleave
      this.targetZoom = 1 + 0.22 * motionScale;
      this.targetTilt = -0.048 * motionScale;
      this.targetPanX = -70 * motionScale;
    }
  }

  public updateImpactAndShakeOnly(dt: number): void {
    if (this.impactFrameTimer > 0) {
      this.impactFrameTimer = Math.max(0, this.impactFrameTimer - dt);
    }
    this.updateShake(dt);
  }

  public update(dt: number): void {
    if (this.impactFrameTimer > 0) {
      this.impactFrameTimer = Math.max(0, this.impactFrameTimer - dt);
    }
    this.zoom += (this.targetZoom - this.zoom) * Math.min(1, dt * 8.5);
    this.targetZoom += (1 - this.targetZoom) * Math.min(1, dt * 3.6);
    this.tilt += (this.targetTilt - this.tilt) * Math.min(1, dt * 10);
    this.targetTilt += (0 - this.targetTilt) * Math.min(1, dt * 4.5);
    this.panX += (this.targetPanX - this.panX) * Math.min(1, dt * 7);
    this.targetPanX += (0 - this.targetPanX) * Math.min(1, dt * 3.5);
    this.chromaticAmount = Math.max(0, this.chromaticAmount - dt * 2.5);
    this.updateShake(dt);
  }

  private updateShake(dt: number): void {
    if (this.shakeMag > 0.2) {
      // Combine directional punch with perpendicular jitter
      const jitterX = this.rng.next() * 2 - 1;
      const jitterY = this.rng.next() * 2 - 1;
      const dirWeight = 0.62;
      const jitterWeight = 1 - dirWeight;
      const pulseSign = Math.sin(this.shakeMag * 2.4) >= 0 ? 1 : -0.65;
      this.shakeX = (this.shakeDirX * pulseSign * dirWeight + jitterX * jitterWeight) * this.shakeMag;
      this.shakeY = (this.shakeDirY * pulseSign * dirWeight + jitterY * jitterWeight) * this.shakeMag;
      this.shakeMag *= Math.pow(0.0018, dt);
    } else {
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }
}
