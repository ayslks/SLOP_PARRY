import type {
  AchievementId,
  BattleResult,
  BossId,
  Difficulty,
  GameSettings,
  KeyBindings,
  MainBossId,
  SaveProgress,
  StyleRank,
} from './types';

const STORAGE_KEY_V2 = 'slop_parry_save_v2';
const STORAGE_KEY_V1 = 'slop_parry_save_v1';

const MAIN_BOSSES: MainBossId[] = ['dafeiyu', 'fangyulong', 'jiqimao', 'xianliuke'];

export const DEFAULT_KEYBINDS: KeyBindings = {
  parry: 'Space',
  parryAlt: 'KeyJ',
  dodge: 'KeyK',
  dodgeAlt: 'ShiftLeft',
  slash: 'KeyF',
  execute: 'KeyE',
  stanceClose: 'KeyD',
  stanceFar: 'KeyA',
  pause: 'Escape',
};

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.72,
  bgmVolume: 0.45,
  sfxVolume: 0.88,
  muted: false,
  difficulty: 'standard',
  inputOffsetMs: 0,
  reducedFlash: false,
  reducedMotion: false,
  textScale: 1,
  windowAssistMs: 0,
  blindReadMode: false,
  keybinds: { ...DEFAULT_KEYBINDS },
};

const RANK_POWER: Record<StyleRank, number> = {
  D: 1,
  C: 2,
  B: 3,
  A: 4,
  S: 5,
  'S+': 6,
};

const VALID_DIFFICULTIES = new Set<Difficulty>(['chill', 'standard', 'overclock', 'one_hit']);

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function getStorage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function sanitizeSettings(raw: Partial<GameSettings> | undefined): GameSettings {
  const s = raw ?? {};
  const kb = s.keybinds ?? ({} as Partial<KeyBindings>);
  return {
    masterVolume: typeof s.masterVolume === 'number' ? clamp(s.masterVolume, 0, 1) : DEFAULT_SETTINGS.masterVolume,
    bgmVolume: typeof s.bgmVolume === 'number' ? clamp(s.bgmVolume, 0, 1) : DEFAULT_SETTINGS.bgmVolume,
    sfxVolume: typeof s.sfxVolume === 'number' ? clamp(s.sfxVolume, 0, 1) : DEFAULT_SETTINGS.sfxVolume,
    muted: typeof s.muted === 'boolean' ? s.muted : DEFAULT_SETTINGS.muted,
    difficulty: s.difficulty && VALID_DIFFICULTIES.has(s.difficulty) ? s.difficulty : DEFAULT_SETTINGS.difficulty,
    inputOffsetMs:
      typeof s.inputOffsetMs === 'number' ? Math.round(clamp(s.inputOffsetMs, -150, 150)) : DEFAULT_SETTINGS.inputOffsetMs,
    reducedFlash: typeof s.reducedFlash === 'boolean' ? s.reducedFlash : DEFAULT_SETTINGS.reducedFlash,
    reducedMotion: typeof s.reducedMotion === 'boolean' ? s.reducedMotion : DEFAULT_SETTINGS.reducedMotion,
    textScale: typeof s.textScale === 'number' ? clamp(s.textScale, 0.85, 1.35) : DEFAULT_SETTINGS.textScale,
    windowAssistMs:
      typeof s.windowAssistMs === 'number' ? Math.round(clamp(s.windowAssistMs, 0, 80)) : DEFAULT_SETTINGS.windowAssistMs,
    blindReadMode: typeof s.blindReadMode === 'boolean' ? s.blindReadMode : DEFAULT_SETTINGS.blindReadMode,
    keybinds: {
      parry: typeof kb.parry === 'string' && kb.parry ? kb.parry : DEFAULT_KEYBINDS.parry,
      parryAlt: typeof kb.parryAlt === 'string' && kb.parryAlt ? kb.parryAlt : DEFAULT_KEYBINDS.parryAlt,
      dodge: typeof kb.dodge === 'string' && kb.dodge ? kb.dodge : DEFAULT_KEYBINDS.dodge,
      dodgeAlt: typeof kb.dodgeAlt === 'string' && kb.dodgeAlt ? kb.dodgeAlt : DEFAULT_KEYBINDS.dodgeAlt,
      slash: typeof kb.slash === 'string' && kb.slash ? kb.slash : DEFAULT_KEYBINDS.slash,
      execute: typeof kb.execute === 'string' && kb.execute ? kb.execute : DEFAULT_KEYBINDS.execute,
      stanceClose: typeof kb.stanceClose === 'string' && kb.stanceClose ? kb.stanceClose : DEFAULT_KEYBINDS.stanceClose,
      stanceFar: typeof kb.stanceFar === 'string' && kb.stanceFar ? kb.stanceFar : DEFAULT_KEYBINDS.stanceFar,
      pause: typeof kb.pause === 'string' && kb.pause ? kb.pause : DEFAULT_KEYBINDS.pause,
    },
  };
}

