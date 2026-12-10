import type { ActiveSlopAttack, Difficulty, PlayerStance } from '../types';

export interface DifficultyConfig {
  /** Half-width of Perfect Parry window in ms (total window = 2 * perfectHalfMs) */
  perfectHalfMs: number;
  /** Earliest Guard window before impact in ms */
  guardEarlyMs: number;
  /** Latest Guard window after impact in ms */
  guardLateMs: number;
  /** Extreme Evasion window before impact in ms */
  extremeDodgeBeforeMs: number;
  /** Extreme Evasion tolerance after impact in ms */
  extremeDodgeAfterMs: number;
  /** Attack speed multiplier */
  speedMult: number;
  /** Boss HP multiplier */
  hpMult: number;
  /** Incoming damage multiplier */
  dmgMult: number;
  /** Final score multiplier */
  scoreMult: number;
  /** Player max HP */
  playerMaxHp: number;
  /** Unlocks Overclock-exclusive Boss patterns & mixup branches */
  unlockHardPatterns: boolean;
}

export const DIFFICULTY_TUNING: Record<Difficulty, DifficultyConfig> = {
  chill: {
    perfectHalfMs: 105, // 210ms total
    guardEarlyMs: 215,
    guardLateMs: 145,
    extremeDodgeBeforeMs: 155,
    extremeDodgeAfterMs: 55,
    speedMult: 0.86,
    hpMult: 0.85,
    dmgMult: 0.65,
    scoreMult: 0.9,
    playerMaxHp: 120,
    unlockHardPatterns: false,
  },
  standard: {
    perfectHalfMs: 76, // ~152ms total (tight, rewarding Sekiro/ZZZ sweet spot)
    guardEarlyMs: 175, // ~300ms total guard span [-125, +175]
    guardLateMs: 125,
    extremeDodgeBeforeMs: 125, // ~125ms pre-impact extreme evasion
    extremeDodgeAfterMs: 42,
    speedMult: 1.0,
    hpMult: 1.0,
    dmgMult: 1.0,
    scoreMult: 1.0,
    playerMaxHp: 100,
    unlockHardPatterns: false,
  },
  overclock: {
    perfectHalfMs: 64, // ~128ms total
    guardEarlyMs: 148,
    guardLateMs: 102,
    extremeDodgeBeforeMs: 105,
    extremeDodgeAfterMs: 36,
    speedMult: 1.15,
    hpMult: 1.22,
    dmgMult: 1.35,
    scoreMult: 1.35,
    playerMaxHp: 100,
    unlockHardPatterns: true,
  },
  one_hit: {
    perfectHalfMs: 64,
    guardEarlyMs: 142,
    guardLateMs: 96,
    extremeDodgeBeforeMs: 105,
    extremeDodgeAfterMs: 36,
    speedMult: 1.15,
    hpMult: 1.12,
    dmgMult: 99, // Instant death on any clean hit
    scoreMult: 1.65,
    playerMaxHp: 1,
    unlockHardPatterns: true,
  },
};

export interface StanceModifiers {
  /** Multiplier to travel time (Close = shorter reaction time, Far = longer runway) */
  travelTimeMult: number;
  /** Counter & parry HP damage multiplier */
  parryDmgMult: number;
  /** Boss Daze gain multiplier */
  dazeMult: number;
  /** Quick slash damage multiplier */
  slashDmgMult: number;
  /** Decibel & Style gain multiplier */
  styleMult: number;
  /** Player Posture passive recovery multiplier */
  postureRegenMult: number;
  /** Boss Daze decay speed multiplier (Close suppresses Boss Daze recovery!) */
  bossDazeDecayMult: number;
}

export const STANCE_MODIFIERS: Record<PlayerStance, StanceModifiers> = {
  close: {
    travelTimeMult: 0.9,
    parryDmgMult: 1.22,
    dazeMult: 1.18,
    slashDmgMult: 1.28,
    styleMult: 1.25,
    postureRegenMult: 0.78,
    bossDazeDecayMult: 0.25,
  },
  far: {
    travelTimeMult: 1.1,
    parryDmgMult: 0.84,
    dazeMult: 0.85,
    slashDmgMult: 0.75,
    styleMult: 0.86,
    postureRegenMult: 1.85,
    bossDazeDecayMult: 1.35,
  },
};

export type ParryResolution =
  | { outcome: 'perfect'; attack: ActiveSlopAttack; errorMs: number }
  | { outcome: 'guard'; attack: ActiveSlopAttack; errorMs: number }
  | { outcome: 'red_warning'; attack: ActiveSlopAttack; errorMs: number }
  | { outcome: 'whiff' };

export type DodgeResolution =
  | { outcome: 'extreme'; attack: ActiveSlopAttack; errorMs: number }
  | { outcome: 'normal' };

export const ON_BEAT_TOLERANCE_MS = 82;

/**
 * Pure millisecond-based combat timing resolver.
 * Completely independent of frame rate (60Hz / 120Hz / 144Hz) and attack travel speed!
 */
