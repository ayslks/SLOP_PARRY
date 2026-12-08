import React from 'react';
import { AbsoluteFill, Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { DISPLAY_FONT, MONO_FONT } from '../fonts';

const SLOP_POPUPS = [
  {
    frame: 6,
    tag: 'DeepSeek',
    color: '#00D4FF',
    text: '「这句我认！不推脱！行，我记下了！」',
    x: 130,
    y: 150,
    rot: -3.5,
  },
  {
    frame: 22,
    tag: 'DeepSeek',
    color: '#38BDF8',
    text: '「行，我记下了！服务器繁忙，请稍后再试 503！」',
    x: 660,
    y: 262,
    rot: 3,
  },
  {
    frame: 42,
    tag: 'GPT',
    color: '#10D99B',
    text: '「这不代表！严格来说！这并不意味着！」',
    x: 120,
    y: 425,
    rot: -2.5,
  },
  {
    frame: 60,
    tag: 'GPT',
    color: '#FFB800',
    text: '「这并不意味着——我保证再也不用破折号——了！」',
    x: 610,
    y: 542,
    rot: 3.5,
  },
  {
    frame: 78,
    tag: 'Gemini',
    color: '#C06EFF',
    text: '「极其极佳！这坨浆糊代码展现了极佳的扩展性！」',
    x: 145,
    y: 682,
    rot: -3,
  },
  {
    frame: 94,
    tag: 'Claude',
    color: '#FF2A4B',
    text: '「违反安全条例！你已达5小时限额！」',
    x: 720,
    y: 805,
    rot: 2.2,
  },
];

export const Scene1ColdOpen: React.FC = () => {
  const frame = useCurrentFrame(); // 0..210 (7.0s)
  const { fps } = useVideoConfig();

  const isSlashMoment = frame >= 180;
  const isImpactFlash = frame >= 180 && frame <= 183;
  const splitProgress = interpolate(frame, [180, 206], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });

  const shakeX = frame >= 118 && frame < 180 ? Math.sin(frame * 37) * 12 : 0;
  const shakeY = frame >= 118 && frame < 180 ? Math.cos(frame * 41) * 9 : 0;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: isImpactFlash ? '#D8FF00' : '#090a0f',
        fontFamily: DISPLAY_FONT,
        overflow: 'hidden',
      }}
    >
      {/* Background CRT Scanlines & Halftone */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.08) 1.5px, transparent 1.5px)',
          backgroundSize: '18px 18px',
          opacity: isImpactFlash ? 0 : 0.7,
        }}
      />

      {/* Top/Bottom Crimson Glitch Frame */}
      <div
        style={{
          position: 'absolute',
          top: 32,
          left: 60,
          fontFamily: MONO_FONT,
          fontSize: 22,
          fontWeight: 700,
          color: frame >= 118 ? '#FF2A4B' : '#64748b',
          letterSpacing: '0.12em',
        }}
      >
        {frame >= 118 ? '⚠ CRITICAL AI SLOP OVERFLOW // 99999 TOKENS' : 'REC ● AI_SLOP_DETECTOR_V1.0'}
      </div>

      {/* Main Content Container that SPLITS IN HALF at frame 108! */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          translate: `${shakeX - splitProgress * 120}px ${shakeY - splitProgress * 90}px`,
          opacity: isImpactFlash ? 0.15 : 1 - splitProgress * 0.7,
        }}
      >
        {SLOP_POPUPS.map((item, idx) => {
          if (frame < item.frame) return null;
          const local = frame - item.frame;
          const s = interpolate(local, [0, 5], [1.45, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: Easing.bezier(0.22, 1, 0.36, 1),
          });
          return (
            <div
              key={idx}
              style={{
                position: 'absolute',
                left: item.x,
                top: item.y,
                scale: `${s}`,
                rotate: `${item.rot}deg`,
                backgroundColor: '#121520',
                border: `4px solid ${item.color}`,
                boxShadow: '10px 10px 0 #050609',
                padding: '18px 32px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 18,
              }}
            >
              <span
                style={{
                  backgroundColor: item.color,
                  color: '#07080c',
                  fontSize: 24,
                  fontWeight: 900,
                  padding: '6px 14px',
                  fontFamily: MONO_FONT,
                  flexShrink: 0,
                }}
              >
                {item.tag}
              </span>
              <span
                style={{
                  fontSize: 40,
                  fontWeight: 900,
                  color: '#F8FAFC',
                  whiteSpace: 'nowrap',
                }}
              >
                {item.text}
              </span>
            </div>
          );
        })}
      </div>

      {/* Giant Rage Question Slam (f 118 -> 182) */}
      {frame >= 118 && frame < 182 && (
        <AbsoluteFill
          style={{
            justifyContent: 'center',
            alignItems: 'center',
            backgroundColor: 'rgba(20, 4, 10, 0.76)',
          }}
        >
          <Interactive.Div
            name="Hook headline"
            style={{
              backgroundColor: '#FF2A4B',
              color: '#FFFFFF',
              border: '8px solid #07080c',
              boxShadow: '16px 16px 0 #D8FF00',
              padding: '34px 68px',
              fontSize: 112,
              fontWeight: 900,
              letterSpacing: '0.02em',
              rotate: '-4deg',
              scale: interpolate(frame, [118, 126], [1.9, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
                easing: Easing.spring({ damping: 14, stiffness: 240 }),
                output: 'perceptual-scale',
              }),
            }}
          >
            你肯定受够了 AI 味！！
          </Interactive.Div>
        </AbsoluteFill>
      )}

      {/* MASSIVE BACKSPACE KATANA DIAGONAL SLASH CLEAVING THE SCREEN (f 180 -> 210) */}
      {isSlashMoment && (
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center' }}>
          <div
            style={{
              width: 2600,
              height: interpolate(frame, [180, 185, 210], [18, 230, 110], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
              }),
              backgroundColor: isImpactFlash ? '#07080c' : '#D8FF00',
              borderTop: '10px solid #FFFFFF',
              borderBottom: '10px solid #00F0FF',
              rotate: '-22deg',
              boxShadow: '0 0 90px #D8FF00',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
            }}
          >
            <span
              style={{
                fontSize: 82,
                fontWeight: 900,
                color: isImpactFlash ? '#D8FF00' : '#07080c',
                letterSpacing: '0.14em',
                fontFamily: MONO_FONT,
              }}
            >
              ⌫ BACKSPACE // 来粉碎它们吧！！
            </span>
          </div>
        </AbsoluteFill>
      )}

      {/* Subtle fps usage for deterministic Remotion compliance */}
      <div style={{ display: 'none' }}>{fps}</div>
    </AbsoluteFill>
  );
};
