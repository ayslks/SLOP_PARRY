import { describe, expect, it } from 'vitest';
import {
  createEmptyProgress,
  evaluateBattleAchievements,
  migrateV1ToV2,
  parseCustomSlopPhrases,
  sanitizeSettings,
} from '../storage';
import type { BattleResult } from '../types';

describe('Save migration, settings sanitization, and Custom Slop parser', () => {
  it('migrates legacy v1 save cleanly into v2 without losing records', () => {
    const v2 = migrateV1ToV2({
      bestRanks: { dafeiyu: 'S', fangyulong: 'A', jiqimao: 'S+', xianliuke: 'S' },
      bestTimes: { dafeiyu: 41.2 },
      totalSlopCrushed: 312,
      bossRushBestRank: 'S',
    });

    expect(v2.version).toBe(2);
    expect(v2.bestRanks.dafeiyu).toBe('S');
    expect(v2.bestTimes.dafeiyu).toBe(41.2);
    expect(v2.totalSlopCrushed).toBe(312);
    expect(v2.bossRushBestRank).toBe('S');
    expect(v2.achievements).toContain('first_blood');
    expect(v2.achievements).toContain('four_kings_cleared');
    expect(v2.settings.difficulty).toBe('standard');
  });

  it('clamps out-of-range settings safely', () => {
    const s = sanitizeSettings({
      masterVolume: 5,
      inputOffsetMs: 999,
      windowAssistMs: -30,
      textScale: 4,
    });
    expect(s.masterVolume).toBe(1);
    expect(s.inputOffsetMs).toBe(150);
    expect(s.windowAssistMs).toBe(0);
    expect(s.textScale).toBe(1.35);
  });

  it('splits pasted AI slop paragraphs into crisp readable combat phrases', () => {
    const raw = `
      1. 首先，我们要打通底层逻辑，找准核心抓手！
      2. 在当今快节奏的数字化世界中，这不仅仅是一次更新——而是一次跨越式的范式转移，甚至扮演着极其重要的角色。
      - 希望以上建议能对你有所帮助！
    `;
    const phrases = parseCustomSlopPhrases(raw);
    expect(phrases.length).toBeGreaterThanOrEqual(4);
    for (const p of phrases) {
      expect(p.length).toBeGreaterThanOrEqual(3);
      expect(p.length).toBeLessThanOrEqual(28);
    }
  });

  it('unlocks mastery achievements accurately from BattleResult', () => {
    const cur = createEmptyProgress();
    const res: BattleResult = {
      victory: true,
      bossId: 'omnislop',
      bossName: '缝合总座',
      difficulty: 'one_hit',
      mode: 'single',
      rank: 'S+',
      score: 4800,
      clearTimeSec: 39.4,
      perfectParries: 14,
      onBeatParries: 6,
      guards: 0,
      whiffs: 0,
      extremeEvasions: 4,
      normalDodges: 0,
      postureBreaks: 0,
      closeStanceParries: 8,
      damageTaken: 0,
      maxCombo: 22,
      slopCrushed: 18,
      crushedSamples: [],
      medals: [],
      newlyUnlockedAchievements: [],
      seed: 100,
      isBossRush: false,
    };

    const unlocked = evaluateBattleAchievements(cur, res);
    expect(unlocked).toContain('first_blood');
    expect(unlocked).toContain('no_damage_clear');
    expect(unlocked).toContain('all_perfect_parry');
    expect(unlocked).toContain('speedrun_demon');
    expect(unlocked).toContain('on_beat_virtuoso');
    expect(unlocked).toContain('close_quarters_brawler');
    expect(unlocked).toContain('iron_posture');
    expect(unlocked).toContain('combo_15');
    expect(unlocked).toContain('omni_slop_vanquished');
    expect(unlocked).toContain('one_hit_legend');
  });
});