export function createEmptyProgress(): SaveProgress {
  return {
    version: 2,
    bestRanks: {},
    bestTimes: {},
    totalSlopCrushed: 0,
    tutorialCleared: false,
    campaignCleared: false,
    achievements: [],
    customSlopText: '',
    settings: sanitizeSettings(undefined),
  };
}

interface LegacyV1Save {
  bestRanks?: Partial<Record<BossId, StyleRank>>;
  bestTimes?: Partial<Record<BossId, number>>;
  totalSlopCrushed?: number;
  bossRushBestRank?: StyleRank;
}

/** Migrates v1 save data seamlessly into v2 format without losing any records */
export function migrateV1ToV2(v1: LegacyV1Save): SaveProgress {
  const base = createEmptyProgress();
  base.bestRanks = v1.bestRanks ?? {};
  base.bestTimes = v1.bestTimes ?? {};
  base.totalSlopCrushed = typeof v1.totalSlopCrushed === 'number' ? v1.totalSlopCrushed : 0;
  base.bossRushBestRank = v1.bossRushBestRank;

  // Backfill achievements earned in v1
  const clearedAny = Object.keys(base.bestRanks).length > 0;
  if (clearedAny) base.achievements.push('first_blood');
  if (MAIN_BOSSES.every((id) => Boolean(base.bestRanks[id]))) {
    base.achievements.push('four_kings_cleared');
  }
  return base;
}

function persistProgress(progress: SaveProgress): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY_V2, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadProgress(): SaveProgress {
  const storage = getStorage();
  if (!storage) return createEmptyProgress();

  try {
    const rawV2 = storage.getItem(STORAGE_KEY_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<SaveProgress>;
      return {
        version: 2,
        bestRanks: parsed.bestRanks ?? {},
        bestTimes: parsed.bestTimes ?? {},
        totalSlopCrushed: typeof parsed.totalSlopCrushed === 'number' ? parsed.totalSlopCrushed : 0,
        bossRushBestRank: parsed.bossRushBestRank,
        tutorialCleared: Boolean(parsed.tutorialCleared),
        campaignCleared: Boolean(parsed.campaignCleared),
        achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
        customSlopText: typeof parsed.customSlopText === 'string' ? parsed.customSlopText : '',
        settings: sanitizeSettings(parsed.settings),
      };
    }

    // Attempt automatic v1 -> v2 migration
    const rawV1 = storage.getItem(STORAGE_KEY_V1);
    if (rawV1) {
      const parsedV1 = JSON.parse(rawV1) as LegacyV1Save;
      const migrated = migrateV1ToV2(parsedV1);
      persistProgress(migrated);
      return migrated;
    }

    return createEmptyProgress();
  } catch {
    return createEmptyProgress();
  }
}

export function saveSettings(patch: Partial<GameSettings>): SaveProgress {
  const cur = loadProgress();
  cur.settings = sanitizeSettings({
    ...cur.settings,
    ...patch,
    keybinds: patch.keybinds ? { ...cur.settings.keybinds, ...patch.keybinds } : cur.settings.keybinds,
  });
  persistProgress(cur);
  return cur;
}

export function saveCustomSlopText(text: string): SaveProgress {
  const cur = loadProgress();
  cur.customSlopText = text.slice(0, 4000);
  persistProgress(cur);
  return cur;
}

export function isOmniSlopUnlocked(progress: SaveProgress): boolean {
  return MAIN_BOSSES.every((id) => Boolean(progress.bestRanks[id])) || progress.campaignCleared;
}

