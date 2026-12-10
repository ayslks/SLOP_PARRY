import type { InputAction } from '../types';

export interface BufferedInput {
  action: InputAction;
  /** Exact compensated simulation time (seconds) when input occurred */
  inputSimTime: number;
  /** Expiration simulation time (seconds) for input buffering */
  expiresAt: number;
}

const DEFAULT_BUFFER_SEC = 0.085;
const SPAM_WINDOW_SEC = 0.62;

/**
 * Timestamp-accurate InputBuffer with:
 * 1) Event timestamp backtracking + user latency calibration offset (ms)
 * 2) Short ergonomic input buffering (85ms) so slightly early inputs feel crisp
 * 3) Sekiro-style anti-spam parry window scaling: rapid unrewarded parry presses
 *    shrink the perfect parry window, while landing a real Perfect Parry resets it cleanly!
 */
export class InputBuffer {
  private queue: BufferedInput[] = [];
  private recentParryMissTimes: number[] = [];
  private inputOffsetSec = 0;

  public setInputOffsetMs(offsetMs: number): void {
    this.inputOffsetSec = offsetMs / 1000;
  }

  public getInputOffsetMs(): number {
    return Math.round(this.inputOffsetSec * 1000);
  }

  /**
   * Records an input mapped to exact simulation time (with calibration offset).
   * `backtrackSec` is how many seconds before `currentSimTime` the hardware event occurred.
   */
  public push(action: InputAction, currentSimTime: number, backtrackSec = 0): BufferedInput {
    // Clamp hardware backtrack to avoid extreme clock jumps (e.g. tab switch)
    const clampedBacktrack = Math.max(-0.04, Math.min(0.065, backtrackSec));
    const inputSimTime = currentSimTime - clampedBacktrack - this.inputOffsetSec;
    const item: BufferedInput = {
      action,
      inputSimTime,
      expiresAt: currentSimTime + DEFAULT_BUFFER_SEC,
    };
    this.queue.push(item);
    return item;
  }

  /** Removes expired inputs and returns the current pending queue */
  public prune(currentSimTime: number): void {
    while (this.queue.length > 0 && this.queue[0]!.expiresAt < currentSimTime) {
      this.queue.shift();
    }
    while (
      this.recentParryMissTimes.length > 0 &&
      currentSimTime - this.recentParryMissTimes[0]! > SPAM_WINDOW_SEC
    ) {
      this.recentParryMissTimes.shift();
    }
  }

  public shift(): BufferedInput | undefined {
    return this.queue.shift();
  }

  public peek(): BufferedInput | undefined {
    return this.queue[0];
  }

  public hasPending(): boolean {
    return this.queue.length > 0;
  }

  public clearQueue(): void {
    this.queue.length = 0;
  }

  /**
   * Call when player whiffs or spams an unsuccessful parry.
   * Tracks spam density over the last 620ms.
   */
  public recordParrySpam(simTime: number): number {
    this.recentParryMissTimes.push(simTime);
    while (
      this.recentParryMissTimes.length > 0 &&
      simTime - this.recentParryMissTimes[0]! > SPAM_WINDOW_SEC
    ) {
      this.recentParryMissTimes.shift();
    }
    return this.recentParryMissTimes.length;
  }

  /** Landing a clean Perfect Parry or Extreme Evasion resets spam penalty immediately! */
  public resetParrySpam(): void {
    this.recentParryMissTimes.length = 0;
  }

  /**
   * Sekiro-inspired perfect window multiplier (1.0 -> 0.72 -> 0.50 -> 0.34).
   * Prevents mindless button mashing while rewarding deliberate rhythmic presses.
   */
  public getParrySpamScale(simTime: number): number {
    while (
      this.recentParryMissTimes.length > 0 &&
      simTime - this.recentParryMissTimes[0]! > SPAM_WINDOW_SEC
    ) {
      this.recentParryMissTimes.shift();
    }
    const n = this.recentParryMissTimes.length;
    if (n <= 0) return 1.0;
    if (n === 1) return 0.72;
    if (n === 2) return 0.5;
    return 0.34;
  }

  public getSpamCount(simTime: number): number {
    while (
      this.recentParryMissTimes.length > 0 &&
      simTime - this.recentParryMissTimes[0]! > SPAM_WINDOW_SEC
    ) {
      this.recentParryMissTimes.shift();
    }
    return this.recentParryMissTimes.length;
  }

  public resetAll(): void {
    this.queue.length = 0;
    this.recentParryMissTimes.length = 0;
  }
}
