export type BossId = 'dafeiyu' | 'fangyulong' | 'jiqimao' | 'xianliuke' | 'omnislop';

export type MainBossId = 'dafeiyu' | 'fangyulong' | 'jiqimao' | 'xianliuke';

export type Difficulty = 'chill' | 'standard' | 'overclock' | 'one_hit';

export type BattleMode = 'single' | 'boss_rush' | 'tutorial' | 'campaign' | 'custom_slop';

export type StyleRank = 'D' | 'C' | 'B' | 'A' | 'S' | 'S+';

export type AttackKind = 'parry' | 'dodge';

export type AttackShape = 'blade' | 'beam' | 'lunge' | 'feint' | 'drop';

export type TelegraphType = 'overhead' | 'thrust' | 'sweep' | 'beam_charge' | 'feint_hold';

export type PlayerStance = 'close' | 'far';

export type BgmSection = 'intro' | 'phase1' | 'phase2' | 'ult' | 'outro';

export type InputAction =
  | 'parry'
  | 'dodge'
  | 'slash'
  | 'execute'
  | 'stance_close'
  | 'stance_far'
  | 'confirm';

export interface KeyBindings {
  parry: string;
  parryAlt: string;
  dodge: string;
  dodgeAlt: string;
  slash: string;
  execute: string;
  stanceClose: string;
  stanceFar: string;
  pause: string;
}

export interface GameSettings {
  masterVolume: number;
  bgmVolume: number;
  sfxVolume: number;
  muted: boolean;
  difficulty: Difficulty;
  inputOffsetMs: number;
  reducedFlash: boolean;
  reducedMotion: boolean;
  textScale: number;
  windowAssistMs: number;
  blindReadMode: boolean;
  keybinds: KeyBindings;
}

export interface SlopBeat {
  /** Delay from previous beat (seconds) */
  delay: number;
  /** Time from spawn/telegraph to impact moment at player's parry line (seconds) */
  travelTime: number;
  kind: AttackKind;
  shape: AttackShape;
  /** Distinct physical telegraph pose synced to impact moment */
  telegraphType?: TelegraphType;
  /** Default text (used if textPool not provided) */
  text: string;
  /** Optional pool of authentic AI slop phrases; engine cycles without immediate repeats */
  textPool?: string[];
  /** Optional funny anti-slop retort shown on Perfect Parry */
  retort?: string;
  /** Short badge prefix e.g. '<think>' or '429' */
  tag?: string;
  damage: number;
  dazeOnParry: number;
  /** Optional vertical offset (-1 top, 0 mid, 1 low) */
  lane?: number;
  /** If true, slows down mid-air then snaps (feint rhythm!) */
  isFeint?: boolean;
}

export interface PatternBranch {
  id: string;
  weight: number;
  /** Optional restriction so certain branches appear in Phase 2, Close stance, or Overclock+ */
  condition?: 'any' | 'phase2' | 'close' | 'overclock';
  voiceBanner?: string;
  beats: SlopBeat[];
}

export interface AttackPattern {
  id: string;
  name: string;
  minPhase: 1 | 2;
  /** Optional minimum difficulty required (e.g. Overclock / One-Hit exclusive moves!) */
  minDifficulty?: Difficulty;
  weight: number;
  cooldownAfter: number;
  /** Explicit Boss recovery vulnerability window after this pattern concludes (seconds) */
  recoveryWindow?: number;
  voiceBanner?: string;
  beats: SlopBeat[];
  /** Optional branching follow-ups from the same opener (same startup -> A or B mixup!) */
  branches?: PatternBranch[];
}

export interface BossPalette {
  primary: string;
  secondary: string;
  accent: string;
  dark: string;
  glow: string;
  bgTint: string;
}

export interface BossAudioConfig {
  bpm: number;
  rootMidi: number;
  scale: number[];
  bassPattern: number[];
  leadPattern: number[];
  waveform: OscillatorType;
}

export type BossUltimateKind =
  | 'deepseek_thunder_think'
  | 'gpt_compliance_matrix'
  | 'gemini_hallucination_storm'
  | 'claude_cn_ban_scan'
  | 'omni_slop_singularity';

