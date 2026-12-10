import { describe, expect, it } from 'vitest';
import { ALL_BOSS_ORDER, BOSS_ORDER } from '../bosses';
import { FIXED_DT, SlopParryEngine } from '../engine';
import type { BattleResult, BossId } from '../types';

type BotStrategy = 'spam_dodge' | 'spam_slash' | 'spam_parry' | 'skilled_read';

function simulateBotFight(opts: {
  bossId: BossId;
  strategy: BotStrategy;
  seed: number;
  spamIntervalSec?: number;
  maxFightSec?: number;
}): { victory: boolean; timedOut: boolean; bossHpRatio: number; result: BattleResult | null } {
  const eng = new SlopParryEngine({
    bossId: opts.bossId,
    difficulty: 'standard',
    seed: opts.seed,
    headless: true,
    skipIntro: true,
  });

  const maxSteps = Math.round((opts.maxFightSec ?? 180) / FIXED_DT);
  const spamIntervalSteps = Math.max(1, Math.round((opts.spamIntervalSec ?? 0.22) / FIXED_DT));

  for (let step = 0; step < maxSteps; step++) {
    const state = eng.getState();
    if (state === 'victory' || state === 'defeat') break;

    if (opts.strategy === 'spam_dodge') {
      // Mash dodge nonstop, never parry, never slash
      if (step % 18 === 0) eng.injectAction('dodge');
    } else if (opts.strategy === 'spam_slash') {
      // Mash Quick Slash (F) nonstop
      if (step % 15 === 0) eng.injectAction('slash');
    } else if (opts.strategy === 'spam_parry') {
      // Blindly press parry on a fixed cadence without reading Boss telegraphs or red attacks!
      if (step % spamIntervalSteps === 0) {
        eng.injectAction('parry');
      }
    } else if (opts.strategy === 'skilled_read') {
      // Competent human-level reader: parries yellow near impact, dodges red near impact,
      // shifts Close to punish during Boss recovery windows, executes on stun!
      if (state === 'stunned') {
        eng.injectAction('execute');
      } else if (state === 'executing') {
        if (step % 16 === 0) eng.injectAction('parry');
      } else {
        const now = eng.getSimTime();
        const attacks = eng.getActiveAttacks();
        let acted = false;
        for (const a of attacks) {
          if (a.resolved) continue;
          const ttiMs = (a.impactTime - now) * 1000;
          if (a.kind === 'parry' && Math.abs(ttiMs) <= 22) {
            eng.injectAction('parry');
            acted = true;
            break;
          }
          if (a.kind === 'dodge' && ttiMs >= 10 && ttiMs <= 55) {
            eng.injectAction('dodge');
            acted = true;
            break;
          }
        }
        if (!acted && state === 'fighting') {
          if (eng.getBossRecoveryTimer() > 0.45 && attacks.every((a) => a.resolved)) {
            if (eng.getPlayerStance() !== 'close') {
              eng.injectAction('stance_close');
            } else if (step % 52 === 0) {
              eng.injectAction('slash');
            }
          } else if (eng.getPlayerPosture() > 60 && eng.getPlayerStance() !== 'far') {
            eng.injectAction('stance_far');
          }
        }
      }
    }

    eng.stepFixed(FIXED_DT);
  }

  const res = eng.getResult();
  return {
    victory: Boolean(res?.victory),
    timedOut: res === null,
    bossHpRatio: eng.getBossHp() / eng.getBossMaxHp(),
    result: res,
  };
}

describe('Adversarial Anti-Cheese Bot CI Gate (P0/P1 Balance Proof)', () => {
  it('SpamDodgeBot CANNOT clear any boss (0% win rate)', () => {
    for (const bossId of BOSS_ORDER) {
      const outcome = simulateBotFight({ bossId, strategy: 'spam_dodge', seed: 1001 });
      expect(outcome.victory).toBe(false);
    }
  });

  it('SpamQuickSlashBot (only pressing F) CANNOT clear any boss (0% win rate)', () => {
    for (const bossId of BOSS_ORDER) {
      const outcome = simulateBotFight({ bossId, strategy: 'spam_slash', seed: 2002 });
      expect(outcome.victory).toBe(false);
    }
  });

  it('BlindSpamParryBot has < 5% win rate across 24 seeded runs & multiple spam cadences', () => {
    const cadences = [0.16, 0.24, 0.34];
    let wins = 0;
    let total = 0;

    for (const bossId of BOSS_ORDER) {
      for (const cadence of cadences) {
        for (let trial = 0; trial < 2; trial++) {
          total++;
          const outcome = simulateBotFight({
            bossId,
            strategy: 'spam_parry',
            seed: 3000 + total * 37,
            spamIntervalSec: cadence,
          });
          if (outcome.victory) wins++;
        }
      }
    }

    const winRate = wins / total;
    expect(winRate).toBeLessThan(0.05);
  });

  it('SkilledReadBot reliably defeats ALL 5 bosses including CH-05 Omni-Slop with high mastery!', () => {
    for (const bossId of ALL_BOSS_ORDER) {
      const outcome = simulateBotFight({
        bossId,
        strategy: 'skilled_read',
        seed: 7777,
        maxFightSec: 210,
      });
      expect(outcome.victory).toBe(true);
      expect(outcome.result).not.toBeNull();
      const res = outcome.result!;
      expect(res.perfectParries + res.extremeEvasions).toBeGreaterThanOrEqual(9);
      expect(res.damageTaken).toBeLessThanOrEqual(10); // Token drain tick during Thunder Think ult is okay
      expect(['A', 'S', 'S+']).toContain(res.rank);
    }
  });
});
