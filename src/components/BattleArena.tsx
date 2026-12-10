import { useEffect, useRef, useState } from 'react';
import { sound } from '../game/audio';
import { SlopParryEngine } from '../game/engine';
import type { BattleMode, BattleResult, BossId, Difficulty, GameSettings, HudSnapshot } from '../game/types';
import { BattleHud, type BattleHudHandle } from './BattleHud';
import { SettingsModal } from './SettingsModal';

interface BattleArenaProps {
  bossId: BossId;
  difficulty: Difficulty;
  mode: BattleMode;
  isBossRush: boolean;
  rushIndex: number;
  carryHp?: number;
  battleSeed: number;
  settings: GameSettings;
  customPhrases: string[];
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onBattleEnd: (result: BattleResult, remainingHp: number) => void;
  onQuit: () => void;
}

interface TouchRipple {
  id: number;
  x: number;
  y: number;
  color: string;
}

export function BattleArena({
  bossId,
  difficulty,
  mode,
  isBossRush,
  rushIndex,
  carryHp,
  battleSeed,
  settings,
  customPhrases,
  onUpdateSettings,
  onBattleEnd,
  onQuit,
}: BattleArenaProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SlopParryEngine | null>(null);
  const hudHandleRef = useRef<BattleHudHandle | null>(null);
  const settingsRef = useRef<GameSettings>(settings);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [paused, setPaused] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [ripples, setRipples] = useState<TouchRipple[]>([]);
  const rippleIdRef = useRef(1);

  // Live-sync settings updates into running engine without restarting battle!
  useEffect(() => {
    settingsRef.current = settings;
    engineRef.current?.applySettings(settings);
  }, [settings]);

  useEffect(() => {
    const engine = new SlopParryEngine({
      bossId,
      difficulty,
      mode,
      isBossRush,
      rushIndex,
      carryHp,
      seed: battleSeed * 7919 + 42,
      settings: settingsRef.current,
      customPhrases,
      onHudUpdate: (snap) => setHud(snap),
      onFastHudUpdate: (fast) => hudHandleRef.current?.applyFastTelemetry(fast),
      onBattleEnd: (res) => {
        onBattleEnd(res, engine.getPlayerHp());
      },
    });
    engineRef.current = engine;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d') ?? null;

    const resize = () => {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let lastTs = performance.now();

    const loop = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      engine.update(dt, now);
      if (ctx) {
        engine.render(ctx, window.innerWidth, window.innerHeight);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const kb = settingsRef.current.keybinds;

      if (e.code === kb.pause || e.code === 'KeyP') {
        e.preventDefault();
        const nextPaused = !engine.isPaused();
        engine.setPaused(nextPaused);
        setPaused(nextPaused);
        if (!nextPaused) setSettingsOpen(false);
        return;
      }

      if (engine.isPaused()) return;

      if (e.code === kb.parry || e.code === kb.parryAlt) {
        e.preventDefault();
        engine.triggerParryOrContext(e.timeStamp);
      } else if (e.code === 'Enter') {
        e.preventDefault();
        if (!engine.advanceStoryDialogue()) {
          engine.confirmBossUltimate();
        }
      } else if (e.code === kb.dodge || e.code === kb.dodgeAlt || e.code === 'ShiftRight') {
        e.preventDefault();
        engine.triggerDodge(e.timeStamp);
      } else if (e.code === kb.execute || e.code === 'KeyQ') {
        e.preventDefault();
        engine.triggerExecuteOrUltimate();
      } else if (e.code === kb.slash) {
        e.preventDefault();
        engine.triggerQuickSlash(e.timeStamp);
      } else if (e.code === kb.stanceClose || e.code === 'ArrowRight') {
        e.preventDefault();
        engine.setStance('close');
      } else if (e.code === kb.stanceFar || e.code === 'ArrowLeft') {
        e.preventDefault();
        engine.setStance('far');
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', handleKeyDown);
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bossId, difficulty, mode, isBossRush, rushIndex, battleSeed]);

  const spawnRipple = (x: number, y: number, color: string) => {
    const id = rippleIdRef.current++;
    setRipples((prev) => [...prev.slice(-4), { id, x, y, color }]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 320);
  };

  /**
   * Unified Pointer handler for BOTH desktop mouse AND mobile multi-touch!
   * - Mouse: Left click = Parry, Right click = Dodge
   * - Touch / Pen: Left half of screen = Parry, Right half of screen = Dodge!
   */
  const handleArenaPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const engine = engineRef.current;
    if (!engine || paused || settingsOpen) return;

    if (e.pointerType === 'mouse') {
      if (e.button === 0) {
        engine.triggerParryOrContext(e.timeStamp);
      } else if (e.button === 2) {
        engine.triggerDodge(e.timeStamp);
      }
      return;
    }

    // Touch / Pen split-screen combat controls!
    const isLeftHalf = e.clientX < window.innerWidth * 0.5;
    if (isLeftHalf) {
      engine.triggerParryOrContext(e.timeStamp);
      spawnRipple(e.clientX, e.clientY, '#FFE600');
    } else {
      engine.triggerDodge(e.timeStamp);
      spawnRipple(e.clientX, e.clientY, '#FF2A4B');
    }
  };

  const togglePause = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = !engine.isPaused();
    engine.setPaused(next);
    setPaused(next);
    if (!next) setSettingsOpen(false);
  };

  const openSettings = () => {
    const engine = engineRef.current;
    if (engine && !engine.isPaused()) {
      engine.setPaused(true);
      setPaused(true);
    }
    setSettingsOpen(true);
  };

  const toggleMute = () => {
    const nextMuted = sound.toggleMute();
    onUpdateSettings({ muted: nextMuted });
  };

  return (
    <div
      onPointerDown={handleArenaPointerDown}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        position: 'relative',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        background: '#090a0f',
        cursor: 'crosshair',
        touchAction: 'none',
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
        }}
      />

      {/* Touch Tap Visual Ripples */}
      {ripples.map((r) => (
        <div
          key={r.id}
          style={{
            position: 'fixed',
            left: r.x - 36,
            top: r.y - 36,
            width: 72,
            height: 72,
            borderRadius: '50%',
            border: `3px solid ${r.color}`,
            pointerEvents: 'none',
            zIndex: 15,
            animation: 'zzzTouchRipple 0.3s ease-out forwards',
          }}
        />
      ))}

      {hud && (
        <BattleHud
          ref={hudHandleRef}
          hud={hud}
          keybinds={settings.keybinds}
          paused={paused}
          onTogglePause={togglePause}
          onToggleMute={toggleMute}
          onOpenSettings={openSettings}
          onQuit={onQuit}
          onParryClick={(ts) => engineRef.current?.triggerParryOrContext(ts)}
          onDodgeClick={(ts) => engineRef.current?.triggerDodge(ts)}
          onSlashClick={(ts) => engineRef.current?.triggerQuickSlash(ts)}
          onExecuteClick={() => engineRef.current?.triggerExecuteOrUltimate()}
          onToggleStance={() => engineRef.current?.toggleStance()}
          onConfirmBossUlt={() => engineRef.current?.confirmBossUltimate()}
          onAdvanceStory={() => engineRef.current?.advanceStoryDialogue()}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={onUpdateSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
