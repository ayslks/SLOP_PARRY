import React, { useEffect, useRef } from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import {
  drawBossRig,
  drawFourPointStar,
  drawProtagonistRig,
  drawSpeedlines,
  type BossId,
  type HeroPose,
} from '../artwork';
import { DISPLAY_FONT, MONO_FONT } from '../fonts';

function drawSlopBanner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tag: string,
  text: string,
  isRed: boolean,
  inSweetSpot: boolean,
): void {
  const mainColor = isRed ? '#FF2A4B' : '#FFE600';
  ctx.save();
  ctx.translate(x, y);
  ctx.transform(1, 0, -0.18, 1, 0, 0);

  ctx.font = '900 36px "Microsoft YaHei UI", sans-serif';
  const textW = ctx.measureText(text).width;
  const tagW = 160;
  const boxW = Math.max(420, textW + tagW + 76);
  const boxH = 84;

  // Shadow
  ctx.fillStyle = '#050609';
  ctx.fillRect(-boxW * 0.45 + 8, -boxH / 2 + 8, boxW, boxH);

  // Body
  ctx.fillStyle = inSweetSpot ? mainColor : isRed ? '#280712' : '#11141e';
  ctx.strokeStyle = inSweetSpot ? '#FFFFFF' : mainColor;
  ctx.lineWidth = inSweetSpot ? 7 : 5;
  ctx.beginPath();
  ctx.moveTo(-boxW * 0.45 - 32, 0);
  ctx.lineTo(-boxW * 0.45 + 6, -boxH / 2);
  ctx.lineTo(boxW * 0.55, -boxH / 2);
  ctx.lineTo(boxW * 0.55, boxH / 2);
  ctx.lineTo(-boxW * 0.45 + 6, boxH / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tag
  ctx.fillStyle = isRed ? '#FF2A4B' : '#00F0FF';
  ctx.fillRect(-boxW * 0.45 + 24, -24, tagW - 14, 48);
  ctx.fillStyle = '#07080c';
  ctx.font = '900 22px "Microsoft YaHei UI", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tag, -boxW * 0.45 + 24 + (tagW - 14) / 2, 1);

  // Slop text
  ctx.font = '900 34px "Microsoft YaHei UI", sans-serif';
  ctx.fillStyle = inSweetSpot ? '#07080c' : '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.fillText(text, -boxW * 0.45 + tagW + 24, 2);
  ctx.restore();
}

function drawShatteredTextBurst(
  ctx: CanvasRenderingContext2D,
  text: string,
  originX: number,
  originY: number,
  bossX: number,
  bossY: number,
  ageFrames: number,
  color: string,
): void {
  const chars = Array.from(text.replace(/[\s「」]/g, '')).slice(0, 12);
  const t = ageFrames / 16; // 0 -> 1 over ~0.5s
  if (t < 0 || t > 1.2) return;

  chars.forEach((ch, idx) => {
    const seed = idx * 1.73 + 0.5;
    const burstX = originX + Math.cos(seed * 3.1) * 210 * Math.min(1, t * 2.2);
    const burstY = originY + Math.sin(seed * 2.7) * 170 * Math.min(1, t * 2.2) - 40;
    const homeT = Math.max(0, (t - 0.35) / 0.65);
    const x = burstX + (bossX - burstX) * homeT * homeT;
    const y = burstY + (bossY - burstY) * homeT * homeT;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(seed + t * 8);
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t - 0.85) * 4);
    ctx.fillStyle = '#090a0f';
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.fillRect(-26, -26, 52, 52);
    ctx.strokeRect(-26, -26, 52, 52);
    ctx.fillStyle = color;
    ctx.font = '900 32px "Microsoft YaHei UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, 0, 2);
    ctx.restore();
  });
}

