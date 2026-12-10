import { sound } from './audio';
import { BOSS_ORDER, BOSSES } from './bosses';
import { CombatEventBus } from './eventBus';
import {
  BOSS_BASE_X,
  BOSS_BASE_Y,
  getStanceParryLineX,
  getStancePlayerX,
  PLAYER_BASE_Y,
  renderArenaFrame,
} from './renderer';
import { SeededRng } from './rng';
import { DEFAULT_SETTINGS } from './storage';
import { BEAT_DELAY_SCALE, BossDirector, type ScheduledBeat } from './systems/BossDirector';
import { CameraRig } from './systems/CameraRig';
import { CombatResolver, DIFFICULTY_TUNING, STANCE_MODIFIERS } from './systems/CombatResolver';
import { InputBuffer } from './systems/InputBuffer';
import { ScoreSystem } from './systems/ScoreSystem';
import { VfxSystem } from './systems/VfxSystem';
import type {
  ActiveSlopAttack,
  AttackKind,
  BattleMode,
  BattlePhaseState,
  BattleResult,
  BossConfig,
  BossId,
  Difficulty,
  FastHudTelemetry,
  GameSettings,
  HudSnapshot,
  InputAction,
  PlayerPose,
  PlayerStance,
  SlopBeat,
  TelegraphType,
  TutorialHudState,
} from './types';

export const FIXED_DT = 1 / 120;
const TRAVEL_TIME_SCALE = 1.48;

export interface EngineOptions {
  bossId: BossId;
  difficulty: Difficulty;
  mode?: BattleMode;
  isBossRush?: boolean;
  rushIndex?: number;
  carryHp?: number;
  seed?: number;
  settings?: GameSettings;
  customPhrases?: string[];
  headless?: boolean;
  skipIntro?: boolean;
  onHudUpdate?: (hud: HudSnapshot) => void;
  onFastHudUpdate?: (fast: FastHudTelemetry) => void;
  onBattleEnd?: (result: BattleResult) => void;
}

const TUTORIAL_STEPS = [
  {
    title: '阶段 1/4 · 黄光完美弹反',
    instruction: '观察 Boss 蓄力动作与黄光 ✦，在文字刀抵达弹反线瞬间按 [SPACE / J / 左键] 完成 2 次完美弹反！',
    required: 2,
    hintKey: 'SPACE / 左键',
  },
  {
    title: '阶段 2/4 · 红光极限闪避',
    instruction: '红光激光 ✕ 不可弹反！在命中前一瞬间按 [K / SHIFT / 右键] 触发 2 次极限闪避反击！',
    required: 2,
    hintKey: 'K / 右键',
  },
  {
    title: '阶段 3/4 · 切换近身与破绽快斩',
    instruction: '按 [D] 切入「近身压制 (+30%)」，趁 Boss 出现「✦ 破绽」黄圈时按 [F] 打出 3 次破绽快斩！',
    required: 3,
    hintKey: 'D 切近身 → F 快斩',
  },
  {
    title: '阶段 4/4 · 失衡粉碎处决',
    instruction: 'Boss 逻辑已宕机 (失衡 100%)！按 [E / SPACE] 发动失衡处决，疯狂连斩粉碎 AI 味！',
    required: 1,
    hintKey: 'E / SPACE 处决',
  },
] as const;

export class SlopParryEngine {
  public readonly events = new CombatEventBus();
  public readonly rng: SeededRng;

  private boss: BossConfig;
  private difficulty: Difficulty;
  private mode: BattleMode;
  private isBossRush: boolean;
  private rushIndex: number;
  private headless: boolean;
  private settings: GameSettings;

  // Subsystems
  private inputBuffer = new InputBuffer();
  private score = new ScoreSystem();
  private vfx: VfxSystem;
  private camera: CameraRig;
  private director: BossDirector;

  // Callbacks
  private onHudUpdate?: (hud: HudSnapshot) => void;
  private onFastHudUpdate?: (fast: FastHudTelemetry) => void;
  private onBattleEnd?: (result: BattleResult) => void;

  // Fixed-step Timing
  private accumulator = 0;
  private time = 0;
  private elapsedFightSec = 0;
  private hitstopTimer = 0;
  private slowMoTimer = 0;
  private slowMoScale = 1;
  private lastPerfNowMs = 0;

  // State Machine
  private state: BattlePhaseState = 'intro';
  private stateTimer = 2.2;
  private storyStep = 0;
  private storySkipGuard = 0.3;
  private finalResult: BattleResult | null = null;
  private paused = false;

  // Boss State
  private bossHp: number;
  private bossHpTrail: number;
  private bossMaxHp: number;
  private bossDaze = 0;
  private bossMaxDaze: number;
  private bossDazeDecayDelay = 0;
  private bossDazeDecaying = false;
  private bossPhase: 1 | 2 = 1;
  private bossBanner: string | null = null;
  private bossBannerTimer = 0;
  private bossBubbleText: string | null = null;
  private bossBubbleTimer = 0;
  private bossHitFlash = 0;
  private bossWindup = 0;
  private bossLunge = 0;
  private bossTelegraphType: TelegraphType | null = null;
  private bossTelegraphKind: AttackKind | null = null;
  private bossTelegraphCharge = 0;
  private bossRecoveryTimer = 0;

  // Attack Scheduler
  private nextPatternTimer = 0.65;
  private pendingBeats: ScheduledBeat[] = [];
  private activeAttacks: ActiveSlopAttack[] = [];
  private nextAttackUid = 1;
  private activePatternRecovery = 1.45;
  private patternInFlight = false;

  // Player State
  private playerHp: number;
  private playerMaxHp: number;
  private playerPosture = 0;
  private playerPostureDelay = 0;
  private postureBreakTimer = 0;
  private playerStance: PlayerStance = 'far';
  private stanceCooldown = 0;
  private decibel = 0;
  private maxDecibel = 3000;
  private playerX: number;
  private playerY = PLAYER_BASE_Y;
  private parryLineX: number;
  private playerPose: PlayerPose = 'idle';
  private playerPoseTimer = 0;
  private playerHitFlash = 0;
  private playerBubbleText: string | null = null;
  private playerBubbleTimer = 0;
  private banterIndex = 0;
  private hurtLineIndex = 0;

  // Player Action Cooldowns & Locks
  private parryCooldown = 0;
  private parryActiveToggle = false;
  private dodgeCooldown = 0;
  private dodgeInvulnTimer = 0;
  private slashCooldown = 0;
  private slashLockTimer = 0;
  private parryArcTimer = 0;
  private parryArcSuccess = false;
  private chainParryPitch = 0;

  // Stun & Execution
  private stunDuration = 4.6;
  private stunRemaining = 0;
  private stunCycleCount = 0;
  private executeTimer = 0;
  private executeTotalTime = 2.8;
  private executeHits = 0;
  private executeMashCooldown = 0;
  private executeDamageBudget = 0;
  private executeDealtDamage = 0;
  private executeBanner = '';
  private executeAutoSlashAccum = 0;
  private executeIsUltimate = false;
  private executeCutAngle = -0.35;
  private wipeoutTimer = 0;

  // Boss Signature Ultimate
  private bossUltTriggeredCount = 0;
  private bossUltCooldown = 0;
  private bossUltAwaitingConfirm = false;
  private bossUltConfirmUnlockTimer = 0;
  private bossUltIntroTimer = 0;
  private bossUltIntroTotal = 1.8;
  private bossUltCountersDone = 0;
  private bossUltTokensBurned = 0;
  private bossUltDrainAccum = 0;
  private bossUltBanRisk = 0;

  // Interactive Tutorial State
  private tutorialStep = 0;
  private tutorialProgress = 0;
  private tutorialSpawnTimer = 0.8;

  // HUD Diff Key (avoids redundant React re-renders!)
  private lastHudKey = '';
  private fastHudAccum = 0;

  public constructor(opts: EngineOptions) {
    this.boss = BOSSES[opts.bossId];
    this.difficulty = opts.difficulty;
    this.mode = opts.mode ?? (opts.isBossRush ? 'boss_rush' : 'single');
    this.isBossRush = Boolean(opts.isBossRush || this.mode === 'boss_rush' || this.mode === 'campaign');
    this.rushIndex = opts.rushIndex ?? 0;
    this.headless = Boolean(opts.headless);
    this.settings = opts.settings ?? DEFAULT_SETTINGS;
    this.onHudUpdate = opts.onHudUpdate;
    this.onFastHudUpdate = opts.onFastHudUpdate;
    this.onBattleEnd = opts.onBattleEnd;

    this.rng = new SeededRng(opts.seed ?? 1337);
    this.vfx = new VfxSystem(this.rng.fork(101));
    this.camera = new CameraRig(this.rng.fork(202));
    this.director = new BossDirector(
      this.boss,
      this.difficulty,
      this.rng.fork(303),
      this.mode === 'custom_slop' ? (opts.customPhrases ?? []) : [],
    );

    this.applySettings(this.settings);

    const tune = DIFFICULTY_TUNING[this.difficulty];
    this.bossMaxHp = this.mode === 'tutorial' ? 9999 : Math.round(this.boss.maxHp * tune.hpMult);
    this.bossHp = this.bossMaxHp;
    this.bossHpTrail = this.bossMaxHp;
    this.bossMaxDaze = this.boss.maxDaze;

    this.playerMaxHp = tune.playerMaxHp;
    this.playerHp = this.playerMaxHp;
    if (opts.carryHp !== undefined && this.difficulty !== 'one_hit') {
      this.playerHp = Math.min(this.playerMaxHp, Math.max(45, opts.carryHp + 35));
    }

    this.playerX = getStancePlayerX(this.playerStance);
    this.parryLineX = getStanceParryLineX(this.playerStance);

    if (this.mode === 'tutorial') {
      this.state = 'fighting';
      this.tutorialStep = 0;
      this.tutorialProgress = 0;
      this.tutorialSpawnTimer = 0.75;
      this.bossBanner = '🎓 欢迎来到打工人去 AI 味训练场！按提示逐关演练！';
      this.bossBannerTimer = 4.0;
    } else if (opts.skipIntro) {
      this.state = 'fighting';
      this.nextPatternTimer = 0.45;
    } else {
      this.state = 'intro';
      this.storyStep = 0;
      this.stateTimer = 2.3;
      this.storySkipGuard = 0.3;
    }

    if (!this.headless) {
      sound.applySettings(this.settings);
      sound.startBgm(this.boss.audio, this.state === 'intro' ? 'intro' : 'phase1');
    }

    this.emitHud(true);
    this.emitFastHud();
  }