export class CombatResolver {
  public static resolveParry(
    attacks: readonly ActiveSlopAttack[],
    inputSimTime: number,
    opts: {
      difficulty: Difficulty;
      spamScale: number;
      windowAssistMs: number;
    },
  ): ParryResolution {
    const tune = DIFFICULTY_TUNING[opts.difficulty];
    const assistHalf = opts.windowAssistMs * 0.5;
    // Sekiro anti-spam shrinks the perfect window when player mashes blindly
    const perfectHalfMs = Math.max(26, (tune.perfectHalfMs + assistHalf) * opts.spamScale);
    const guardEarlyMs = (tune.guardEarlyMs + opts.windowAssistMs) * Math.max(0.62, opts.spamScale);
    const guardLateMs = (tune.guardLateMs + assistHalf) * Math.max(0.68, opts.spamScale);

    // 1. Find closest unresolved PARRY attack within guard/perfect span
    let bestParry: ActiveSlopAttack | null = null;
    let bestParryAbs = Infinity;
    let bestParryDelta = 0;

    for (const a of attacks) {
      if (a.resolved || a.kind !== 'parry') continue;
      // deltaMs > 0 means input is BEFORE ideal impact; < 0 means AFTER ideal impact
      const deltaMs = (a.impactTime - inputSimTime) * 1000;
      if (deltaMs <= guardEarlyMs && deltaMs >= -guardLateMs) {
        const abs = Math.abs(deltaMs);
        if (abs < bestParryAbs) {
          bestParryAbs = abs;
          bestParryDelta = deltaMs;
          bestParry = a;
        }
      }
    }

    if (bestParry) {
      if (bestParryAbs <= perfectHalfMs) {
        return { outcome: 'perfect', attack: bestParry, errorMs: bestParryDelta };
      }
      return { outcome: 'guard', attack: bestParry, errorMs: bestParryDelta };
    }

    // 2. Check if player tried to parry an unparryable RED attack!
    let bestRed: ActiveSlopAttack | null = null;
    let bestRedAbs = Infinity;
    let bestRedDelta = 0;
    for (const a of attacks) {
      if (a.resolved || a.kind !== 'dodge') continue;
      const deltaMs = (a.impactTime - inputSimTime) * 1000;
      if (deltaMs <= 280 && deltaMs >= -110) {
        const abs = Math.abs(deltaMs);
        if (abs < bestRedAbs) {
          bestRedAbs = abs;
          bestRedDelta = deltaMs;
          bestRed = a;
        }
      }
    }
    if (bestRed) {
      return { outcome: 'red_warning', attack: bestRed, errorMs: bestRedDelta };
    }

    return { outcome: 'whiff' };
  }

  /**
   * Resolves Dodge:
   * - Only grants Extreme Evasion (slow-mo + counter-slash + Boss damage) if pressed
   *   inside the crisp pre-impact timing window!
   * - Otherwise returns 'normal' (brief i-frame survival only, ZERO offensive reward).
   */
  public static resolveDodge(
    attacks: readonly ActiveSlopAttack[],
    inputSimTime: number,
    opts: {
      difficulty: Difficulty;
      windowAssistMs: number;
    },
  ): DodgeResolution {
    const tune = DIFFICULTY_TUNING[opts.difficulty];
    const beforeMs = tune.extremeDodgeBeforeMs + opts.windowAssistMs * 0.65;
    const afterMs = tune.extremeDodgeAfterMs + opts.windowAssistMs * 0.35;

    const findBest = (kind: 'dodge' | 'parry'): { atk: ActiveSlopAttack; delta: number } | null => {
      let best: ActiveSlopAttack | null = null;
      let bestAbs = Infinity;
      let bestDelta = 0;
      for (const a of attacks) {
        if (a.resolved || a.kind !== kind) continue;
        const deltaMs = (a.impactTime - inputSimTime) * 1000;
        if (deltaMs <= beforeMs && deltaMs >= -afterMs) {
          const abs = Math.abs(deltaMs);
          if (abs < bestAbs) {
            bestAbs = abs;
            bestDelta = deltaMs;
            best = a;
          }
        }
      }
      return best ? { atk: best, delta: bestDelta } : null;
    };

    // Prioritize Red-Flash dodge attacks, then Yellow parryable attacks
    const target = findBest('dodge') ?? findBest('parry');
    if (target) {
      return { outcome: 'extreme', attack: target.atk, errorMs: target.delta };
    }
    return { outcome: 'normal' };
  }

  /**
   * Computes milliseconds until miss cutoff after impactTime.
   * Attack hits player once `simTime >= impactTime + missGraceSec`.
   */
  public static getMissGraceSec(difficulty: Difficulty, windowAssistMs: number): number {
    const tune = DIFFICULTY_TUNING[difficulty];
    return (tune.guardLateMs + windowAssistMs * 0.4) / 1000;
  }

  /** Hi-Fi Rush style beat alignment check */
  public static isOnBeat(beatProximityMs: number): boolean {
    return Math.abs(beatProximityMs) <= ON_BEAT_TOLERANCE_MS;
  }
}
