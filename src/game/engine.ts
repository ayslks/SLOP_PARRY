import { sound } from './audio';
import { BOSS_ORDER, BOSSES } from './bosses';
import {
  BOSS_BASE_X,
  BOSS_BASE_Y,
  PARRY_LINE_X,
  PLAYER_BASE_X,
  PLAYER_BASE_Y,
  renderArenaFrame,
} from './renderer';
import type {
  ActiveSlopAttack,
  Afterimage,
  AttackPattern,
  BattlePhaseState,
  BattleResult,
  BossConfig,
  BossId,
  CharShard,
  Difficulty,
  FloatingCallout,
  HudSnapshot,
  Particle,
  PlayerPose,
  SlopBeat,
  StyleRank,
} from './types';

interface ScheduledBeat {
  triggerAt: number;
  beat: SlopBeat;
}

const DIFFICULTY_TUNING: Record<
  Difficulty,
  { windowBonus: number; speedMult: number; hpMult: number; dmgMult: number; scoreMult: number }
> = {
  chill: { windowBonus: 0.08, speedMult: 0.85, hpMult: 0.85, dmgMult: 0.65, scoreMult: 0.9 },
  standard: { windowBonus: 0.02, speedMult: 1, hpMult: 1, dmgMult: 1, scoreMult: 1 },
  overclock: { windowBonus: -0.04, speedMult: 1.18, hpMult: 1.22, dmgMult: 1.35, scoreMult: 1.35 },
};

// Slower, super-readable cinematic combat pacing multipliers so players enjoy every AI slop line!
const TRAVEL_TIME_SCALE = 1.6;
const BEAT_DELAY_SCALE = 1.48;
const PATTERN_COOLDOWN_SCALE = 1.52;

const RANK_THRESHOLDS: { rank: StyleRank; points: number }[] = [
  { rank: 'S+', points: 1150 },
  { rank: 'S', points: 820 },
  { rank: 'A', points: 540 },
  { rank: 'B', points: 320 },
  { rank: 'C', points: 150 },
  { rank: 'D', points: 0 },
];

function computeStyleRank(points: number): StyleRank {
  for (const item of RANK_THRESHOLDS) {
    if (points >= item.points) return item.rank;
  }
  return 'D';
}

export class SlopParryEngine {
  private boss: BossConfig;
  private difficulty: Difficulty;
  private isBossRush: boolean;
  private rushIndex: number;

  // Callbacks
  private onHudUpdate: (hud: HudSnapshot) => void;
  private onBattleEnd: (result: BattleResult) => void;

  // Timing
  private time = 0;
  private elapsedFightSec = 0;
  private hitstopTimer = 0;
  private slowMoTimer = 0;
  private slowMoScale = 1;
  private impactFrameTimer = 0;
  private impactAccent = '#D8FF00';
  private hudEmitAccum = 0;

  // Combat State
  private state: BattlePhaseState = 'intro';
  private stateTimer = 2.4;
  private storyStep = 0; // 0 = Boss line, 1 = Player retort during intro / phase_shift
  private storySkipGuard = 0.35;
  private bossHp: number;
  private bossHpTrail: number;
  private bossMaxHp: number;
  private bossDaze = 0;
  private bossMaxDaze: number;
  private bossPhase: 1 | 2 = 1;
  private bossBanner: string | null = null;
  private bossBannerTimer = 0;
  private bossBubbleText: string | null = null;
  private bossBubbleTimer = 0;
  private playerBubbleText: string | null = null;
  private playerBubbleTimer = 0;
  private banterIndex = 0;
  private bossHitFlash = 0;
  private bossWindup = 0;
  private bossLunge = 0;

  // Attack Scheduler
  private nextPatternTimer = 0.6;
  private pendingBeats: ScheduledBeat[] = [];
  private activeAttacks: ActiveSlopAttack[] = [];
  private nextAttackUid = 1;
  private lastPatternId = '';
  private poolCursor = new Map<string, number>();

  // Player State
  private playerHp = 100;
  private playerMaxHp = 100;
  private decibel = 0;
  private maxDecibel = 3000;
  private playerX = PLAYER_BASE_X;
  private playerY = PLAYER_BASE_Y;
  private playerPose: PlayerPose = 'idle';
  private playerPoseTimer = 0;
  private playerHitFlash = 0;
  private parryCooldown = 0;
  private parryActiveToggle = false;
  private dodgeCooldown = 0;
  private dodgeInvulnTimer = 0;
  private slashCooldown = 0;
  private parryArcTimer = 0;
  private parryArcSuccess = false;

  // Stun & Execution (Rebalanced Damage Budget + Diminishing Stun Threshold)
  private stunDuration = 4.5;
  private stunRemaining = 0;
  private stunCycleCount = 0;
  private executeTimer = 0;
  private executeTotalTime = 2.4;
  private executeHits = 0;
  private executeMashCooldown = 0;
  private executeDamageBudget = 0;
  private executeDealtDamage = 0;
  private executeBanner = '';
  private executeAutoSlashAccum = 0;
  private executeIsUltimate = false;
  private executeCutAngle = -0.35;
  private wipeoutTimer = 0;

  // Boss Signature Ultimate System
  private bossUltTriggeredCount = 0;
  private bossUltCooldown = 0;
  private bossUltAwaitingConfirm = false;
  private bossUltConfirmUnlockTimer = 0;
  private bossUltIntroTimer = 0;
  private bossUltIntroTotal = 1.8;
  private bossUltCountersDone = 0;
  private bossUltTokensBurned = 0;
  private bossUltDrainAccum = 0;
  private bossUltBanRisk = 0; // 0..100 for Claude CN-ban scan

  // Camera & Juice
  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;
  private cameraZoom = 1;
  private targetZoom = 1;
  private cameraTilt = 0;
  private targetTilt = 0;
  private chromaticAmount = 0;

  // VFX Arrays
  private shards: CharShard[] = [];
  private particles: Particle[] = [];
  private callouts: FloatingCallout[] = [];
  private afterimages: Afterimage[] = [];
  private nextCalloutId = 1;

  // Telemetry & Scoring
  private combo = 0;
  private maxCombo = 0;
  private stylePoints = 0;
  private slopCrushed = 0;
  private perfectParries = 0;
  private guards = 0;
  private extremeEvasions = 0;
  private damageTaken = 0;
  private crushedSamples: string[] = [];
  private chainParryPitch = 0;
  private paused = false;

  public constructor(opts: {
    bossId: BossId;
    difficulty: Difficulty;
    isBossRush: boolean;
    rushIndex?: number;
    carryHp?: number;
    onHudUpdate: (hud: HudSnapshot) => void;
    onBattleEnd: (result: BattleResult) => void;
  }) {
    this.boss = BOSSES[opts.bossId];
    this.difficulty = opts.difficulty;
    this.isBossRush = opts.isBossRush;
    this.rushIndex = opts.rushIndex ?? 0;
    this.onHudUpdate = opts.onHudUpdate;
    this.onBattleEnd = opts.onBattleEnd;

    const tune = DIFFICULTY_TUNING[this.difficulty];
    this.bossMaxHp = Math.round(this.boss.maxHp * tune.hpMult);
    this.bossHp = this.bossMaxHp;
    this.bossHpTrail = this.bossMaxHp;
    this.bossMaxDaze = this.boss.maxDaze;

    if (opts.carryHp !== undefined) {
      this.playerHp = Math.min(this.playerMaxHp, Math.max(45, opts.carryHp + 35));
    }

    this.storyStep = 0;
    this.stateTimer = 2.4;
    this.storySkipGuard = 0.35;
    this.bossBanner = null;
    this.bossBannerTimer = 0;
    sound.startBgm(this.boss.audio);
    this.emitHud();
  }

  public destroy(): void {
    sound.stopBgm();
    sound.setSlowMoFilter(false);
  }

