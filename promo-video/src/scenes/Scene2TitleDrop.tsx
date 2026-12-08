import React, { useEffect, useRef } from 'react';
import { AbsoluteFill, Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { drawProtagonistRig, drawSpeedlines } from '../artwork';
import { DISPLAY_FONT, MONO_FONT } from '../fonts';

export const Scene2TitleDrop: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Beat pulse every 15 frames (120 BPM @ 30fps)
  const beatPhase = (frame % 15) / 15;
  const beatBump = Math.pow(1 - beatPhase, 3);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const t = frame / fps;
    ctx.clearRect(0, 0, 1920, 1080);

    // Rotating comic sunburst rays centered behind protagonist
    ctx.save();
    ctx.translate(1420, 560);
    ctx.rotate(t * 0.65);
    ctx.fillStyle = 'rgba(216, 255, 0, 0.09)';
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI * 2) / 16;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 1600, Math.sin(a) * 1600);
      ctx.lineTo(Math.cos(a + 0.19) * 1600, Math.sin(a + 0.19) * 1600);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Dynamic radial speedlines
    drawSpeedlines(ctx, 1340, 540, '#D8FF00', 0.22 + beatBump * 0.18, t, 46);

    // Protagonist Hero Pose with giant BACKSPACE blade!
    const pose = frame < 18 ? 'counter' : frame % 24 < 6 ? 'parry_up' : 'idle';
    const heroX = 1430 - interpolate(frame, [0, 14], [-380, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    });
    drawProtagonistRig(ctx, heroX, 610, 2.35 + beatBump * 0.08, pose, t);

    // Giant plasma ring pulsing behind hero on beats
    ctx.save();
    ctx.strokeStyle = '#00F0FF';
    ctx.lineWidth = 8 * (1 - beatPhase);
    ctx.globalAlpha = (1 - beatPhase) * 0.65;
    ctx.beginPath();
    ctx.arc(heroX + 20, 560, 180 + beatPhase * 260, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }, [frame, fps, beatBump, beatPhase]);

  const tickerShift = (frame * 14) % 900;

  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(circle at 74% 50%, #151c2e 0%, #090a0f 65%)',
        fontFamily: DISPLAY_FONT,
        overflow: 'hidden',
      }}
    >
      {/* Live Canvas Artwork Layer */}
      <canvas
        ref={canvasRef}
        width={1920}
        height={1080}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      />

      {/* Top & Bottom ZZZ Hazard Tape Bars */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 44,
          backgroundColor: '#D8FF00',
          borderBottom: '5px solid #07080c',
          display: 'flex',
          alignItems: 'center',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            whiteSpace: 'nowrap',
            fontFamily: MONO_FONT,
            fontSize: 24,
            fontWeight: 900,
            color: '#07080c',
            translate: `-${tickerShift}px 0px`,
          }}
        >
          {'/// SLOP PARRY // 八股弹反：AI 味粉碎机 // BACKSPACE DEL // 120 BPM /// '.repeat(5)}
        </div>
      </div>

      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: 44,
          backgroundColor: '#07080c',
          borderTop: '5px solid #D8FF00',
          display: 'flex',
          alignItems: 'center',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            whiteSpace: 'nowrap',
            fontFamily: MONO_FONT,
            fontSize: 22,
            fontWeight: 900,
            color: '#D8FF00',
            translate: `${-900 + tickerShift}px 0px`,
          }}
        >
          {'CH-01 大肥鱼  ///  CH-02 防御龙  ///  CH-03 极其猫  ///  CH-04 限流克  ///  '.repeat(5)}
        </div>
      </div>

      {/* Left Main Hero Typography Stack */}
      <div
        style={{
          position: 'absolute',
          left: 96,
          top: 165,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: 24,
        }}
      >
        {/* Genre Pill */}
        <div
          style={{
            backgroundColor: '#00F0FF',
            color: '#07080c',
            border: '4px solid #07080c',
            boxShadow: '8px 8px 0 #07080c',
            padding: '10px 28px',
            fontSize: 32,
            fontWeight: 900,
            rotate: '-2deg',
            opacity: interpolate(frame, [2, 10], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        >
          ⚡ 潮流复古动作弹反游戏 // ACTION PARRY
        </div>

        {/* Giant Slammed Title with RGB Chromatic Split */}
        <Interactive.Div
          name="Main game title"
          style={{
            fontSize: 168,
            fontWeight: 900,
            lineHeight: 0.98,
            color: '#FFFFFF',
            textShadow: '-8px 0 0 #00F0FF, 8px 0 0 #FF2A4B, 14px 14px 0 #07080c',
            letterSpacing: '0.02em',
            scale: interpolate(frame, [0, 10], [1.8, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.spring({ damping: 14, stiffness: 260 }),
              output: 'perceptual-scale',
            }),
          }}
        >
          八股弹反
        </Interactive.Div>

        {/* Acid-Lime Subtitle Slab */}
        <Interactive.Div
          name="Game subtitle"
          style={{
            backgroundColor: '#D8FF00',
            color: '#07080c',
            border: '6px solid #07080c',
            boxShadow: '12px 12px 0 #07080c',
            padding: '16px 42px',
            fontSize: 74,
            fontWeight: 900,
            rotate: '-2deg',
            translate: interpolate(frame, [6, 18], ['-220px 0px', '0px 0px'], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.bezier(0.16, 1, 0.3, 1),
            }),
          }}
        >
          AI 味粉碎机 // SLOP PARRY
        </Interactive.Div>

        {/* Three Punchy Feature Pills */}
        <div
          style={{
            display: 'flex',
            gap: 18,
            marginTop: 18,
            opacity: interpolate(frame, [16, 26], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        >
          {[
            { bg: '#FFE600', fg: '#07080c', text: '✦ 黄光零硬直连弹' },
            { bg: '#FF2A4B', fg: '#FFFFFF', text: '✕ 红光极限闪避' },
            { bg: '#161925', fg: '#00F0FF', text: '💥 失衡动漫处决' },
          ].map((pill, i) => (
            <div
              key={i}
              style={{
                backgroundColor: pill.bg,
                color: pill.fg,
                border: '4px solid #07080c',
                boxShadow: '6px 6px 0 #07080c',
                padding: '12px 24px',
                fontSize: 30,
                fontWeight: 900,
              }}
            >
              {pill.text}
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};
