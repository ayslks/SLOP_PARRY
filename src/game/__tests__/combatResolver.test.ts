import { describe, expect, it } from 'vitest';
import { BOSS_ORDER, BOSSES } from '../bosses';
import { CombatResolver } from '../systems/CombatResolver';
import { InputBuffer } from '../systems/InputBuffer';
import type { ActiveSlopAttack } from '../types';

function makeAttack(overrides: Partial<ActiveSlopAttack> = {}): ActiveSlopAttack {
  return {
    uid: 1,
    kind: 'parry',
    shape: 'blade',
    telegraphType: 'overhead',
    text: '打通底层逻辑',
    damage: 15,
    dazeOnParry: 18,
    lane: 0,
    isFeint: false,
    spawnTime: 0,
    impactTime: 1.0,
    travelTime: 1.0,
    progress: 1.0,
    resolved: false,
    flashTriggered: true,
    startX: 900,
    startY: 400,
    targetX: 300,
    targetY: 440,
    x: 300,
    y: 440,
    angle: 0,
    ...overrides,
  };
}

describe('CombatResolver millisecond timing windows', () => {
  it('awards Perfect Parry strictly within ±76ms on Standard and Guard outside up to early/late cutoff', () => {
    const atk = makeAttack({ impactTime: 2.0 });

    // 45ms early -> Perfect
    const perfEarly = CombatResolver.resolveParry([atk], 1.955, {
      difficulty: 'standard',
      spamScale: 1,
      windowAssistMs: 0,
    });
    expect(perfEarly.outcome).toBe('perfect');

    // 60ms late -> Perfect
    const perfLate = CombatResolver.resolveParry([atk], 2.06, {
      difficulty: 'standard',
      spamScale: 1,
      windowAssistMs: 0,
    });
    expect(perfLate.outcome).toBe('perfect');

    // 140ms early -> Guard (NOT Perfect!)
    const guardEarly = CombatResolver.resolveParry([atk], 1.86, {
      difficulty: 'standard',
      spamScale: 1,
      windowAssistMs: 0,
    });
    expect(guardEarly.outcome).toBe('guard');

    // 250ms early -> Whiff!
    const whiff = CombatResolver.resolveParry([atk], 1.75, {
      difficulty: 'standard',
      spamScale: 1,
      windowAssistMs: 0,
    });
    expect(whiff.outcome).toBe('whiff');
  });

  it('shrinks Perfect Parry window under Sekiro anti-spam decay and resets on clean hit', () => {
    const buf = new InputBuffer();
    expect(buf.getParrySpamScale(1.0)).toBe(1.0);

    buf.recordParrySpam(1.0);
    expect(buf.getParrySpamScale(1.1)).toBeCloseTo(0.72, 2);

    buf.recordParrySpam(1.2);
    expect(buf.getParrySpamScale(1.25)).toBeCloseTo(0.5, 2);

    buf.recordParrySpam(1.35);
    const heavilyShrunk = buf.getParrySpamScale(1.4);
    expect(heavilyShrunk).toBeCloseTo(0.34, 2);

    // An input 55ms early would be Perfect at 1.0 scale, but downgrades to Guard when spamming!
    const atk = makeAttack({ impactTime: 2.0 });
    const downgraded = CombatResolver.resolveParry([atk], 1.945, {
      difficulty: 'standard',
      spamScale: heavilyShrunk,
      windowAssistMs: 0,
    });
    expect(downgraded.outcome).toBe('guard');

    buf.resetParrySpam();
    expect(buf.getParrySpamScale(1.45)).toBe(1.0);
  });

  it('distinguishes Extreme Evasion (<=125ms pre-impact) from Normal Dodge (too early -> no reward)', () => {
    const redAtk = makeAttack({ kind: 'dodge', shape: 'beam', impactTime: 3.0 });

    const extreme = CombatResolver.resolveDodge([redAtk], 2.91, {
      difficulty: 'standard',
      windowAssistMs: 0,
    });
    expect(extreme.outcome).toBe('extreme');

    const tooEarly = CombatResolver.resolveDodge([redAtk], 2.72, {
      difficulty: 'standard',
      windowAssistMs: 0,
    });
    expect(tooEarly.outcome).toBe('normal');
  });

  it('applies user latency calibration offset and hardware backtrack in InputBuffer', () => {
    const buf = new InputBuffer();
    buf.setInputOffsetMs(40); // +40ms latency compensation
    const entry = buf.push('parry', 5.0, 0.012); // pressed 12ms before frame tick
    // Expected compensated time: 5.0 - 0.012 - 0.040 = 4.948s
    expect(entry.inputSimTime).toBeCloseTo(4.948, 3);
  });

  it('verifies Hi-Fi Rush On-Beat proximity tolerance', () => {
    expect(CombatResolver.isOnBeat(0)).toBe(true);
    expect(CombatResolver.isOnBeat(-75)).toBe(true);
    expect(CombatResolver.isOnBeat(80)).toBe(true);
    expect(CombatResolver.isOnBeat(130)).toBe(false);
  });

  it('ensures every main boss has >= 10 moves, >= 3 branching patterns, and Overclock exclusives', () => {
    for (const id of BOSS_ORDER) {
      const boss = BOSSES[id];
      expect(boss.patterns.length).toBeGreaterThanOrEqual(10);
      const branchingCount = boss.patterns.filter((p) => p.branches && p.branches.length > 0).length;
      expect(branchingCount).toBeGreaterThanOrEqual(3);
      const overclockExclusive = boss.patterns.some((p) => p.minDifficulty === 'overclock');
      expect(overclockExclusive).toBe(true);
    }
  });
});
