import { describe, expect, it } from 'vitest';
import { FIXED_DT, SlopParryEngine } from '../engine';
import { SeededRng } from '../rng';
import { VfxSystem } from '../systems/VfxSystem';

function stepSeconds(engine: SlopParryEngine, seconds: number): void {
  const steps = Math.round(seconds / FIXED_DT);
  for (let i = 0; i < steps; i++) {
    engine.stepFixed(FIXED_DT);
  }
}

describe('SlopParryEngine 120Hz determinism & P1 state machine invariants', () => {
  it('produces bit-identical outcomes for identical seed and inputs', () => {
    const runWithSeed = (seed: number) => {
      const eng = new SlopParryEngine({
        bossId: 'dafeiyu',
        difficulty: 'standard',
        seed,
        headless: true,
        skipIntro: true,
      });

      for (let frame = 0; frame < 120 * 14; frame++) {
        const attacks = eng.getActiveAttacks();
        const now = eng.getSimTime();
        for (const a of attacks) {
          if (!a.resolved && Math.abs(a.impactTime - now) <= 0.015) {
            if (a.kind === 'parry') eng.injectAction('parry');
            else eng.injectAction('dodge');
          }
        }
        if (eng.getState() === 'stunned') eng.injectAction('execute');
        eng.stepFixed(FIXED_DT);
      }

      return {
        bossHp: eng.getBossHp(),
        bossDaze: eng.getBossDaze(),
        playerHp: eng.getPlayerHp(),
        posture: eng.getPlayerPosture(),
        perfects: eng.getScoreSystem().perfectParries,
        combo: eng.getScoreSystem().maxCombo,
      };
    };

    const a = runWithSeed(9001);
    const b = runWithSeed(9001);
    expect(a).toEqual(b);
    expect(a.perfects).toBeGreaterThan(0);
  });

  it('decays Boss Daze over time when idle, and Close stance suppresses Boss Daze recovery', () => {
    const buildWithDaze = (stance: 'close' | 'far') => {
      const eng = new SlopParryEngine({
        bossId: 'dafeiyu',
        difficulty: 'standard',
        seed: 77,
        headless: true,
        skipIntro: true,
      });
      eng.setStance(stance);
      // Step until first yellow attack arrives and Perfect Parry it!
      let parried = false;
      for (let i = 0; i < 120 * 6; i++) {
        const atk = eng.getActiveAttacks().find((a) => !a.resolved && a.kind === 'parry');
        if (atk && Math.abs(atk.impactTime - eng.getSimTime()) <= 0.015) {
          eng.injectAction('parry');
          parried = true;
          break;
        }
        eng.stepFixed(FIXED_DT);
      }
      expect(parried).toBe(true);
      const peakDaze = eng.getBossDaze();
      expect(peakDaze).toBeGreaterThan(0);

      // Pause/wait 4.5s without attacking to observe Boss Daze decay
      // Wait only while no new parry occurs
      let minDazeAfterDelay = peakDaze;
      for (let i = 0; i < 120 * 4.5; i++) {
        eng.stepFixed(FIXED_DT);
        if (eng.getBossDaze() < minDazeAfterDelay) {
          minDazeAfterDelay = eng.getBossDaze();
        }
      }
      return { peakDaze, dropped: peakDaze - minDazeAfterDelay };
    };

    const farResult = buildWithDaze('far');
    const closeResult = buildWithDaze('close');
    expect(farResult.dropped).toBeGreaterThan(2);
    expect(closeResult.dropped).toBeLessThan(farResult.dropped);
  });

  it('triggers Player Posture Break on repeated whiffs and locks out actions during stagger', () => {
    const eng = new SlopParryEngine({
      bossId: 'fangyulong',
      difficulty: 'standard',
      seed: 123,
      headless: true,
      skipIntro: true,
    });

    // Deliberately spam empty whiffs rapidly
    for (let i = 0; i < 6; i++) {
      eng.injectAction('parry');
      stepSeconds(eng, 0.34);
    }

    expect(eng.getScoreSystem().postureBreaks).toBeGreaterThanOrEqual(1);
    expect(eng.getScoreSystem().whiffs).toBeGreaterThanOrEqual(4);
  });

  it('deals glance damage when Quick Slashing armored Boss vs full punish damage in recovery window', () => {
    const eng = new SlopParryEngine({
      bossId: 'dafeiyu',
      difficulty: 'standard',
      seed: 55,
      headless: true,
      skipIntro: true,
    });

    const initialHp = eng.getBossHp();
    // Slash immediately while Boss is NOT in recovery window -> small glance damage, 0 daze!
    eng.injectAction('slash');
    const glanceDmg = initialHp - eng.getBossHp();
    expect(glanceDmg).toBeLessThanOrEqual(8);
    expect(eng.getBossDaze()).toBe(0);

    // Now wait until first parryable attack arrives, perfect parry it so recovery opens!
    for (let i = 0; i < 120 * 8; i++) {
      const atk = eng.getActiveAttacks().find((a) => !a.resolved);
      if (atk && Math.abs(atk.impactTime - eng.getSimTime()) <= 0.015) {
        eng.injectAction(atk.kind === 'parry' ? 'parry' : 'dodge');
      }
      if (eng.getBossRecoveryTimer() > 0.5 && eng.getActiveAttacks().every((a) => a.resolved)) {
        break;
      }
      eng.stepFixed(FIXED_DT);
    }

    expect(eng.getBossRecoveryTimer()).toBeGreaterThan(0);
    stepSeconds(eng, 0.4); // ensure slash cooldown ready
    const prePunishHp = eng.getBossHp();
    eng.setStance('close');
    stepSeconds(eng, 0.2);
    eng.injectAction('slash');
    const punishDmg = prePunishHp - eng.getBossHp();
    expect(punishDmg).toBeGreaterThanOrEqual(24);
  });

  it('enforces hard VFX pool capacity caps under stress without splicing', () => {
    const vfx = new VfxSystem(new SeededRng(42));
    for (let i = 0; i < 600; i++) {
      vfx.spawnParryExplosion(300, 400, '#D8FF00', true, i % 2 === 0, true);
      vfx.spawnShatteredWords('打通底层逻辑赋能闭环矩阵', 300, 400, '#D8FF00', '#000');
      vfx.spawnCallout('TEST', undefined, 300, 400, '#fff', '#000', 1);
    }
    expect(vfx.particles.length).toBeLessThanOrEqual(260);
    expect(vfx.shards.length).toBeLessThanOrEqual(120);
    expect(vfx.callouts.length).toBeLessThanOrEqual(28);
  });

  it('completes all 4 interactive Tutorial Dojo stages cleanly', () => {
    let resultVictory = false;
    const eng = new SlopParryEngine({
      bossId: 'dafeiyu',
      difficulty: 'standard',
      mode: 'tutorial',
      seed: 10,
      headless: true,
      onBattleEnd: (res) => {
        resultVictory = res.victory;
      },
    });

    for (let step = 0; step < 120 * 40 && !resultVictory; step++) {
      const state = eng.getState();
      const now = eng.getSimTime();

      if (state === 'stunned') {
        eng.injectAction('execute');
      } else if (state === 'executing') {
        if (step % 15 === 0) eng.injectAction('parry');
      } else {
        const live = eng.getActiveAttacks().find((a) => !a.resolved);
        if (live && Math.abs(live.impactTime - now) <= 0.015) {
          eng.injectAction(live.kind === 'parry' ? 'parry' : 'dodge');
        } else if (eng.getBossRecoveryTimer() > 0.5) {
          if (eng.getPlayerStance() !== 'close') eng.injectAction('stance_close');
          else if (step % 50 === 0) eng.injectAction('slash');
        }
      }
      eng.stepFixed(FIXED_DT);
    }

    expect(resultVictory).toBe(true);
  });
});
