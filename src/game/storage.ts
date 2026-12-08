import type { BossId, SaveProgress, StyleRank } from './types';

const STORAGE_KEY = 'slop_parry_save_v1';

const RANK_POWER: Record<StyleRank, number> = {
  D: 1,
  C: 2,
  B: 3,
  A: 4,
  S: 5,
  'S+': 6,
};

export function loadProgress(): SaveProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { bestRanks: {}, bestTimes: {}, totalSlopCrushed: 0 };
    }
    const parsed = JSON.parse(raw) as Partial<SaveProgress>;
    return {
      bestRanks: parsed.bestRanks ?? {},
      bestTimes: parsed.bestTimes ?? {},
      totalSlopCrushed: typeof parsed.totalSlopCrushed === 'number' ? parsed.totalSlopCrushed : 0,
      bossRushBestRank: parsed.bossRushBestRank,
    };
  } catch {
    return { bestRanks: {}, bestTimes: {}, totalSlopCrushed: 0 };
  }
}

export function saveBattleProgress(params: {
  bossId: BossId;
  victory: boolean;
  rank: StyleRank;
  clearTimeSec: number;
  slopCrushed: number;
  bossRushCleared?: boolean;
}): SaveProgress {
  const cur = loadProgress();
  cur.totalSlopCrushed += params.slopCrushed;

  if (params.victory) {
    const prevRank = cur.bestRanks[params.bossId];
    if (!prevRank || RANK_POWER[params.rank] > RANK_POWER[prevRank]) {
      cur.bestRanks[params.bossId] = params.rank;
    }
    const prevTime = cur.bestTimes[params.bossId];
    if (prevTime === undefined || params.clearTimeSec < prevTime) {
      cur.bestTimes[params.bossId] = params.clearTimeSec;
    }
    if (params.bossRushCleared) {
      if (!cur.bossRushBestRank || RANK_POWER[params.rank] > RANK_POWER[cur.bossRushBestRank]) {
        cur.bossRushBestRank = params.rank;
      }
    }
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cur));
  } catch {
    // Ignore storage quota errors
  }
  return cur;
}
