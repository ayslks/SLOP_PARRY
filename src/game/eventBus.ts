import type { AttackKind, PlayerStance } from './types';

export interface CombatEventMap {
  'parry:perfect': {
    x: number;
    y: number;
    text: string;
    retort?: string;
    dazeGain: number;
    hpDmg: number;
    combo: number;
    onBeat: boolean;
    errorMs: number;
    stance: PlayerStance;
  };
  'parry:guard': {
    x: number;
    y: number;
    text: string;
    postureCost: number;
    errorMs: number;
  };
  'parry:whiff': {
    postureCost: number;
    spamLevel: number;
    wasRedWarning: boolean;
  };
  'dodge:extreme': {
    x: number;
    y: number;
    text: string;
    retort?: string;
    kind: AttackKind;
    errorMs: number;
    onBeat: boolean;
  };
  'dodge:normal': {
    postureCost: number;
  };
  'slash:hit': {
    damage: number;
    daze: number;
    inRecoveryWindow: boolean;
    stance: PlayerStance;
  };
  'player:hit': {
    damage: number;
    kind: AttackKind;
  };
  'player:posture_break': {
    duration: number;
  };
  'stance:change': {
    from: PlayerStance;
    to: PlayerStance;
  };
  'boss:daze_break': {
    cycle: number;
  };
  'boss:phase_shift': {
    phase: 2;
  };
  'boss:ult_start': {
    count: number;
  };
  'boss:ult_break': {
    breakCallout: string;
  };
  'execution:start': {
    isUltimate: boolean;
  };
  'execution:finish': {
    totalDamage: number;
    hits: number;
  };
}

type EventKey = keyof CombatEventMap;
type Listener<K extends EventKey> = (payload: CombatEventMap[K]) => void;

export class CombatEventBus {
  private listeners = new Map<EventKey, Set<(payload: never) => void>>();

  public on<K extends EventKey>(event: K, fn: Listener<K>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(fn as (payload: never) => void);
    return () => {
      set?.delete(fn as (payload: never) => void);
    };
  }

  public emit<K extends EventKey>(event: K, payload: CombatEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      (fn as Listener<K>)(payload);
    }
  }

  public clear(): void {
    this.listeners.clear();
  }
}