export interface BossUltimateConfig {
  kind: BossUltimateKind;
  name: string;
  englishTag: string;
  flavorText: string;
  counterHint: string;
  activeReminder: string;
  introDuration: number;
  requiredCounters: number;
  meterLabel: string;
  breakCallout: string;
  beats: SlopBeat[];
}

export interface BossStoryScript {
  introBossLine: string;
  introPlayerLine: string;
  phase2BossLine: string;
  phase2PlayerLine: string;
  playerBanterPool: string[];
  playerHurtLines?: string[];
  victoryPlayerLine: string;
}

export interface BossConfig {
  id: BossId;
  channel: string;
  name: string;
  codename: string;
  title: string;
  archetype: string;
  difficultyStars: number;
  maxHp: number;
  maxDaze: number;
  palette: BossPalette;
  audio: BossAudioConfig;
  introQuote: string;
  phase2Title: string;
  phase2Quote: string;
  defeatQuote: string;
  executionName: string;
  executionLines: [string, string, string];
  story: BossStoryScript;
  slopCategories: { category: string; items: string[] }[];
  slopPreview: string[];
  tickerTape: string[];
  ultimate: BossUltimateConfig;
  patterns: AttackPattern[];
}

export interface ActiveSlopAttack {
  uid: number;
  kind: AttackKind;
  shape: AttackShape;
  telegraphType: TelegraphType;
  text: string;
  retort?: string;
  tag?: string;
  damage: number;
  dazeOnParry: number;
  lane: number;
  isFeint: boolean;
  /** Simulation time (seconds) when attack spawned */
  spawnTime: number;
  /** Exact simulation time (seconds) of ideal impact at parry line */
  impactTime: number;
  travelTime: number;
  /** 0 at boss origin -> 1 at impact line -> >1 past player */
  progress: number;
  resolved: boolean;
  resolution?: 'perfect' | 'guard' | 'evaded' | 'normal_evaded' | 'hit' | 'missed';
  flashTriggered: boolean;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  angle: number;
}

export interface CharShard {
  active: boolean;
  char: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  color: string;
  bgColor: string;
  scale: number;
  life: number;
  maxLife: number;
  homingBoss: boolean;
  hitBoss?: boolean;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'spark' | 'ring' | 'slash' | 'comic' | 'smoke' | 'star' | 'line';
  angle?: number;
  length?: number;
  text?: string;
  gravity?: number;
}

export interface FloatingCallout {
  active: boolean;
  id: number;
  text: string;
  subtext?: string;
  x: number;
  y: number;
  vy: number;
  color: string;
  stroke: string;
  scale: number;
  life: number;
  maxLife: number;
  skew?: boolean;
}

export interface Afterimage {
  active: boolean;
  x: number;
  y: number;
  pose: PlayerPose;
  alpha: number;
  color: string;
  facing: number;
}

export type PlayerPose =
  | 'idle'
  | 'parry_up'
  | 'parry_down'
  | 'counter'
  | 'dodge'
  | 'slash'
  | 'hurt'
  | 'posture_broken'
  | 'execute';

export type BattlePhaseState =
  | 'intro'
  | 'fighting'
  | 'boss_ult_intro'
  | 'boss_ult_active'
  | 'stunned'
  | 'executing'
  | 'phase_shift'
  | 'wipeout'
  | 'victory'
  | 'defeat';

export interface BossUltimateHudState {
  kind: BossUltimateKind;
  name: string;
  englishTag: string;
  flavorText: string;
  counterHint: string;
  activeReminder: string;
  showModal: boolean;
  canConfirm: boolean;
  isTelegraphing: boolean;
  introTimeLeft: number;
  introTotal: number;
  countersDone: number;
  countersRequired: number;
  metricLabel: string;
  metricValue: string;
  metricDangerRatio: number;
}

export interface StoryDialogueBanner {
  speaker: 'boss' | 'player';
  speakerName: string;
  tag: string;
  text: string;
  accent: string;
  canSkip?: boolean;
}

export interface TutorialHudState {
  active: boolean;
  stepIndex: number;
  totalSteps: number;
  stepTitle: string;
  instruction: string;
  progress: number;
  required: number;
  hintKey: string;
}