  public applySettings(next: GameSettings): void {
    this.settings = next;
    this.inputBuffer.setInputOffsetMs(next.inputOffsetMs);
    this.vfx.setReducedFlash(next.reducedFlash);
    this.camera.configureComfort(next.reducedFlash, next.reducedMotion);
    if (!this.headless) {
      sound.applySettings(next);
    }
    this.emitHud(true);
  }

  public destroy(): void {
    if (!this.headless) {
      sound.stopBgm();
      sound.setSlowMoFilter(false);
    }
    this.events.clear();
  }

  public setPaused(p: boolean): void {
    this.paused = p;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  // ===================== PUBLIC READ-ONLY TELEMETRY (FOR TESTS & BOTS) =====================

  public getState(): BattlePhaseState {
    return this.state;
  }

  public getSimTime(): number {
    return this.time;
  }

  public getBossHp(): number {
    return this.bossHp;
  }

  public getBossMaxHp(): number {
    return this.bossMaxHp;
  }

  public getBossDaze(): number {
    return this.bossDaze;
  }

  public getBossMaxDaze(): number {
    return this.bossMaxDaze;
  }

  public getPlayerHp(): number {
    return this.playerHp;
  }

  public getPlayerPosture(): number {
    return this.playerPosture;
  }

  public isPlayerPostureBroken(): boolean {
    return this.postureBreakTimer > 0;
  }

  public getPlayerStance(): PlayerStance {
    return this.playerStance;
  }

  public getBossRecoveryTimer(): number {
    return this.bossRecoveryTimer;
  }

  public getActiveAttacks(): readonly ActiveSlopAttack[] {
    return this.activeAttacks;
  }

  public getResult(): BattleResult | null {
    return this.finalResult;
  }

  public getScoreSystem(): ScoreSystem {
    return this.score;
  }

  public getVfxCounts(): { particles: number; shards: number; callouts: number; afterimages: number } {
    return {
      particles: this.vfx.particles.length,
      shards: this.vfx.shards.length,
      callouts: this.vfx.callouts.length,
      afterimages: this.vfx.afterimages.length,
    };
  }

  // ===================== PLAYER INPUT ENTRYPOINTS =====================

  private computeBacktrackSec(eventTimeStampMs?: number): number {
    if (eventTimeStampMs === undefined || this.lastPerfNowMs <= 0) return 0;
    const diffMs = this.lastPerfNowMs - eventTimeStampMs;
    if (diffMs < -40 || diffMs > 80) return 0;
    return diffMs / 1000;
  }

  public confirmBossUltimate(): void {
    if (this.paused) return;
    if (this.state !== 'boss_ult_intro' || !this.bossUltAwaitingConfirm) return;
    if (this.bossUltConfirmUnlockTimer > 0) return;

    if (!this.headless) sound.playUiClick();
    this.bossUltAwaitingConfirm = false;
    this.bossUltIntroTimer = 0.85;
    this.bossUltIntroTotal = 0.85;
    this.emitHud(true);
  }

  public advanceStoryDialogue(): boolean {
    if (this.storySkipGuard > 0) return true;
    if (this.state === 'intro') {
      if (!this.headless) sound.playUiClick();
      if (this.storyStep === 0) {
        this.storyStep = 1;
        this.stateTimer = 2.0;
        this.storySkipGuard = 0.25;
        this.emitHud(true);
      } else {
        this.state = 'fighting';
        this.nextPatternTimer = 0.55;
        if (!this.headless) sound.setBgmSection('phase1');
        this.emitHud(true);
      }
      return true;
    }
    if (this.state === 'phase_shift') {
      if (!this.headless) sound.playUiClick();
      if (this.storyStep === 0) {
        this.storyStep = 1;
        this.stateTimer = 1.85;
        this.storySkipGuard = 0.25;
        this.emitHud(true);
      } else {
        this.startBossUltimate();
      }
      return true;
    }
    return false;
  }

  public triggerParryOrContext(eventTimeStampMs?: number): void {
    if (this.paused) return;
    if (!this.headless) sound.unlock();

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

    this.inputBuffer.push('parry', this.time, this.computeBacktrackSec(eventTimeStampMs));
    this.processInputBuffer();
  }

  public triggerDodge(eventTimeStampMs?: number): void {
    if (this.paused) return;
    if (!this.headless) sound.unlock();
    if (this.state === 'executing') {
      this.performExecutionMashSlash(true);
      return;
    }
    if (this.state !== 'fighting' && this.state !== 'boss_ult_active') return;

    this.inputBuffer.push('dodge', this.time, this.computeBacktrackSec(eventTimeStampMs));
    this.processInputBuffer();
  }

  public triggerQuickSlash(eventTimeStampMs?: number): void {
    if (this.paused) return;
    if (!this.headless) sound.unlock();
    if (this.state === 'executing') {
      this.performExecutionMashSlash(true);
      return;
    }
    if (this.state !== 'fighting' && this.state !== 'stunned' && this.state !== 'boss_ult_active') {
      return;
    }

    this.inputBuffer.push('slash', this.time, this.computeBacktrackSec(eventTimeStampMs));
    this.processInputBuffer();
  }

  public triggerExecuteOrUltimate(): void {
    if (this.paused) return;
    if (!this.headless) sound.unlock();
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
      this.decibel >= this.maxDecibel &&
      this.mode !== 'tutorial'
    ) {
      this.decibel = 0;
      this.startExecution(true);
    }
  }

  public setStance(next: PlayerStance): void {
    if (this.paused) return;
    if (this.state !== 'fighting' && this.state !== 'boss_ult_active' && this.state !== 'stunned') return;
    if (this.postureBreakTimer > 0 || this.slashLockTimer > 0 || this.stanceCooldown > 0) return;
    if (this.playerStance === next) return;

    const prev = this.playerStance;
    this.playerStance = next;
    this.stanceCooldown = 0.18;
    this.parryLineX = getStanceParryLineX(next);

    // Update targetX of any incoming attacks slightly so visuals align with new parry line
    for (const atk of this.activeAttacks) {
      if (!atk.resolved) {
        atk.targetX = this.parryLineX;
      }
    }

    if (!this.headless) sound.playStanceShift(next === 'close');
    this.vfx.spawnAfterimage({
      x: this.playerX,
      y: this.playerY,
      pose: next === 'close' ? 'counter' : 'dodge',
      alpha: 0.72,
      color: next === 'close' ? '#FF6B00' : '#00F0FF',
      facing: 1,
    });
    this.vfx.spawnCallout(
      next === 'close' ? '近身压制 (+30%)' : '游离后撤 (回架势x2)',
      undefined,
      getStancePlayerX(next),
      PLAYER_BASE_Y - 122,
      next === 'close' ? '#FF6B00' : '#00F0FF',
      '#090a0f',
      0.78,
    );
    this.events.emit('stance:change', { from: prev, to: next });
    this.emitHud(true);
  }

  public toggleStance(): void {
    this.setStance(this.playerStance === 'close' ? 'far' : 'close');
  }

  /** Headless convenience for deterministic automated tests & bots */
  public injectAction(action: InputAction): void {
    if (action === 'parry') this.triggerParryOrContext();
    else if (action === 'dodge') this.triggerDodge();
    else if (action === 'slash') this.triggerQuickSlash();
    else if (action === 'execute') this.triggerExecuteOrUltimate();
    else if (action === 'stance_close') this.setStance('close');
    else if (action === 'stance_far') this.setStance('far');
    else if (action === 'confirm') {
      if (!this.advanceStoryDialogue()) this.confirmBossUltimate();
    }
  }

  private processInputBuffer(): void {
    this.inputBuffer.prune(this.time);
    while (this.inputBuffer.hasPending()) {
      const next = this.inputBuffer.peek()!;
      if (this.postureBreakTimer > 0) {
        // Cannot act while staggered from Posture Break!
        break;
      }
      if (next.action === 'parry') {
        if (this.parryCooldown > 0 || this.slashLockTimer > 0) break;
        this.inputBuffer.shift();
        this.executeParry(next.inputSimTime);
      } else if (next.action === 'dodge') {
        if (this.dodgeCooldown > 0 || this.slashLockTimer > 0) break;
        this.inputBuffer.shift();
        this.executeDodge(next.inputSimTime);
      } else if (next.action === 'slash') {
        if (this.slashCooldown > 0) break;
        this.inputBuffer.shift();
        this.executeQuickSlash();
      } else {
        this.inputBuffer.shift();
      }
    }
  }

  // ===================== CORE P1 COMBAT RESOLUTION =====================

