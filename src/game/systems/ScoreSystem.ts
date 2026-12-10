import type { Difficulty, PlaystyleMedal, StyleRank } from '../types';
import { DIFFICULTY_TUNING } from './CombatResolver';

const RANK_THRESHOLDS: { rank: StyleRank; points: number }[] = [
  { rank: 'S+', points: 1180 },
  { rank: 'S', points: 840 },
  { rank: 'A', points: 560 },
  { rank: 'B', points: 330 },
  { rank: 'C', points: 160 },
  { rank: 'D', points: 0 },
];

export function computeStyleRank(points: number): StyleRank {
  for (const item of RANK_THRESHOLDS) {
    if (points >= item.points) return item.rank;
  }
  return 'D';
}

export class ScoreSystem {
  public combo = 0;
  public maxCombo = 0;
  public stylePoints = 0;
  public slopCrushed = 0;
  public perfectParries = 0;
  public onBeatParries = 0;
  public guards = 0;
  public whiffs = 0;
  public extremeEvasions = 0;
  public normalDodges = 0;
  public postureBreaks = 0;
  public closeStanceParries = 0;
  public damageTaken = 0;
  public crushedSamples: string[] = [];

  private idleSec = 0;

  public reset(): void {
    this.combo = 0;
    this.maxCombo = 0;
    this.stylePoints = 0;
    this.slopCrushed = 0;
    this.perfectParries = 0;
    this.onBeatParries = 0;
    this.guards = 0;
    this.whiffs = 0;
    this.extremeEvasions = 0;
    this.normalDodges = 0;
    this.postureBreaks = 0;
    this.closeStanceParries = 0;
    this.damageTaken = 0;
    this.crushedSamples = [];
    this.idleSec = 0;
  }

  public addStyle(amount: number): void {
    this.stylePoints = Math.min(1600, this.stylePoints + amount);
    this.idleSec = 0;
  }

  public penalizeStyle(amount: number): void {
    this.stylePoints = Math.max(0, this.stylePoints - amount);
  }

  /**
   * Style points only begin decaying gently if player stays completely passive > 3.5s.
   * This rewards active combat without punishing readable Boss windup pauses!
   */
  public tickIdle(dt: number): void {
    this.idleSec += dt;
    if (this.idleSec > 3.5) {
      this.stylePoints = Math.max(0, this.stylePoints - dt * 6);
    }
  }

  public recordCrushed(text: string): void {
    if (!this.crushedSamples.includes(text)) {
      this.crushedSamples.unshift(text);
    }
  }

  public getCurrentRank(): StyleRank {
    return computeStyleRank(this.stylePoints);
  }

  /**
   * Evaluates distinct playstyle medals (No Damage, All-Perfect, Speedrun, On-Beat, Close Quarters, Iron Posture)
   */
  public computeMedals(clearTimeSec: number, victory: boolean): PlaystyleMedal[] {
    if (!victory) return [];
    const medals: PlaystyleMedal[] = [];

    if (this.damageTaken === 0) {
      medals.push({
        id: 'no_damage',
        label: '绝对无伤',
        desc: '0 伤害通关',
        bonus: 450,
        color: '#D8FF00',
      });
    }
    if (this.guards === 0 && this.perfectParries >= 6) {
      medals.push({
        id: 'all_perfect',
        label: '全完美弹反',
        desc: '0 普通格挡 · 刀刀完美',
        bonus: 420,
        color: '#FFE600',
      });
    }
    if (clearTimeSec <= 48) {
      medals.push({
        id: 'speedrun',
        label: '极速速通',
        desc: `${clearTimeSec.toFixed(1)}s 闪电粉碎`,
        bonus: 360,
        color: '#00F0FF',
      });
    }
    if (this.onBeatParries >= 4) {
      medals.push({
        id: 'on_beat',
        label: '节拍共振',
        desc: `${this.onBeatParries} 次踩拍完美弹反`,
        bonus: 320,
        color: '#FF4D9E',
      });
    }
    if (this.closeStanceParries >= 5) {
      medals.push({
        id: 'close_quarters',
        label: '贴脸狂徒',
        desc: `${this.closeStanceParries} 次近身弹反`,
        bonus: 280,
        color: '#FF6B00',
      });
    }
    if (this.postureBreaks === 0) {
      medals.push({
        id: 'iron_posture',
        label: '不动如山',
        desc: '全场 0 次架势崩溃',
        bonus: 200,
        color: '#38BDF8',
      });
    }

    return medals;
  }

  public computeFinal(difficulty: Difficulty, clearTimeSec: number, victory: boolean): {
    score: number;
    rank: StyleRank;
    medals: PlaystyleMedal[];
  } {
    const tune = DIFFICULTY_TUNING[difficulty];
    const medals = this.computeMedals(clearTimeSec, victory);
    const medalBonus = medals.reduce((sum, m) => sum + m.bonus, 0);
    const noDamageBase = this.damageTaken === 0 ? 300 : Math.max(0, 180 - this.damageTaken * 3);
    const speedBonus = Math.max(0, Math.round((115 - clearTimeSec) * 4));

    const totalScore = Math.round(
      (this.stylePoints +
        this.perfectParries * 95 +
        this.onBeatParries * 65 +
        this.extremeEvasions * 115 +
        noDamageBase +
        speedBonus +
        medalBonus) *
        tune.scoreMult,
    );

    // Rank incorporates style points + playstyle mastery bonuses!
    const rankPoints = this.stylePoints + noDamageBase * 0.7 + medalBonus * 0.55;
    const rank = victory ? computeStyleRank(rankPoints) : 'D';
    return { score: totalScore, rank, medals };
  }
}