export function evaluateBattleAchievements(
  cur: SaveProgress,
  result: BattleResult,
): AchievementId[] {
  const unlocked = new Set<AchievementId>(cur.achievements);
  const newly: AchievementId[] = [];
  const grant = (id: AchievementId) => {
    if (!unlocked.has(id)) {
      unlocked.add(id);
      newly.push(id);
    }
  };

  if (result.mode === 'tutorial' && result.victory) {
    grant('tutorial_graduate');
  }

  if (result.victory && result.mode !== 'tutorial') {
    grant('first_blood');
    if (result.damageTaken === 0) grant('no_damage_clear');
    if (result.guards === 0 && result.perfectParries >= 8) grant('all_perfect_parry');
    if (result.clearTimeSec <= 45) grant('speedrun_demon');
    if (result.onBeatParries >= 5) grant('on_beat_virtuoso');
    if (result.closeStanceParries >= 6) grant('close_quarters_brawler');
    if (result.postureBreaks === 0) grant('iron_posture');
    if (result.maxCombo >= 15) grant('combo_15');
    if (result.mode === 'custom_slop') grant('custom_slop_shredder');
    if (result.difficulty === 'one_hit') grant('one_hit_legend');
    if (result.bossId === 'omnislop') grant('omni_slop_vanquished');
    if (MAIN_BOSSES.every((id) => Boolean(cur.bestRanks[id]))) {
      grant('four_kings_cleared');
    }
  }

  return newly;
}

export function saveBattleProgress(params: {
  result: BattleResult;
  bossRushCleared?: boolean;
  campaignCleared?: boolean;
}): { progress: SaveProgress; newlyUnlocked: AchievementId[] } {
  const cur = loadProgress();
  const res = params.result;
  cur.totalSlopCrushed += res.slopCrushed;

  if (res.mode === 'tutorial' && res.victory) {
    cur.tutorialCleared = true;
  }

  if (res.victory && res.mode !== 'tutorial') {
    const prevRank = cur.bestRanks[res.bossId];
    if (!prevRank || RANK_POWER[res.rank] > RANK_POWER[prevRank]) {
      cur.bestRanks[res.bossId] = res.rank;
    }
    const prevTime = cur.bestTimes[res.bossId];
    if (prevTime === undefined || res.clearTimeSec < prevTime) {
      cur.bestTimes[res.bossId] = res.clearTimeSec;
    }
    if (params.bossRushCleared) {
      if (!cur.bossRushBestRank || RANK_POWER[res.rank] > RANK_POWER[cur.bossRushBestRank]) {
        cur.bossRushBestRank = res.rank;
      }
    }
    if (params.campaignCleared) {
      cur.campaignCleared = true;
    }
  }

  const newlyUnlocked = evaluateBattleAchievements(cur, res);
  if (newlyUnlocked.length > 0) {
    cur.achievements = [...cur.achievements, ...newlyUnlocked];
  }

  persistProgress(cur);
  return { progress: cur, newlyUnlocked };
}

/**
 * Splits any user-pasted AI-generated slop text into punchy 6..28 char combat blades.
 */
export function parseCustomSlopPhrases(rawText: string): string[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  const rawChunks = trimmed
    .split(/[\n\r。！？!?；;]+/)
    .map((s) => s.replace(/^[\s\-*•\d.、]+/, '').trim())
    .filter((s) => s.length >= 2);

  const result: string[] = [];
  const seen = new Set<string>();

  for (const chunk of rawChunks) {
    if (chunk.length <= 28) {
      if (!seen.has(chunk)) {
        seen.add(chunk);
        result.push(chunk);
      }
    } else {
      // Split long sentences by commas or em-dashes into clean readable phrases
      const subParts = chunk
        .split(/[，,、——]+/)
        .map((p) => p.trim())
        .filter((p) => p.length >= 3);
      for (const part of subParts) {
        const clipped = part.length > 28 ? `${part.slice(0, 26)}…` : part;
        if (!seen.has(clipped)) {
          seen.add(clipped);
          result.push(clipped);
        }
      }
    }
    if (result.length >= 40) break;
  }

  return result;
}

/** Human-friendly keycap label for UI display */
export function formatKeyCode(code: string): string {
  if (code === 'Space') return 'SPACE';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHIFT';
  if (code === 'Escape') return 'ESC';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code.toUpperCase();
}
