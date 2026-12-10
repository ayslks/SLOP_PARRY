import type { SeededRng } from '../rng';
import type { Afterimage, CharShard, FloatingCallout, Particle, PlayerPose } from '../types';

const PARTICLE_CAP = 260;
const SHARD_CAP = 120;
const CALLOUT_CAP = 28;
const AFTERIMAGE_CAP = 18;

/**
 * Fixed-capacity pooled VFX manager.
 * - Zero `Array.splice()` (O(1) swap-remove compaction via active-count pointers)
 * - Hard upper bounds prevent frame drops on low-end / mobile devices
 * - Deterministic SeededRng (zero Math.random())
 * - Photosensitivity (`reducedFlash`) aware
 */
export class VfxSystem {
  public readonly particles: Particle[] = [];
  public readonly shards: CharShard[] = [];
  public readonly callouts: FloatingCallout[] = [];
  public readonly afterimages: Afterimage[] = [];

  private rng: SeededRng;
  private nextCalloutId = 1;
  private reducedFlash = false;

  public constructor(rng: SeededRng) {
    this.rng = rng;
  }

  public setReducedFlash(v: boolean): void {
    this.reducedFlash = v;
  }

  public clear(): void {
    this.particles.length = 0;
    this.shards.length = 0;
    this.callouts.length = 0;
    this.afterimages.length = 0;
  }

  public spawnParticle(p: Omit<Particle, 'active'>): void {
    if (this.particles.length >= PARTICLE_CAP) {
      // Overwrite oldest slot in O(1)
      const slot = this.particles[0]!;
      Object.assign(slot, p, { active: true });
      return;
    }
    this.particles.push({ ...p, active: true });
  }

  public spawnAfterimage(img: Omit<Afterimage, 'active'>): void {
    if (this.afterimages.length >= AFTERIMAGE_CAP) {
      Object.assign(this.afterimages[0]!, img, { active: true });
      return;
    }
    this.afterimages.push({ ...img, active: true });
  }

  public spawnDodgeTrail(baseX: number, baseY: number, pose: PlayerPose, color = '#00F0FF'): void {
    for (let i = 0; i < 4; i++) {
      this.spawnAfterimage({
        x: baseX - i * 18,
        y: baseY,
        pose,
        alpha: 0.9 - i * 0.18,
        color,
        facing: 1,
      });
    }
  }

  public spawnCallout(
    text: string,
    subtext: string | undefined,
    x: number,
    y: number,
    color: string,
    stroke: string,
    scale: number,
  ): void {
    // Push any nearby active callouts smoothly upward so rapid multi-hit text never overlaps!
    for (const existing of this.callouts) {
      if (Math.abs(existing.x - x) < 220 && Math.abs(existing.y - y) < 62) {
        existing.y -= 58;
      }
    }

    const entry: FloatingCallout = {
      active: true,
      id: this.nextCalloutId++,
      text,
      subtext,
      x,
      y,
      vy: -34,
      color,
      stroke,
      scale,
      life: 1.35,
      maxLife: 1.35,
    };
    if (this.callouts.length >= CALLOUT_CAP) {
      this.callouts[0] = entry;
      return;
    }
    this.callouts.push(entry);
  }

  public spawnShatteredWords(
    text: string,
    originX: number,
    originY: number,
    color: string,
    bgColor: string,
    homingBoss = true,
  ): void {
    const clean = text.replace(/[\s「」【】]/g, '');
    const chars = Array.from(clean).slice(0, 12);
    for (let idx = 0; idx < chars.length; idx++) {
      const ch = chars[idx]!;
      const spread = (idx - chars.length / 2) * 20;
      const angle = (this.rng.next() - 0.5) * 1.8 - 0.4;
      const speed = 220 + this.rng.next() * 280;
      const shard: CharShard = {
        active: true,
        char: ch,
        x: originX + spread * 0.45,
        y: originY + (this.rng.next() - 0.5) * 26,
        vx: Math.cos(angle) * speed * (homingBoss ? 0.65 : 1.1),
        vy: Math.sin(angle) * speed - 140,
        rot: (this.rng.next() - 0.5) * 0.8,
        vrot: (this.rng.next() - 0.5) * 14,
        color,
        bgColor,
        scale: 0.9 + this.rng.next() * 0.35,
        life: homingBoss ? 0.72 : 0.95,
        maxLife: homingBoss ? 0.72 : 0.95,
        homingBoss,
      };
      if (this.shards.length >= SHARD_CAP) {
        this.shards[idx % SHARD_CAP] = shard;
      } else {
        this.shards.push(shard);
      }
    }
  }

