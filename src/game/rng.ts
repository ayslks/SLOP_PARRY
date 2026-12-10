/**
 * Deterministic PRNG (Mulberry32) so every run, VFX burst, AI pattern branch,
 * and automated bot simulation is 100% reproducible from a single numeric seed.
 */
export class SeededRng {
  private state: number;
  public readonly initialSeed: number;

  public constructor(seed: number) {
    const normalized = (Math.floor(seed) >>> 0) || 0x9e3779b9;
    this.initialSeed = normalized;
    this.state = normalized;
  }

  /** Returns a float in [0, 1) */
  public next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns a float in [min, max) */
  public range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** Returns an integer in [min, max] inclusive */
  public int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  /** Picks one element uniformly from a non-empty array */
  public pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)]!;
  }

  /** Creates an independent child RNG stream (e.g. separating VFX randomness from Combat AI randomness) */
  public fork(salt: number): SeededRng {
    return new SeededRng((this.initialSeed ^ Math.imul(salt, 0x85ebca6b)) >>> 0);
  }
}