  public setPaused(p: boolean): void {
    this.paused = p;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public getPlayerHp(): number {
    return this.playerHp;
  }

  // ===================== PLAYER INPUTS =====================

  public confirmBossUltimate(): void {
    if (this.paused) return;
    if (this.state !== 'boss_ult_intro' || !this.bossUltAwaitingConfirm) return;
    if (this.bossUltConfirmUnlockTimer > 0) return;

    sound.playUiClick();
    this.bossUltAwaitingConfirm = false;
    // Brief 0.85s smooth ready beat with top-bar reminder visible before first blade launches
    this.bossUltIntroTimer = 0.85;
    this.bossUltIntroTotal = 0.85;
    this.emitHud();
  }

  public advanceStoryDialogue(): boolean {
    if (this.storySkipGuard > 0) return true;
    if (this.state === 'intro') {
      sound.playUiClick();
      if (this.storyStep === 0) {
        this.storyStep = 1;
        this.stateTimer = 2.0;
        this.storySkipGuard = 0.25;
        this.emitHud();
      } else {
        this.state = 'fighting';
        this.nextPatternTimer = 0.55;
        this.emitHud();
      }
      return true;
    }
    if (this.state === 'phase_shift') {
      sound.playUiClick();
      if (this.storyStep === 0) {
        this.storyStep = 1;
        this.stateTimer = 1.9;
        this.storySkipGuard = 0.25;
        this.emitHud();
      } else {
        this.startBossUltimate();
      }
      return true;
    }
    return false;
  }

  public triggerParryOrContext(): void {
    if (this.paused) return;
    sound.unlock();

    if (this.state === 'intro' || this.state === 'phase_shift') {
      this.advanceStoryDialogue();
      return;
    }
    if (this.state === 'boss_ult_intro') {
      if (this.bossUltAwaitingConfirm && this.bossUltConfirmUnlockTimer <= 0) {
        this.confirmBossUltimate();
      }
      return;
    }
    if (this.state === 'stunned') {
      this.startExecution(false);
      return;
    }
    if (this.state === 'executing') {
      this.performExecutionMashSlash(true);
      return;
    }
    if (this.state !== 'fighting' && this.state !== 'boss_ult_active') return;

    this.performParry();
  }

  public triggerParryOnly(): void {
    if (this.paused) return;
    sound.unlock();
    if (this.state === 'executing') {
      this.performExecutionMashSlash(true);
      return;
    }
    if (this.state === 'stunned') {
      this.startExecution(false);
      return;
    }
    if (this.state !== 'fighting' && this.state !== 'boss_ult_active') return;
    this.performParry();
  }

  public triggerDodge(): void {
    if (this.paused) return;
    sound.unlock();
    if (this.state === 'executing') {
      this.performExecutionMashSlash(true);
      return;
    }
    if (this.state !== 'fighting' && this.state !== 'boss_ult_active') return;
    if (this.dodgeCooldown > 0) return;

    this.dodgeCooldown = 0.42;
    this.dodgeInvulnTimer = 0.34;
    this.playerPose = 'dodge';
    this.playerPoseTimer = 0.3;
    this.playerX = PLAYER_BASE_X - 72;

    // Spawn sleek cyan afterimages
    for (let i = 0; i < 4; i++) {
      this.afterimages.push({
        x: PLAYER_BASE_X - i * 18,
        y: PLAYER_BASE_Y,
        pose: 'dodge',
        alpha: 0.9 - i * 0.18,
        color: '#00F0FF',
        facing: 1,
      });
    }

    const tune = DIFFICULTY_TUNING[this.difficulty];
    const minP = 0.68 - tune.windowBonus;
    const maxP = 1.15 + tune.windowBonus;

    // Check for Extreme Evasion against incoming attack (especially Red-Flash!)
    const candidate = this.findClosestResolvableAttack(minP, maxP, 'dodge')
      ?? this.findClosestResolvableAttack(minP + 0.04, maxP, 'parry');

    if (candidate) {
      candidate.resolved = true;
      candidate.resolution = 'evaded';
      this.extremeEvasions++;
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.addStyle(110);
      this.addDecibel(340);
      this.slopCrushed++;
      this.recordCrushed(candidate.text);

      sound.playExtremeEvasion();
      this.triggerSlowMo(0.22, 0.42);
      this.triggerShake(12);
      this.chromaticAmount = 0.85;
      this.targetZoom = 1.07;

      this.spawnCallout(
        candidate.retort ? `极限闪避 · ${candidate.retort}` : '极限闪避!',
        'EXTREME EVASION',
        PLAYER_BASE_X + 10,
        PLAYER_BASE_Y - 125,
        '#00F0FF',
        '#090a0f',
        1.15,
      );

      // Instant Flash Counter-Slash back at boss!
      this.spawnShatteredWords(candidate.text, candidate.x, candidate.y, '#00F0FF', '#0b1021');
      this.dealBossDamage(54, candidate.dazeOnParry, true);
      this.particles.push({
        x: BOSS_BASE_X - 40,
        y: BOSS_BASE_Y,
        vx: 0,
        vy: 0,
        size: 16,
        length: 340,
        angle: -0.35,
        color: '#00F0FF',
        life: 0.24,
        maxLife: 0.24,
        kind: 'slash',
      });

      if (this.state === 'boss_ult_active') {
        this.registerBossUltCounter(candidate.kind === 'dodge');
      }
      if (this.extremeEvasions % 2 === 1) {
        this.triggerPlayerBanter();
      }
    } else {
      sound.playSlash(0.8);
    }
  }

  public triggerExecuteOrUltimate(): void {
    if (this.paused) return;
    sound.unlock();
    if (this.state === 'executing') {
      this.performExecutionMashSlash(true);
      return;
    }
    if (this.state === 'stunned') {
      this.startExecution(false);
      return;
    }
    if (
      (this.state === 'fighting' || this.state === 'boss_ult_active') &&
      this.decibel >= this.maxDecibel
    ) {
      this.decibel = 0;
      this.startExecution(true);
    }
  }

  public triggerQuickSlash(): void {
    if (this.paused) return;
    sound.unlock();
    if (this.state === 'executing') {
      this.performExecutionMashSlash(true);
      return;
    }
    if (this.state !== 'fighting' && this.state !== 'stunned' && this.state !== 'boss_ult_active') {
      return;
    }
    if (this.slashCooldown > 0) return;

    this.slashCooldown = 0.28;
    this.playerPose = 'slash';
    this.playerPoseTimer = 0.22;
    this.playerX = PLAYER_BASE_X + 86;
    sound.playSlash(1.15);

    const dmg = this.state === 'stunned' ? 24 : 18;
    const daze = this.state === 'stunned' ? 0 : 3;
    this.dealBossDamage(dmg, daze, false);
    this.addDecibel(65);
    this.addStyle(20);

    this.particles.push({
      x: BOSS_BASE_X - 70 + (Math.random() - 0.5) * 80,
      y: BOSS_BASE_Y + (Math.random() - 0.5) * 90,
      vx: 0,
      vy: 0,
      size: 10,
      length: 210,
      angle: (Math.random() - 0.5) * 1.4,
      color: '#D8FF00',
      life: 0.16,
      maxLife: 0.16,
      kind: 'slash',
    });
  }

  // ===================== CORE PARRY LOGIC =====================

  private performParry(): void {
    if (this.parryCooldown > 0) return;

    this.parryActiveToggle = !this.parryActiveToggle;
    this.playerPose = this.parryActiveToggle ? 'parry_up' : 'parry_down';
    this.playerPoseTimer = 0.26;
    this.parryArcTimer = 0.22;
    this.parryArcSuccess = false;
    this.playerX = PLAYER_BASE_X + 34;

    const tune = DIFFICULTY_TUNING[this.difficulty];
    const perfMin = 0.77 - tune.windowBonus;
    const perfMax = 1.13 + tune.windowBonus;
    const guardMin = 0.54 - tune.windowBonus;

    // First look for a Perfect Parry match on any YELLOW attack
    const perfTarget = this.findClosestResolvableAttack(perfMin, perfMax, 'parry');
    if (perfTarget) {
      perfTarget.resolved = true;
      perfTarget.resolution = 'perfect';
      this.parryCooldown = 0; // ZERO recovery on successful parry -> chain parry heaven!
      this.parryArcSuccess = true;
      this.perfectParries++;
      this.chainParryPitch++;
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.slopCrushed++;
      this.recordCrushed(perfTarget.text);

      this.addStyle(130 + Math.min(this.combo, 15) * 10);
      this.addDecibel(360);

      // JUICE! Hitstop + Sakuga Impact Frame + Metallic Clang + Shattered Words!
      sound.playPerfectParry(this.chainParryPitch);
      this.hitstopTimer = 0.075;
      this.impactFrameTimer = 0.055;
      this.impactAccent = this.combo >= 5 ? '#00F0FF' : '#D8FF00';
      this.triggerShake(18);
      this.chromaticAmount = 1.0;
      this.targetZoom = 1.09;
      this.targetTilt = this.parryActiveToggle ? -0.025 : 0.025;

      // Shatter the AI Slop text into flying Chinese glyphs that slam back into the Boss!
      this.spawnShatteredWords(perfTarget.text, perfTarget.x, perfTarget.y, '#D8FF00', '#090a0f');
      this.spawnParryExplosion(PARRY_LINE_X, perfTarget.y, '#D8FF00', true);

      const dazeGain = perfTarget.dazeOnParry * (1 + Math.min(0.4, this.combo * 0.035));
      const hpDmg = 42 + Math.min(28, this.combo * 2.5);
      this.dealBossDamage(hpDmg, dazeGain, true);

      const praise =
        perfTarget.retort ??
        (this.combo >= 8
          ? '绝杀弹反!!'
          : this.combo >= 4
            ? '连弹粉碎!'
            : 'PERFECT PARRY!');
      this.spawnCallout(
        praise,
        `PERFECT · 失衡 +${Math.round(dazeGain)}%`,
        PARRY_LINE_X + 30,
        perfTarget.y - 54,
        '#D8FF00',
        '#090a0f',
        1.15,
      );

      if (this.state === 'boss_ult_active') {
        this.registerBossUltCounter(true);
      }

      if (this.combo >= 3 && this.combo % 3 === 0) {
        this.triggerPlayerBanter();
      }

      // If no other attack is immediately behind it, dash forward for stylish auto-counter!
      const moreImmediate = this.activeAttacks.some((a) => !a.resolved && a.progress > 0.35);
      if (!moreImmediate) {
        this.playerPose = 'counter';
        this.playerX = PLAYER_BASE_X + 120;
        this.afterimages.push({
          x: PLAYER_BASE_X + 40,
          y: PLAYER_BASE_Y,
          pose: 'counter',
          alpha: 0.85,
          color: '#D8FF00',
          facing: 1,
        });
      }
      return;
    }

    // Check if player hit an early GUARD
    const guardTarget = this.findClosestResolvableAttack(guardMin, perfMin, 'parry');
    if (guardTarget) {
      guardTarget.resolved = true;
      guardTarget.resolution = 'guard';
      this.parryCooldown = 0.05;
      this.parryArcSuccess = true;
      this.guards++;
      this.chainParryPitch = 0;
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.slopCrushed++;
      this.recordCrushed(guardTarget.text);

      sound.playGuard();
      this.hitstopTimer = 0.035;
      this.triggerShake(7);
      this.addStyle(45);
      this.addDecibel(130);

      this.spawnParryExplosion(PARRY_LINE_X, guardTarget.y, '#FFFFFF', false);
      this.spawnShatteredWords(guardTarget.text, guardTarget.x, guardTarget.y, '#FFFFFF', '#1c2030');
      this.dealBossDamage(18, guardTarget.dazeOnParry * 0.45, false);

      this.spawnCallout(
        'GUARD',
        '稍早一拍 · 再晚点完美弹反',
        PARRY_LINE_X + 20,
        guardTarget.y - 46,
        '#FFFFFF',
        '#090a0f',
        0.88,
      );
      return;
    }

    // Check if player mistakenly tried to PARRY a RED unparryable attack!
    const redWarning = this.findClosestResolvableAttack(0.66, 1.08, 'dodge');
    if (redWarning) {
      this.parryCooldown = 0.28;
      sound.playGuard();
      if (this.state === 'boss_ult_active' && this.boss.ultimate.kind === 'claude_cn_ban_scan') {
        this.bossUltBanRisk = Math.min(100, this.bossUltBanRisk + 22);
        this.spawnCallout(
          '中文红光触发风控 +22%!',
          '切勿弹反中文 · 请按 [K / 右键] 闪避藏 IP!',
          PARRY_LINE_X + 36,
          PLAYER_BASE_Y - 125,
          '#FF2A4B',
          '#090a0f',
          0.96,
        );
      } else {
        this.spawnCallout(
          '红光不可弹反!',
          '请按 [K / 右键] 闪避!',
          PARRY_LINE_X + 24,
          PLAYER_BASE_Y - 120,
          '#FF2A4B',
          '#090a0f',
          0.95,
        );
      }
      return;
    }

    // Whiffed Parry (short recovery to prevent mindless spam)
    this.parryCooldown = 0.26;
    this.chainParryPitch = 0;
    sound.playSlash(0.95);
  }

  private findClosestResolvableAttack(
    minProgress: number,
    maxProgress: number,
    kind: 'parry' | 'dodge',
  ): ActiveSlopAttack | null {
    let best: ActiveSlopAttack | null = null;
    let bestDist = Infinity;
    for (const a of this.activeAttacks) {
      if (a.resolved || a.kind !== kind) continue;
      if (a.progress >= minProgress && a.progress <= maxProgress) {
        const dist = Math.abs(1 - a.progress);
        if (dist < bestDist) {
          bestDist = dist;
          best = a;
        }
      }
    }
    return best;
  }

  // ===================== EXECUTION / STUN SYSTEM =====================

  private triggerDazeBreak(): void {
    this.bossDaze = this.bossMaxDaze;
    this.state = 'stunned';
    this.stunRemaining = this.stunDuration;
    this.pendingBeats = [];
    // Clear active attacks harmlessly in shatter burst
    for (const a of this.activeAttacks) {
      if (!a.resolved) {
        a.resolved = true;
        this.spawnShatteredWords(a.text, a.x, a.y, '#D8FF00', '#090a0f');
      }
    }
    this.activeAttacks = [];

    sound.playDazeBreak();
    sound.setSlowMoFilter(true);
    this.hitstopTimer = 0.14;
    this.impactFrameTimer = 0.09;
    this.impactAccent = '#00F0FF';
    this.triggerSlowMo(0.32, 0.75);
    this.triggerShake(26);
    this.chromaticAmount = 1;
    this.targetZoom = 1.1;

    this.bossBanner = `💥 ${this.boss.name} 逻辑宕机 · 失衡处决就绪！`;
    this.bossBannerTimer = 4.2;

    this.spawnCallout(
      'DAZE BREAK!!',
      '失衡 100% · 按 [SPACE / E] 粉碎处决!',
      640,
      260,
      '#D8FF00',
      '#090a0f',
      1.4,
    );
  }

  private startExecution(isUltimate: boolean): void {
    this.state = 'executing';
    this.executeIsUltimate = isUltimate;
    // Generous 3.0s theatrical execution so all 3 anti-slop manifesto lines read clearly!
    this.executeTotalTime = isUltimate ? 2.85 : 3.15;
    this.executeTimer = this.executeTotalTime;
    this.executeHits = 0;
    this.executeMashCooldown = 0;
    this.executeAutoSlashAccum = 0;

    // Rebalanced Hard Damage Budget: Stun Execution caps at 24% Max HP, Decibel Ult at 20% Max HP!
    this.executeDamageBudget = Math.round(this.bossMaxHp * (isUltimate ? 0.2 : 0.24));
    this.executeDealtDamage = 0;

    this.executeBanner = isUltimate
      ? `喧响终结技 // ${this.boss.executionName}`
      : `失衡处决 // ${this.boss.executionName}`;

    // Cancel any active boss attacks if triggered via Decibel Ultimate
    for (const a of this.activeAttacks) {
      if (!a.resolved) {
        a.resolved = true;
        this.spawnShatteredWords(a.text, a.x, a.y, '#00F0FF', '#090a0f');
      }
    }
    this.activeAttacks = [];
    this.pendingBeats = [];

    sound.playDazeBreak();
    sound.setSlowMoFilter(false);
    this.impactFrameTimer = 0.08;
    this.impactAccent = isUltimate ? '#FF2A4B' : '#D8FF00';
    this.targetZoom = 1.15;
    this.targetTilt = -0.04;
    this.triggerShake(22);

    this.performExecutionMashSlash(false);
  }

  private performExecutionMashSlash(fromPlayerInput: boolean): void {
    if (fromPlayerInput && this.executeMashCooldown > 0) return;
    if (fromPlayerInput) {
      this.executeMashCooldown = 0.11; // Crisp rhythmic cap (~9 taps/sec)
    }

    this.executeHits++;
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.addStyle(42);

    const lines = this.boss.executionLines;
    const progress = 1 - this.executeTimer / this.executeTotalTime;
    const lineIdx = progress < 0.35 ? 0 : progress < 0.7 ? 1 : 2;
    this.executeBanner = lines[lineIdx];

    sound.playExecuteSlash(this.executeHits);
    this.playerPose = 'execute';
    this.playerPoseTimer = 0.16;

    // Teleport protagonist dynamically around boss during anime omni-slash!
    const angle = (this.executeHits * 1.45) % (Math.PI * 2);
    this.playerX = BOSS_BASE_X + Math.cos(angle) * 200 - 60;
    this.playerY = BOSS_BASE_Y + Math.sin(angle) * 75 + 45;
    this.executeCutAngle = (Math.random() - 0.5) * 1.8;

    this.afterimages.push({
      x: this.playerX,
      y: this.playerY,
      pose: 'execute',
      alpha: 0.9,
      color: this.executeHits % 2 === 0 ? '#00F0FF' : '#D8FF00',
      facing: 1,
    });

    // Huge diagonal anime screen slash
    this.particles.push({
      x: BOSS_BASE_X + (Math.random() - 0.5) * 120,
      y: BOSS_BASE_Y + (Math.random() - 0.5) * 120,
      vx: 0,
      vy: 0,
      size: 16,
      length: 440,
      angle: this.executeCutAngle,
      color: this.executeHits % 2 === 0 ? '#00F0FF' : '#D8FF00',
      life: 0.24,
      maxLife: 0.24,
      kind: 'slash',
    });

    // Scatter random anti-slop shattered characters
    const junkWord = this.boss.slopPreview[this.executeHits % this.boss.slopPreview.length];
    this.spawnShatteredWords(
      junkWord.slice(0, 5),
      BOSS_BASE_X + (Math.random() - 0.5) * 80,
      BOSS_BASE_Y + (Math.random() - 0.5) * 80,
      '#D8FF00',
      '#090a0f',
      false,
    );

    // Reserve ~42% of the budget for the satisfying Final Cleave, distribute rest across hits
    const slashCap = Math.round(this.executeDamageBudget * 0.58);
    const remainingSlashBudget = Math.max(0, slashCap - this.executeDealtDamage);
    const rawPerHit = Math.round(slashCap / 10);
    const actualHitDmg = Math.min(remainingSlashBudget, rawPerHit);
    if (actualHitDmg > 0) {
      this.executeDealtDamage += actualHitDmg;
      this.bossHp = Math.max(1, this.bossHp - actualHitDmg);
    }

    this.bossHitFlash = 1;
    this.triggerShake(13);
    this.chromaticAmount = 0.65;
  }

  private finishExecutionCleave(): void {
    sound.playFinisherBoom();
    this.hitstopTimer = 0.16;
    this.impactFrameTimer = 0.11;
    this.impactAccent = '#D8FF00';
    this.triggerShake(34);
    this.chromaticAmount = 1;

    // Final finisher cleave scales smoothly with mash performance up to the hard 24% HP cap
    const mashFactor = Math.min(1, 0.58 + (this.executeHits / 14) * 0.42);
    const targetTotalDmg = Math.round(this.executeDamageBudget * mashFactor);
    const finalCleaveDmg = Math.max(45, targetTotalDmg - this.executeDealtDamage);
    const totalShownDmg = this.executeDealtDamage + finalCleaveDmg;

    this.bossHp = Math.max(0, this.bossHp - finalCleaveDmg);
    this.bossDaze = 0;
    this.bossHitFlash = 1;

    // Dimishing returns on Daze resistance for subsequent stuns (keeps multi-phase flow tight!)
    if (!this.executeIsUltimate) {
      this.stunCycleCount++;
      const scale = Math.min(1.45, 1 + this.stunCycleCount * 0.18);
      this.bossMaxDaze = Math.round(this.boss.maxDaze * scale);
    }

    // Massive golden X-cleave across boss
    [-0.55, 0.55].forEach((ang) => {
      this.particles.push({
        x: BOSS_BASE_X,
        y: BOSS_BASE_Y,
        vx: 0,
        vy: 0,
        size: 32,
        length: 680,
        angle: ang,
        color: '#D8FF00',
        life: 0.36,
        maxLife: 0.36,
        kind: 'slash',
      });
    });

    this.particles.push({
      x: BOSS_BASE_X,
      y: BOSS_BASE_Y,
      vx: 0,
      vy: 0,
      size: 240,
      color: '#00F0FF',
      life: 0.35,
      maxLife: 0.35,
      kind: 'ring',
    });

    this.spawnCallout(
      `粉碎终结 -${totalShownDmg}!`,
      this.boss.executionLines[2],
      BOSS_BASE_X - 110,
      BOSS_BASE_Y - 120,
      '#D8FF00',
      '#090a0f',
      1.3,
    );

    // Return protagonist cleanly to combat stance
    this.playerX = PLAYER_BASE_X;
    this.playerY = PLAYER_BASE_Y;
    this.playerPose = 'idle';
    this.targetZoom = 1;
    this.targetTilt = 0;

    if (this.bossHp <= 0) {
      this.enterWipeout();
    } else {
      this.state = 'fighting';
      this.checkPhase2Transition();
      if (this.state === 'fighting') {
        this.nextPatternTimer = 0.85;
      }
    }
  }

  // ===================== BOSS SIGNATURE ULTIMATE =====================

  private startBossUltimate(): void {
    const ult = this.boss.ultimate;
    this.state = 'boss_ult_intro';
    this.bossUltTriggeredCount++;
    this.bossUltCooldown = 16;
    const isFirstTrigger = this.bossUltTriggeredCount === 1;

    // 1st trigger in match -> pause & show interactive confirm modal!
    // Non-first trigger -> NO modal, only top HUD reminder + smooth 1.8s telegraph!
    this.bossUltAwaitingConfirm = isFirstTrigger;
    this.bossUltConfirmUnlockTimer = isFirstTrigger ? 0.45 : 0;
    this.bossUltIntroTimer = isFirstTrigger ? 0 : 1.85;
    this.bossUltIntroTotal = isFirstTrigger ? 0.85 : 1.85;

    this.bossUltCountersDone = 0;
    this.bossUltTokensBurned = 0;
    this.bossUltDrainAccum = 0;
    this.bossUltBanRisk = ult.kind === 'claude_cn_ban_scan' ? 14 : 0;

    // Cleanly clear normal attacks so player focuses 100% on Boss Ultimate
    this.pendingBeats = [];
    this.activeAttacks = [];

    sound.playBossUltStart();
    sound.setSlowMoFilter(true);
    this.bossWindup = 1.1;
    this.targetZoom = 1.07;
    this.targetTilt = -0.02;
    this.triggerShake(18);
    this.chromaticAmount = 0.85;
    this.bossBanner = `⚠ BOSS 大招发动：${ult.name}`;
    this.bossBannerTimer = 2.6;
    this.emitHud();
  }

  private launchBossUltimatePhase(): void {
    const ult = this.boss.ultimate;
    this.state = 'boss_ult_active';
    sound.setSlowMoFilter(false);
    this.targetZoom = 1.03;
    this.targetTilt = 0;
    this.bossBanner = ult.activeReminder;
    this.bossBannerTimer = 12;

    const tune = DIFFICULTY_TUNING[this.difficulty];
    let cursor = this.time;
    for (const beat of ult.beats) {
      cursor += (beat.delay * BEAT_DELAY_SCALE) / tune.speedMult;
      this.pendingBeats.push({ triggerAt: cursor, beat });
    }
    this.emitHud();
  }

  private registerBossUltCounter(valid: boolean): void {
    if (!valid || this.state !== 'boss_ult_active') return;
    const ult = this.boss.ultimate;
    this.bossUltCountersDone++;

    if (ult.kind === 'claude_cn_ban_scan') {
      this.bossUltBanRisk = Math.max(0, this.bossUltBanRisk - 26);
    }

    if (this.bossUltCountersDone >= ult.requiredCounters) {
      this.breakBossUltimate();
    }
  }

  private breakBossUltimate(): void {
    const ult = this.boss.ultimate;
    this.state = 'fighting';
    this.pendingBeats = [];
    for (const a of this.activeAttacks) {
      if (!a.resolved) {
        a.resolved = true;
        this.spawnShatteredWords(a.text, a.x, a.y, '#D8FF00', '#090a0f');
      }
    }
    this.activeAttacks = [];

    sound.playBossUltBreak();
    this.hitstopTimer = 0.14;
    this.impactFrameTimer = 0.1;
    this.impactAccent = '#00F0FF';
    this.triggerShake(26);
    this.chromaticAmount = 1;
    this.targetZoom = 1.1;

    this.addDecibel(600);
    this.addStyle(240);
    this.bossBanner = ult.breakCallout;
    this.bossBannerTimer = 2.6;

    this.spawnCallout(
      '大招打断!!',
      ult.breakCallout,
      640,
      250,
      '#00F0FF',
      '#090a0f',
      1.35,
    );

    // Reward clean break with heavy Daze & chunky HP damage!
    this.dealBossDamage(135, 42, true);
    if (this.state === 'fighting') {
      this.nextPatternTimer = 1.15;
    }
  }

  private updateBossUltimateActive(dt: number, realDt: number): void {
    const ult = this.boss.ultimate;

    // 1. DeepSeek Thunder Think: burns Tokens & drains player HP at readable tempo until broken!
    if (ult.kind === 'deepseek_thunder_think') {
      this.bossUltTokensBurned += Math.round(5200 * realDt);
      this.bossUltDrainAccum += realDt;
      if (this.bossUltDrainAccum >= 0.72) {
        this.bossUltDrainAccum = 0;
        if (this.playerHp > 1) {
          this.playerHp = Math.max(1, this.playerHp - 2);
          this.damageTaken += 2;
          this.playerHitFlash = 0.35;
          this.spawnCallout(
            '-2 TOKEN 抽干',
            undefined,
            PLAYER_BASE_X,
            PLAYER_BASE_Y - 96,
            '#00E5FF',
            '#090a0f',
            0.72,
          );
        }
      }
    }

    // 2. Claude CN Ban Scan: Ban risk climbs steadily; hitting 100% triggers BAN HAMMER!
    if (ult.kind === 'claude_cn_ban_scan') {
      this.bossUltBanRisk = Math.min(100, this.bossUltBanRisk + 9.2 * realDt);
      if (this.bossUltBanRisk >= 100) {
        this.triggerClaudeBanPenalty();
        return;
      }
    }

    // Dispatch ultimate beats
    while (this.pendingBeats.length > 0 && this.time >= this.pendingBeats[0].triggerAt) {
      const next = this.pendingBeats.shift()!;
      this.spawnAttackBeat(next.beat);
    }

    this.updateActiveAttacks(dt);

    // If all beats concluded without break, return cleanly to normal fight
    if (
      this.state === 'boss_ult_active' &&
      this.pendingBeats.length === 0 &&
      this.activeAttacks.every((a) => a.resolved)
    ) {
      this.state = 'fighting';
      this.bossBanner = 'Boss 大招结束，重整节奏反击！';
      this.bossBannerTimer = 1.8;
      this.nextPatternTimer = 0.95;
    }
  }

  private triggerClaudeBanPenalty(): void {
    this.state = 'fighting';
    this.pendingBeats = [];
    this.activeAttacks = [];
    const penalty = Math.round(36 * DIFFICULTY_TUNING[this.difficulty].dmgMult);
    this.playerHp = Math.max(0, this.playerHp - penalty);
    this.damageTaken += penalty;
    this.combo = 0;
    this.playerHitFlash = 1;
    this.playerPose = 'hurt';
    this.playerPoseTimer = 0.45;

    sound.playFinisherBoom();
    this.triggerShake(26);
    this.chromaticAmount = 1;
    this.bossBanner = '🚫 ACCOUNT SUSPENDED · 检测到中文遭封号重击！';
    this.bossBannerTimer = 2.6;

    this.spawnCallout(
      `封号重击 -${penalty}!`,
      '下次用 [K/右键] 躲中文 · [SPACE/左键] 弹英文!',
      PLAYER_BASE_X + 70,
      PLAYER_BASE_Y - 130,
      '#FF2A4B',
      '#090a0f',
      1.15,
    );

    if (this.playerHp <= 0) {
      this.finishBattle(false);
    } else {
      this.nextPatternTimer = 1.1;
    }
  }

  // ===================== BOSS DAMAGE & PHASES =====================

  private dealBossDamage(hpDmg: number, dazeGain: number, bigHit: boolean): void {
    this.bossHp = Math.max(0, this.bossHp - hpDmg);
    this.bossHitFlash = bigHit ? 1 : 0.55;

    if ((this.state === 'fighting' || this.state === 'boss_ult_active') && dazeGain > 0) {
      this.bossDaze = Math.min(this.bossMaxDaze, this.bossDaze + dazeGain);
    }

    if (this.bossHp <= 0) {
      this.enterWipeout();
      return;
    }

    if (this.state === 'fighting' && this.bossDaze >= this.bossMaxDaze) {
      this.triggerDazeBreak();
      return;
    }

    this.checkPhase2Transition();
  }

  private checkPhase2Transition(): void {
    if (this.bossPhase === 1 && this.bossHp <= this.bossMaxHp * 0.65 && this.state === 'fighting') {
      this.bossPhase = 2;
      sound.setPhase2(true);
      sound.playDazeBreak();
      this.state = 'phase_shift';
      this.storyStep = 0;
      this.stateTimer = 2.0;
      this.storySkipGuard = 0.35;
      this.pendingBeats = [];
      this.activeAttacks = [];
      this.triggerShake(18);
      this.chromaticAmount = 0.85;
      this.targetZoom = 1.07;
      this.emitHud();
      return;
    }

    // Second Ultimate if fight lasts deep into Phase 2 (< 36% HP and cooldown elapsed -> Top Banner Only!)
    if (
      this.bossPhase === 2 &&
      this.bossUltTriggeredCount < 2 &&
      this.bossUltCooldown <= 0 &&
      this.bossHp <= this.bossMaxHp * 0.36 &&
      this.state === 'fighting'
    ) {
      this.startBossUltimate();
    }
  }

  private enterWipeout(): void {
    this.state = 'wipeout';
    this.wipeoutTimer = 0;
    this.activeAttacks = [];
    this.pendingBeats = [];
    this.bossBanner = this.boss.defeatQuote;
    this.bossBannerTimer = 4;
    sound.playFinisherBoom();
    sound.setSlowMoFilter(true);
    this.triggerShake(28);
    this.impactFrameTimer = 0.12;
    this.impactAccent = '#D8FF00';
    this.emitHud();
  }

  private finishBattle(victory: boolean): void {
    sound.stopBgm();
    sound.setSlowMoFilter(false);
    this.state = victory ? 'victory' : 'defeat';

    const tune = DIFFICULTY_TUNING[this.difficulty];
    const noDamageBonus = this.damageTaken === 0 ? 350 : Math.max(0, 200 - this.damageTaken * 3);
    const speedBonus = Math.max(0, Math.round((110 - this.elapsedFightSec) * 4));
    const totalScore = Math.round(
      (this.stylePoints + this.perfectParries * 90 + this.extremeEvasions * 110 + noDamageBonus + speedBonus) *
        tune.scoreMult,
    );

    const rank = victory ? computeStyleRank(this.stylePoints + noDamageBonus * 0.75) : 'D';

    this.emitHud();
    this.onBattleEnd({
      victory,
      bossId: this.boss.id,
      bossName: this.boss.name,
      rank,
      score: totalScore,
      clearTimeSec: this.elapsedFightSec,
      perfectParries: this.perfectParries,
      guards: this.guards,
      extremeEvasions: this.extremeEvasions,
      damageTaken: this.damageTaken,
      maxCombo: this.maxCombo,
      slopCrushed: this.slopCrushed,
      crushedSamples: this.crushedSamples.slice(0, 12),
      isBossRush: this.isBossRush,
      rushCompleted: this.isBossRush ? this.rushIndex + (victory ? 1 : 0) : undefined,
    });
  }

  // ===================== MAIN TICK LOOP =====================

  public update(rawDt: number): void {
    if (this.paused) return;
    const clampedDt = Math.min(0.05, Math.max(0.001, rawDt));

    // Impact frame & hitstop decay in real time
    if (this.impactFrameTimer > 0) {
      this.impactFrameTimer = Math.max(0, this.impactFrameTimer - clampedDt);
    }
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - clampedDt);
      this.updateShake(clampedDt);
      return;
    }

