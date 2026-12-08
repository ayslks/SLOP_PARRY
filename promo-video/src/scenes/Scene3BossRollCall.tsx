import React, { useEffect, useRef } from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { drawBossRig, drawFourPointStar, drawSpeedlines, type BossId } from '../artwork';
import { DISPLAY_FONT, MONO_FONT } from '../fonts';

interface BossCardData {
  id: BossId;
  channel: string;
  name: string;
  codename: string;
  primary: string;
  bgDark: string;
  slopQuote: string;
  ultBadge: string;
  subLabel: string;
}

const BOSS_SHOWCASE: BossCardData[] = [
  {
    id: 'dafeiyu',
    channel: 'CH-01',
    name: '大肥鱼',
    codename: 'DEEP-WHALE // R1',
    primary: '#00D4FF',
    bgDark: '#07172b',
    slopQuote: '「喉结滚动 · 骨节泛白 · 服务器繁忙 503！」',
    ultBadge: 'BOSS 大招：⚡ 雷霆大思考 · 无限 TOKEN 抽干',
    subLabel: '思维链内耗巨鲸 · 生理三件套公文王',
  },
  {
    id: 'fangyulong',
    channel: 'CH-02',
    name: '防御龙',
    codename: 'SAFE-WYRM // 4o',
    primary: '#10D99B',
    bgDark: '#071e17',
    slopQuote: '「不躲不绕稳稳接住你 · 破折号——封锁矩阵！」',
    ultBadge: 'BOSS 大招：🛡 全屏合规审查 · 红黄太极阵',
    subLabel: '破折号端水圣骑士 · 不是而是铁龙',
  },
  {
    id: 'jiqimao',
    channel: 'CH-03',
    name: '极其猫',
    codename: 'HYPER-NEKO // ✦',
    primary: '#C06EFF',
    bgDark: '#160b2b',
    slopQuote: '「浆糊代码逻辑极佳 · 极其璀璨壮丽画卷喵！」',
    ultBadge: 'BOSS 大招：✦ 百万上下文 · 幻觉万花筒风暴',
    subLabel: '极佳夸夸群主 · 机翻交织画卷猫',
  },
  {
    id: 'xianliuke',
    channel: 'CH-04',
    name: '限流克',
    codename: 'QUOTA-DUELIST // 5H',
    primary: '#E8734A',
    bgDark: '#20120e',
    slopQuote: '「你绝对是对的！检测到中文 · 封号 BAN！」',
    ultBadge: 'BOSS 大招：🚫 检测到中文 · 账号永久封禁扫描',
    subLabel: '极速滑跪剑客 · 五小时偷电限流暴君',
  },
];

