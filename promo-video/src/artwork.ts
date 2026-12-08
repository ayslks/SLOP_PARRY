export type BossId = 'dafeiyu' | 'fangyulong' | 'jiqimao' | 'xianliuke';

export interface BossRigProps {
  id: BossId;
  time: number;
  phase: 1 | 2;
  hitFlash?: number;
  lunge?: number;
  stunned?: boolean;
  impactSilhouette?: boolean;
}

export type HeroPose = 'idle' | 'parry_up' | 'parry_down' | 'counter' | 'dodge' | 'execute';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
  rot = 0,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 4;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawSpeedlines(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string,
  alpha: number,
  time: number,
  count = 48,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  const jitter = Math.floor(time * 24) * 0.17;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + jitter;
    const inner = 420 + ((i * 53) % 240);
    const outer = 1280;
    ctx.lineWidth = i % 3 === 0 ? 6 : 2.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawBossRig(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  props: BossRigProps,
): void {
  const { id, time, phase, hitFlash = 0, lunge = 0, stunned = false, impactSilhouette = false } = props;

  ctx.save();
  const hoverY = stunned
    ? Math.sin(time * 10) * 4 + 20
    : Math.sin(time * (phase === 2 ? 4.8 : 2.8)) * 12;
  const shiftX = -lunge * 68 + (hitFlash > 0 ? Math.sin(time * 85) * 14 * hitFlash : 0);
  const tilt = stunned ? 0.14 : -lunge * 0.14;

  ctx.translate(x + shiftX * scale, y + hoverY * scale);
  ctx.scale(scale, scale);
  ctx.rotate(tilt);

  // Back aura in phase 2
  if (phase === 2 && !impactSilhouette && !stunned) {
    const aura: Record<BossId, string> = {
      dafeiyu: 'rgba(0, 212, 255, 0.34)',
      fangyulong: 'rgba(16, 217, 155, 0.32)',
      jiqimao: 'rgba(255, 77, 158, 0.36)',
      xianliuke: 'rgba(255, 42, 75, 0.36)',
    };
    const pulse = 1 + Math.sin(time * 12) * 0.09;
    ctx.fillStyle = aura[id];
    drawFourPointStar(ctx, 0, 0, 185 * pulse, 96 * pulse, time * 1.5);
  }

  // Contact shadow
  if (!impactSilhouette) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 138 - hoverY * 0.4, 112, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (hitFlash > 0.05 && !impactSilhouette) {
    ctx.save();
    ctx.filter = `brightness(${1 + hitFlash * 0.9})`;
  }

  if (id === 'dafeiyu') drawDafeiyu(ctx, props);
  else if (id === 'fangyulong') drawFangyulong(ctx, props);
  else if (id === 'jiqimao') drawJiqimao(ctx, props);
  else drawXianliuke(ctx, props);

  if (hitFlash > 0.05 && !impactSilhouette) {
    ctx.restore();
    // Crisp white comic impact burst star on the boss instead of rectangular fill
    ctx.save();
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.65, hitFlash * 0.7)})`;
    drawFourPointStar(ctx, -18, 0, 115 * hitFlash, 24 * hitFlash, time * 4);
    ctx.restore();
  }

  ctx.restore();
}

function drawDafeiyu(ctx: CanvasRenderingContext2D, s: BossRigProps): void {
  const { time, phase, stunned = false, lunge = 0, impactSilhouette = false } = s;
  const ink = '#090b10';
  const bodyColor = impactSilhouette ? '#090a0f' : phase === 2 ? '#0095FF' : '#00B8FF';
  const bellyColor = impactSilhouette ? '#D8FF00' : '#EBF8FF';
  const accent = phase === 2 ? '#FF2A4B' : '#D8FF00';

  // Loading ring
  ctx.save();
  ctx.translate(15, -35);
  ctx.rotate(time * (phase === 2 ? 7 : 3.4));
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0, 212, 255, 0.25)';
  ctx.beginPath();
  ctx.arc(0, 0, 128, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = accent;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, 128, 0, Math.PI * 0.72);
  ctx.stroke();
  ctx.strokeStyle = '#00F0FF';
  ctx.beginPath();
  ctx.arc(0, 0, 128, Math.PI, Math.PI * 1.45);
  ctx.stroke();
  ctx.restore();

  // Floating <think> tags
  if (!impactSilhouette) {
    const bubbles = ['<think>', '503', 'BUSY', '骨节泛白'];
    bubbles.forEach((txt, i) => {
      const ang = time * 1.2 + i * 1.6;
      const bx = Math.cos(ang) * 145 + 10;
      const by = Math.sin(ang * 1.3) * 86 - 30;
      ctx.save();
      ctx.translate(bx, by);
      ctx.fillStyle = 'rgba(10, 22, 40, 0.92)';
      ctx.strokeStyle = i % 2 === 0 ? '#00D4FF' : accent;
      ctx.lineWidth = 2.5;
      drawRoundedRect(ctx, -38, -13, 76, 26, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E6F9FF';
      ctx.font = '900 12px "Microsoft YaHei UI", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, 0, 1);
      ctx.restore();
    });
  }

  // Tail
  ctx.save();
  ctx.translate(92, 16);
  ctx.rotate(Math.sin(time * 5.5) * 0.24);
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-15, -14);
  ctx.quadraticCurveTo(38, -28, 65, -62);
  ctx.quadraticCurveTo(75, -24, 42, -2);
  ctx.quadraticCurveTo(78, 24, 62, 58);
  ctx.quadraticCurveTo(26, 30, -15, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(30, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Dorsal server fin
  ctx.fillStyle = '#15243D';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-10, -76);
  ctx.lineTo(35, -122);
  ctx.lineTo(68, -110);
  ctx.lineTo(54, -66);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = Math.sin(time * 9 + i * 2) > 0 ? accent : '#FF2A4B';
    ctx.fillRect(14 + i * 13, -100 + i * 5, 8, 8);
  }

  // Main Whale Body
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-116, 12);
  ctx.bezierCurveTo(-124, -76, -34, -98, 52, -74);
  ctx.bezierCurveTo(112, -58, 120, 12, 92, 52);
  ctx.bezierCurveTo(56, 98, -56, 102, -104, 64);
  ctx.bezierCurveTo(-116, 52, -118, 30, -116, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Belly
  const jawOpen = stunned ? 14 : lunge * 22 + Math.max(0, Math.sin(time * 3)) * 5;
  ctx.fillStyle = bellyColor;
  ctx.beginPath();
  ctx.moveTo(-112, 26);
  ctx.quadraticCurveTo(-50, 32 + jawOpen * 0.4, 72, 24);
  ctx.bezierCurveTo(56, 84, -46, 94, -98, 58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = ink;
  ctx.font = '900 13px monospace';
  ctx.fillText('R1 // BUSY', 12, -26);

  // CRT Goggles
  ctx.fillStyle = '#141B29';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  drawRoundedRect(ctx, -112, -48, 92, 50, 14);
  ctx.fill();
  ctx.stroke();

  const screenGrad = ctx.createLinearGradient(-105, -42, -26, -4);
  screenGrad.addColorStop(0, phase === 2 ? '#3A0A1B' : '#082742');
  screenGrad.addColorStop(1, phase === 2 ? '#FF2A4B' : '#00D4FF');
  ctx.fillStyle = impactSilhouette ? '#D8FF00' : screenGrad;
  drawRoundedRect(ctx, -104, -41, 76, 36, 9);
  ctx.fill();

  ctx.fillStyle = stunned ? '#D8FF00' : phase === 2 ? '#FFE600' : '#FFFFFF';
  ctx.font = '900 18px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(stunned ? 'X _ X' : phase === 2 ? '503!!' : '◉ ◉...', -66, -22);

  // Pectoral Fin
  ctx.save();
  ctx.translate(-12, 48);
  ctx.rotate(Math.sin(time * 4.5) * 0.2);
  ctx.fillStyle = '#008EE6';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(-42, 46);
  ctx.lineTo(14, 52);
  ctx.lineTo(36, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.fillRect(-16, 22, 32, 9);
  ctx.restore();
}

function drawFangyulong(ctx: CanvasRenderingContext2D, s: BossRigProps): void {
  const { time, phase, stunned = false, lunge = 0, impactSilhouette = false } = s;
  const ink = '#090b10';
  const armor = impactSilhouette ? '#090a0f' : '#10B981';
  const armorDark = impactSilhouette ? '#1a1c22' : '#0B3B2E';
  const caution = phase === 2 ? '#FF2A4B' : '#FFB800';

  // Wings
  ctx.save();
  ctx.translate(36, -34);
  ctx.rotate(Math.sin(time * 5.2) * 0.16);
  ctx.fillStyle = armorDark;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(86, -86);
  ctx.lineTo(126, -54);
  ctx.lineTo(86, 12);
  ctx.lineTo(118, 22);
  ctx.lineTo(60, 56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = caution;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(16, -6);
  ctx.lineTo(88, -64);
  ctx.moveTo(22, 10);
  ctx.lineTo(94, 18);
  ctx.stroke();
  ctx.restore();

  // Tail blocks
  ctx.strokeStyle = ink;
  ctx.fillStyle = armor;
  ctx.lineWidth = 5;
  for (let i = 0; i < 4; i++) {
    const tx = 48 + i * 24;
    const ty = 58 + Math.sin(time * 4.5 + i * 0.7) * 10 - i * 4;
    drawRoundedRect(ctx, tx - 14, ty - 14, 28, 28, 6);
    ctx.fill();
    ctx.stroke();
  }

  // Torso
  ctx.fillStyle = armorDark;
  ctx.beginPath();
  ctx.moveTo(-42, -46);
  ctx.lineTo(54, -56);
  ctx.lineTo(74, 24);
  ctx.lineTo(30, 88);
  ctx.lineTo(-48, 72);
  ctx.lineTo(-64, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0D1317';
  ctx.beginPath();
  ctx.arc(4, 12, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = stunned ? '#555' : '#10F2A8';
  ctx.beginPath();
  ctx.arc(4, 12, 14 + Math.sin(time * 7) * 2, 0, Math.PI * 2);
  ctx.fill();

  // Caution shoulder
  ctx.fillStyle = caution;
  drawRoundedRect(ctx, 8, -74, 58, 26, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ink;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(14 + i * 14, -74);
    ctx.lineTo(22 + i * 14, -74);
    ctx.lineTo(14 + i * 14, -48);
    ctx.lineTo(6 + i * 14, -48);
    ctx.closePath();
    ctx.fill();
  }

  // Head
  ctx.save();
  ctx.translate(-34 - lunge * 16, -68 + Math.sin(time * 3.5) * 4);
  ctx.fillStyle = armor;
  ctx.beginPath();
  ctx.moveTo(-76, 8);
  ctx.lineTo(-42, -32);
  ctx.lineTo(22, -36);
  ctx.lineTo(44, -64);
  ctx.lineTo(36, -18);
  ctx.lineTo(32, 22);
  ctx.lineTo(-54, 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#090b10';
  ctx.beginPath();
  ctx.moveTo(-58, -4);
  ctx.lineTo(-14, -18);
  ctx.lineTo(-6, 4);
  ctx.lineTo(-50, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = phase === 2 ? '#FF2A4B' : '#D8FF00';
  ctx.beginPath();
  ctx.moveTo(-50, -2);
  ctx.lineTo(-18, -11);
  ctx.lineTo(-15, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Hexagonal Compliance Riot Shield
  ctx.save();
  ctx.translate(-92 - lunge * 18, 12 + Math.sin(time * 5) * 5);
  ctx.fillStyle = phase === 2 ? 'rgba(255, 42, 75, 0.25)' : 'rgba(16, 217, 155, 0.3)';
  ctx.strokeStyle = phase === 2 ? '#FF2A4B' : '#10F2A8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    const sx = Math.cos(a) * 58;
    const sy = Math.sin(a) * 76;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.font = '900 16px "Microsoft YaHei UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(stunned ? '护盾破防!' : '合规护盾', 0, -6);
  ctx.fillText(stunned ? '护盾破防!' : '合规护盾', 0, -6);
  ctx.font = '900 11px monospace';
  ctx.fillStyle = caution;
  ctx.fillText('SAFE // 100%', 0, 16);
  ctx.restore();
}

function drawJiqimao(ctx: CanvasRenderingContext2D, s: BossRigProps): void {
  const { time, phase, stunned = false, impactSilhouette = false } = s;
  const ink = '#090b10';
  const prismGrad = ctx.createLinearGradient(-90, -100, 90, 90);
  prismGrad.addColorStop(0, '#4E86FF');
  prismGrad.addColorStop(0.5, '#A855F7');
  prismGrad.addColorStop(1, '#FF4D9E');
  const fillMain = impactSilhouette ? '#090a0f' : prismGrad;

  // Orbiting adjective ribbons
  if (!impactSilhouette) {
    const words = ['极其✦', '极佳', '璀璨', '画卷', '交织'];
    words.forEach((w, i) => {
      const a = time * 2.2 + (i * Math.PI * 2) / words.length;
      const rx = Math.cos(a) * 128;
      const ry = Math.sin(a) * 60 - 10;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.fillStyle = i % 2 === 0 ? '#180E2E' : '#2C0F36';
      ctx.strokeStyle = i % 2 === 0 ? '#00F0FF' : '#FF4D9E';
      ctx.lineWidth = 2.5;
      drawRoundedRect(ctx, -32, -13, 64, 26, 13);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 13px "Microsoft YaHei UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(w, 0, 1);
      ctx.restore();
    });
  }

  // Tail
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  const tailWave = Math.sin(time * 6.5) * 28;
  ctx.beginPath();
  ctx.moveTo(46, 56);
  ctx.bezierCurveTo(106, 62, 122, -24 + tailWave, 88, -68 + tailWave * 0.5);
  ctx.stroke();
  ctx.strokeStyle = fillMain;
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.fillStyle = '#00F0FF';
  drawFourPointStar(ctx, 88, -68 + tailWave * 0.5, 18, 6, time * 3);
  ctx.restore();

  // Jacket Torso
  ctx.fillStyle = '#19142B';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-44, 14);
  ctx.lineTo(44, 14);
  ctx.lineTo(62, 96);
  ctx.lineTo(-56, 96);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#FF4D9E';
  ctx.fillRect(-38, 16, 76, 12);
  ctx.fillStyle = '#00F0FF';
  drawFourPointStar(ctx, 0, 58, 22, 7, time * 2);

  // Head + Ears
  ctx.save();
  ctx.translate(-8, -32);
  ctx.fillStyle = fillMain;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-66, -34);
  ctx.lineTo(-82, -108);
  ctx.lineTo(-16, -64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(16, -64);
  ctx.lineTo(80, -106);
  ctx.lineTo(66, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = phase === 2 ? '#D8FF00' : '#00F0FF';
  drawFourPointStar(ctx, 0, -96 + Math.sin(time * 5) * 6, 28, 9, time * 2.4);

  ctx.fillStyle = '#1E1636';
  drawRoundedRect(ctx, -76, -68, 152, 108, 42);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = impactSilhouette ? '#D8FF00' : '#0B0817';
  drawRoundedRect(ctx, -62, -52, 124, 78, 28);
  ctx.fill();
  ctx.strokeStyle = '#A855F7';
  ctx.lineWidth = 3;
  ctx.stroke();

  if (stunned) {
    ctx.font = '900 28px monospace';
    ctx.fillStyle = '#D8FF00';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('> ﹏ <', 0, -12);
  } else {
    ctx.fillStyle = phase === 2 ? '#FF4D9E' : '#00F0FF';
    drawFourPointStar(ctx, -28, -22, 16, 6, time * 4);
    drawFourPointStar(ctx, 28, -22, 16, 6, -time * 4);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-26, 4);
    ctx.quadraticCurveTo(-12, 18, 0, 6);
    ctx.quadraticCurveTo(12, 18, 26, 4);
    ctx.stroke();
  }

  ctx.strokeStyle = '#FF4D9E';
  ctx.lineWidth = 3.5;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(-74, -8 + i * 14);
    ctx.lineTo(-104, -14 + i * 18);
    ctx.moveTo(74, -8 + i * 14);
    ctx.lineTo(104, -14 + i * 18);
    ctx.stroke();
  }
  ctx.restore();
}

function drawXianliuke(ctx: CanvasRenderingContext2D, s: BossRigProps): void {
  const { time, phase, stunned = false, lunge = 0, impactSilhouette = false } = s;
  const ink = '#090b10';
  const terracotta = impactSilhouette ? '#090a0f' : '#E8734A';
  const cream = impactSilhouette ? '#D8FF00' : '#F6ECE0';
  const crimson = '#FF2A4B';

  // Clock halo
  ctx.save();
  ctx.translate(18, -24);
  ctx.strokeStyle = phase === 2 ? crimson : terracotta;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6 + time * 0.8;
    ctx.strokeStyle = i % 3 === 0 ? cream : terracotta;
    ctx.lineWidth = i % 3 === 0 ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 102, Math.sin(a) * 102);
    ctx.lineTo(Math.cos(a) * 118, Math.sin(a) * 118);
    ctx.stroke();
  }
  ctx.strokeStyle = cream;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(time * 3) * 86, Math.sin(time * 3) * 86);
  ctx.stroke();
  ctx.strokeStyle = crimson;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(time * 0.6) * 58, Math.sin(time * 0.6) * 58);
  ctx.stroke();
  ctx.restore();

  // Coat
  ctx.fillStyle = '#241B17';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-36, -24);
  ctx.lineTo(44, -24);
  ctx.lineTo(68, 96);
  ctx.lineTo(14, 112);
  ctx.lineTo(-4, 72);
  ctx.lineTo(-56, 102);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = terracotta;
  ctx.beginPath();
  ctx.moveTo(-38, -28);
  ctx.lineTo(-10, 48);
  ctx.lineTo(-46, 42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(42, -28);
  ctx.lineTo(16, 48);
  ctx.lineTo(54, 40);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hourglass core
  ctx.fillStyle = cream;
  ctx.beginPath();
  ctx.moveTo(-16, -8);
  ctx.lineTo(16, -8);
  ctx.lineTo(0, 14);
  ctx.lineTo(16, 36);
  ctx.lineTo(-16, 36);
  ctx.lineTo(0, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head + 5H/429 Monocle
  ctx.save();
  ctx.translate(-4, -68);
  ctx.fillStyle = cream;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-36, -34);
  ctx.lineTo(36, -34);
  ctx.lineTo(42, 18);
  ctx.lineTo(0, 44);
  ctx.lineTo(-42, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1B1411';
  drawRoundedRect(ctx, -34, -14, 68, 30, 6);
  ctx.fill();

  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 4;
  ctx.fillStyle = phase === 2 ? crimson : terracotta;
  ctx.beginPath();
  ctx.arc(-15, 1, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 13px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(stunned ? '0H' : phase === 2 ? '429' : '5H', -15, 2);
  ctx.fillStyle = cream;
  ctx.fillRect(10, -2, 16, 5);

  ctx.save();
  ctx.translate(0, -56);
  ctx.rotate(time * 2.6);
  ctx.strokeStyle = terracotta;
  ctx.lineWidth = 5;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 7, Math.sin(a) * 7);
    ctx.lineTo(Math.cos(a) * 24, Math.sin(a) * 24);
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();

  // Rapier
  ctx.save();
  ctx.translate(-74 - lunge * 54, 22 + Math.sin(time * 6) * 6);
  ctx.fillStyle = phase === 2 ? crimson : '#FFD166';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-128, 0);
  ctx.lineTo(14, -10);
  ctx.lineTo(14, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = terracotta;
  ctx.beginPath();
  ctx.ellipse(20, 0, 14, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawProtagonistRig(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  pose: HeroPose,
  time: number,
  silhouette = false,
  accentColor = '#D8FF00',
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (!silhouette) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(0, 86, 54, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const breathe = Math.sin(time * 6) * 3;
  let bodyLean = 0.1;
  let swordAngle = -0.58;
  let swordShiftX = 12;
  let swordShiftY = -12;

  if (pose === 'parry_up') {
    bodyLean = 0.25;
    swordAngle = -1.25;
    swordShiftX = 34;
    swordShiftY = -36;
  } else if (pose === 'parry_down') {
    bodyLean = 0.25;
    swordAngle = 0.78;
    swordShiftX = 36;
    swordShiftY = -4;
  } else if (pose === 'counter' || pose === 'execute') {
    bodyLean = 0.36;
    swordAngle = -0.35;
    swordShiftX = 48;
    swordShiftY = -18;
  } else if (pose === 'dodge') {
    bodyLean = -0.35;
    swordAngle = -1.95;
    swordShiftX = -24;
    swordShiftY = -20;
  }

  const ink = '#090a0f';
  const jacket = silhouette ? accentColor : '#D8FF00';
  const pants = silhouette ? accentColor : '#151822';
  const skin = silhouette ? accentColor : '#FDE8D8';

  ctx.rotate(bodyLean);

  // Scarf
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  const scarfWave = Math.sin(time * 12) * 16;
  ctx.beginPath();
  ctx.moveTo(-10, -44 + breathe);
  ctx.quadraticCurveTo(-58, -54 + scarfWave, -98, -28 - scarfWave * 0.6);
  ctx.stroke();
  ctx.strokeStyle = silhouette ? accentColor : '#00F0FF';
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.restore();

  // Legs
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.fillStyle = pants;
  ctx.beginPath();
  ctx.moveTo(-14, 18);
  ctx.lineTo(-34, 78);
  ctx.lineTo(-10, 82);
  ctx.lineTo(4, 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(4, 18);
  ctx.lineTo(30, 78);
  ctx.lineTo(8, 82);
  ctx.lineTo(-8, 28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = jacket;
  ctx.fillRect(-38, 74, 30, 12);
  ctx.strokeRect(-38, 74, 30, 12);
  ctx.fillRect(6, 74, 32, 12);
  ctx.strokeRect(6, 74, 32, 12);

  // Jacket Torso
  ctx.fillStyle = '#1D202C';
  ctx.beginPath();
  ctx.moveTo(-22, -46 + breathe);
  ctx.lineTo(20, -46 + breathe);
  ctx.lineTo(24, 22);
  ctx.lineTo(-22, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = jacket;
  ctx.beginPath();
  ctx.moveTo(-26, -48 + breathe);
  ctx.lineTo(22, -48 + breathe);
  ctx.lineTo(28, -4 + breathe);
  ctx.lineTo(-26, -8 + breathe);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.save();
  ctx.translate(2, -72 + breathe);
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, 0, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#12151E';
  ctx.beginPath();
  ctx.moveTo(-24, -4);
  ctx.lineTo(-32, -22);
  ctx.lineTo(-12, -20);
  ctx.lineTo(-6, -34);
  ctx.lineTo(10, -22);
  ctx.lineTo(24, -26);
  ctx.lineTo(22, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#090a0f';
  ctx.fillRect(0, -8, 24, 11);
  ctx.fillStyle = silhouette ? '#FFFFFF' : '#00F0FF';
  ctx.fillRect(4, -5, 18, 5);
  ctx.fillStyle = jacket;
  ctx.beginPath();
  ctx.arc(-8, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // BACKSPACE Blade
  ctx.save();
  ctx.translate(swordShiftX, swordShiftY + breathe);
  ctx.rotate(swordAngle);

  if (pose === 'parry_up' || pose === 'parry_down' || pose === 'counter' || pose === 'execute') {
    ctx.save();
    ctx.strokeStyle = pose === 'counter' || pose === 'execute' ? '#00F0FF' : '#D8FF00';
    ctx.lineWidth = 24;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.arc(-20, 0, 132, -0.78, 0.58);
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = '#252936';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.fillRect(-16, -24, 22, 48);
  ctx.strokeRect(-16, -24, 22, 48);

  ctx.fillStyle = silhouette ? '#FFFFFF' : '#1B1F2B';
  ctx.beginPath();
  ctx.moveTo(6, -18);
  ctx.lineTo(126, -15);
  ctx.lineTo(154, 4);
  ctx.lineTo(122, 16);
  ctx.lineTo(6, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = silhouette ? '#090a0f' : '#D8FF00';
  ctx.beginPath();
  ctx.moveTo(8, -18);
  ctx.lineTo(128, -16);
  ctx.lineTo(154, 4);
  ctx.lineTo(126, -6);
  ctx.lineTo(8, -8);
  ctx.closePath();
  ctx.fill();

  if (!silhouette) {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 13px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('⌫ BACKSPACE', 16, 4);
  }

  ctx.restore();
  ctx.restore();
}