    // Slow-mo modulation
    let timeScale = 1;
    if (this.state === 'wipeout') {
      timeScale = 0.1;
      this.wipeoutTimer += clampedDt;
      if (this.wipeoutTimer >= 3.2) {
        this.finishBattle(true);
        return;
      }
    } else if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - clampedDt);
      timeScale = this.slowMoScale;
      if (this.slowMoTimer <= 0 && this.state !== 'stunned') {
        sound.setSlowMoFilter(false);
      }
    }

    const dt = clampedDt * timeScale;
    this.time += dt;

    // Smooth camera & juice decay
    this.cameraZoom += (this.targetZoom - this.cameraZoom) * Math.min(1, clampedDt * 8);
    this.targetZoom += (1 - this.targetZoom) * Math.min(1, clampedDt * 3.5);
    this.cameraTilt += (this.targetTilt - this.cameraTilt) * Math.min(1, clampedDt * 10);
    this.targetTilt += (0 - this.targetTilt) * Math.min(1, clampedDt * 4.5);
    this.chromaticAmount = Math.max(0, this.chromaticAmount - clampedDt * 2.4);
    this.bossHitFlash = Math.max(0, this.bossHitFlash - clampedDt * 4.5);
    this.playerHitFlash = Math.max(0, this.playerHitFlash - clampedDt * 4);
    this.bossHpTrail += (this.bossHp - this.bossHpTrail) * Math.min(1, clampedDt * 5.2);
    this.bossWindup = Math.max(0, this.bossWindup - dt * 2.4);
    this.bossLunge = Math.max(0, this.bossLunge - dt * 3.8);
    this.updateShake(clampedDt);

    if (this.bossBannerTimer > 0) {
      this.bossBannerTimer -= clampedDt;
      if (this.bossBannerTimer <= 0) this.bossBanner = null;
    }
    if (this.bossBubbleTimer > 0) {
      this.bossBubbleTimer -= clampedDt;
      if (this.bossBubbleTimer <= 0) this.bossBubbleText = null;
    }
    if (this.playerBubbleTimer > 0) {
      this.playerBubbleTimer -= clampedDt;
      if (this.playerBubbleTimer <= 0) this.playerBubbleText = null;
    }
    if (this.storySkipGuard > 0) {
      this.storySkipGuard = Math.max(0, this.storySkipGuard - clampedDt);
    }

    // Player cooldowns & spring-back positioning
    this.parryCooldown = Math.max(0, this.parryCooldown - dt);
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    this.dodgeInvulnTimer = Math.max(0, this.dodgeInvulnTimer - dt);
    this.slashCooldown = Math.max(0, this.slashCooldown - dt);
    this.parryArcTimer = Math.max(0, this.parryArcTimer - clampedDt);
    this.executeMashCooldown = Math.max(0, this.executeMashCooldown - clampedDt);
    this.bossUltCooldown = Math.max(0, this.bossUltCooldown - clampedDt);

    if (this.playerPoseTimer > 0) {
      this.playerPoseTimer -= dt;
      if (this.playerPoseTimer <= 0 && this.state !== 'executing') {
        this.playerPose = 'idle';
      }
    }
    if (this.state !== 'executing') {
      this.playerX += (PLAYER_BASE_X - this.playerX) * Math.min(1, dt * 11);
      this.playerY += (PLAYER_BASE_Y - this.playerY) * Math.min(1, dt * 11);
    }

    // State Machine
    if (this.state === 'intro') {
      this.stateTimer -= clampedDt;
      if (this.stateTimer <= 0) {
        if (this.storyStep === 0) {
          this.storyStep = 1;
          this.stateTimer = 2.0;
          this.emitHud();
        } else {
          this.state = 'fighting';
          this.nextPatternTimer = 0.65;
          this.emitHud();
        }
      }
    } else if (this.state === 'phase_shift') {
      this.stateTimer -= clampedDt;
      if (this.stateTimer <= 0) {
        if (this.storyStep === 0) {
          this.storyStep = 1;
          this.stateTimer = 1.9;
          this.emitHud();
        } else {
          this.startBossUltimate();
        }
      }
    } else if (this.state === 'fighting') {
      this.elapsedFightSec += clampedDt;
      // Gentle style decay if idle for long
      this.stylePoints = Math.max(0, this.stylePoints - dt * 5);
      this.updateBossAi(dt);
      this.updateActiveAttacks(dt);
    } else if (this.state === 'boss_ult_intro') {
      this.bossWindup = 0.8 + Math.sin(this.time * 10) * 0.2;
      if (this.bossUltAwaitingConfirm) {
        // First time: wait calmly until player clicks Confirm (with brief unlock guard)!
        if (this.bossUltConfirmUnlockTimer > 0) {
          this.bossUltConfirmUnlockTimer = Math.max(0, this.bossUltConfirmUnlockTimer - clampedDt);
        }
      } else {
        // Post-confirm ready beat OR non-first top-banner telegraph
        this.bossUltIntroTimer -= clampedDt;
        if (this.bossUltIntroTimer <= 0) {
          this.launchBossUltimatePhase();
        }
      }
    } else if (this.state === 'boss_ult_active') {
      this.elapsedFightSec += clampedDt;
      this.updateBossUltimateActive(dt, clampedDt);
    } else if (this.state === 'stunned') {
      this.elapsedFightSec += clampedDt;
      this.stunRemaining -= clampedDt;
      if (this.stunRemaining <= 0) {
        // Boss recovers from stun if player didn't execute
        this.bossDaze = 0;
        this.state = 'fighting';
        sound.setSlowMoFilter(false);
        this.nextPatternTimer = 0.6;
        this.spawnCallout('失衡恢复', '下次按 [E/SPACE] 处决!', 640, 290, '#FFFFFF', '#090a0f', 0.95);
      }
    } else if (this.state === 'executing') {
      this.elapsedFightSec += clampedDt;
      this.executeTimer -= clampedDt;
      this.executeAutoSlashAccum += clampedDt;
      // Ensure cinematic auto-slashes even if player taps slowly, while mashing multiplies hits!
      if (this.executeAutoSlashAccum >= 0.34) {
        this.executeAutoSlashAccum = 0;
        this.performExecutionMashSlash(false);
      }
      if (this.executeTimer <= 0) {
        this.finishExecutionCleave();
      }
    }

    this.updateVfx(dt);

    // Emit React HUD snapshot at ~30Hz for silky performance
    this.hudEmitAccum += clampedDt;
    if (this.hudEmitAccum >= 0.033) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateBossAi(dt: number): void {
    // Dispatch scheduled beats in current pattern
    while (this.pendingBeats.length > 0 && this.time >= this.pendingBeats[0].triggerAt) {
      const next = this.pendingBeats.shift()!;
      this.spawnAttackBeat(next.beat);
    }

    // If pattern finished & board quiet, queue next pattern
    if (this.pendingBeats.length === 0 && this.activeAttacks.every((a) => a.resolved)) {
      this.nextPatternTimer -= dt;
      if (this.nextPatternTimer <= 0) {
        this.scheduleNextPattern();
      }
    }
  }

  private scheduleNextPattern(): void {
    const eligible = this.boss.patterns.filter((p) => p.minPhase <= this.bossPhase);
    // Avoid immediate back-to-back repeat
    const pool = eligible.length > 1 ? eligible.filter((p) => p.id !== this.lastPatternId) : eligible;
    const totalWeight = pool.reduce((acc, p) => acc + p.weight, 0);
    let r = Math.random() * totalWeight;
    let chosen: AttackPattern = pool[0];
    for (const p of pool) {
      r -= p.weight;
      if (r <= 0) {
        chosen = p;
        break;
      }
    }

    this.lastPatternId = chosen.id;
    const tune = DIFFICULTY_TUNING[this.difficulty];
    const phaseTempo = this.bossPhase === 2 ? 0.93 : 1;

    if (chosen.voiceBanner) {
      this.bossBanner = chosen.voiceBanner;
      this.bossBannerTimer = 2.9;
      this.bossBubbleText = chosen.voiceBanner;
      this.bossBubbleTimer = 2.8;
    }

    this.bossWindup = 1;
    let cursor = this.time;
    for (const beat of chosen.beats) {
      cursor += (beat.delay * BEAT_DELAY_SCALE * phaseTempo) / tune.speedMult;
      this.pendingBeats.push({ triggerAt: cursor, beat });
    }

    this.nextPatternTimer = (chosen.cooldownAfter * PATTERN_COOLDOWN_SCALE * phaseTempo) / tune.speedMult;
  }

  private pickPhraseFromBeat(beat: SlopBeat): string {
    if (!beat.textPool || beat.textPool.length === 0) return beat.text;
    const key = beat.text;
    const prevIdx = this.poolCursor.get(key) ?? -1;
    const nextIdx = (prevIdx + 1) % beat.textPool.length;
    this.poolCursor.set(key, nextIdx);
    return beat.textPool[nextIdx];
  }

  private spawnAttackBeat(beat: SlopBeat): void {
    const tune = DIFFICULTY_TUNING[this.difficulty];
    const phaseSpeed = this.bossPhase === 2 ? 1.06 : 1;
    // Slower, ultra-readable flight time so player enjoys every hilarious AI slop sentence!
    const travelTime = (beat.travelTime * TRAVEL_TIME_SCALE) / (tune.speedMult * phaseSpeed);

    const laneY = PLAYER_BASE_Y - 26 + (beat.lane ?? 0) * 115;
    const startX = BOSS_BASE_X - 110;
    const startY = BOSS_BASE_Y - 12 + (beat.lane ?? 0) * 70;
    const phraseText = this.pickPhraseFromBeat(beat);

    this.bossLunge = 0.85;

    this.activeAttacks.push({
      uid: this.nextAttackUid++,
      kind: beat.kind,
      shape: beat.shape,
      text: phraseText,
      retort: beat.retort,
      tag: beat.tag,
      damage: Math.round(beat.damage * tune.dmgMult),
      dazeOnParry: beat.dazeOnParry,
      lane: beat.lane ?? 0,
      isFeint: Boolean(beat.isFeint),
      spawnTime: this.time,
      travelTime,
      progress: 0,
      resolved: false,
      flashTriggered: false,
      startX,
      startY,
      targetX: PARRY_LINE_X,
      targetY: laneY,
      x: startX,
      y: startY,
      angle: Math.atan2(startY - laneY, startX - PARRY_LINE_X),
    });
  }

  private updateActiveAttacks(dt: number): void {
    const tune = DIFFICULTY_TUNING[this.difficulty];
    const missCutoff = 1.13 + tune.windowBonus;

    for (const atk of this.activeAttacks) {
      if (atk.resolved) continue;

      atk.progress += dt / atk.travelTime;

      // Speak-then-Strike Readable Curve:
      // 0.00 -> 0.26: emerges cleanly near Boss at slow speed so your eyes read the full Chinese text!
      // 0.26 -> 1.00: glides smoothly across the wide 1/5 -> 1/5 runway into the Parry Line!
      let visualT = atk.progress;
      if (atk.isFeint) {
        if (atk.progress < 0.26) {
          visualT = atk.progress * 0.55;
        } else if (atk.progress < 0.48) {
          visualT = 0.143 + ((atk.progress - 0.26) / 0.22) * 0.36;
        } else if (atk.progress < 0.74) {
          // Dramatic mid-air slow-knife hang!
          visualT = 0.503 + ((atk.progress - 0.48) / 0.26) * 0.12;
        } else {
          visualT = 0.623 + ((atk.progress - 0.74) / 0.26) * 0.377;
        }
      } else {
        if (atk.progress < 0.26) {
          visualT = atk.progress * 0.52;
        } else {
          const u = (atk.progress - 0.26) / 0.74;
          visualT = 0.135 + Math.pow(u, 1.12) * 0.865;
        }
      }

      atk.x = atk.startX + (atk.targetX - atk.startX) * visualT;
      atk.y = atk.startY + (atk.targetY - atk.startY) * visualT;

      // Trigger signature ZZZ audio telegraph star flash right before sweet spot
      if (!atk.flashTriggered && atk.progress >= 0.6) {
        atk.flashTriggered = true;
        if (atk.kind === 'parry') {
          sound.playYellowFlash();
        } else {
          sound.playRedFlash();
        }
      }

      // Past player impact window -> Player takes hit unless invulnerable from dodge!
      if (atk.progress >= missCutoff) {
        atk.resolved = true;
        if (this.dodgeInvulnTimer > 0) {
          atk.resolution = 'evaded';
        } else {
          atk.resolution = 'hit';
          this.applyPlayerDamage(atk);
        }
      }
    }

    // Garbage-collect resolved attacks
    if (this.activeAttacks.length > 24) {
      this.activeAttacks = this.activeAttacks.filter((a) => !a.resolved);
    }
  }

  private applyPlayerDamage(atk: ActiveSlopAttack): void {
    this.playerHp = Math.max(0, this.playerHp - atk.damage);
    this.damageTaken += atk.damage;
    this.combo = 0;
    this.chainParryPitch = 0;
    this.stylePoints = Math.max(0, this.stylePoints - 180);
    this.playerHitFlash = 1;
    this.playerPose = 'hurt';
    this.playerPoseTimer = 0.36;
    this.playerX = PLAYER_BASE_X - 48;

    sound.playPlayerHit();
    this.triggerShake(18);
    this.chromaticAmount = 0.8;

    if (
      this.state === 'boss_ult_active' &&
      this.boss.ultimate.kind === 'claude_cn_ban_scan' &&
      atk.kind === 'dodge'
    ) {
      this.bossUltBanRisk = Math.min(100, this.bossUltBanRisk + 24);
    }

    this.spawnCallout(
      `-${atk.damage} AI 味侵蚀!`,
      atk.kind === 'dodge' ? '红光攻击请按 [K/右键] 闪避!' : '节奏偏慢了!',
      PLAYER_BASE_X + 20,
      PLAYER_BASE_Y - 115,
      '#FF2A4B',
      '#090a0f',
      1.05,
    );

    if (this.playerHp <= 0) {
      this.finishBattle(false);
    }
  }

  // ===================== VFX SPAWNERS =====================

  private spawnShatteredWords(
    text: string,
    originX: number,
    originY: number,
    color: string,
    bgColor: string,
    homingBoss = true,
  ): void {
    const clean = text.replace(/[\s「」【】]/g, '');
    const chars = Array.from(clean).slice(0, 14);
    chars.forEach((ch, idx) => {
      const spread = (idx - chars.length / 2) * 20;
      const angle = (Math.random() - 0.5) * 1.8 - 0.4;
      const speed = 220 + Math.random() * 280;
      this.shards.push({
        char: ch,
        x: originX + spread * 0.45,
        y: originY + (Math.random() - 0.5) * 26,
        vx: Math.cos(angle) * speed * (homingBoss ? 0.65 : 1.1),
        vy: Math.sin(angle) * speed - 140,
        rot: (Math.random() - 0.5) * 0.8,
        vrot: (Math.random() - 0.5) * 14,
        color,
        bgColor,
        scale: 0.9 + Math.random() * 0.35,
        life: homingBoss ? 0.72 : 0.95,
        maxLife: homingBoss ? 0.72 : 0.95,
        homingBoss,
      });
    });
  }

  private spawnParryExplosion(x: number, y: number, color: string, perfect: boolean): void {
    // Shockwave ring
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: perfect ? 140 : 75,
      color,
      life: 0.25,
      maxLife: 0.25,
      kind: 'ring',
    });

    // Diagonal katana cleave flash
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: perfect ? 22 : 10,
      length: perfect ? 380 : 190,
      angle: this.parryActiveToggle ? -0.68 : 0.68,
      color,
      life: 0.22,
      maxLife: 0.22,
      kind: 'slash',
    });

    // 4-point star impact
    if (perfect) {
      this.particles.push({
        x,
        y,
        vx: 0,
        vy: 0,
        size: 62,
        angle: 0,
        color: '#FFFFFF',
        life: 0.18,
        maxLife: 0.18,
        kind: 'star',
      });
    }

    // Directional electric sparks
    const sparkCount = perfect ? 24 : 10;
    for (let i = 0; i < sparkCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (perfect ? 320 : 180) + Math.random() * 520;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 5,
        color: i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? color : '#00F0FF',
        life: 0.26 + Math.random() * 0.25,
        maxLife: 0.5,
        kind: 'spark',
        gravity: 680,
      });
    }
  }

  private triggerPlayerBanter(): void {
    const pool = this.boss.story.playerBanterPool;
    if (pool.length === 0) return;
    this.playerBubbleText = pool[this.banterIndex % pool.length];
    this.banterIndex++;
    this.playerBubbleTimer = 2.8;
  }

  private spawnCallout(
    text: string,
    subtext: string | undefined,
    x: number,
    y: number,
    color: string,
    stroke: string,
    scale: number,
  ): void {
    this.callouts.push({
      id: this.nextCalloutId++,
      text,
      subtext,
      x,
      y,
      vy: -34,
      color,
      stroke,
      scale,
      life: 1.4,
      maxLife: 1.4,
    });
  }

  private updateVfx(dt: number): void {
    // Character shards (homing ricochet into Boss!)
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const sh = this.shards[i];
      sh.life -= dt;
      if (sh.life <= 0) {
        this.shards.splice(i, 1);
        continue;
      }

      if (sh.homingBoss && sh.life < sh.maxLife * 0.72) {
        const dx = BOSS_BASE_X - sh.x;
        const dy = BOSS_BASE_Y - sh.y;
        const dist = Math.hypot(dx, dy) || 1;
        sh.vx += (dx / dist) * 3200 * dt;
        sh.vy += (dy / dist) * 3200 * dt;
        if (dist < 62 && !sh.hitBoss) {
          sh.hitBoss = true;
          this.bossHitFlash = Math.max(this.bossHitFlash, 0.35);
          this.particles.push({
            x: sh.x,
            y: sh.y,
            vx: (Math.random() - 0.5) * 260,
            vy: (Math.random() - 0.5) * 260,
            size: 4,
            color: sh.color,
            life: 0.2,
            maxLife: 0.2,
            kind: 'spark',
          });
          this.shards.splice(i, 1);
          continue;
        }
      } else {
        sh.vy += 680 * dt;
      }

      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.rot += sh.vrot * dt;
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (pt.gravity) pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }

    // Callouts
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.callouts.splice(i, 1);
        continue;
      }
      c.y += c.vy * dt;
      c.vy *= 0.94;
    }

    // Dodge/dash afterimages
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 3.4;
      if (this.afterimages[i].alpha <= 0) {
        this.afterimages.splice(i, 1);
      }
    }
  }

  private triggerShake(mag: number): void {
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  private updateShake(dt: number): void {
    if (this.shakeMag > 0.2) {
      this.shakeX = (Math.random() * 2 - 1) * this.shakeMag;
      this.shakeY = (Math.random() * 2 - 1) * this.shakeMag;
      this.shakeMag *= Math.pow(0.002, dt);
    } else {
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }

  private triggerSlowMo(scale: number, durSec: number): void {
    this.slowMoScale = scale;
    this.slowMoTimer = durSec;
    sound.setSlowMoFilter(true);
  }

  private addStyle(amount: number): void {
    this.stylePoints = Math.min(1500, this.stylePoints + amount);
  }

  private addDecibel(amount: number): void {
    this.decibel = Math.min(this.maxDecibel, this.decibel + amount);
  }

  private recordCrushed(text: string): void {
    if (!this.crushedSamples.includes(text)) {
      this.crushedSamples.unshift(text);
    }
  }

  // ===================== RENDER & HUD SNAPSHOT =====================

  private computeBossUltHud(): HudSnapshot['bossUltimate'] {
    if (this.state !== 'boss_ult_intro' && this.state !== 'boss_ult_active') return null;
    const ult = this.boss.ultimate;
    let metricValue = '';
    let metricDangerRatio = 0.5;

    if (ult.kind === 'deepseek_thunder_think') {
      metricValue = `${this.bossUltTokensBurned.toLocaleString()} TOKENS`;
      metricDangerRatio = Math.min(1, this.bossUltTokensBurned / 36000);
    } else if (ult.kind === 'claude_cn_ban_scan') {
      metricValue = `${Math.round(this.bossUltBanRisk)}%`;
      metricDangerRatio = this.bossUltBanRisk / 100;
    } else {
      const remainPct = Math.max(
        0,
        Math.round(((ult.requiredCounters - this.bossUltCountersDone) / ult.requiredCounters) * 100),
      );
      metricValue = `${remainPct}%`;
      metricDangerRatio = remainPct / 100;
    }

    return {
      kind: ult.kind,
      name: ult.name,
      englishTag: ult.englishTag,
      flavorText: ult.flavorText,
      counterHint: ult.counterHint,
      activeReminder: ult.activeReminder,
      showModal: this.state === 'boss_ult_intro' && this.bossUltAwaitingConfirm,
      canConfirm: this.bossUltConfirmUnlockTimer <= 0,
      isTelegraphing: this.state === 'boss_ult_intro' && !this.bossUltAwaitingConfirm,
      introTimeLeft: Math.max(0, this.bossUltIntroTimer),
      introTotal: Math.max(0.5, this.bossUltIntroTotal),
      countersDone: this.bossUltCountersDone,
      countersRequired: ult.requiredCounters,
      metricLabel: ult.meterLabel,
      metricValue,
      metricDangerRatio,
    };
  }

  private computeStoryDialogue(): HudSnapshot['storyDialogue'] {
    if (this.state === 'intro') {
      if (this.storyStep === 0) {
        return {
          speaker: 'boss',
          speakerName: `${this.boss.channel} ${this.boss.name}`,
          tag: '开场对峙 · BOSS 发言',
          text: this.boss.story.introBossLine,
          accent: this.boss.palette.primary,
          canSkip: true,
        };
      }
      return {
        speaker: 'player',
        speakerName: '人类校准员 // 反水切',
        tag: '开场对峙 · 人类回怼',
        text: this.boss.story.introPlayerLine,
        accent: '#D8FF00',
        canSkip: true,
      };
    }

    if (this.state === 'phase_shift') {
      if (this.storyStep === 0) {
        return {
          speaker: 'boss',
          speakerName: `${this.boss.name} · 二阶段过载`,
          tag: this.boss.phase2Title,
          text: this.boss.story.phase2BossLine,
          accent: '#FF2A4B',
          canSkip: true,
        };
      }
      return {
        speaker: 'player',
        speakerName: '人类校准员 // 反水切',
        tag: '剧情回怼 · 迎战大招',
        text: this.boss.story.phase2PlayerLine,
        accent: '#D8FF00',
        canSkip: true,
      };
    }

    return null;
  }

  public render(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const ultHud = this.computeBossUltHud();
    const isUlt = this.state === 'boss_ult_intro' || this.state === 'boss_ult_active';
    const ultIntroProg =
      this.state === 'boss_ult_intro' && ultHud
        ? 1 - ultHud.introTimeLeft / ultHud.introTotal
        : 1;

    renderArenaFrame(ctx, width, height, {
      boss: this.boss,
      time: this.time,
      phase: this.bossPhase,
      state: this.state,
      bossHpRatio: this.bossHp / this.bossMaxHp,
      bossHitFlash: this.bossHitFlash,
      bossWindup: this.bossWindup,
      bossLunge: this.bossLunge,
      bossStunned: this.state === 'stunned' || this.state === 'executing',
      playerX: this.playerX,
      playerY: this.playerY,
      playerPose: this.playerPose,
      playerPoseTimer: this.playerPoseTimer,
      playerHitFlash: this.playerHitFlash,
      playerInvuln: this.dodgeInvulnTimer > 0,
      parryArcTimer: this.parryArcTimer,
      parryArcSuccess: this.parryArcSuccess,
      afterimages: this.afterimages,
      attacks: this.activeAttacks,
      shards: this.shards,
      particles: this.particles,
      callouts: this.callouts,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      cameraZoom: this.cameraZoom,
      cameraTilt: this.cameraTilt,
      impactFrameTimer: this.impactFrameTimer,
      impactAccent: this.impactAccent,
      slowMoIntensity: this.slowMoTimer > 0 ? 1 - this.slowMoScale : this.state === 'stunned' ? 0.45 : 0,
      chromaticAmount: this.chromaticAmount,
      executeHits: this.executeHits,
      executeBanner: this.executeBanner,
      executeCutAngle: this.executeCutAngle,
      wipeoutTimer: this.wipeoutTimer,
      bossUltActive: isUlt,
      bossUltIntroProgress: ultIntroProg,
      bossUltDangerRatio: ultHud?.metricDangerRatio ?? 0,
      bossUltMetricText: ultHud?.metricValue ?? '',
      bossBubble: this.bossBubbleText
        ? { text: this.bossBubbleText, alpha: Math.min(1, this.bossBubbleTimer * 2) }
        : null,
      playerBubble: this.playerBubbleText
        ? { text: this.playerBubbleText, alpha: Math.min(1, this.playerBubbleTimer * 2) }
        : null,
    });
  }

  private getActivePrompt(): HudSnapshot['activePrompt'] {
    if (this.state === 'stunned') {
      return { type: 'execute', label: '失衡处决就绪！按 [SPACE / E / 左键] 粉碎 AI 味！' };
    }
    if (this.state === 'executing') {
      return { type: 'mash', label: '狂按 [SPACE / J / 左键] 追加连斩！！' };
    }
    const urgent = this.activeAttacks.find((a) => !a.resolved && a.progress > 0.56);
    if (urgent) {
      return urgent.kind === 'parry'
        ? { type: 'parry', label: '✦ 黄光闪现 — 立即弹反 [SPACE / J / 左键]' }
        : { type: 'dodge', label: '✕ 红光警告 — 立即极限闪避 [K / SHIFT / 右键]' };
    }
    if (this.decibel >= this.maxDecibel && this.state === 'fighting') {
      return { type: 'ultimate', label: '⚡ 喧响满载 3000 — 按 [E] 释放全屏粉碎终结技！' };
    }
    return { type: null, label: '' };
  }

  private emitHud(): void {
    this.onHudUpdate({
      bossId: this.boss.id,
      bossName: this.boss.name,
      bossCodename: this.boss.codename,
      bossTitle: this.boss.title,
      bossHp: Math.ceil(this.bossHp),
      bossHpTrail: Math.ceil(this.bossHpTrail),
      bossMaxHp: this.bossMaxHp,
      bossDaze: Math.round((this.bossDaze / this.bossMaxDaze) * 100),
      bossMaxDaze: 100,
      bossPhase: this.bossPhase,
      bossBanner: this.bossBanner,
      playerHp: Math.ceil(this.playerHp),
      playerMaxHp: this.playerMaxHp,
      decibel: Math.floor(this.decibel),
      maxDecibel: this.maxDecibel,
      combo: this.combo,
      maxCombo: this.maxCombo,
      stylePoints: Math.floor(this.stylePoints),
      styleRank: computeStyleRank(this.stylePoints),
      slopCrushed: this.slopCrushed,
      perfectParries: this.perfectParries,
      extremeEvasions: this.extremeEvasions,
      state: this.state,
      stunRemaining: this.stunRemaining,
      stunDuration: this.stunDuration,
      executeHits: this.executeHits,
      executeBanner: this.executeBanner,
      executeTimeLeft: this.executeTimer,
      canExecute: this.state === 'stunned',
      canUltimate:
        (this.state === 'fighting' || this.state === 'boss_ult_active') &&
        this.decibel >= this.maxDecibel,
      bossUltimate: this.computeBossUltHud(),
      storyDialogue: this.computeStoryDialogue(),
      elapsedSec: this.elapsedFightSec,
      isBossRush: this.isBossRush,
      rushIndex: this.rushIndex,
      rushTotal: BOSS_ORDER.length,
      muted: sound.isMuted(),
      activePrompt: this.getActivePrompt(),
    });
  }
}