  private executeParry(inputSimTime: number): void {
    this.parryActiveToggle = !this.parryActiveToggle;
    this.playerPose = this.parryActiveToggle ? 'parry_up' : 'parry_down';
    this.playerPoseTimer = 0.25;
    this.parryArcTimer = 0.22;
    this.parryArcSuccess = false;
    this.playerX = getStancePlayerX(this.playerStance) + 34;

    const spamScale = this.inputBuffer.getParrySpamScale(this.time);
    const resolution = CombatResolver.resolveParry(this.activeAttacks, inputSimTime, {
      difficulty: this.difficulty,
      spamScale,
      windowAssistMs: this.settings.windowAssistMs,
    });

    const stanceMod = STANCE_MODIFIERS[this.playerStance];

    if (resolution.outcome === 'perfect') {
      const atk = resolution.attack;
      atk.resolved = true;
      atk.resolution = 'perfect';
      this.parryCooldown = 0; // Chain parry heaven on true Perfect Parry!
      this.parryArcSuccess = true;
      this.inputBuffer.resetParrySpam();

      const beatInfo = sound.getBeatInfo(this.time, this.boss.audio.bpm);
      const onBeat = CombatResolver.isOnBeat(beatInfo.proximityMs);

      this.score.perfectParries++;
      if (onBeat) this.score.onBeatParries++;
      if (this.playerStance === 'close') this.score.closeStanceParries++;
      this.chainParryPitch++;
      this.score.combo++;
      this.score.maxCombo = Math.max(this.score.maxCombo, this.score.combo);
      this.score.slopCrushed++;
      this.score.recordCrushed(atk.text);

      // Recover Player Posture cleanly on Perfect Parry!
      this.recoverPlayerPosture(onBeat ? 34 : 28);

      const beatMult = onBeat ? 1.22 : 1.0;
      const styleGain = Math.round((130 + Math.min(this.score.combo, 15) * 10) * stanceMod.styleMult * beatMult);
      this.score.addStyle(styleGain);
      this.addDecibel(Math.round(340 * stanceMod.styleMult * beatMult));

      // Juice!
      if (!this.headless) sound.playPerfectParry(this.chainParryPitch, onBeat);
      this.hitstopTimer = onBeat ? 0.085 : 0.07;
      this.camera.triggerImpactFrame(0.052, onBeat ? '#00F0FF' : this.score.combo >= 5 ? '#00F0FF' : '#D8FF00');
      this.camera.triggerShake(onBeat ? 22 : 18, 1, this.parryActiveToggle ? -0.4 : 0.4);
      this.camera.punchZoom(onBeat ? 1.11 : 1.08, this.parryActiveToggle ? -0.025 : 0.025, -18, 0.95);

      this.vfx.spawnShatteredWords(atk.text, atk.x, atk.y, onBeat ? '#00F0FF' : '#D8FF00', '#090a0f');
      this.vfx.spawnParryExplosion(this.parryLineX, atk.y, '#D8FF00', true, this.parryActiveToggle, onBeat);

      const dazeGain = atk.dazeOnParry * (1 + Math.min(0.28, this.score.combo * 0.025)) * stanceMod.dazeMult * beatMult;
      const hpDmg = Math.round((34 + Math.min(20, this.score.combo * 1.8)) * stanceMod.parryDmgMult * beatMult);
      this.dealBossDamage(hpDmg, dazeGain, true);

      // Brief punish window opens if no immediate attack follows!
      const moreImmediate = this.activeAttacks.some((a) => !a.resolved && a.impactTime - this.time < 0.75);
      if (!moreImmediate && this.pendingBeats.length === 0) {
        this.bossRecoveryTimer = Math.max(this.bossRecoveryTimer, 1.35);
      }

      const praise =
        atk.retort ??
        (this.score.combo >= 8 ? '绝杀弹反!!' : this.score.combo >= 4 ? '连弹粉碎!' : 'PERFECT PARRY!');
      const subLabel = onBeat
        ? `♪ ON-BEAT 踩拍共振! · 失衡 +${Math.round(dazeGain)}%`
        : `PERFECT (${Math.round(resolution.errorMs)}ms) · 失衡 +${Math.round(dazeGain)}%`;

      this.vfx.spawnCallout(
        praise,
        subLabel,
        this.parryLineX + 34,
        atk.y - 54,
        onBeat ? '#00F0FF' : '#D8FF00',
        '#090a0f',
        onBeat ? 1.24 : 1.12,
      );

      this.events.emit('parry:perfect', {
        x: this.parryLineX,
        y: atk.y,
        text: atk.text,
        retort: atk.retort,
        dazeGain,
        hpDmg,
        combo: this.score.combo,
        onBeat,
        errorMs: resolution.errorMs,
        stance: this.playerStance,
      });

      if (this.state === 'boss_ult_active') {
        this.registerBossUltCounter(true);
      }
      if (this.mode === 'tutorial' && this.tutorialStep === 0) {
        this.advanceTutorialProgress();
      }
      if (this.score.combo >= 3 && this.score.combo % 3 === 0) {
        this.triggerPlayerBanter();
      }

      if (!moreImmediate) {
        this.playerPose = 'counter';
        this.playerX = getStancePlayerX(this.playerStance) + 108;
        this.vfx.spawnAfterimage({
          x: getStancePlayerX(this.playerStance) + 34,
          y: PLAYER_BASE_Y,
          pose: 'counter',
          alpha: 0.85,
          color: onBeat ? '#00F0FF' : '#D8FF00',
          facing: 1,
        });
      }
      return;
    }

    if (resolution.outcome === 'guard') {
      const atk = resolution.attack;
      atk.resolved = true;
      atk.resolution = 'guard';
      this.parryCooldown = 0.14;
      this.parryArcSuccess = true;
      this.score.guards++;
      this.chainParryPitch = 0;
      this.score.combo++;
      this.score.maxCombo = Math.max(this.score.maxCombo, this.score.combo);
      this.score.slopCrushed++;
      this.score.recordCrushed(atk.text);

      // Guard costs Player Posture (+26) and chips HP slightly if Posture is already critical!
      const postureCost = 26;
      if (this.playerPosture >= 80 && this.playerHp > 1 && this.difficulty !== 'one_hit' && this.mode !== 'tutorial') {
        const chip = 3;
        this.playerHp = Math.max(1, this.playerHp - chip);
        this.score.damageTaken += chip;
      }
      this.addPlayerPosture(postureCost);

      if (!this.headless) sound.playGuard();
      this.hitstopTimer = 0.032;
      this.camera.triggerShake(8, -1, 0);
      this.score.addStyle(38);
      this.addDecibel(105);

      this.vfx.spawnParryExplosion(this.parryLineX, atk.y, '#FFFFFF', false, this.parryActiveToggle, false);
      this.vfx.spawnShatteredWords(atk.text, atk.x, atk.y, '#FFFFFF', '#1c2030');
      this.dealBossDamage(Math.round(16 * stanceMod.parryDmgMult), atk.dazeOnParry * 0.36, false);

      const timingHint = resolution.errorMs > 0 ? '偏早 · 稍晚一拍完美弹反' : '偏晚 · 稍早一拍完美弹反';
      this.vfx.spawnCallout(
        'GUARD · 架势+26',
        timingHint,
        this.parryLineX + 24,
        atk.y - 46,
        '#FFFFFF',
        '#090a0f',
        0.86,
      );

      this.events.emit('parry:guard', {
        x: this.parryLineX,
        y: atk.y,
        text: atk.text,
        postureCost,
        errorMs: resolution.errorMs,
      });
      return;
    }

    if (resolution.outcome === 'red_warning') {
      this.parryCooldown = 0.32;
      this.score.whiffs++;
      const spamLevel = this.inputBuffer.recordParrySpam(this.time);
      this.addPlayerPosture(22);
      if (!this.headless) sound.playGuard();

      if (this.state === 'boss_ult_active' && this.boss.ultimate.kind === 'claude_cn_ban_scan') {
        this.bossUltBanRisk = Math.min(100, this.bossUltBanRisk + 22);
        this.vfx.spawnCallout(
          '中文红光触发风控 +22%!',
          '切勿弹反中文 · 请按 [K / 右键] 闪避藏 IP!',
          this.parryLineX + 36,
          PLAYER_BASE_Y - 125,
          '#FF2A4B',
          '#090a0f',
          0.95,
        );
      } else {
        this.vfx.spawnCallout(
          '红光不可弹反!',
          '请按 [K / 右键] 闪避!',
          this.parryLineX + 24,
          PLAYER_BASE_Y - 120,
          '#FF2A4B',
          '#090a0f',
          0.94,
        );
      }
      this.events.emit('parry:whiff', { postureCost: 22, spamLevel, wasRedWarning: true });
      return;
    }

    // Whiffed Parry: Sekiro anti-spam window decay + posture penalty + recovery cooldown
    this.parryCooldown = 0.3;
    this.chainParryPitch = 0;
    this.score.whiffs++;
    const spamLevel = this.inputBuffer.recordParrySpam(this.time);
    const posturePenalty = 16 + Math.min(12, (spamLevel - 1) * 5);
    this.addPlayerPosture(posturePenalty);
    if (!this.headless) sound.playSlash(0.95);
    if (spamLevel >= 2) {
      this.vfx.spawnCallout(
        '空弹过频! 判定收窄',
        `架势 +${posturePenalty}`,
        getStancePlayerX(this.playerStance),
        PLAYER_BASE_Y - 115,
        '#FF6B00',
        '#090a0f',
        0.78,
      );
    }
    this.events.emit('parry:whiff', { postureCost: posturePenalty, spamLevel, wasRedWarning: false });
  }

