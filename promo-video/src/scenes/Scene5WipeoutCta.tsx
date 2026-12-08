import React, { useEffect, useRef } from 'react';
import { AbsoluteFill, Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { drawBossRig, drawSpeedlines, type BossId } from '../artwork';
import { DISPLAY_FONT, MONO_FONT } from '../fonts';

const DELETED_SLOP = [
  '骨节泛白 · 喉结滚动',
  '好的——再不用破折号——了',
  '极其 · 极佳 · 璀璨画卷',
  '你绝对是对的！(5小时限流)',
];

const BOSS_LINEUP: BossId[] = ['dafeiyu', 'fangyulong', 'jiqimao', 'xianliuke'];

export const Scene5WipeoutCta: React.FC = () => {
  const frame = useCurrentFrame(); // 0..255 (8.5s, global 870..1125)
  const { fps } = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const isWipeoutPhase = frame < 72;
  const endFrame = Math.max(0, frame - 72);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const t = frame / fps;
    ctx.clearRect(0, 0, 1920, 1080);

    if (isWipeoutPhase) {
      // Monochrome high-contrast WIPEOUT background
      ctx.fillStyle = '#0c0d12';
      ctx.fillRect(0, 0, 1920, 1080);
      drawSpeedlines(ctx, 960, 540, '#D8FF00', 0.28, t * 0.25, 48);

      // Frozen defeated silhouette of boss drifting subtly
      ctx.save();
      ctx.filter = 'grayscale(1) contrast(1.45)';
      drawBossRig(ctx, 1380 - frame * 0.8, 560, 2.2, {
        id: 'xianliuke',
        time: 0.4,
        phase: 2,
        stunned: true,
      });
      ctx.restore();
    } else {
      // Final End Card Background + 4 Boss Mini Lineup at bottom!
      const grad = ctx.createRadialGradient(960, 420, 60, 960, 420, 1100);
      grad.addColorStop(0, '#182032');
      grad.addColorStop(1, '#08090d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1920, 1080);

      // Subtle comic rays
      ctx.save();
      ctx.translate(960, 430);
      ctx.rotate(t * 0.2);
      ctx.fillStyle = 'rgba(216, 255, 0, 0.05)';
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI * 2) / 16;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 1400, Math.sin(a) * 1400);
        ctx.lineTo(Math.cos(a + 0.19) * 1400, Math.sin(a + 0.19) * 1400);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 4 Bosses animated mini-parade at bottom corners
      BOSS_LINEUP.forEach((id, i) => {
        const bx = 260 + i * 466;
        const by = 895;
        drawBossRig(ctx, bx, by, 0.72, {
          id,
          time: t + i * 0.7,
          phase: 1,
          stunned: false,
        });
      });
    }
  }, [frame, fps, isWipeoutPhase]);

  return (
    <AbsoluteFill style={{ fontFamily: DISPLAY_FONT, overflow: 'hidden' }}>
      <canvas
        ref={canvasRef}
        width={1920}
        height={1080}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      />

      {/* PHASE A: ICONIC ZZZ WIPEOUT FREEZE + S+ RANK SLAM (f 0..66) */}
      {isWipeoutPhase && (
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
          {/* Diagonal Brutalist Black-and-Lime WIPEOUT Ribbon */}
          <div
            style={{
              width: 2400,
              height: interpolate(frame, [0, 8], [20, 320], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
                easing: Easing.bezier(0.16, 1, 0.3, 1),
              }),
              backgroundColor: 'rgba(8, 9, 14, 0.94)',
              borderTop: '14px solid #D8FF00',
              borderBottom: '14px solid #D8FF00',
              rotate: '-7deg',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <div
              style={{
                fontSize: 186,
                fontWeight: 900,
                lineHeight: 0.95,
                fontFamily: MONO_FONT,
                color: '#D8FF00',
                textShadow: '-8px 0 0 #00F0FF, 8px 0 0 #FF2A4B',
                letterSpacing: '0.08em',
              }}
            >
              WIPEOUT
            </div>
            <div
              style={{
                fontSize: 48,
                fontWeight: 900,
                color: '#FFFFFF',
                letterSpacing: '0.1em',
              }}
            >
              AI 味 已 彻 底 清 零 // ALL SLOP DELETED
            </div>
          </div>

          {/* Slammed S+ Rank Stamp at f 32 (global 902)! */}
          {frame >= 32 && (
            <div
              style={{
                position: 'absolute',
                right: 170,
                top: 130,
                width: 240,
                height: 240,
                backgroundColor: '#090a0f',
                border: '10px solid #D8FF00',
                boxShadow: '16px 16px 0 #D8FF00',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                rotate: '-8deg',
                scale: interpolate(frame, [32, 40], [2.4, 1], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                  easing: Easing.spring({ damping: 12, stiffness: 260 }),
                  output: 'perceptual-scale',
                }),
              }}
            >
              <span style={{ fontSize: 28, fontWeight: 900, color: '#94a3b8', fontFamily: MONO_FONT }}>
                RANK
              </span>
              <span style={{ fontSize: 128, fontWeight: 900, lineHeight: 0.95, color: '#D8FF00' }}>
                S+
              </span>
            </div>
          )}

          {/* Struck-through Deleted AI Clichés Strip */}
          <div
            style={{
              position: 'absolute',
              bottom: 72,
              display: 'flex',
              gap: 20,
              flexWrap: 'wrap',
              justifyContent: 'center',
            }}
          >
            {DELETED_SLOP.map((txt, i) => (
              <div
                key={i}
                style={{
                  backgroundColor: '#121520',
                  border: '3px solid #334155',
                  padding: '12px 24px',
                  fontSize: 30,
                  fontWeight: 900,
                  color: '#94a3b8',
                  textDecoration: 'line-through',
                  textDecorationColor: '#D8FF00',
                  textDecorationThickness: 5,
                }}
              >
                {txt}
              </div>
            ))}
          </div>
        </AbsoluteFill>
      )}

      {/* PHASE B: EXPLOSIVE FINAL END CARD CTA (f 66..180) */}
      {!isWipeoutPhase && (
        <AbsoluteFill
          style={{
            justifyContent: 'flex-start',
            alignItems: 'center',
            paddingTop: 110,
            gap: 24,
          }}
        >
          {/* Top Hazard Bar */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 18,
              background:
                'repeating-linear-gradient(-45deg, #D8FF00, #D8FF00 18px, #07080c 18px, #07080c 36px)',
            }}
          />

          <div
            style={{
              fontFamily: MONO_FONT,
              fontSize: 30,
              fontWeight: 900,
              color: '#00F0FF',
              letterSpacing: '0.18em',
            }}
          >
            PLAY NOW // 浏览器即开即爽 · 零下载
          </div>

          <Interactive.Div
            name="End card title"
            style={{
              fontSize: 136,
              fontWeight: 900,
              lineHeight: 1.02,
              color: '#FFFFFF',
              textShadow: '-7px 0 0 #00F0FF, 7px 0 0 #FF2A4B, 12px 12px 0 #07080c',
              scale: interpolate(endFrame, [0, 12], [1.4, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
                easing: Easing.spring({ damping: 16, stiffness: 240 }),
                output: 'perceptual-scale',
              }),
            }}
          >
            八股弹反：AI 味粉碎机
          </Interactive.Div>

          <Interactive.Div
            name="End card CTA"
            style={{
              backgroundColor: '#D8FF00',
              color: '#07080c',
              border: '6px solid #07080c',
              boxShadow: '12px 12px 0 #07080c',
              padding: '20px 58px',
              fontSize: 56,
              fontWeight: 900,
              rotate: '-1.5deg',
              marginTop: 8,
            }}
          >
            ⌫ 一刀退格，专治各种 AI 废话病！
          </Interactive.Div>

          <div
            style={{
              display: 'flex',
              gap: 22,
              marginTop: 18,
            }}
          >
            {[
              '四大 AI 八股天王',
              '90+ 真实 AI 口癖',
              '专属 Boss 破招大招',
              '四天王连战冲 S+',
            ].map((item, idx) => (
              <div
                key={idx}
                style={{
                  backgroundColor: '#121520',
                  border: '3px solid #D8FF00',
                  padding: '12px 24px',
                  fontSize: 28,
                  fontWeight: 900,
                  color: '#F8FAFC',
                }}
              >
                {item}
              </div>
            ))}
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
