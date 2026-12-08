import { useEffect, useRef } from 'react';
import { drawBossRig } from '../game/bossRenderer';
import { BOSSES } from '../game/bosses';
import type { BossId } from '../game/types';

interface TvBossPreviewProps {
  bossId: BossId;
  active: boolean;
}

export function TvBossPreview({ bossId, active }: TvBossPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cssW = 320;
    let cssH = 200;

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      cssW = Math.max(120, Math.floor(rect.width));
      cssH = Math.max(90, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(cssW * dpr);
      canvas.height = Math.floor(cssH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);

    let rafId = 0;
    const start = performance.now();
    const boss = BOSSES[bossId];

    const render = (now: number) => {
      const t = (now - start) / 1000;
      const w = cssW;
      const h = cssH;

      ctx.clearRect(0, 0, w, h);

      // CRT TV phosphor backdrop
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
      grad.addColorStop(0, active ? boss.palette.bgTint : '#141722');
      grad.addColorStop(1, '#08090e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Rotating comic rays when active
      if (active) {
        ctx.save();
        ctx.translate(w * 0.52, h * 0.52);
        ctx.rotate(t * 0.4);
        ctx.fillStyle = `${boss.palette.primary}18`;
        const rayR = Math.hypot(w, h);
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI * 2) / 10;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * rayR, Math.sin(a) * rayR);
          ctx.lineTo(Math.cos(a + 0.25) * rayR, Math.sin(a + 0.25) * rayR);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Draw live articulated Boss rig with uniform aspect ratio (zero stretching!)
      const fitScale = Math.min(w / 320, h / 255) * (active ? 0.72 : 0.64);
      ctx.save();
      if (!active) {
        ctx.filter = 'saturate(0.45) brightness(0.82)';
      }
      drawBossRig(ctx, w * 0.53, h * 0.55, fitScale, {
        id: bossId,
        time: t,
        phase: 1,
        hitFlash: 0,
        windup: 0,
        lunge: active ? Math.max(0, Math.sin(t * 2.2) - 0.78) * 1.4 : 0,
        stunned: false,
        hpRatio: 1,
      });
      ctx.restore();

      // Retro horizontal tracking bar sweeping down screen
      const barY = ((t * 55) % (h + 40)) - 20;
      ctx.fillStyle = active ? `${boss.palette.primary}18` : 'rgba(255,255,255,0.04)';
      ctx.fillRect(0, barY, w, 12);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [bossId, active]);

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', position: 'relative' }}>
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: '100%', display: 'block' }}
      />
    </div>
  );
}
