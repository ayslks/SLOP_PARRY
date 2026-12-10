import type { SeededRng } from '../rng';
import type { AttackPattern, BossConfig, Difficulty, PatternBranch, PlayerStance, SlopBeat } from '../types';
import { DIFFICULTY_TUNING } from './CombatResolver';

export interface ScheduledBeat {
  triggerAt: number;
  beat: SlopBeat;
  patternId: string;
}

export interface PatternDispatchResult {
  pattern: AttackPattern;
  branch?: PatternBranch;
  beats: ScheduledBeat[];
  cooldownAfter: number;
  recoveryWindow: number;
  voiceBanner?: string;
}

export const BEAT_DELAY_SCALE = 1.38;
export const PATTERN_COOLDOWN_SCALE = 1.42;

/**
 * Controls Boss AI pattern scheduling, branching follow-ups (派生分支),
 * difficulty-gated patterns, phrase cycling, and custom slop text injection.
 */
export class BossDirector {
  private boss: BossConfig;
  private difficulty: Difficulty;
  private rng: SeededRng;
  private lastPatternId = '';
  private recentPatternIds: string[] = [];
  private poolCursor = new Map<string, number>();
  private customPhrases: string[] = [];
  private customCursor = 0;

  public constructor(
    boss: BossConfig,
    difficulty: Difficulty,
    rng: SeededRng,
    customPhrases: string[] = [],
  ) {
    this.boss = boss;
    this.difficulty = difficulty;
    this.rng = rng;
    this.customPhrases = customPhrases;
  }

  public pickPhrase(beat: SlopBeat): string {
    if (this.customPhrases.length > 0) {
      const phrase = this.customPhrases[this.customCursor % this.customPhrases.length]!;
      this.customCursor++;
      return phrase;
    }
    if (!beat.textPool || beat.textPool.length === 0) return beat.text;
    const key = beat.text;
    const prevIdx = this.poolCursor.get(key) ?? -1;
    const nextIdx = (prevIdx + 1) % beat.textPool.length;
    this.poolCursor.set(key, nextIdx);
    return beat.textPool[nextIdx]!;
  }

  public scheduleNextPattern(opts: {
    simTime: number;
    bossPhase: 1 | 2;
    playerStance: PlayerStance;
  }): PatternDispatchResult {
    const tune = DIFFICULTY_TUNING[this.difficulty];
    const phaseTempo = opts.bossPhase === 2 ? 0.92 : 1;

    const eligible = this.boss.patterns.filter((p) => {
      if (p.minPhase > opts.bossPhase) return false;
      if (p.minDifficulty && (p.minDifficulty === 'overclock' || p.minDifficulty === 'one_hit')) {
        return tune.unlockHardPatterns;
      }
      return true;
    });

    // Avoid immediate repeat and softly avoid last 2 patterns when pool is rich
    let pool = eligible.filter((p) => !this.recentPatternIds.includes(p.id));
    if (pool.length === 0) {
      pool = eligible.length > 1 ? eligible.filter((p) => p.id !== this.lastPatternId) : eligible;
    }

    const totalWeight = pool.reduce((acc, p) => acc + p.weight, 0);
    let r = this.rng.next() * totalWeight;
    let chosen: AttackPattern = pool[0]!;
    for (const p of pool) {
      r -= p.weight;
      if (r <= 0) {
        chosen = p;
        break;
      }
    }

    this.lastPatternId = chosen.id;
    this.recentPatternIds.push(chosen.id);
    if (this.recentPatternIds.length > 2) this.recentPatternIds.shift();

    // Select optional branching follow-up (派生分支)
    let chosenBranch: PatternBranch | undefined;
    if (chosen.branches && chosen.branches.length > 0) {
      const validBranches = chosen.branches.filter((b) => {
        if (!b.condition || b.condition === 'any') return true;
        if (b.condition === 'phase2') return opts.bossPhase === 2;
        if (b.condition === 'close') return opts.playerStance === 'close';
        if (b.condition === 'overclock') return tune.unlockHardPatterns;
        return true;
      });
      if (validBranches.length > 0) {
        const bw = validBranches.reduce((acc, b) => acc + b.weight, 0);
        let br = this.rng.next() * bw;
        chosenBranch = validBranches[0];
        for (const b of validBranches) {
          br -= b.weight;
          if (br <= 0) {
            chosenBranch = b;
            break;
          }
        }
      }
    }

    const combinedBeats = chosenBranch ? [...chosen.beats, ...chosenBranch.beats] : chosen.beats;
    const scheduled: ScheduledBeat[] = [];
    let cursor = opts.simTime;
    for (const beat of combinedBeats) {
      cursor += (beat.delay * BEAT_DELAY_SCALE * phaseTempo) / tune.speedMult;
      scheduled.push({ triggerAt: cursor, beat, patternId: chosen.id });
    }

    const cooldownAfter = (chosen.cooldownAfter * PATTERN_COOLDOWN_SCALE * phaseTempo) / tune.speedMult;
    const recoveryWindow = chosen.recoveryWindow ?? Math.min(1.85, Math.max(1.15, cooldownAfter * 0.92));

    return {
      pattern: chosen,
      branch: chosenBranch,
      beats: scheduled,
      cooldownAfter,
      recoveryWindow,
      voiceBanner: chosenBranch?.voiceBanner ?? chosen.voiceBanner,
    };
  }
}