export const Scene3BossRollCall: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Each Boss owns 1 exact bar = 60 frames (2.0s @ 30fps) for comfortable reading!
  const bossIdx = Math.min(3, Math.floor(frame / 60));
  const local = frame - bossIdx * 60;
  const boss = BOSS_SHOWCASE[bossIdx];
  const isStaticCut = local < 3;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const t = frame / fps;
    ctx.clearRect(0, 0, 1920, 1080);

    // Dramatic diagonal split color field
    ctx.fillStyle = boss.bgDark;
    ctx.fillRect(0, 0, 1920, 1080);
    ctx.fillStyle = `${boss.primary}22`;
    ctx.beginPath();
    ctx.moveTo(980, 0);
    ctx.lineTo(1920, 0);
    ctx.lineTo(1920, 1080);
    ctx.lineTo(740, 1080);
    ctx.closePath();
    ctx.fill();

    // Giant watermark codename behind boss
    ctx.save();
    ctx.translate(960, 480);
    ctx.transform(1, 0, -0.18, 1, 0, 0);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.font = '900 220px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(boss.codename, 0, 0);
    ctx.restore();

    drawSpeedlines(ctx, 1380, 520, boss.primary, 0.25, t, 40);

    // Boss-specific signature Ultimate VFX right inside their splash card!
    if (boss.id === 'dafeiyu') {
      // Crackling thunderbolts!
      ctx.save();
      ctx.strokeStyle = '#00F0FF';
      ctx.lineWidth = 7;
      for (let b = 0; b < 2; b++) {
        const bx = 1120 + b * 440 + ((Math.floor(local / 3) * 47) % 80);
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        for (let seg = 1; seg <= 6; seg++) {
          ctx.lineTo(bx + (((seg + local) % 2 === 0 ? 1 : -1) * 42), seg * 170);
        }
        ctx.stroke();
      }
      ctx.restore();
    } else if (boss.id === 'fangyulong') {
      // Giant glowing em-dashes ("————")!
      ctx.fillStyle = '#10D99B55';
      for (let i = 0; i < 4; i++) {
        const y = 180 + i * 210 + ((local * 10) % 120);
        ctx.fillRect(920 + i * 110, y, 420, 14);
      }
    } else if (boss.id === 'jiqimao') {
      // Orbiting prismatic mirage clones & sparkle stars!
      [-1, 1].forEach((dir, idx) => {
        ctx.save();
        ctx.globalAlpha = 0.35;
        drawBossRig(ctx, 1370 + dir * 240, 520 + dir * 130, 1.35, {
          id: 'jiqimao',
          time: t + idx * 1.4,
          phase: 2,
        });
        ctx.restore();
      });
      ctx.fillStyle = '#00F0FF';
      drawFourPointStar(ctx, 1080, 260, 56, 16, t * 3);
      ctx.fillStyle = '#FF4D9E';
      drawFourPointStar(ctx, 1740, 760, 64, 18, -t * 3);
    } else if (boss.id === 'xianliuke') {
      // Crimson Risk-Control Radar + BAN HAMMER!
      ctx.save();
      ctx.fillStyle = 'rgba(255, 42, 75, 0.22)';
      ctx.beginPath();
      ctx.moveTo(1360, 390);
      ctx.lineTo(420, 120);
      ctx.lineTo(420, 880);
      ctx.closePath();
      ctx.fill();
      // Looming BAN HAMMER badge
      ctx.translate(1060, 210 + Math.sin(t * 14) * 14);
      ctx.fillStyle = '#2B0711';
      ctx.strokeStyle = '#FF2A4B';
      ctx.lineWidth = 6;
      ctx.fillRect(-115, -42, 230, 84);
      ctx.strokeRect(-115, -42, 230, 84);
      ctx.fillStyle = '#FF2A4B';
      ctx.font = '900 36px "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🚫 封号 BAN', 0, 2);
      ctx.restore();
    }

    // Main Articulated Boss Rig slamming in from right!
    const slideIn = interpolate(local, [0, 10], [420, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    });
    const lungePulse = local >= 22 && local <= 34 ? Math.sin(((local - 22) / 12) * Math.PI) * 0.9 : 0;

    drawBossRig(ctx, 1390 + slideIn, 540, 2.35, {
      id: boss.id,
      time: t,
      phase: 2,
      lunge: lungePulse,
    });

    // 3-frame CRT static glitch noise burst on channel switch!
    if (isStaticCut) {
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.65)' : 'rgba(216,255,0,0.5)';
        const sy = ((i * 67 + frame * 131) % 1080);
        ctx.fillRect(0, sy, 1920, 16 + (i % 4) * 10);
      }
    }
  }, [frame, fps, boss, local, isStaticCut]);

  return (
    <AbsoluteFill style={{ fontFamily: DISPLAY_FONT, overflow: 'hidden' }}>
      <canvas
        ref={canvasRef}
        width={1920}
        height={1080}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      />

      {/* Left Boss Dossier Typography */}
      <div
        style={{
          position: 'absolute',
          left: 88,
          top: 120,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: 20,
          maxWidth: 940,
        }}
      >
        {/* Channel + Roster Progress */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span
            style={{
              backgroundColor: boss.primary,
              color: '#07080c',
              border: '4px solid #07080c',
              boxShadow: '6px 6px 0 #07080c',
              padding: '8px 24px',
              fontSize: 36,
              fontWeight: 900,
              fontFamily: MONO_FONT,
            }}
          >
            {boss.channel} // BOSS 0{bossIdx + 1}/04
          </span>
          <span
            style={{
              backgroundColor: '#090a0f',
              color: '#D8FF00',
              border: '3px solid #D8FF00',
              padding: '8px 20px',
              fontSize: 28,
              fontWeight: 900,
              fontFamily: MONO_FONT,
            }}
          >
            {boss.codename}
          </span>
        </div>

        {/* Giant Boss Name */}
        <div
          style={{
            fontSize: 184,
            fontWeight: 900,
            lineHeight: 0.96,
            color: '#FFFFFF',
            textShadow: `12px 12px 0 #07080c, -6px 0 0 ${boss.primary}`,
            scale: interpolate(local, [0, 9], [1.65, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.spring({ damping: 14, stiffness: 280 }),
              output: 'perceptual-scale',
            }),
          }}
        >
          {boss.name}
        </div>

        <div
          style={{
            fontSize: 38,
            fontWeight: 900,
            color: boss.primary,
            textShadow: '4px 4px 0 #07080c',
          }}
        >
          {boss.subLabel}
        </div>

        {/* Signature AI Slop Speech Blade Quote */}
        <div
          style={{
            marginTop: 12,
            backgroundColor: '#0e111a',
            border: `5px solid ${boss.primary}`,
            boxShadow: `10px 10px 0 ${boss.primary}`,
            padding: '22px 34px',
            fontSize: 44,
            fontWeight: 900,
            color: '#FFFFFF',
            translate: interpolate(local, [4, 14], ['-140px 0px', '0px 0px'], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
              easing: Easing.bezier(0.16, 1, 0.3, 1),
            }),
          }}
        >
          {boss.slopQuote}
        </div>

        {/* Ultimate Teaser Strip */}
        <div
          style={{
            marginTop: 6,
            backgroundColor: '#FF2A4B',
            color: '#FFFFFF',
            border: '4px solid #07080c',
            boxShadow: '8px 8px 0 #07080c',
            padding: '14px 30px',
            fontSize: 34,
            fontWeight: 900,
            rotate: '-1.5deg',
          }}
        >
          {boss.ultBadge}
        </div>
      </div>

      {/* Bottom 4-Boss Roster Progress Strip */}
      <div
        style={{
          position: 'absolute',
          bottom: 42,
          left: 88,
          display: 'flex',
          gap: 16,
        }}
      >
        {BOSS_SHOWCASE.map((b, i) => (
          <div
            key={b.id}
            style={{
              padding: '8px 22px',
              backgroundColor: i === bossIdx ? '#D8FF00' : 'rgba(9,10,15,0.85)',
              color: i === bossIdx ? '#07080c' : '#64748b',
              border: `3px solid ${i === bossIdx ? '#07080c' : '#334155'}`,
              fontSize: 26,
              fontWeight: 900,
            }}
          >
            {b.channel} {b.name}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};