  private executeDodge(inputSimTime: number): void {
    this.dodgeCooldown = 0.54;
    this.dodgeInvulnTimer = 0.22;
    this.playerPose = 'dodge';
    this.playerPoseTimer = 0.28;
    const baseX = getStancePlayerX(this.playerStance);
    this.playerX = baseX - 72;

    this.vfx.spawnDodgeTrail(baseX, PLAYER_BASE_Y, 'dodge', '#00F0FF');

    const res = CombatResolver.resolveDodge(this.activeAttacks, inputSimTime, {
      difficulty: this.difficulty,
      windowAssistMs: this.settings.windowAssistMs,
    });

    if (res.outcome === 'extreme') {
      const atk = res.attack;
      atk.resolved = true;
      atk.resolution = 'evaded';
      this.inputBuffer.resetParrySpam();

      const beatInfo = sound.getBeatInfo(this.time, this.boss.audio.bpm);
      const onBeat = CombatResolver.isOnBeat(beatInfo.proximityMs);
      const stanceMod = STANCE_MODIFIERS[this.playerStance];

      this.score.extremeEvasions++;
      this.score.combo++;
      this.score.maxCombo = Math.max(this.score.maxCombo, this.score.combo);
      this.score.addStyle(Math.round(115 * stanceMod.styleMult * (onBeat ? 1.2 : 1)));
      this.addDecibel(Math.round(330 * stanceMod.styleMult));
      this.score.slopCrushed++;
      this.score.recordCrushed(atk.text);
      this.recoverPlayerPosture(18);

      if (!this.headless) sound.playExtremeEvasion();
      this.triggerSlowMo(0.24, 0.4);
      this.camera.triggerShake(13, 1, -0.3);
      this.camera.punchZoom(1.07, -0.02, -16, 0.8);

      this.vfx.spawnCallout(
        atk.retort ? `极限闪避 · ${atk.retort}` : '极限闪避!',
        onBeat ? '♪ ON-BEAT EXTREME EVASION!' : 'EXTREME EVASION',
        baseX + 14,
        PLAYER_BASE_Y - 125,
        '#00F0FF',
        '#090a0f',
        1.14,
      );

      this.vfx.spawnShatteredWords(atk.text, atk.x, atk.y, '#00F0FF', '#0b1021');
      this.dealBossDamage(
        Math.round(42 * stanceMod.parryDmgMult),
        atk.dazeOnParry * stanceMod.dazeMult,
        true,
      );
      this.vfx.spawnParticle({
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

      const moreImmediate = this.activeAttacks.some((a) => !a.resolved && a.impactTime - this.time < 0.75);
      if (!moreImmediate && this.pendingBeats.length === 0) {
        this.bossRecoveryTimer = Math.max(this.bossRecoveryTimer, 1.3);
      }

      this.events.emit('dodge:extreme', {
        x: atk.x,
        y: atk.y,
        text: atk.text,
        retort: atk.retort,
        kind: atk.kind,
        errorMs: res.errorMs,
        onBeat,
      });

      if (this.state === 'boss_ult_active') {
        this.registerBossUltCounter(atk.kind === 'dodge');
      }
      if (this.mode === 'tutorial' && this.tutorialStep === 1 && atk.kind === 'dodge') {
        this.advanceTutorialProgress();
      }
      if (this.score.extremeEvasions % 2 === 1) {
        this.triggerPlayerBanter();
      }
    } else {
      // Normal Dodge: survival i-frames ONLY! ZERO boss damage, ZERO daze, ZERO decibel, ZERO style!
      this.score.normalDodges++;
      this.addPlayerPosture(12);
      if (!this.headless) sound.playSlash(0.8);
      this.events.emit('dodge:normal', { postureCost: 12 });
    }
  }

  private executeQuickSlash(): void {
    this.slashCooldown = 0.38;
    // P1 Fix: Quick Slash commits player into recovery frames where Parry/Dodge are LOCKED!
    this.slashLockTimer = 0.28;
    this.playerPose = 'slash';
    this.playerPoseTimer = 0.26;
    const baseX = getStancePlayerX(this.playerStance);
    this.playerX = baseX + 86;
    this.addPlayerPosture(10);

    const stanceMod = STANCE_MODIFIERS[this.playerStance];
    const inRecoveryWindow = this.bossRecoveryTimer > 0 || this.state === 'stunned';

    if (!this.headless) sound.playSlash(inRecoveryWindow ? 1.28 : 0.78);

    if (inRecoveryWindow) {
      // Full punish damage during Boss Recovery Window or Stun!
      const dmg = Math.round((this.state === 'stunned' ? 24 : 22) * stanceMod.slashDmgMult);
      const daze = this.state === 'stunned' ? 0 : Math.round(6 * stanceMod.dazeMult);
      this.dealBossDamage(dmg, daze, false);
      this.addDecibel(Math.round(100 * stanceMod.styleMult));
      this.score.addStyle(Math.round(42 * stanceMod.styleMult));
      this.camera.triggerShake(7, 1, 0);
      this.vfx.spawnQuickSlashSparks(BOSS_BASE_X, BOSS_BASE_Y, true);
      this.vfx.spawnCallout(
        `破绽快斩 -${dmg}!`,
        this.playerStance === 'close' ? '近身压制 +40%' : undefined,
        BOSS_BASE_X - 100,
        BOSS_BASE_Y - 88,
        '#D8FF00',
        '#090a0f',
        0.84,
      );

      if (this.mode === 'tutorial' && this.tutorialStep === 2 && this.playerStance === 'close') {
        this.advanceTutorialProgress();
      }
      this.events.emit('slash:hit', { damage: dmg, daze, inRecoveryWindow: true, stance: this.playerStance });
    } else {
      // Armored / Neutral Boss: heavily resisted glance damage & ZERO daze!
      const dmg = Math.max(3, Math.round(5 * stanceMod.slashDmgMult));
      this.dealBossDamage(dmg, 0, false);
      this.addDecibel(12);
      this.vfx.spawnQuickSlashSparks(BOSS_BASE_X, BOSS_BASE_Y, false);
      this.vfx.spawnCallout(
        `-${dmg} 减伤`,
        '等待 Boss 收招破绽再快斩!',
        BOSS_BASE_X - 90,
        BOSS_BASE_Y - 80,
        '#94a3b8',
        '#090a0f',
        0.72,
      );
      this.events.emit('slash:hit', { damage: dmg, daze: 0, inRecoveryWindow: false, stance: this.playerStance });
    }
  }

  private addPlayerPosture(amount: number): void {
    if (this.mode === 'tutorial' && this.tutorialStep < 2) {
      this.playerPosture = Math.min(75, this.playerPosture + amount * 0.5);
      return;
    }
    this.playerPosture = Math.min(100, this.playerPosture + amount);
    this.playerPostureDelay = 0.85;
    if (this.playerPosture >= 100 && this.postureBreakTimer <= 0) {
      this.triggerPlayerPostureBreak();
    }
  }

  private recoverPlayerPosture(amount: number): void {
    this.playerPosture = Math.max(0, this.playerPosture - amount);
  }

  private triggerPlayerPostureBreak(): void {
    this.postureBreakTimer = 0.68;
    this.score.postureBreaks++;
    this.score.combo = 0;
    this.chainParryPitch = 0;
    this.playerPose = 'posture_broken';
    this.playerPoseTimer = 0.68;
    this.inputBuffer.clearQueue();

    if (!this.headless) sound.playPostureBreak();
    this.camera.triggerShake(18, -1, 0.3);
    this.vfx.spawnCallout(
      '架势崩溃!!',
      '硬直中 · 完美弹反可大幅恢复架势!',
      getStancePlayerX(this.playerStance) + 12,
      PLAYER_BASE_Y - 128,
      '#FF2A4B',
      '#090a0f',
      1.12,
    );
    this.events.emit('player:posture_break', { duration: 0.68 });
    this.emitHud(true);
  }

  // ===================== EXECUTION & STUN SYSTEM =====================

  private triggerDazeBreak(): void {
    this.bossDaze = this.bossMaxDaze;
    this.bossDazeDecaying = false;
    this.state = 'stunned';
    this.stunRemaining = this.mode === 'tutorial' ? 99 : this.stunDuration;
    this.pendingBeats = [];
    for (const a of this.activeAttacks) {
      if (!a.resolved) {
        a.resolved = true;
        this.vfx.spawnShatteredWords(a.text, a.x, a.y, '#D8FF00', '#090a0f');
      }
    }
    this.activeAttacks = [];

    if (!this.headless) {
      sound.playDazeBreak();
      sound.setSlowMoFilter(true);
    }
    this.hitstopTimer = 0.14;
    this.camera.triggerImpactFrame(0.09, '#00F0FF');
    this.triggerSlowMo(0.32, 0.72);
    this.camera.triggerShake(26, 1, 0);
    this.camera.punchZoom(1.1, -0.02, -26, 1);

    this.bossBanner = `💥 ${this.boss.name} 逻辑宕机 · 失衡处决就绪！`;
    this.bossBannerTimer = 4.2;
    this.vfx.spawnCallout(
      'DAZE BREAK!!',
      '失衡 100% · 按 [SPACE / E] 粉碎处决!',
      640,
      260,
      '#D8FF00',
      '#090a0f',
      1.38,
    );
    this.events.emit('boss:daze_break', { cycle: this.stunCycleCount + 1 });
    this.emitHud(true);
  }

  private startExecution(isUltimate: boolean): void {
    this.state = 'executing';
    this.executeIsUltimate = isUltimate;
    this.executeTotalTime = isUltimate ? 2.8 : 3.05;
    this.executeTimer = this.executeTotalTime;
    this.executeHits = 0;
    this.executeMashCooldown = 0;
    this.executeAutoSlashAccum = 0;

    // Hard Damage Budget: Stun Execution <= 20% Max HP, Decibel Ult <= 18% Max HP
    this.executeDamageBudget = Math.round(this.bossMaxHp * (isUltimate ? 0.18 : 0.2));
    this.executeDealtDamage = 0;
    this.executeBanner = isUltimate
      ? `喧响终结技 // ${this.boss.executionName}`
      : `失衡处决 // ${this.boss.executionName}`;

    for (const a of this.activeAttacks) {
      if (!a.resolved) {
        a.resolved = true;
        this.vfx.spawnShatteredWords(a.text, a.x, a.y, '#00F0FF', '#090a0f');
      }
    }
    this.activeAttacks = [];
    this.pendingBeats = [];

    if (!this.headless) {
      sound.playDazeBreak();
      sound.setSlowMoFilter(false);
    }
    this.camera.triggerImpactFrame(0.08, isUltimate ? '#FF2A4B' : '#D8FF00');
    this.camera.applyExecutionStage(0);
    this.camera.triggerShake(22, 1, -0.4);

    this.events.emit('execution:start', { isUltimate });
    this.performExecutionMashSlash(false);
    this.emitHud(true);
  }

  private performExecutionMashSlash(fromPlayerInput: boolean): void {
    if (fromPlayerInput && this.executeMashCooldown > 0) return;
    if (fromPlayerInput) {
      this.executeMashCooldown = 0.11;
    }

    this.executeHits++;
    this.score.combo++;
    this.score.maxCombo = Math.max(this.score.maxCombo, this.score.combo);
    this.score.addStyle(40);

    const lines = this.boss.executionLines;
    const progress = 1 - this.executeTimer / this.executeTotalTime;
    const lineIdx = progress < 0.35 ? 0 : progress < 0.7 ? 1 : 2;
    this.executeBanner = lines[lineIdx]!;

    // 3-Stage Widescreen Execution Camera Track!
    this.camera.applyExecutionStage(progress);

    if (!this.headless) sound.playExecuteSlash(this.executeHits);
    this.playerPose = 'execute';
    this.playerPoseTimer = 0.16;

    const angle = (this.executeHits * 1.45) % (Math.PI * 2);
    this.playerX = BOSS_BASE_X + Math.cos(angle) * 200 - 60;
    this.playerY = BOSS_BASE_Y + Math.sin(angle) * 75 + 45;
    this.executeCutAngle = (this.rng.next() - 0.5) * 1.8;

    this.vfx.spawnAfterimage({
      x: this.playerX,
      y: this.playerY,
      pose: 'execute',
      alpha: 0.9,
      color: this.executeHits % 2 === 0 ? '#00F0FF' : '#D8FF00',
      facing: 1,
    });

    this.vfx.spawnExecutionSlash(BOSS_BASE_X, BOSS_BASE_Y, this.executeCutAngle, this.executeHits);

    const junkWord = this.boss.slopPreview[this.executeHits % this.boss.slopPreview.length] ?? '八股';
    this.vfx.spawnShatteredWords(
      junkWord.slice(0, 5),
      BOSS_BASE_X + (this.rng.next() - 0.5) * 80,
      BOSS_BASE_Y + (this.rng.next() - 0.5) * 80,
      '#D8FF00',
      '#090a0f',
      false,
    );

    const slashCap = Math.round(this.executeDamageBudget * 0.58);
    const remainingSlashBudget = Math.max(0, slashCap - this.executeDealtDamage);
    const rawPerHit = Math.round(slashCap / 10);
    const actualHitDmg = Math.min(remainingSlashBudget, rawPerHit);
    if (actualHitDmg > 0) {
      this.executeDealtDamage += actualHitDmg;
      this.bossHp = Math.max(1, this.bossHp - actualHitDmg);
    }

    this.bossHitFlash = 1;
    this.camera.triggerShake(13, Math.cos(this.executeCutAngle), Math.sin(this.executeCutAngle));
    this.emitHud();
  }

  private finishExecutionCleave(): void {
    if (!this.headless) sound.playFinisherBoom();
    this.hitstopTimer = 0.16;
    this.camera.triggerImpactFrame(0.11, '#D8FF00');
    this.camera.triggerShake(34, 1, 0.3);

    const mashFactor = Math.min(1, 0.58 + (this.executeHits / 14) * 0.42);
    const targetTotalDmg = Math.round(this.executeDamageBudget * mashFactor);
    const finalCleaveDmg = Math.max(45, targetTotalDmg - this.executeDealtDamage);
    const totalShownDmg = this.executeDealtDamage + finalCleaveDmg;

    this.bossHp = this.mode === 'tutorial' ? 0 : Math.max(0, this.bossHp - finalCleaveDmg);
    this.bossDaze = 0;
    this.bossHitFlash = 1;

    if (!this.executeIsUltimate) {
      this.stunCycleCount++;
      const scale = Math.min(1.45, 1 + this.stunCycleCount * 0.18);
      this.bossMaxDaze = Math.round(this.boss.maxDaze * scale);
    }

    [-0.55, 0.55].forEach((ang) => {
      this.vfx.spawnParticle({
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

    this.vfx.spawnParticle({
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

    this.vfx.spawnCallout(
      `粉碎终结 -${totalShownDmg}!`,
      this.boss.executionLines[2],
      BOSS_BASE_X - 110,
      BOSS_BASE_Y - 120,
      '#D8FF00',
      '#090a0f',
      1.3,
    );

    this.playerX = getStancePlayerX(this.playerStance);
    this.playerY = PLAYER_BASE_Y;
    this.playerPose = 'idle';
    this.camera.punchZoom(1, 0, 0, 0);

    this.events.emit('execution:finish', { totalDamage: totalShownDmg, hits: this.executeHits });

    if (this.mode === 'tutorial') {
      this.tutorialProgress = 1;
      this.enterWipeout();
      return;
    }

    if (this.bossHp <= 0) {
      this.enterWipeout();
    } else {
      this.state = 'fighting';
      this.checkPhase2Transition();
      if (this.state === 'fighting') {
        this.nextPatternTimer = 0.85;
      }
      this.emitHud(true);
    }
  }

  // ===================== BOSS SIGNATURE ULTIMATE =====================

  private startBossUltimate(): void {
    const ult = this.boss.ultimate;
    this.state = 'boss_ult_intro';
    this.bossUltTriggeredCount++;
    this.bossUltCooldown = 16;
    const isFirstTrigger = this.bossUltTriggeredCount === 1 && !this.headless;

    this.bossUltAwaitingConfirm = isFirstTrigger;
    this.bossUltConfirmUnlockTimer = isFirstTrigger ? 0.45 : 0;
    this.bossUltIntroTimer = isFirstTrigger ? 0 : 1.5;
    this.bossUltIntroTotal = isFirstTrigger ? 0.85 : 1.5;

    this.bossUltCountersDone = 0;
    this.bossUltTokensBurned = 0;
    this.bossUltDrainAccum = 0;
    this.bossUltBanRisk = ult.kind === 'claude_cn_ban_scan' ? 14 : 0;

    this.pendingBeats = [];
    this.activeAttacks = [];

    if (!this.headless) {
      sound.playBossUltStart();
      sound.setSlowMoFilter(true);
      sound.setBgmSection('ult', true);
    }
    this.bossWindup = 1.1;
    this.camera.punchZoom(1.07, -0.02, -14, 0.85);
    this.camera.triggerShake(18, -1, 0);
    this.bossBanner = `⚠ BOSS 大招发动：${ult.name}`;
    this.bossBannerTimer = 2.6;
    this.events.emit('boss:ult_start', { count: this.bossUltTriggeredCount });
    this.emitHud(true);
  }

  private launchBossUltimatePhase(): void {
    const ult = this.boss.ultimate;
    this.state = 'boss_ult_active';
    if (!this.headless) sound.setSlowMoFilter(false);
    this.camera.punchZoom(1.03, 0, 0, 0);
    this.bossBanner = ult.activeReminder;
    this.bossBannerTimer = 12;

    const tune = DIFFICULTY_TUNING[this.difficulty];
    let cursor = this.time;
    for (const beat of ult.beats) {
      cursor += (beat.delay * BEAT_DELAY_SCALE) / tune.speedMult;
      this.pendingBeats.push({ triggerAt: cursor, beat, patternId: `ult_${ult.kind}` });
    }
    this.emitHud(true);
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
    } else {
      this.emitHud(true);
    }
  }

  private breakBossUltimate(): void {
    const ult = this.boss.ultimate;
    this.state = 'fighting';
    this.pendingBeats = [];
    for (const a of this.activeAttacks) {
      if (!a.resolved) {
        a.resolved = true;
        this.vfx.spawnShatteredWords(a.text, a.x, a.y, '#D8FF00', '#090a0f');
      }
    }
    this.activeAttacks = [];

    if (!this.headless) {
      sound.playBossUltBreak();
      sound.setBgmSection('phase2');
    }
    this.hitstopTimer = 0.14;
    this.camera.triggerImpactFrame(0.1, '#00F0FF');
    this.camera.triggerShake(26, 1, 0);
    this.camera.punchZoom(1.1, 0, -20, 1);

    this.addDecibel(600);
    this.score.addStyle(240);
    this.bossBanner = ult.breakCallout;
    this.bossBannerTimer = 2.6;
    this.bossRecoveryTimer = 1.65;

    this.vfx.spawnCallout('大招打断!!', ult.breakCallout, 640, 250, '#00F0FF', '#090a0f', 1.35);
    this.events.emit('boss:ult_break', { breakCallout: ult.breakCallout });

    this.dealBossDamage(95, 34, true);
    if (this.state === 'fighting') {
      this.nextPatternTimer = 1.15;
    }
    this.emitHud(true);
  }

  private updateBossUltimateActive(dt: number, realDt: number): void {
    const ult = this.boss.ultimate;

    if (ult.kind === 'deepseek_thunder_think') {
      this.bossUltTokensBurned += Math.round(5200 * realDt);
      this.bossUltDrainAccum += realDt;
      if (this.bossUltDrainAccum >= 0.72) {
        this.bossUltDrainAccum = 0;
        if (this.playerHp > 1) {
          this.playerHp = Math.max(1, this.playerHp - 2);
          this.score.damageTaken += 2;
          this.playerHitFlash = 0.35;
          this.vfx.spawnCallout(
            '-2 TOKEN 抽干',
            undefined,
            getStancePlayerX(this.playerStance),
            PLAYER_BASE_Y - 96,
            '#00E5FF',
            '#090a0f',
            0.72,
          );
        }
      }
    }

    if (ult.kind === 'claude_cn_ban_scan') {
      this.bossUltBanRisk = Math.min(100, this.bossUltBanRisk + 9.2 * realDt);
      if (this.bossUltBanRisk >= 100) {
        this.triggerClaudeBanPenalty();
        return;
      }
    }

    while (this.pendingBeats.length > 0 && this.time >= this.pendingBeats[0]!.triggerAt) {
      const next = this.pendingBeats.shift()!;
      this.spawnAttackBeat(next.beat);
    }

    this.updateActiveAttacks(dt);

    if (
      this.state === 'boss_ult_active' &&
      this.pendingBeats.length === 0 &&
      this.activeAttacks.every((a) => a.resolved)
    ) {
      this.state = 'fighting';
      if (!this.headless) sound.setBgmSection('phase2');
      this.bossBanner = 'Boss 大招结束，重整节奏反击！';
      this.bossBannerTimer = 1.8;
      this.bossRecoveryTimer = 1.3;
      this.nextPatternTimer = 1.05;
      this.emitHud(true);
    }
  }

  private triggerClaudeBanPenalty(): void {
    this.state = 'fighting';
    this.pendingBeats = [];
    this.activeAttacks = [];
    const penalty = Math.round(36 * DIFFICULTY_TUNING[this.difficulty].dmgMult);
    this.playerHp = Math.max(0, this.playerHp - penalty);
    this.score.damageTaken += penalty;
    this.score.combo = 0;
    this.playerHitFlash = 1;
    this.playerPose = 'hurt';
    this.playerPoseTimer = 0.45;

    if (!this.headless) {
      sound.playFinisherBoom();
      sound.setBgmSection('phase2');
    }
    this.camera.triggerShake(26, -1, 0.3);
    this.bossBanner = '🚫 ACCOUNT SUSPENDED · 检测到中文遭封号重击！';
    this.bossBannerTimer = 2.6;
    this.vfx.spawnCallout(
      `封号重击 -${penalty}!`,
      '下次用 [K/右键] 躲中文 · [SPACE/左键] 弹英文!',
      getStancePlayerX(this.playerStance) + 70,
      PLAYER_BASE_Y - 130,
      '#FF2A4B',
      '#090a0f',
      1.15,
    );

    if (this.playerHp <= 0) {
      this.finishBattle(false);
    } else {
      this.nextPatternTimer = 1.1;
      this.emitHud(true);
    }
  }

  // ===================== BOSS DAMAGE, DAZE DECAY & PHASES =====================

  private dealBossDamage(hpDmg: number, dazeGain: number, bigHit: boolean): void {
    if (this.mode !== 'tutorial') {
      this.bossHp = Math.max(0, this.bossHp - hpDmg);
    }
    this.bossHitFlash = bigHit ? 1 : 0.55;

    if ((this.state === 'fighting' || this.state === 'boss_ult_active') && dazeGain > 0) {
      if (this.mode !== 'tutorial') {
        this.bossDaze = Math.min(this.bossMaxDaze, this.bossDaze + dazeGain);
        // Reset Sekiro-style Daze recovery grace delay on any posture pressure!
        this.bossDazeDecayDelay = 2.45;
        this.bossDazeDecaying = false;
      }
    }

    if (this.mode !== 'tutorial' && this.bossHp <= 0) {
      this.enterWipeout();
      return;
    }

    if (this.mode !== 'tutorial' && this.state === 'fighting' && this.bossDaze >= this.bossMaxDaze) {
      this.triggerDazeBreak();
      return;
    }

    if (this.mode !== 'tutorial') {
      this.checkPhase2Transition();
    }
  }

  private checkPhase2Transition(): void {
    if (this.bossPhase === 1 && this.bossHp <= this.bossMaxHp * 0.65 && this.state === 'fighting') {
      this.bossPhase = 2;
      this.pendingBeats = [];
      this.activeAttacks = [];
      this.events.emit('boss:phase_shift', { phase: 2 });

      if (this.headless) {
        this.startBossUltimate();
        return;
      }

      sound.setPhase2(true);
      sound.playDazeBreak();
      this.state = 'phase_shift';
      this.storyStep = 0;
      this.stateTimer = 2.0;
      this.storySkipGuard = 0.3;
      this.camera.triggerShake(18, -1, 0);
      this.camera.punchZoom(1.07, 0, -14, 0.85);
      this.emitHud(true);
      return;
    }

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
    if (!this.headless) {
      sound.playFinisherBoom();
      sound.setSlowMoFilter(true);
      sound.setBgmSection('outro', true);
    }
    this.camera.triggerShake(28, 1, 0);
    this.camera.triggerImpactFrame(0.12, '#D8FF00');
    this.emitHud(true);
  }

  private finishBattle(victory: boolean): void {
    if (this.finalResult) return;
    if (!this.headless) {
      sound.stopBgm();
      sound.setSlowMoFilter(false);
    }
    this.state = victory ? 'victory' : 'defeat';

    const { score, rank, medals } = this.score.computeFinal(
      this.difficulty,
      this.elapsedFightSec,
      victory,
    );

    const result: BattleResult = {
      victory,
      bossId: this.boss.id,
      bossName: this.boss.name,
      difficulty: this.difficulty,
      mode: this.mode,
      rank: this.mode === 'tutorial' ? 'S+' : rank,
      score,
      clearTimeSec: this.elapsedFightSec,
      perfectParries: this.score.perfectParries,
      onBeatParries: this.score.onBeatParries,
      guards: this.score.guards,
      whiffs: this.score.whiffs,
      extremeEvasions: this.score.extremeEvasions,
      normalDodges: this.score.normalDodges,
      postureBreaks: this.score.postureBreaks,
      closeStanceParries: this.score.closeStanceParries,
      damageTaken: this.score.damageTaken,
      maxCombo: this.score.maxCombo,
      slopCrushed: this.score.slopCrushed,
      crushedSamples: this.score.crushedSamples.slice(0, 12),
      medals,
      newlyUnlockedAchievements: [],
      seed: this.rng.initialSeed,
      isBossRush: this.isBossRush,
      rushCompleted: this.isBossRush ? this.rushIndex + (victory ? 1 : 0) : undefined,
    };

    this.finalResult = result;
    this.emitHud(true);
    this.emitFastHud();
    this.onBattleEnd?.(result);
  }

  // ===================== FIXED 120HZ MAIN LOOP =====================

  public update(rawDt: number, perfNowMs = 0): void {
    if (this.paused) return;
    if (perfNowMs > 0) this.lastPerfNowMs = perfNowMs;

    const clamped = Math.min(0.05, Math.max(0, rawDt));
    this.accumulator += clamped;

    // Step deterministic 120Hz fixed simulation frames!
    let steps = 0;
    while (this.accumulator >= FIXED_DT && steps < 8) {
      this.stepFixed(FIXED_DT);
      this.accumulator -= FIXED_DT;
      steps++;
    }

    // Push fast continuous HUD telemetry directly to DOM refs at display cadence (zero React re-renders!)
    this.fastHudAccum += clamped;
    if (this.fastHudAccum >= 0.016) {
      this.fastHudAccum = 0;
      this.emitFastHud();
    }
  }

  /**
   * Advances simulation by exactly one deterministic step (default 1/120s).
   * Called directly in Vitest & Bot AI headless runs!
   */
  public stepFixed(fixedDt = FIXED_DT): void {
    if (this.paused || this.state === 'victory' || this.state === 'defeat') return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - fixedDt);
      this.camera.updateImpactAndShakeOnly(fixedDt);
      return;
    }

    // Slow-mo modulation
    let timeScale = 1;
    if (this.state === 'wipeout') {
      timeScale = 0.1;
      this.wipeoutTimer += fixedDt;
      const wipeoutLimit = this.headless ? 0.1 : 3.0;
      if (this.wipeoutTimer >= wipeoutLimit) {
        this.finishBattle(true);
        return;
      }
    } else if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - fixedDt);
      timeScale = this.slowMoScale;
      if (this.slowMoTimer <= 0 && this.state !== 'stunned' && !this.headless) {
        sound.setSlowMoFilter(false);
      }
    }

    const dt = fixedDt * timeScale;
    this.time += dt;

    // Camera & Visual decay
    this.camera.update(fixedDt);
    this.bossHitFlash = Math.max(0, this.bossHitFlash - fixedDt * 4.5);
    this.playerHitFlash = Math.max(0, this.playerHitFlash - fixedDt * 4);
    this.bossHpTrail += (this.bossHp - this.bossHpTrail) * Math.min(1, fixedDt * 5.2);

    if (this.bossBannerTimer > 0) {
      this.bossBannerTimer -= fixedDt;
      if (this.bossBannerTimer <= 0) {
        this.bossBanner = null;
        this.emitHud();
      }
    }
    if (this.bossBubbleTimer > 0) {
      this.bossBubbleTimer -= fixedDt;
      if (this.bossBubbleTimer <= 0) this.bossBubbleText = null;
    }
    if (this.playerBubbleTimer > 0) {
      this.playerBubbleTimer -= fixedDt;
      if (this.playerBubbleTimer <= 0) this.playerBubbleText = null;
    }
    if (this.storySkipGuard > 0) {
      this.storySkipGuard = Math.max(0, this.storySkipGuard - fixedDt);
    }

    // Player cooldowns, recovery lockouts, Posture regeneration
    this.parryCooldown = Math.max(0, this.parryCooldown - dt);
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    this.dodgeInvulnTimer = Math.max(0, this.dodgeInvulnTimer - dt);
    this.slashCooldown = Math.max(0, this.slashCooldown - dt);
    this.slashLockTimer = Math.max(0, this.slashLockTimer - dt);
    this.stanceCooldown = Math.max(0, this.stanceCooldown - dt);
    this.parryArcTimer = Math.max(0, this.parryArcTimer - fixedDt);
    this.executeMashCooldown = Math.max(0, this.executeMashCooldown - fixedDt);
    this.bossUltCooldown = Math.max(0, this.bossUltCooldown - fixedDt);
    this.bossRecoveryTimer = Math.max(0, this.bossRecoveryTimer - dt);

    if (this.postureBreakTimer > 0) {
      this.postureBreakTimer = Math.max(0, this.postureBreakTimer - fixedDt);
      if (this.postureBreakTimer <= 0) {
        this.playerPosture = 35;
        this.playerPose = 'idle';
        this.emitHud(true);
      }
    } else {
      if (this.playerPostureDelay > 0) {
        this.playerPostureDelay = Math.max(0, this.playerPostureDelay - dt);
      } else if (this.playerPosture > 0) {
        const stanceMod = STANCE_MODIFIERS[this.playerStance];
        this.playerPosture = Math.max(0, this.playerPosture - 12.5 * stanceMod.postureRegenMult * dt);
      }
    }

    // Flush any buffered inputs that became ready on this exact 120Hz step!
    if (this.state === 'fighting' || this.state === 'boss_ult_active' || this.state === 'stunned') {
      this.processInputBuffer();
    }

    if (this.playerPoseTimer > 0) {
      this.playerPoseTimer -= dt;
      if (this.playerPoseTimer <= 0 && this.state !== 'executing' && this.postureBreakTimer <= 0) {
        this.playerPose = 'idle';
      }
    }
    if (this.state !== 'executing') {
      const targetPlayerX = getStancePlayerX(this.playerStance);
      this.playerX += (targetPlayerX - this.playerX) * Math.min(1, dt * 11);
      this.playerY += (PLAYER_BASE_Y - this.playerY) * Math.min(1, dt * 11);
    }

    // State Machine Tick
    if (this.state === 'intro') {
      this.stateTimer -= fixedDt;
      if (this.stateTimer <= 0) {
        if (this.storyStep === 0) {
          this.storyStep = 1;
          this.stateTimer = 2.0;
          this.emitHud(true);
        } else {
          this.state = 'fighting';
          this.nextPatternTimer = 0.6;
          if (!this.headless) sound.setBgmSection('phase1');
          this.emitHud(true);
        }
      }
    } else if (this.state === 'phase_shift') {
      this.stateTimer -= fixedDt;
      if (this.stateTimer <= 0) {
        if (this.storyStep === 0) {
          this.storyStep = 1;
          this.stateTimer = 1.85;
          this.emitHud(true);
        } else {
          this.startBossUltimate();
        }
      }
    } else if (this.state === 'fighting') {
      this.elapsedFightSec += fixedDt;
      this.score.tickIdle(dt);
      this.updateBossDazeDecay(dt);

      if (this.mode === 'tutorial') {
        this.updateTutorialDirector(dt);
      } else {
        this.updateBossAi(dt);
      }
      this.updateActiveAttacks(dt);
    } else if (this.state === 'boss_ult_intro') {
      this.bossWindup = 0.8 + Math.sin(this.time * 10) * 0.2;
      if (this.bossUltAwaitingConfirm) {
        if (this.bossUltConfirmUnlockTimer > 0) {
          this.bossUltConfirmUnlockTimer = Math.max(0, this.bossUltConfirmUnlockTimer - fixedDt);
          if (this.bossUltConfirmUnlockTimer <= 0) this.emitHud(true);
        }
      } else {
        this.bossUltIntroTimer -= fixedDt;
        if (this.bossUltIntroTimer <= 0) {
          this.launchBossUltimatePhase();
        }
      }
    } else if (this.state === 'boss_ult_active') {
      this.elapsedFightSec += fixedDt;
      this.updateBossUltimateActive(dt, fixedDt);
    } else if (this.state === 'stunned') {
      this.elapsedFightSec += fixedDt;
      if (this.mode !== 'tutorial') {
        this.stunRemaining -= fixedDt;
        if (this.stunRemaining <= 0) {
          this.bossDaze = 0;
          this.state = 'fighting';
          if (!this.headless) sound.setSlowMoFilter(false);
          this.nextPatternTimer = 0.6;
          this.vfx.spawnCallout('失衡恢复', '下次按 [E/SPACE] 处决!', 640, 290, '#FFFFFF', '#090a0f', 0.95);
          this.emitHud(true);
        }
      }
    } else if (this.state === 'executing') {
      this.elapsedFightSec += fixedDt;
      this.executeTimer -= fixedDt;
      this.executeAutoSlashAccum += fixedDt;
      if (this.executeAutoSlashAccum >= 0.34) {
        this.executeAutoSlashAccum = 0;
        this.performExecutionMashSlash(false);
      }
      if (this.executeTimer <= 0) {
        this.finishExecutionCleave();
      }
    }

    // Update impact-synchronized Boss body language telegraphs!
    this.syncBossTelegraphAnimation(dt);

    // Update pooled VFX
    this.vfx.update(dt, BOSS_BASE_X, BOSS_BASE_Y, () => {
      this.bossHitFlash = Math.max(this.bossHitFlash, 0.35);
    });

    this.emitHud();
  }

  /**
   * Sekiro-inspired Boss Daze natural decay:
   * Healthy Boss recovers posture fast if you stop pressing; wounded Boss recovers slowly;
   * standing in CLOSE stance suppresses Boss recovery!
   */
  private updateBossDazeDecay(dt: number): void {
    if (this.mode === 'tutorial' || this.bossDaze <= 0) {
      this.bossDazeDecaying = false;
      return;
    }
    if (this.bossDazeDecayDelay > 0) {
      this.bossDazeDecayDelay = Math.max(0, this.bossDazeDecayDelay - dt);
      this.bossDazeDecaying = false;
      return;
    }
    const hpRatio = this.bossHp / this.bossMaxHp;
    const hpFactor = 0.35 + 0.65 * hpRatio;
    const stanceMod = STANCE_MODIFIERS[this.playerStance];
    const decayPerSec = 8.5 * hpFactor * stanceMod.bossDazeDecayMult;
    this.bossDaze = Math.max(0, this.bossDaze - decayPerSec * dt);
    this.bossDazeDecaying = this.bossDaze > 0;
  }

  /**
   * Action-first Boss Telegraph synchronization (fixes A2!):
   * Windup, charge core, and lunge snap are mathematically locked to the closest
   * upcoming attack's `impactTime - simTime`, NOT its spawn time!
   */
  private syncBossTelegraphAnimation(dt: number): void {
    if (this.state !== 'fighting' && this.state !== 'boss_ult_active') {
      this.bossTelegraphType = null;
      this.bossTelegraphKind = null;
      this.bossTelegraphCharge = 0;
      this.bossWindup = Math.max(0, this.bossWindup - dt * 3);
      this.bossLunge = Math.max(0, this.bossLunge - dt * 4);
      return;
    }

    let nearest: ActiveSlopAttack | null = null;
    let nearestTime = Infinity;
    for (const a of this.activeAttacks) {
      if (a.resolved) continue;
      const tti = a.impactTime - this.time;
      if (tti > -0.15 && tti < nearestTime) {
        nearestTime = tti;
        nearest = a;
      }
    }

    if (!nearest) {
      this.bossTelegraphType = null;
      this.bossTelegraphKind = null;
      this.bossTelegraphCharge = Math.max(0, this.bossTelegraphCharge - dt * 6);
      this.bossWindup = Math.max(0, this.bossWindup - dt * 3.5);
      this.bossLunge = Math.max(0, this.bossLunge - dt * 4.5);
      return;
    }

    this.bossTelegraphType = nearest.telegraphType;
    this.bossTelegraphKind = nearest.kind;

    const chargeHorizon = nearest.isFeint ? 0.92 : 0.72;
    if (nearestTime > 0.08) {
      // Anticipation / Windup phase ramping smoothly toward impact!
      const rawCharge = Math.max(0, Math.min(1, 1 - (nearestTime - 0.08) / chargeHorizon));
      // Feint holds tense coiled peak plateau before snapping!
      this.bossTelegraphCharge =
        nearest.isFeint && rawCharge > 0.45 && rawCharge < 0.85 ? 0.78 : rawCharge;
      this.bossWindup = this.bossTelegraphCharge;
      this.bossLunge = Math.max(0, this.bossLunge - dt * 6);
    } else {
      // Strike Peak RIGHT at impactTime (nearestTime in [-0.15, +0.08])!
      this.bossTelegraphCharge = 0;
      this.bossWindup = 0;
      this.bossLunge = Math.max(0, Math.min(1, 1 - Math.abs(nearestTime) / 0.14));
    }
  }

  // ===================== INTERACTIVE TUTORIAL DIRECTOR =====================

  private updateTutorialDirector(dt: number): void {
    if (this.tutorialStep === 2) {
      // Stage 3: Keep Boss recovery vulnerability open for Close-stance Quick Slash practice!
      this.bossRecoveryTimer = 2.0;
      return;
    }
    if (this.tutorialStep === 3) {
      // Stage 4: Stun Boss and wait for execution!
      if (this.state === 'fighting') {
        this.triggerDazeBreak();
      }
      return;
    }

    const hasLive = this.activeAttacks.some((a) => !a.resolved);
    if (!hasLive) {
      this.tutorialSpawnTimer -= dt;
      if (this.tutorialSpawnTimer <= 0) {
        this.tutorialSpawnTimer = 1.45;
        if (this.tutorialStep === 0) {
          this.spawnAttackBeat({
            delay: 0,
            travelTime: 0.96,
            kind: 'parry',
            shape: 'blade',
            telegraphType: 'overhead',
            tag: '教学 · 黄光',
            text: '首先，我们要打通底层逻辑，找准核心抓手',
            retort: '完美弹反教学成功!',
            damage: 8,
            dazeOnParry: 20,
            lane: 0,
          });
        } else if (this.tutorialStep === 1) {
          this.spawnAttackBeat({
            delay: 0,
            travelTime: 0.98,
            kind: 'dodge',
            shape: 'beam',
            telegraphType: 'beam_charge',
            tag: '教学 · 红光',
            text: '红光警告：503 服务器繁忙不可弹反，请闪避！',
            retort: '极限闪避教学成功!',
            damage: 10,
            dazeOnParry: 20,
            lane: 0,
          });
        }
      }
    }
  }

  private advanceTutorialProgress(): void {
    const stepDef = TUTORIAL_STEPS[this.tutorialStep];
    if (!stepDef) return;
    this.tutorialProgress++;
    if (this.tutorialProgress >= stepDef.required) {
      this.tutorialStep++;
      this.tutorialProgress = 0;
      this.tutorialSpawnTimer = 0.9;
      this.activeAttacks = [];
      this.pendingBeats = [];

      const nextDef = TUTORIAL_STEPS[this.tutorialStep];
      if (nextDef) {
        this.vfx.spawnCallout('阶段完成!!', nextDef.title, 640, 250, '#00F0FF', '#090a0f', 1.25);
        this.bossBanner = `🎓 ${nextDef.title}：${nextDef.instruction}`;
        this.bossBannerTimer = 6.0;
        if (this.tutorialStep === 3) {
          this.triggerDazeBreak();
        }
      }
    }
    this.emitHud(true);
  }

  // ===================== BOSS AI & ATTACK MOTION =====================

  private updateBossAi(dt: number): void {
    while (this.pendingBeats.length > 0 && this.time >= this.pendingBeats[0]!.triggerAt) {
      const next = this.pendingBeats.shift()!;
      this.spawnAttackBeat(next.beat);
    }

    const boardQuiet = this.pendingBeats.length === 0 && this.activeAttacks.every((a) => a.resolved);
    if (boardQuiet) {
      if (this.patternInFlight) {
        // Pattern just finished! Open Boss Recovery Vulnerability Window for Quick Slash!
        this.patternInFlight = false;
        this.bossRecoveryTimer = Math.max(this.bossRecoveryTimer, this.activePatternRecovery);
        this.emitHud();
      }
      this.nextPatternTimer -= dt;
      if (this.nextPatternTimer <= 0) {
        const dispatch = this.director.scheduleNextPattern({
          simTime: this.time,
          bossPhase: this.bossPhase,
          playerStance: this.playerStance,
        });
        if (dispatch.voiceBanner) {
          this.bossBanner = dispatch.voiceBanner;
          this.bossBannerTimer = 2.9;
          this.bossBubbleText = dispatch.voiceBanner;
          this.bossBubbleTimer = 2.7;
        }
        this.pendingBeats.push(...dispatch.beats);
        this.nextPatternTimer = dispatch.cooldownAfter;
        this.activePatternRecovery = dispatch.recoveryWindow;
        this.patternInFlight = true;
        this.bossRecoveryTimer = 0; // Boss is attacking again!
        this.emitHud();
      }
    }
  }

  private spawnAttackBeat(beat: SlopBeat): void {
    const tune = DIFFICULTY_TUNING[this.difficulty];
    const stanceMod = STANCE_MODIFIERS[this.playerStance];
    const phaseSpeed = this.bossPhase === 2 ? 1.06 : 1;
    const travelTime =
      (beat.travelTime * TRAVEL_TIME_SCALE * stanceMod.travelTimeMult) / (tune.speedMult * phaseSpeed);

    const laneY = PLAYER_BASE_Y - 26 + (beat.lane ?? 0) * 115;
    const startX = BOSS_BASE_X - 110;
    const startY = BOSS_BASE_Y - 12 + (beat.lane ?? 0) * 70;
    const phraseText = this.director.pickPhrase(beat);
    const targetX = this.parryLineX;

    this.activeAttacks.push({
      uid: this.nextAttackUid++,
      kind: beat.kind,
      shape: beat.shape,
      telegraphType:
        beat.telegraphType ??
        (beat.kind === 'dodge' ? 'beam_charge' : beat.isFeint ? 'feint_hold' : 'overhead'),
      text: phraseText,
      retort: beat.retort,
      tag: beat.tag,
      damage: Math.round(beat.damage * tune.dmgMult),
      dazeOnParry: beat.dazeOnParry,
      lane: beat.lane ?? 0,
      isFeint: Boolean(beat.isFeint),
      spawnTime: this.time,
      impactTime: this.time + travelTime,
      travelTime,
      progress: 0,
      resolved: false,
      flashTriggered: false,
      startX,
      startY,
      targetX,
      targetY: laneY,
      x: startX,
      y: startY,
      angle: Math.atan2(startY - laneY, startX - targetX),
    });
  }

  private updateActiveAttacks(dt: number): void {
    const missGraceSec = CombatResolver.getMissGraceSec(this.difficulty, this.settings.windowAssistMs);
    void dt; // Positions computed directly from deterministic (simTime - spawnTime) / travelTime!

    for (const atk of this.activeAttacks) {
      if (atk.resolved) continue;

      atk.progress = (this.time - atk.spawnTime) / atk.travelTime;
      atk.targetX = this.parryLineX;

      let visualT = atk.progress;
      if (atk.isFeint) {
        if (atk.progress < 0.26) {
          visualT = atk.progress * 0.55;
        } else if (atk.progress < 0.48) {
          visualT = 0.143 + ((atk.progress - 0.26) / 0.22) * 0.36;
        } else if (atk.progress < 0.74) {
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

      // Audio glint cue triggered ~340ms before impact (fixed ms lead time, not arbitrary progress!)
      if (!atk.flashTriggered && atk.impactTime - this.time <= 0.36) {
        atk.flashTriggered = true;
        if (!this.headless) {
          if (atk.kind === 'parry') sound.playYellowFlash();
          else sound.playRedFlash();
        }
      }

      // Past miss cutoff (impactTime + grace) -> check dodge i-frames or apply hit!
      if (this.time >= atk.impactTime + missGraceSec) {
        atk.resolved = true;
        if (this.dodgeInvulnTimer > 0) {
          // Normal i-frame dodge survived safely (no offensive reward)
          atk.resolution = 'normal_evaded';
        } else {
          atk.resolution = 'hit';
          this.applyPlayerDamage(atk);
        }
      }
    }

    if (this.activeAttacks.length > 24) {
      this.activeAttacks = this.activeAttacks.filter((a) => !a.resolved);
    }
  }

  private applyPlayerDamage(atk: ActiveSlopAttack): void {
    const dmg = this.difficulty === 'one_hit' ? this.playerHp : atk.damage;
    if (this.mode === 'tutorial') {
      this.playerHp = Math.max(25, this.playerHp - dmg);
    } else {
      this.playerHp = Math.max(0, this.playerHp - dmg);
    }
    this.score.damageTaken += dmg;
    this.score.combo = 0;
    this.chainParryPitch = 0;
    this.score.penalizeStyle(180);
    this.playerHitFlash = 1;
    this.playerPose = 'hurt';
    this.playerPoseTimer = 0.36;
    this.playerX = getStancePlayerX(this.playerStance) - 48;

    if (!this.headless) sound.playPlayerHit();
    this.camera.triggerShake(18, -1, 0.25);
    this.camera.punchZoom(0.98, 0.018, 12, 0.78);

    const hurtPool = this.boss.story.playerHurtLines;
    if (hurtPool && hurtPool.length > 0) {
      this.playerBubbleText = hurtPool[this.hurtLineIndex % hurtPool.length]!;
      this.hurtLineIndex++;
      this.playerBubbleTimer = 2.4;
    }

    if (
      this.state === 'boss_ult_active' &&
      this.boss.ultimate.kind === 'claude_cn_ban_scan' &&
      atk.kind === 'dodge'
    ) {
      this.bossUltBanRisk = Math.min(100, this.bossUltBanRisk + 24);
    }

    this.vfx.spawnCallout(
      `-${dmg} AI 味侵蚀!`,
      atk.kind === 'dodge' ? '红光攻击请按 [K/右键] 闪避!' : '注意 Boss 动作与弹反时机!',
      getStancePlayerX(this.playerStance) + 20,
      PLAYER_BASE_Y - 115,
      '#FF2A4B',
      '#090a0f',
      1.04,
    );

    this.events.emit('player:hit', { damage: dmg, kind: atk.kind });

    if (this.playerHp <= 0 && this.mode !== 'tutorial') {
      this.finishBattle(false);
    } else {
      this.emitHud(true);
    }
  }

  private triggerPlayerBanter(): void {
    const pool = this.boss.story.playerBanterPool;
    if (pool.length === 0) return;
    this.playerBubbleText = pool[this.banterIndex % pool.length]!;
    this.banterIndex++;
    this.playerBubbleTimer = 2.6;
  }

  private triggerSlowMo(scale: number, durSec: number): void {
    this.slowMoScale = scale;
    this.slowMoTimer = durSec;
    if (!this.headless) sound.setSlowMoFilter(true);
  }

  private addDecibel(amount: number): void {
    this.decibel = Math.min(this.maxDecibel, this.decibel + amount);
  }

  // ===================== RENDER & TWO-CHANNEL HUD =====================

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

  private computeTutorialHud(): TutorialHudState | null {
    if (this.mode !== 'tutorial') return null;
    const def = TUTORIAL_STEPS[Math.min(this.tutorialStep, TUTORIAL_STEPS.length - 1)]!;
    return {
      active: true,
      stepIndex: this.tutorialStep,
      totalSteps: TUTORIAL_STEPS.length,
      stepTitle: def.title,
      instruction: def.instruction,
      progress: this.tutorialProgress,
      required: def.required,
      hintKey: def.hintKey,
    };
  }

  public render(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const ultHud = this.computeBossUltHud();
    const isUlt = this.state === 'boss_ult_intro' || this.state === 'boss_ult_active';
    const ultIntroProg =
      this.state === 'boss_ult_intro' && ultHud
        ? 1 - ultHud.introTimeLeft / ultHud.introTotal
        : 1;
    const beatInfo = sound.getBeatInfo(this.time, this.boss.audio.bpm);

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
      bossTelegraphType: this.bossTelegraphType,
      bossTelegraphKind: this.bossTelegraphKind,
      bossTelegraphCharge: this.bossTelegraphCharge,
      bossRecoveryOpen: this.bossRecoveryTimer > 0 && this.state === 'fighting',
      playerX: this.playerX,
      playerY: this.playerY,
      playerStance: this.playerStance,
      parryLineX: this.parryLineX,
      playerPosturePct: this.playerPosture,
      playerPostureBroken: this.postureBreakTimer > 0,
      playerPose: this.playerPose,
      playerPoseTimer: this.playerPoseTimer,
      playerHitFlash: this.playerHitFlash,
      playerInvuln: this.dodgeInvulnTimer > 0,
      parryArcTimer: this.parryArcTimer,
      parryArcSuccess: this.parryArcSuccess,
      afterimages: this.vfx.afterimages,
      attacks: this.activeAttacks,
      shards: this.vfx.shards,
      particles: this.vfx.particles,
      callouts: this.vfx.callouts,
      shakeX: this.camera.shakeX,
      shakeY: this.camera.shakeY,
      cameraZoom: this.camera.zoom,
      cameraTilt: this.camera.tilt,
      cameraPanX: this.camera.panX,
      impactFrameTimer: this.camera.impactFrameTimer,
      impactAccent: this.camera.impactAccent,
      slowMoIntensity: this.slowMoTimer > 0 ? 1 - this.slowMoScale : this.state === 'stunned' ? 0.45 : 0,
      chromaticAmount: this.camera.chromaticAmount,
      beatPhase: beatInfo.beatPhase,
      reducedFlash: this.settings.reducedFlash,
      textScale: this.settings.textScale,
      blindReadMode: this.settings.blindReadMode,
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
    const urgent = this.activeAttacks.find((a) => !a.resolved && a.impactTime - this.time < 0.58);
    if (urgent) {
      return urgent.kind === 'parry'
        ? { type: 'parry', label: '✦ 黄光蓄势 — 看准时机弹反 [SPACE / J / 左键]' }
        : { type: 'dodge', label: '✕ 红光警告 — 立即极限闪避 [K / SHIFT / 右键]' };
    }
    if (this.bossRecoveryTimer > 0.15 && this.state === 'fighting') {
      return { type: 'punish', label: '⚔ Boss 收招破绽！按 [F] 打出全额破绽快斩！' };
    }
    if (this.decibel >= this.maxDecibel && this.state === 'fighting' && this.mode !== 'tutorial') {
      return { type: 'ultimate', label: '⚡ 喧响满载 3000 — 按 [E] 释放全屏粉碎终结技！' };
    }
    return { type: null, label: '' };
  }

  private emitFastHud(): void {
    if (!this.onFastHudUpdate) return;
    const ultHud = this.computeBossUltHud();
    const beatInfo = sound.getBeatInfo(this.time, this.boss.audio.bpm);
    this.onFastHudUpdate({
      bossHp: Math.ceil(this.bossHp),
      bossHpTrail: Math.ceil(this.bossHpTrail),
      bossMaxHp: this.bossMaxHp,
      bossDazePct: Math.round((this.bossDaze / this.bossMaxDaze) * 100),
      bossDazeDecaying: this.bossDazeDecaying,
      bossRecoveryOpen: this.bossRecoveryTimer > 0 && this.state === 'fighting',
      playerHp: Math.ceil(this.playerHp),
      playerMaxHp: this.playerMaxHp,
      playerPosturePct: Math.round(this.playerPosture),
      playerPostureBroken: this.postureBreakTimer > 0,
      decibel: Math.floor(this.decibel),
      maxDecibel: this.maxDecibel,
      elapsedSec: this.elapsedFightSec,
      stunRemaining: Math.max(0, this.stunRemaining),
      stunDuration: this.stunDuration,
      beatPhase: beatInfo.beatPhase,
      bossUltIntroLeft: Math.max(0, this.bossUltIntroTimer),
      bossUltMetricValue: ultHud?.metricValue ?? '',
      bossUltDangerRatio: ultHud?.metricDangerRatio ?? 0,
    });
  }

  private emitHud(force = false): void {
    if (!this.onHudUpdate) return;
    const prompt = this.getActivePrompt();
    const rank = this.score.getCurrentRank();
    const canUltimate =
      (this.state === 'fighting' || this.state === 'boss_ult_active') &&
      this.decibel >= this.maxDecibel &&
      this.mode !== 'tutorial';
    const ultHud = this.computeBossUltHud();
    const story = this.computeStoryDialogue();
    const recOpen = this.bossRecoveryTimer > 0 && this.state === 'fighting';

    // Fingerprint discrete structural HUD fields — prevents 30Hz React re-render storms!
    const key = [
      this.state,
      this.bossPhase,
      this.storyStep,
      this.playerStance,
      this.postureBreakTimer > 0 ? 1 : 0,
      recOpen ? 1 : 0,
      this.score.combo,
      rank,
      this.score.slopCrushed,
      this.executeHits,
      this.executeBanner,
      this.bossBanner ?? '',
      canUltimate ? 1 : 0,
      prompt.type ?? '',
      prompt.label,
      ultHud ? `${ultHud.showModal}:${ultHud.canConfirm}:${ultHud.isTelegraphing}:${ultHud.countersDone}` : '',
      story ? `${story.speaker}:${story.text}` : '',
      this.tutorialStep,
      this.tutorialProgress,
      sound.isMuted() ? 1 : 0,
      this.settings.blindReadMode ? 1 : 0,
    ].join('|');

    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;

    this.onHudUpdate({
      bossId: this.boss.id,
      bossName: this.boss.name,
      bossCodename: this.boss.codename,
      bossTitle: this.boss.title,
      bossMaxHp: this.bossMaxHp,
      bossPhase: this.bossPhase,
      bossBanner: this.bossBanner,
      bossRecoveryOpen: recOpen,
      playerMaxHp: this.playerMaxHp,
      playerStance: this.playerStance,
      playerPostureBroken: this.postureBreakTimer > 0,
      maxDecibel: this.maxDecibel,
      combo: this.score.combo,
      maxCombo: this.score.maxCombo,
      stylePoints: Math.floor(this.score.stylePoints),
      styleRank: rank,
      slopCrushed: this.score.slopCrushed,
      perfectParries: this.score.perfectParries,
      onBeatParries: this.score.onBeatParries,
      extremeEvasions: this.score.extremeEvasions,
      state: this.state,
      executeHits: this.executeHits,
      executeBanner: this.executeBanner,
      canExecute: this.state === 'stunned',
      canUltimate,
      bossUltimate: ultHud,
      storyDialogue: story,
      tutorial: this.computeTutorialHud(),
      mode: this.mode,
      difficulty: this.difficulty,
      isBossRush: this.isBossRush,
      rushIndex: this.rushIndex,
      rushTotal: this.mode === 'campaign' ? BOSS_ORDER.length + 1 : BOSS_ORDER.length,
      muted: sound.isMuted(),
      blindReadMode: this.settings.blindReadMode,
      activePrompt: prompt,
    });
  }
}
