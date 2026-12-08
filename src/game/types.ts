export type BossId = 'dafeiyu' | 'fangyulong' | 'jiqimao' | 'xianliuke';

export type Difficulty = 'chill' | 'standard' | 'overclock';

export type StyleRank = 'D' | 'C' | 'B' | 'A' | 'S' | 'S+';

export type AttackKind = 'parry' | 'dodge';

export type AttackShape = 'blade' | 'beam' | 'lunge' | 'feint' | 'drop';

export interface SlopBeat {
  /** Delay from previous beat (seconds) */
  delay: number;
  /** Time from spawn/telegraph to impact moment at player's parry line (seconds) */
  travelTime: number;
  kind: AttackKind;
  shape: AttackShape;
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

export interface AttackPattern {
  id: string;
  name: string;
  minPhase: 1 | 2;
  weight: number;
  cooldownAfter: number;
  voiceBanner?: string;
  beats: SlopBeat[];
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
  | 'claude_cn_ban_scan';

export interface BossUltimateConfig {
  kind: BossUltimateKind;
  name: string;
  englishTag: string;
  /** Dramatic flavor banner during charge animation */
  flavorText: string;
  /** Prominent, unmistakable counter-instruction shown for >= 2.6s */
  counterHint: string;
  /** Short reminder pinned at top during active ultimate phase */
  activeReminder: string;
  /** Charge/telegraph intro duration in seconds (always >= 2.6s) */
  introDuration: number;
  /** Number of successful counters needed to break/interrupt the ultimate */
  requiredCounters: number;
  /** Label shown on counter progress tracker */
  meterLabel: string;
  /** Callout shown when player successfully breaks the ultimate */
  breakCallout: string;
  beats: SlopBeat[];
}

export interface BossStoryScript {
  /** Boss opening line in pre-fight story banter */
  introBossLine: string;
  /** Protagonist opening clapback in pre-fight story banter */
  introPlayerLine: string;
  /** Boss Phase 2 meltdown line */
  phase2BossLine: string;
  /** Protagonist clapback to Phase 2 meltdown */
  phase2PlayerLine: string;
  /** Rotating cheeky protagonist banter lines triggered on streaks/parries */
  playerBanterPool: string[];
  /** Protagonist cool closing one-liner during WIPEOUT */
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
  /** Categorized real-world AI verbal tics & clichés for the Dossier Banlist */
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
  text: string;
  retort?: string;
  tag?: string;
  damage: number;
  dazeOnParry: number;
  lane: number;
  isFeint: boolean;
  spawnTime: number;
  travelTime: number;
  /** 0 at boss origin -> 1 at impact line -> >1 past player */
  progress: number;
  resolved: boolean;
  resolution?: 'perfect' | 'guard' | 'evaded' | 'hit' | 'missed';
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
  /** True only on the FIRST trigger in a match -> shows confirm modal */
  showModal: boolean;
  /** True once confirm button is clickable (brief anti-accidental-skip guard) */
  canConfirm: boolean;
  /** True during non-first telegraph before active beats begin */
  isTelegraphing: boolean;
  /** Countdown seconds left during non-first telegraph */
  introTimeLeft: number;
  introTotal: number;
  /** Successful counters vs required to interrupt */
  countersDone: number;
  countersRequired: number;
  /** Optional gimmick live metric (e.g. Tokens burned or Ban % risk) */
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

export interface HudSnapshot {
  bossId: BossId;
  bossName: string;
  bossCodename: string;
  bossTitle: string;
  bossHp: number;
  bossHpTrail: number;
  bossMaxHp: number;
  bossDaze: number;
  bossMaxDaze: number;
  bossPhase: 1 | 2;
  bossBanner: string | null;
  playerHp: number;
  playerMaxHp: number;
  decibel: number;
  maxDecibel: number;
  combo: number;
  maxCombo: number;
  stylePoints: number;
  styleRank: StyleRank;
  slopCrushed: number;
  perfectParries: number;
  extremeEvasions: number;
  state: BattlePhaseState;
  stunRemaining: number;
  stunDuration: number;
  executeHits: number;
  executeBanner: string;
  executeTimeLeft: number;
  canExecute: boolean;
  canUltimate: boolean;
  bossUltimate: BossUltimateHudState | null;
  storyDialogue: StoryDialogueBanner | null;
  elapsedSec: number;
  isBossRush: boolean;
  rushIndex: number;
  rushTotal: number;
  muted: boolean;
  activePrompt: {
    type: 'parry' | 'dodge' | 'execute' | 'mash' | 'ultimate' | null;
    label: string;
  };
}

export interface BattleResult {
  victory: boolean;
  bossId: BossId;
  bossName: string;
  rank: StyleRank;
  score: number;
  clearTimeSec: number;
  perfectParries: number;
  guards: number;
  extremeEvasions: number;
  damageTaken: number;
  maxCombo: number;
  slopCrushed: number;
  crushedSamples: string[];
  isBossRush: boolean;
  rushCompleted?: number;
}

export interface SaveProgress {
  bestRanks: Partial<Record<BossId, StyleRank>>;
  bestTimes: Partial<Record<BossId, number>>;
  totalSlopCrushed: number;
  bossRushBestRank?: StyleRank;
}