export const Scene4CombatClimax: React.FC = () => {
  const frame = useCurrentFrame(); // 0..255 (8.5s, global 615..870)
  const { fps } = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Relaxed, readable beats locked to 120 BPM OST & natural voiceovers:
  // 0..60:   Beat 1 Parry (impact at f 32 -> global 647) "少扯黑话！" vs 大肥鱼
  // 60..120: Beat 2 Parry (impact at f 92 -> global 707) "没收破折号！" vs 防御龙
  // 120..168: Beat 3 Red Dodge (impact at f 144 -> global 759) "不接！" vs 限流克
  // 168..255: Beat 4 DAZE 100% BREAK at f 174 (global 789) + 3 Execution Slashes at f 192, 212, 232 ("把四百行代码给我写全！")
  const isImpactFrame =
    (frame >= 32 && frame <= 34) ||
    (frame >= 92 && frame <= 94) ||
    (frame >= 174 && frame <= 177) ||
    (frame >= 232 && frame <= 234);

  const isExecution = frame >= 184;
  const activeBoss: BossId =
    frame < 60 ? 'dafeiyu' : frame < 120 ? 'fangyulong' : frame < 168 ? 'xianliuke' : 'jiqimao';

  const combo =
    frame < 32 ? 4 : frame < 92 ? 12 : frame < 144 ? 20 : frame < 192 ? 28 : frame < 212 ? 36 : frame < 232 ? 42 : 48;

  const dazePct =
    frame < 32
      ? 45
      : frame < 92
        ? 68
        : frame < 144
          ? 86
          : frame < 174
            ? Math.round(interpolate(frame, [144, 174], [86, 100], { extrapolateRight: 'clamp' }))
            : 100;

  const bossHpPct = interpolate(frame, [0, 32, 92, 144, 192, 255], [88, 72, 56, 44, 34, 4], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const t = frame / fps;
    ctx.clearRect(0, 0, 1920, 1080);

    const shake =
      (frame >= 32 && frame < 42) ||
      (frame >= 92 && frame < 102) ||
      (frame >= 174 && frame < 186) ||
      (frame >= 192 && frame < 248)
        ? 15
        : 0;
    const sx = shake ? Math.sin(frame * 49) * shake : 0;
    const sy = shake ? Math.cos(frame * 53) * shake : 0;

    ctx.save();
    ctx.translate(960 + sx, 540 + sy);
    const zoom = isExecution ? 1.11 : frame >= 144 && frame < 166 ? 1.07 : 1.02;
    const tilt = isExecution ? -0.04 : frame >= 32 && frame < 44 ? -0.025 : frame >= 92 && frame < 104 ? 0.025 : 0;
    ctx.scale(zoom, zoom);
    ctx.rotate(tilt);
    ctx.translate(-960, -540);

    // 1. Arena Backdrop or Sakuga Impact Frame
    if (isImpactFrame) {
      ctx.fillStyle = frame >= 174 ? '#00F0FF' : '#D8FF00';
      ctx.fillRect(-200, -200, 2320, 1480);
      drawSpeedlines(ctx, 960, 540, '#07080c', 0.65, t, 52);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, 1080);
      grad.addColorStop(0, '#090a0f');
      grad.addColorStop(0.55, activeBoss === 'xianliuke' ? '#240c14' : '#0b182c');
      grad.addColorStop(1, '#07080c');
      ctx.fillStyle = grad;
      ctx.fillRect(-200, -200, 2320, 1480);

      const horizonY = 780;
      ctx.fillStyle = '#121520';
      ctx.fillRect(-200, horizonY, 2320, 420);
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.24)';
      ctx.lineWidth = 2;
      for (let i = -10; i <= 10; i++) {
        ctx.beginPath();
        ctx.moveTo(960 + i * 110, horizonY);
        ctx.lineTo(960 + i * 380, 1140);
        ctx.stroke();
      }
      for (let r = 1; r <= 5; r++) {
        const y = horizonY + Math.pow(r / 5, 1.4) * 320;
        ctx.beginPath();
        ctx.moveTo(-200, y);
        ctx.lineTo(2120, y);
        ctx.stroke();
      }

      ctx.fillStyle = '#0d0f17';
      ctx.fillRect(-200, horizonY - 36, 2320, 36);
      ctx.fillStyle = '#D8FF00';
      ctx.font = '900 20px monospace';
      ctx.fillText(
        '/// PERFECT PARRY CHAIN /// DAZE BREAK 100% /// NO MERCY FOR AI SLOP /// '.repeat(4),
        -((frame * 13) % 900),
        horizonY - 11,
      );

      // Bullet-time cyan tint during Extreme Evasion ("不接！")
      if (frame >= 144 && frame < 168) {
        ctx.fillStyle = 'rgba(0, 240, 255, 0.14)';
        ctx.fillRect(-200, -200, 2320, 1480);
      }
    }

    // 2. Boss Rig (Right 1/5!)
    const bossX = 1520;
    const bossY = 580;
    const bossHit =
      (frame >= 34 && frame <= 44) ||
      (frame >= 94 && frame <= 104) ||
      (frame >= 192 && frame <= 255)
        ? 0.85
        : 0;
    drawBossRig(ctx, bossX, bossY, 1.75, {
      id: activeBoss,
      time: t,
      phase: 2,
      hitFlash: bossHit,
      stunned: frame >= 174,
      impactSilhouette: isImpactFrame,
    });

    // 3. Protagonist Rig (Left 1/5!)
    let heroX = 360;
    let heroY = 670;
    let pose: HeroPose = 'idle';

    if (frame >= 30 && frame < 52) {
      pose = 'parry_up';
      heroX = 430;
    } else if (frame >= 90 && frame < 112) {
      pose = 'parry_down';
      heroX = 440;
    } else if (frame >= 142 && frame < 168) {
      pose = 'dodge';
      heroX = 270;
      for (let i = 1; i <= 4; i++) {
        ctx.save();
        ctx.globalAlpha = 0.65 - i * 0.14;
        drawProtagonistRig(ctx, heroX + i * 52, heroY, 1.65, 'dodge', t, true, '#00F0FF');
        ctx.restore();
      }
    } else if (isExecution) {
      pose = 'execute';
      const step = frame < 212 ? 0 : frame < 232 ? 1 : 2;
      heroX = step === 0 ? 1140 : step === 1 ? 1680 : 1220;
      heroY = step === 0 ? 640 : step === 1 ? 520 : 690;
    }

    drawProtagonistRig(
      ctx,
      heroX,
      heroY,
      1.68,
      pose,
      t,
      isImpactFrame,
      isImpactFrame ? '#07080c' : '#D8FF00',
    );

    // 4. Slower, Ultra-Readable Flying Slop Blades & Parry Explosions!
    // Beat 1: f 0..32 flying (1.07s readable!) -> f 32..56 shattered!
    if (frame < 32) {
      const p = frame / 32;
      const bx = 1360 - p * 680;
      if (p > 0.55) {
        ctx.fillStyle = '#FFE600';
        drawFourPointStar(ctx, 430, 600, 150 * (p - 0.45), 22, 0);
      }
      drawSlopBanner(ctx, bx, 600, '黑话', '首先，我们需要从底层逻辑出发！', false, p > 0.72);
    } else if (frame < 58) {
      drawShatteredTextBurst(ctx, '首先从底层逻辑出发', 520, 600, bossX, bossY, frame - 32, '#D8FF00');
    }

    // Beat 2: f 60..92 flying -> f 92..118 shattered!
    if (frame >= 60 && frame < 92) {
      const p = (frame - 60) / 32;
      const bx = 1380 - p * 640;
      if (p > 0.55) {
        ctx.fillStyle = '#FFE600';
        drawFourPointStar(ctx, 430, 560, 155 * (p - 0.45), 24, 0);
      }
      drawSlopBanner(ctx, bx, 560, '—— 慢刀', '好的——没问题！我保证再也不用破折号——了！', false, p > 0.72);
    } else if (frame >= 92 && frame < 118) {
      drawShatteredTextBurst(ctx, '好的——不用破折号——了', 520, 560, bossX, bossY, frame - 92, '#00F0FF');
    }

    // Beat 3: Red Flash CN-IP Ban Laser! f 120..144 flying -> f 144..168 evaded ("不接！")
    if (frame >= 120 && frame < 144) {
      const p = (frame - 120) / 24;
      const bx = 1360 - p * 660;
      ctx.fillStyle = 'rgba(255, 42, 75, 0.25)';
      ctx.fillRect(0, 540, 1920, 140);
      if (p > 0.52) {
        ctx.fillStyle = '#FF2A4B';
        drawFourPointStar(ctx, 430, 610, 150 * (p - 0.45), 22, Math.PI / 4);
      }
      drawSlopBanner(ctx, bx, 610, '✕ 中文红光', '检测到简体中文：正在提交封号工单！', true, p > 0.72);
    } else if (frame >= 144 && frame < 168) {
      drawShatteredTextBurst(ctx, '检测到中文封号警报', 500, 610, bossX, bossY, frame - 144, '#00F0FF');
    }

    // 5. Execution Diagonal Screen-Cleaving Katana Slashes (f 192, 212, 232)
    const slashes = [
      { start: 192, angle: -0.48, color: '#D8FF00', cx: 1460, cy: 560 },
      { start: 212, angle: 0.52, color: '#00F0FF', cx: 1480, cy: 590 },
      { start: 232, angle: -0.22, color: '#FF2A4B', cx: 1440, cy: 550 },
    ];
    slashes.forEach((sl) => {
      if (frame >= sl.start && frame < sl.start + 22) {
        const age = (frame - sl.start) / 22;
        ctx.save();
        ctx.translate(sl.cx, sl.cy);
        ctx.rotate(sl.angle);
        ctx.globalAlpha = 1 - age;
        ctx.fillStyle = sl.color;
        ctx.fillRect(-850, -34 * (1 - age * 0.6), 1700, 68 * (1 - age * 0.6));
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-820, -14 * (1 - age * 0.6), 1640, 28 * (1 - age * 0.6));
        ctx.restore();
      }
    });

    if (isExecution && !isImpactFrame) {
      drawSpeedlines(ctx, 1450, 560, '#D8FF00', 0.35, t, 54);
    }

    ctx.restore();
  }, [frame, fps, activeBoss, isImpactFrame, isExecution]);

  // Dynamic Comic Callout Stamp Text matching exact user VO lines!
  const callout =
    frame >= 32 && frame < 58
      ? { text: 'PERFECT PARRY!', sub: '少扯黑话！', color: '#D8FF00' }
      : frame >= 92 && frame < 118
        ? { text: '连弹粉碎!!', sub: '没收破折号！', color: '#00F0FF' }
        : frame >= 144 && frame < 168
          ? { text: '极限闪避!!', sub: '不接！', color: '#00F0FF' }
          : frame >= 174 && frame < 190
            ? { text: 'DAZE BREAK 100%!!', sub: '失衡处决发动!', color: '#D8FF00' }
            : null;

  const execBanner =
    frame >= 188 ? '「把四百行核心代码给我写全！！」' : null;

  return (
    <AbsoluteFill style={{ fontFamily: DISPLAY_FONT, overflow: 'hidden' }}>
      <canvas
        ref={canvasRef}
        width={1920}
        height={1080}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      />

      {/* Cinematic Letterbox Bars during Execution */}
      {isExecution && (
        <>
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: 82,
              backgroundColor: '#07080c',
              borderBottom: '6px solid #D8FF00',
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: 82,
              backgroundColor: '#07080c',
              borderTop: '6px solid #D8FF00',
            }}
          />
        </>
      )}

      {/* Top Combat HUD Overlay (Boss HP + Rainbow Daze + Combo!) */}
      {!isExecution && (
        <div
          style={{
            position: 'absolute',
            top: 38,
            left: 88,
            right: 88,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
          }}
        >
          <div style={{ width: 920 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontSize: 34, fontWeight: 900, color: '#FFFFFF', textShadow: '3px 3px 0 #000' }}>
                REALTIME COMBAT // 实机弹反连击
              </span>
              <span style={{ fontSize: 30, fontWeight: 900, color: '#FFE600', fontFamily: MONO_FONT }}>
                失衡 {dazePct}%
              </span>
            </div>
            {/* Boss HP Bar */}
            <div
              style={{
                height: 30,
                backgroundColor: '#0c0e16',
                border: '4px solid #07080c',
                boxShadow: '6px 6px 0 #07080c',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${bossHpPct}%`,
                  background: 'linear-gradient(90deg, #FF2A4B, #FF6B00)',
                }}
              />
            </div>
            {/* Rainbow Daze Bar */}
            <div
              style={{
                marginTop: 8,
                height: 18,
                backgroundColor: '#0c0e16',
                border: '3px solid #07080c',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${dazePct}%`,
                  background:
                    dazePct >= 100
                      ? 'linear-gradient(90deg, #D8FF00, #00F0FF, #FF4D9E, #FFE600)'
                      : 'linear-gradient(90deg, #FFB800, #D8FF00)',
                }}
              />
            </div>
          </div>

          {/* Style Rank & Combo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <div
              style={{
                backgroundColor: '#090a0f',
                border: '4px solid #00F0FF',
                boxShadow: '8px 8px 0 #07080c',
                padding: '10px 26px',
                fontSize: 48,
                fontWeight: 900,
                color: '#00F0FF',
                fontFamily: MONO_FONT,
              }}
            >
              {combo} HIT!
            </div>
            <div
              style={{
                width: 96,
                height: 92,
                backgroundColor: '#D8FF00',
                color: '#07080c',
                border: '5px solid #07080c',
                boxShadow: '8px 8px 0 #07080c',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                fontSize: 56,
                fontWeight: 900,
              }}
            >
              S+
            </div>
          </div>
        </div>
      )}

      {/* Giant Comic Callout Pop */}
      {callout && (
        <div
          style={{
            position: 'absolute',
            left: 160,
            top: 235,
            rotate: '-4deg',
          }}
        >
          <div
            style={{
              fontSize: 96,
              fontWeight: 900,
              color: callout.color,
              textShadow: '8px 8px 0 #07080c',
              fontFamily: MONO_FONT,
            }}
          >
            {callout.text}
          </div>
          <div
            style={{
              marginTop: 6,
              display: 'inline-block',
              backgroundColor: '#07080c',
              color: '#FFFFFF',
              border: `4px solid ${callout.color}`,
              padding: '8px 26px',
              fontSize: 44,
              fontWeight: 900,
            }}
          >
            {callout.sub}
          </div>
        </div>
      )}

      {/* Giant Execution Manifesto Cut-In Ribbon */}
      {execBanner && (
        <div
          style={{
            position: 'absolute',
            top: 155,
            left: '50%',
            translate: '-50% 0px',
            rotate: '-2.5deg',
            backgroundColor: '#07080c',
            border: '6px solid #D8FF00',
            boxShadow: '14px 14px 0 #D8FF00',
            padding: '22px 62px',
            fontSize: 64,
            fontWeight: 900,
            color: '#D8FF00',
            whiteSpace: 'nowrap',
          }}
        >
          {execBanner}
        </div>
      )}
    </AbsoluteFill>
  );
};