export interface PlaystyleMedal {
  id: string;
  label: string;
  desc: string;
  bonus: number;
  color: string;
}

/**
 * High-frequency telemetry pushed imperatively to DOM refs each render tick
 * to avoid full React tree re-renders at 30–60Hz.
 */
export interface FastHudTelemetry {
  bossHp: number;
  bossHpTrail: number;
  bossMaxHp: number;
  bossDazePct: number;
  bossDazeDecaying: boolean;
  bossRecoveryOpen: boolean;
  playerHp: number;
  playerMaxHp: number;
  playerPosturePct: number;
  playerPostureBroken: boolean;
  decibel: number;
  maxDecibel: number;
  elapsedSec: number;
  stunRemaining: number;
  stunDuration: number;
  beatPhase: number; // 0..1 within current quarter-note beat
  bossUltIntroLeft: number;
  bossUltMetricValue: string;
  bossUltDangerRatio: number;
}

/**
 * Discrete / low-frequency HUD snapshot stored in React state.
 * Only emitted when meaningful structural values change.
 */
export interface HudSnapshot {
  bossId: BossId;
  bossName: string;
  bossCodename: string;
  bossTitle: string;
  bossMaxHp: number;
  bossPhase: 1 | 2;
  bossBanner: string | null;
  bossRecoveryOpen: boolean;
  playerMaxHp: number;
  playerStance: PlayerStance;
  playerPostureBroken: boolean;
  maxDecibel: number;
  combo: number;
  maxCombo: number;
  stylePoints: number;
  styleRank: StyleRank;
  slopCrushed: number;
  perfectParries: number;
  onBeatParries: number;
  extremeEvasions: number;
  state: BattlePhaseState;
  executeHits: number;
  executeBanner: string;
  canExecute: boolean;
  canUltimate: boolean;
  bossUltimate: BossUltimateHudState | null;
  storyDialogue: StoryDialogueBanner | null;
  tutorial: TutorialHudState | null;
  mode: BattleMode;
  difficulty: Difficulty;
  isBossRush: boolean;
  rushIndex: number;
  rushTotal: number;
  muted: boolean;
  blindReadMode: boolean;
  activePrompt: {
    type: 'parry' | 'dodge' | 'execute' | 'mash' | 'ultimate' | 'punish' | null;
    label: string;
  };
}

export interface BattleResult {
  victory: boolean;
  bossId: BossId;
  bossName: string;
  difficulty: Difficulty;
  mode: BattleMode;
  rank: StyleRank;
  score: number;
  clearTimeSec: number;
  perfectParries: number;
  onBeatParries: number;
  guards: number;
  whiffs: number;
  extremeEvasions: number;
  normalDodges: number;
  postureBreaks: number;
  closeStanceParries: number;
  damageTaken: number;
  maxCombo: number;
  slopCrushed: number;
  crushedSamples: string[];
  medals: PlaystyleMedal[];
  newlyUnlockedAchievements: AchievementId[];
  seed: number;
  isBossRush: boolean;
  rushCompleted?: number;
}

export type AchievementId =
  | 'first_blood'
  | 'no_damage_clear'
  | 'all_perfect_parry'
  | 'speedrun_demon'
  | 'on_beat_virtuoso'
  | 'close_quarters_brawler'
  | 'iron_posture'
  | 'combo_15'
  | 'tutorial_graduate'
  | 'custom_slop_shredder'
  | 'four_kings_cleared'
  | 'omni_slop_vanquished'
  | 'one_hit_legend';

export interface AchievementDef {
  id: AchievementId;
  title: string;
  desc: string;
  icon: string;
  color: string;
}

export interface SaveProgress {
  version: 2;
  bestRanks: Partial<Record<BossId, StyleRank>>;
  bestTimes: Partial<Record<BossId, number>>;
  totalSlopCrushed: number;
  bossRushBestRank?: StyleRank;
  tutorialCleared: boolean;
  campaignCleared: boolean;
  achievements: AchievementId[];
  customSlopText: string;
  settings: GameSettings;
}
