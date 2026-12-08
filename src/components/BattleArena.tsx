import { useEffect, useRef, useState } from 'react';
import { sound } from '../game/audio';
import { SlopParryEngine } from '../game/engine';
import type { BattleResult, BossId, Difficulty, HudSnapshot } from '../game/types';
import { BattleHud } from './BattleHud';

interface BattleArenaProps {
  bossId: BossId;
  difficulty: Difficulty;
  isBossRush: boolean;
  rushIndex: number;
  carryHp?: number;
  battleSeed: number;
  onBattleEnd: (result: BattleResult, remainingHp: number) => void;
  onQuit: () => void;
  onMuteSync: (muted: boolean) => void;
}

export function BattleArena({
  bossId,
  difficulty,
  isBossRush,
  rushIndex,
  carryHp,
  battleSeed,
  onBattleEnd,
  onQuit,
  onMuteSync,
}: BattleArenaProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SlopParryEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const engine = new SlopParryEngine({
      bossId,
      difficulty,
      isBossRush,
      rushIndex,
      carryHp,
      onHudUpdate: (snap) => setHud(snap),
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
      engine.update(dt);
      if (ctx) {
        engine.render(ctx, window.innerWidth, window.innerHeight);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'KeyJ') {
        e.preventDefault();
        engine.triggerParryOrContext();
      } else if (e.code === 'Enter') {
        e.preventDefault();
        if (!engine.advanceStoryDialogue()) {
          engine.confirmBossUltimate();
        }
      } else if (e.code === 'KeyK' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        e.preventDefault();
        engine.triggerDodge();
      } else if (e.code === 'KeyE' || e.code === 'KeyQ') {
        e.preventDefault();
        engine.triggerExecuteOrUltimate();
      } else if (e.code === 'KeyF') {
        e.preventDefault();
        engine.triggerQuickSlash();
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        const nextPaused = !engine.isPaused();
        engine.setPaused(nextPaused);
        setPaused(nextPaused);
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
  }, [bossId, difficulty, isBossRush, rushIndex, battleSeed]);

  const handleArenaMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const engine = engineRef.current;
    if (!engine || paused) return;
    if (e.button === 0) {
      engine.triggerParryOrContext();
    } else if (e.button === 2) {
      engine.triggerDodge();
    }
  };

  const togglePause = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const next = !engine.isPaused();
    engine.setPaused(next);
    setPaused(next);
  };

  const toggleMute = () => {
    const muted = sound.toggleMute();
    onMuteSync(muted);
    setHud((prev) => (prev ? { ...prev, muted } : prev));
  };

  return (
    <div
      onMouseDown={handleArenaMouseDown}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        position: 'relative',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        background: '#090a0f',
        cursor: 'crosshair',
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

      {hud && (
        <BattleHud
          hud={hud}
          paused={paused}
          onTogglePause={togglePause}
          onToggleMute={toggleMute}
          onQuit={onQuit}
          onParryClick={() => engineRef.current?.triggerParryOrContext()}
          onDodgeClick={() => engineRef.current?.triggerDodge()}
          onSlashClick={() => engineRef.current?.triggerQuickSlash()}
          onExecuteClick={() => engineRef.current?.triggerExecuteOrUltimate()}
          onConfirmBossUlt={() => engineRef.current?.confirmBossUltimate()}
          onAdvanceStory={() => engineRef.current?.advanceStoryDialogue()}
        />
      )}
    </div>
  );
}