  public spawnParryExplosion(
    x: number,
    y: number,
    color: string,
    perfect: boolean,
    toggleDir: boolean,
    onBeat = false,
  ): void {
    this.spawnParticle({
      x,
      y,
      vx: 0,
      vy: 0,
      size: perfect ? (onBeat ? 168 : 138) : 74,
      color: onBeat ? '#00F0FF' : color,
      life: 0.25,
      maxLife: 0.25,
      kind: 'ring',
    });

    if (onBeat) {
      // Extra concentric musical beat ring!
      this.spawnParticle({
        x,
        y,
        vx: 0,
        vy: 0,
        size: 112,
        color: '#FF4D9E',
        life: 0.3,
        maxLife: 0.3,
        kind: 'ring',
      });
    }

    this.spawnParticle({
      x,
      y,
      vx: 0,
      vy: 0,
      size: perfect ? 22 : 10,
      length: perfect ? 380 : 190,
      angle: toggleDir ? -0.68 : 0.68,
      color,
      life: 0.22,
      maxLife: 0.22,
      kind: 'slash',
    });

    if (perfect && !this.reducedFlash) {
      this.spawnParticle({
        x,
        y,
        vx: 0,
        vy: 0,
        size: 62,
        angle: 0,
        color: '#FFFFFF',
        life: 0.16,
        maxLife: 0.16,
        kind: 'star',
      });
    }

    const sparkCount = this.reducedFlash ? (perfect ? 12 : 6) : perfect ? 22 : 10;
    for (let i = 0; i < sparkCount; i++) {
      const a = this.rng.next() * Math.PI * 2;
      const spd = (perfect ? 320 : 180) + this.rng.next() * 500;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + this.rng.next() * 4.5,
        color: i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? color : '#00F0FF',
        life: 0.24 + this.rng.next() * 0.24,
        maxLife: 0.48,
        kind: 'spark',
        gravity: 680,
      });
    }
  }

  public spawnQuickSlashSparks(bossX: number, bossY: number, strong: boolean): void {
    this.spawnParticle({
      x: bossX - 70 + (this.rng.next() - 0.5) * 80,
      y: bossY + (this.rng.next() - 0.5) * 90,
      vx: 0,
      vy: 0,
      size: strong ? 15 : 8,
      length: strong ? 270 : 145,
      angle: (this.rng.next() - 0.5) * 1.4,
      color: strong ? '#D8FF00' : '#94a3b8',
      life: strong ? 0.2 : 0.13,
      maxLife: strong ? 0.2 : 0.13,
      kind: 'slash',
    });
  }

  public spawnExecutionSlash(bossX: number, bossY: number, cutAngle: number, hits: number): void {
    this.spawnParticle({
      x: bossX + (this.rng.next() - 0.5) * 120,
      y: bossY + (this.rng.next() - 0.5) * 120,
      vx: 0,
      vy: 0,
      size: 16,
      length: 440,
      angle: cutAngle,
      color: hits % 2 === 0 ? '#00F0FF' : '#D8FF00',
      life: 0.24,
      maxLife: 0.24,
      kind: 'slash',
    });
  }

  public update(dt: number, bossX: number, bossY: number, onShardHitBoss: () => void): void {
    // 1. Shards (O(1) swap-remove!)
    let i = 0;
    while (i < this.shards.length) {
      const sh = this.shards[i]!;
      sh.life -= dt;
      if (sh.life <= 0) {
        this.swapRemove(this.shards, i);
        continue;
      }
      if (sh.homingBoss && sh.life < sh.maxLife * 0.72) {
        const dx = bossX - sh.x;
        const dy = bossY - sh.y;
        const dist = Math.hypot(dx, dy) || 1;
        sh.vx += (dx / dist) * 3200 * dt;
        sh.vy += (dy / dist) * 3200 * dt;
        if (dist < 62 && !sh.hitBoss) {
          sh.hitBoss = true;
          onShardHitBoss();
          this.spawnParticle({
            x: sh.x,
            y: sh.y,
            vx: (this.rng.next() - 0.5) * 260,
            vy: (this.rng.next() - 0.5) * 260,
            size: 4,
            color: sh.color,
            life: 0.2,
            maxLife: 0.2,
            kind: 'spark',
          });
          this.swapRemove(this.shards, i);
          continue;
        }
      } else {
        sh.vy += 680 * dt;
      }
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.rot += sh.vrot * dt;
      i++;
    }

    // 2. Particles (O(1) swap-remove)
    i = 0;
    while (i < this.particles.length) {
      const pt = this.particles[i]!;
      pt.life -= dt;
      if (pt.life <= 0) {
        this.swapRemove(this.particles, i);
        continue;
      }
      if (pt.gravity) pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      i++;
    }

    // 3. Callouts (preserve order via fast in-place compaction — tiny array <= 28)
    let write = 0;
    for (let r = 0; r < this.callouts.length; r++) {
      const c = this.callouts[r]!;
      c.life -= dt;
      if (c.life > 0) {
        c.y += c.vy * dt;
        c.vy *= Math.pow(0.94, dt * 60);
        this.callouts[write++] = c;
      }
    }
    this.callouts.length = write;

    // 4. Afterimages (O(1) swap-remove)
    i = 0;
    while (i < this.afterimages.length) {
      const img = this.afterimages[i]!;
      img.alpha -= dt * 3.4;
      if (img.alpha <= 0) {
        this.swapRemove(this.afterimages, i);
        continue;
      }
      i++;
    }
  }

  private swapRemove<T>(arr: T[], idx: number): void {
    const last = arr.length - 1;
    if (idx !== last) {
      arr[idx] = arr[last]!;
    }
    arr.pop();
  }
}
