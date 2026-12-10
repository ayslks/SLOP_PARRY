import type { AttackKind, BossId, TelegraphType } from './types';

export interface BossRenderState {
  id: BossId;
  time: number;
  phase: 1 | 2;
  /** 0..1 hit flash white/inverted intensity */
  hitFlash: number;
  /** 0..1 impact-synced anticipation pull-back */
  windup: number;
  /** 0..1 forward lunge attack extension peaking RIGHT at impact moment */
  lunge: number;
  stunned: boolean;
  /** 0..1 HP ratio for subtle battle damage */
  hpRatio: number;
  /** True during monochrome impact frames */
  impactSilhouette?: boolean;
  /** Current physical telegraph pose synced to upcoming attack impact */
  telegraphType?: TelegraphType | null;
  /** Kind of upcoming attack ('parry' golden glint vs 'dodge' crimson charge) */
  telegraphKind?: AttackKind | null;
  /** 0..1 charge buildup peaking right before strike snap */
  telegraphCharge?: number;
  /** True when Boss is in recovery vulnerability window (good time for Quick Slash!) */
  recoveryOpen?: boolean;
  /** 0..1 glitch disintegration during WIPEOUT */
  defeatDissolve?: number;
}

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

function drawSparkleStar(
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

function drawDizzyOrbit(ctx: CanvasRenderingContext2D, time: number, yOffset: number): void {
  const tags = ['404', 'ERR', 'NULL', '✦'];
  ctx.save();
  ctx.translate(0, yOffset);
  ctx.strokeStyle = 'rgba(216, 255, 0, 0.7)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.ellipse(0, 0, 88, 22, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  for (let i = 0; i < tags.length; i++) {
    const a = time * 4.2 + (i * Math.PI) / 2;
    const x = Math.cos(a) * 88;
    const y = Math.sin(a) * 22;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = i % 2 === 0 ? '#D8FF00' : '#FF2A4B';
    ctx.strokeStyle = '#090a0f';
    ctx.lineWidth = 4;
    ctx.font = '900 16px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText(tags[i], 0, 0);
    ctx.fillText(tags[i], 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Draws one of the 4 stylized AI Boss rigs centered at (x, y) facing LEFT toward the player.
 * Scale = 1.0 corresponds to full battle size (~260px silhouette).
 */
export function drawBossRig(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  state: BossRenderState,
): void {
  const {
    id,
    time,
    phase,
    hitFlash,
    windup,
    lunge,
    stunned,
    impactSilhouette,
    telegraphType,
    telegraphKind,
    telegraphCharge = 0,
    recoveryOpen = false,
    defeatDissolve = 0,
  } = state;

  ctx.save();

  // Impact-synchronized squash/stretch & posture choreography per telegraphType!
  let poseShiftX = windup * 44 - lunge * 86;
  let poseShiftY = 0;
  let poseTilt = windup * 0.14 - lunge * 0.2;
  let scaleX = 1;
  let scaleY = 1;

  if (!stunned && telegraphType && telegraphCharge > 0.05) {
    if (telegraphType === 'overhead') {
      // Rise high & pull back before crashing down!
      poseShiftY -= telegraphCharge * 34;
      poseTilt += telegraphCharge * 0.22;
      scaleY = 1 + telegraphCharge * 0.08;
      scaleX = 1 - telegraphCharge * 0.05;
    } else if (telegraphType === 'thrust') {
      // Coil tight horizontally, then snap forward like a coiled spring
      poseShiftX += telegraphCharge * 28;
      scaleX = 1 - telegraphCharge * 0.1;
      scaleY = 1 + telegraphCharge * 0.07;
    } else if (telegraphType === 'sweep') {
      // Drop low & twist for wide sweeping cleave
      poseShiftY += telegraphCharge * 22;
      poseTilt -= telegraphCharge * 0.16;
      scaleX = 1 + telegraphCharge * 0.08;
    } else if (telegraphType === 'feint_hold') {
      // Tense vibrating hold right before sudden snap!
      poseShiftX += telegraphCharge * 32 + Math.sin(time * 58) * 5 * telegraphCharge;
      poseShiftY -= telegraphCharge * 12;
      poseTilt += telegraphCharge * 0.18;
    } else if (telegraphType === 'beam_charge') {
      // Recoil & inflate with crimson beam charge
      poseShiftX += telegraphCharge * 26;
      scaleX = 1 + telegraphCharge * 0.09;
      scaleY = 1 + telegraphCharge * 0.09;
    }
  }

  if (lunge > 0.25 && !stunned) {
    // Crisp forward stretch right at impact peak!
    scaleX += lunge * 0.14;
    scaleY -= lunge * 0.08;
  }

  const hoverY = stunned
    ? Math.sin(time * 9) * 3 + 26
    : Math.sin(time * (phase === 2 ? 4.2 : 2.6)) * 11 + poseShiftY;
  const shiftX = poseShiftX + (hitFlash > 0 ? Math.sin(time * 80) * 10 * hitFlash : 0);
  const tilt = stunned ? 0.18 : poseTilt;

  ctx.translate(x + shiftX * scale, y + hoverY * scale);
  if (defeatDissolve > 0) {
    ctx.globalAlpha = Math.max(0.18, 1 - defeatDissolve * 0.82);
    ctx.translate(Math.sin(time * 75) * 14 * defeatDissolve, defeatDissolve * 24);
  }
  ctx.scale(scale * scaleX, scale * scaleY);
  ctx.rotate(tilt);

  // Phase 2 Overdrive back aura
  if (phase === 2 && !impactSilhouette && !stunned) {
    const auraColors: Record<BossId, string> = {
      dafeiyu: 'rgba(0, 212, 255, 0.28)',
      fangyulong: 'rgba(255, 184, 0, 0.28)',
      jiqimao: 'rgba(255, 77, 158, 0.3)',
      xianliuke: 'rgba(255, 51, 85, 0.3)',
      omnislop: 'rgba(255, 42, 75, 0.34)',
    };
    ctx.save();
    const pulse = 1 + Math.sin(time * 10) * 0.08;
    ctx.fillStyle = auraColors[id];
    drawSparkleStar(ctx, 0, 0, 175 * pulse, 92 * pulse, time * 1.4);
    ctx.restore();
  }

  // Contact shadow below boss
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 138 - hoverY * 0.5, 108, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (hitFlash > 0.05 && !impactSilhouette) {
    ctx.save();
    ctx.filter = `brightness(${1 + hitFlash * 0.85})`;
  }

  if (id === 'dafeiyu') {
    drawDafeiyu(ctx, state);
  } else if (id === 'fangyulong') {
    drawFangyulong(ctx, state);
  } else if (id === 'jiqimao') {
    drawJiqimao(ctx, state);
  } else if (id === 'xianliuke') {
    drawXianliuke(ctx, state);
  } else {
    drawOmniSlop(ctx, state);
  }

  // Action-first Impact-Synced Weapon Glint / Charge Core (allows reading Boss purely by animation!)
  if (!stunned && !impactSilhouette && telegraphCharge > 0.12 && telegraphKind) {
    const isParry = telegraphKind === 'parry';
    const glintColor = isParry ? '#FFE600' : '#FF2A4B';
    const gx = telegraphType === 'overhead' ? -40 : telegraphType === 'beam_charge' ? -78 : -96;
    const gy = telegraphType === 'overhead' ? -104 : telegraphType === 'sweep' ? 42 : -6;
    ctx.save();
    ctx.translate(gx, gy);
    // Converging charge ring around boss weapon/extremity
    const ringR = Math.max(12, 68 * (1 - telegraphCharge));
    ctx.strokeStyle = glintColor;
    ctx.lineWidth = 3.5 + telegraphCharge * 3;
    ctx.globalAlpha = Math.min(0.95, 0.3 + telegraphCharge * 0.7);
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // Sharp Sekiro/ZZZ eye/weapon flash right as charge peaks!
    if (telegraphCharge > 0.58) {
      const peak = (telegraphCharge - 0.58) / 0.42;
      ctx.fillStyle = glintColor;
      drawSparkleStar(ctx, 0, 0, 34 + peak * 42, 7 + peak * 8, isParry ? 0 : Math.PI / 4);
      ctx.fillStyle = '#FFFFFF';
      drawSparkleStar(ctx, 0, 0, 18 + peak * 24, 4 + peak * 4, isParry ? 0 : Math.PI / 4);
    }
    ctx.restore();
  }

  // Boss Recovery Vulnerability Indicator (open window for Quick Slash!)
  if (recoveryOpen && !stunned && !impactSilhouette) {
    ctx.save();
    const pulse = 0.65 + Math.sin(time * 18) * 0.35;
    ctx.strokeStyle = `rgba(216, 255, 0, ${pulse})`;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.arc(-18, 0, 118, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#D8FF00';
    ctx.strokeStyle = '#090a0f';
    ctx.lineWidth = 4;
    ctx.font = '900 13px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('✦ 破绽 · 可快斩 [F]', -18, -128);
    ctx.fillText('✦ 破绽 · 可快斩 [F]', -18, -128);
    ctx.restore();
  }

  // Hit flash crisp impact star instead of full-canvas source-atop rectangle
  if (hitFlash > 0.05 && !impactSilhouette) {
    ctx.restore();
    ctx.save();
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.6, hitFlash * 0.65)})`;
    drawSparkleStar(ctx, -16, 0, 105 * hitFlash, 22 * hitFlash, time * 4);
    ctx.restore();
  }

  // Stunned dizzy stars
  if (stunned) {
    drawDizzyOrbit(ctx, time, -125);
  }

  ctx.restore();
}

// ============================================================
// BOSS 1: 大肥鱼 (DEEP-WHALE // R1) — Chonky Cyber-Whale
// ============================================================
function drawDafeiyu(ctx: CanvasRenderingContext2D, s: BossRenderState): void {
  const { time, phase, stunned, lunge, impactSilhouette } = s;
  const ink = '#090b10';
  const bodyColor = impactSilhouette ? '#0b0c10' : phase === 2 ? '#0095FF' : '#00B8FF';
  const bellyColor = impactSilhouette ? '#D8FF00' : '#EBF8FF';
  const accent = phase === 2 ? '#FF2A4B' : '#D8FF00';

  // Floating "Server Busy" spinning loading ring behind whale
  ctx.save();
  ctx.translate(15, -35);
  const spinSpeed = stunned ? 0.5 : phase === 2 ? 7 : 3.2;
  ctx.rotate(time * spinSpeed);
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

  // Floating <think> cloud tags
  if (!impactSilhouette) {
    const bubbles = ['<think>', '503', 'BUSY', '思考中…'];
    bubbles.forEach((txt, i) => {
      const ang = time * 1.1 + i * 1.6;
      const bx = Math.cos(ang) * 140 + 10;
      const by = Math.sin(ang * 1.3) * 85 - 30;
      ctx.save();
      ctx.translate(bx, by);
      ctx.fillStyle = 'rgba(10, 22, 40, 0.88)';
      ctx.strokeStyle = i % 2 === 0 ? '#00D4FF' : accent;
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, -34, -12, 68, 24, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E6F9FF';
      ctx.font = '700 11px "Chakra Petch", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, 0, 1);
      ctx.restore();
    });
  }

  // Mechanical Whale Tail (Right side)
  const tailWag = Math.sin(time * (phase === 2 ? 8 : 4.2)) * 0.22;
  ctx.save();
  ctx.translate(92, 16);
  ctx.rotate(tailWag);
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
  // Tail thruster glow
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(30, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Dorsal Server Rack Fin
  ctx.save();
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
  // Blinking server LEDs
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = Math.sin(time * 9 + i * 2) > 0 ? accent : '#FF2A4B';
    ctx.fillRect(14 + i * 13, -100 + i * 5, 8, 8);
  }
  ctx.restore();

  // Main Chonky Whale Body
  ctx.save();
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

  // White armored ribbed belly + articulated jaw opening on lunge
  const jawOpen = stunned ? 14 : lunge * 22 + Math.max(0, Math.sin(time * 3)) * 5;
  ctx.fillStyle = bellyColor;
  ctx.beginPath();
  ctx.moveTo(-112, 26);
  ctx.quadraticCurveTo(-50, 32 + jawOpen * 0.4, 72, 24);
  ctx.bezierCurveTo(56, 84, -46, 94, -98, 58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Belly grooves (whale pleats)
  ctx.strokeStyle = '#90C2E7';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-90 + i * 22, 42 + i * 9);
    ctx.quadraticCurveTo(-10, 56 + i * 8, 48 - i * 8, 42 + i * 8);
    ctx.stroke();
  }

  // Hazard stripe stencil decal on flank
  ctx.fillStyle = ink;
  ctx.font = '900 13px "Chakra Petch", monospace';
  ctx.fillText('R1 // BUSY', 12, -26);

  // Oversized Retro CRT Goggles / Visor
  ctx.fillStyle = '#141B29';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  drawRoundedRect(ctx, -112, -48, 92, 50, 14);
  ctx.fill();
  ctx.stroke();

  // Visor Screen Glass
  const screenGrad = ctx.createLinearGradient(-105, -42, -26, -4);
  screenGrad.addColorStop(0, phase === 2 ? '#3A0A1B' : '#082742');
  screenGrad.addColorStop(1, phase === 2 ? '#FF2A4B' : '#00D4FF');
  ctx.fillStyle = impactSilhouette ? '#D8FF00' : screenGrad;
  drawRoundedRect(ctx, -104, -41, 76, 36, 9);
  ctx.fill();

  // Visor eyes / CRT status
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#090b10';
  ctx.lineWidth = 2;
  ctx.font = '900 18px "Chakra Petch", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (stunned) {
    ctx.fillStyle = '#D8FF00';
    ctx.fillText('X _ X', -66, -22);
  } else if (phase === 2) {
    ctx.fillStyle = '#FFE600';
    ctx.fillText('503!!', -66, -22);
  } else {
    const dots = '.'.repeat((Math.floor(time * 3) % 3) + 1);
    ctx.fillText(`◉ ◉${dots}`, -66, -22);
  }

  // Pectoral Mechanical Fin (Front)
  const finFlap = Math.sin(time * 4.5) * 0.18;
  ctx.save();
  ctx.translate(-12, 48);
  ctx.rotate(finFlap);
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
  // Acid-lime stripe on fin
  ctx.fillStyle = accent;
  ctx.fillRect(-16, 22, 32, 9);
  ctx.restore();

  ctx.restore();
}

// ============================================================
// BOSS 2: 防御龙 (SAFE-WYRM // 4o) — Compliance Mecha Dragon
// ============================================================
function drawFangyulong(ctx: CanvasRenderingContext2D, s: BossRenderState): void {
  const { time, phase, stunned, lunge, impactSilhouette } = s;
  const ink = '#090b10';
  const armor = impactSilhouette ? '#0b0c10' : '#10B981';
  const armorDark = impactSilhouette ? '#1a1c22' : '#0B3B2E';
  const caution = phase === 2 ? '#FF2A4B' : '#FFB800';

  // Mechanical Wing Blades (Right / Back)
  const wingBeat = Math.sin(time * (phase === 2 ? 7 : 3.5)) * 0.16;
  ctx.save();
  ctx.translate(36, -34);
  ctx.rotate(wingBeat);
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

  // Wing glowing energy veins
  ctx.strokeStyle = caution;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(16, -6);
  ctx.lineTo(88, -64);
  ctx.moveTo(22, 10);
  ctx.lineTo(94, 18);
  ctx.stroke();
  ctx.restore();

  // Segmented Armored Tail
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.fillStyle = armor;
  ctx.lineWidth = 5;
  for (let i = 0; i < 4; i++) {
    const tx = 48 + i * 24;
    const ty = 58 + Math.sin(time * 4 + i * 0.7) * 10 - i * 4;
    drawRoundedRect(ctx, tx - 14, ty - 14, 28, 28, 6);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Armored Torso Core
  ctx.save();
  ctx.fillStyle = armorDark;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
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

  // Chest hexagonal reactor
  ctx.fillStyle = '#0D1317';
  ctx.beginPath();
  ctx.arc(4, 12, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = stunned ? '#555' : '#10F2A8';
  ctx.beginPath();
  ctx.arc(4, 12, 14 + Math.sin(time * 7) * 2, 0, Math.PI * 2);
  ctx.fill();

  // Caution-tape shoulder pauldron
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
  ctx.restore();

  // Angular Cyber-Dragon Head (Left-top)
  ctx.save();
  ctx.translate(-34 - lunge * 16, -68 + Math.sin(time * 3.5) * 4);
  ctx.fillStyle = armor;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-76, 8);
  ctx.lineTo(-42, -32);
  ctx.lineTo(22, -36);
  ctx.lineTo(44, -64); // swept back horn
  ctx.lineTo(36, -18);
  ctx.lineTo(32, 22);
  ctx.lineTo(-54, 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dragon Visor Eye
  ctx.fillStyle = '#090b10';
  ctx.beginPath();
  ctx.moveTo(-58, -4);
  ctx.lineTo(-14, -18);
  ctx.lineTo(-6, 4);
  ctx.lineTo(-50, 12);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = stunned ? '#D8FF00' : phase === 2 ? '#FF2A4B' : '#D8FF00';
  if (stunned) {
    ctx.font = '900 15px monospace';
    ctx.fillText('ERR', -48, 3);
  } else {
    ctx.beginPath();
    ctx.moveTo(-50, -2);
    ctx.lineTo(-18, -11);
    ctx.lineTo(-15, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Signature Floating Hexagonal "合规护盾" Riot Shield (Front Left)
  ctx.save();
  ctx.translate(-92 - lunge * 18, 12 + Math.sin(time * 5) * 5);
  const shieldBroken = stunned;

  if (shieldBroken) {
    // Cracked fractured shield pieces!
    ctx.strokeStyle = '#D8FF00';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 7]);
  } else {
    ctx.fillStyle = phase === 2 ? 'rgba(255, 42, 75, 0.24)' : 'rgba(16, 217, 155, 0.28)';
    ctx.strokeStyle = phase === 2 ? '#FF2A4B' : '#10F2A8';
    ctx.lineWidth = 5;
  }

  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    const sx = Math.cos(a) * 58;
    const sy = Math.sin(a) * 76;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.closePath();
  if (!shieldBroken) ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);

  // Shield label
  ctx.fillStyle = shieldBroken ? '#FF2A4B' : '#FFFFFF';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.font = '900 16px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const shieldLabel = shieldBroken ? '护盾破防!' : '合规护盾';
  ctx.strokeText(shieldLabel, 0, -6);
  ctx.fillText(shieldLabel, 0, -6);
  ctx.font = '700 11px "Chakra Petch", monospace';
  ctx.fillStyle = caution;
  ctx.fillText(shieldBroken ? 'BREACHED' : 'SAFE // 100%', 0, 16);
  ctx.restore();
}

// ============================================================
// BOSS 3: 极其猫 (HYPER-NEKO // ✦) — Prismatic Hallucination Cat
// ============================================================
function drawJiqimao(ctx: CanvasRenderingContext2D, s: BossRenderState): void {
  const { time, phase, stunned, impactSilhouette } = s;
  const ink = '#090b10';

  const prismGrad = ctx.createLinearGradient(-90, -100, 90, 90);
  prismGrad.addColorStop(0, '#4E86FF');
  prismGrad.addColorStop(0.5, '#A855F7');
  prismGrad.addColorStop(1, '#FF4D9E');

  const fillMain = impactSilhouette ? '#0b0c10' : prismGrad;

  // Orbiting Floating Purple-Prose Adjective Ribbons
  if (!impactSilhouette) {
    const words = ['极其✦', '璀璨', '画卷', '赋能', '洞察力'];
    words.forEach((w, i) => {
      const a = time * (phase === 2 ? 2.6 : 1.5) + (i * Math.PI * 2) / words.length;
      const rx = Math.cos(a) * 124;
      const ry = Math.sin(a) * 58 - 10;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(Math.sin(a) * 0.2);
      ctx.fillStyle = i % 2 === 0 ? '#180E2E' : '#2C0F36';
      ctx.strokeStyle = i % 2 === 0 ? '#00F0FF' : '#FF4D9E';
      ctx.lineWidth = 2.5;
      drawRoundedRect(ctx, -30, -12, 60, 24, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 12px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(w, 0, 1);
      ctx.restore();
    });
  }

  // Whipping Neon Cat Tail
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  const tailWave = Math.sin(time * 6) * 28;
  ctx.beginPath();
  ctx.moveTo(46, 56);
  ctx.bezierCurveTo(106, 62, 122, -24 + tailWave, 88, -68 + tailWave * 0.5);
  ctx.stroke();
  ctx.strokeStyle = fillMain;
  ctx.lineWidth = 10;
  ctx.stroke();
  // Sparkle tip on tail
  ctx.fillStyle = '#00F0FF';
  drawSparkleStar(ctx, 88, -68 + tailWave * 0.5, 18, 6, time * 3);
  ctx.restore();

  // Sleek Streetwear Jacket Torso
  ctx.save();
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

  // Neon collar + 4-point Gemini emblem on chest
  ctx.fillStyle = '#FF4D9E';
  ctx.fillRect(-38, 16, 76, 12);
  ctx.fillStyle = '#00F0FF';
  drawSparkleStar(ctx, 0, 58, 22, 7, time * 1.8);
  ctx.restore();

  // Giant Stylish Cyber-Cat Head
  ctx.save();
  ctx.translate(-8, -32);

  // Left & Right Giant Prismatic Cat Ears
  ctx.fillStyle = fillMain;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  // Left ear
  ctx.beginPath();
  ctx.moveTo(-66, -34);
  ctx.lineTo(-82, -108);
  ctx.lineTo(-16, -64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Right ear
  ctx.beginPath();
  ctx.moveTo(16, -64);
  ctx.lineTo(80, -106);
  ctx.lineTo(66, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Floating glowing Sparkle Crown between ears
  ctx.fillStyle = phase === 2 ? '#D8FF00' : '#00F0FF';
  drawSparkleStar(ctx, 0, -96 + Math.sin(time * 5) * 6, 28, 9, time * 2.2);

  // Rounded Cat Helmet Head
  ctx.fillStyle = '#1E1636';
  drawRoundedRect(ctx, -76, -68, 152, 108, 42);
  ctx.fill();
  ctx.stroke();

  // Glowing Visor Face Screen
  ctx.fillStyle = impactSilhouette ? '#D8FF00' : '#0B0817';
  drawRoundedRect(ctx, -62, -52, 124, 78, 28);
  ctx.fill();
  ctx.strokeStyle = '#A855F7';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Cat Face Expressions
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  if (stunned) {
    ctx.strokeStyle = '#FF4D9E';
    ctx.font = '900 28px "Chakra Petch", monospace';
    ctx.fillStyle = '#D8FF00';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('> ﹏ <', 0, -12);
  } else {
    // Smug glowing sparkle eyes
    ctx.fillStyle = phase === 2 ? '#FF4D9E' : '#00F0FF';
    drawSparkleStar(ctx, -28, -22, 16, 6, time * 4);
    drawSparkleStar(ctx, 28, -22, 16, 6, -time * 4);

    // Mischievous Cheshire Cat Grin (:3 / fangs)
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-26, 4);
    ctx.quadraticCurveTo(-12, 18, 0, 6);
    ctx.quadraticCurveTo(12, 18, 26, 4);
    ctx.stroke();
    // Little fang
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-16, 10);
    ctx.lineTo(-11, 20);
    ctx.lineTo(-6, 10);
    ctx.fill();
  }

  // Glitch Neon Whiskers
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

// ============================================================
// BOSS 4: 限流克 (QUOTA-DUELIST // 5H) — Aristocratic Clockwork Fencer
// ============================================================
function drawXianliuke(ctx: CanvasRenderingContext2D, s: BossRenderState): void {
  const { time, phase, stunned, lunge, impactSilhouette } = s;
  const ink = '#090b10';
  const terracotta = impactSilhouette ? '#0b0c10' : '#E8734A';
  const cream = impactSilhouette ? '#D8FF00' : '#F6ECE0';
  const crimson = '#FF2A4B';

  // Giant Back Halo: 5-Hour Rate Limit Clockwork Ring
  ctx.save();
  ctx.translate(18, -24);
  ctx.strokeStyle = phase === 2 ? crimson : terracotta;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.stroke();

  // Clock ticks
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6 + time * (phase === 2 ? 0.9 : 0.25);
    ctx.strokeStyle = i % 3 === 0 ? cream : terracotta;
    ctx.lineWidth = i % 3 === 0 ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 102, Math.sin(a) * 102);
    ctx.lineTo(Math.cos(a) * 118, Math.sin(a) * 118);
    ctx.stroke();
  }

  // Giant Clock Hands
  ctx.strokeStyle = cream;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(time * 2.5) * 86, Math.sin(time * 2.5) * 86);
  ctx.stroke();
  ctx.strokeStyle = crimson;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(time * 0.4) * 58, Math.sin(time * 0.4) * 58);
  ctx.stroke();
  ctx.restore();

  // Tailored High-Collar Coat Silhouette
  ctx.save();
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

  // Terracotta geometric lapels + ivory cravat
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

  // Center Hourglass Core Crest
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
  ctx.restore();

  // Aristocratic Automaton Head + "5h" Monocle
  ctx.save();
  ctx.translate(-4, -68);
  ctx.fillStyle = cream;
  ctx.strokeStyle = ink;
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

  // Dark face plate mask
  ctx.fillStyle = '#1B1411';
  drawRoundedRect(ctx, -34, -14, 68, 30, 6);
  ctx.fill();

  // Glowing golden "5H" Monocle Eye (left side facing player)
  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 4;
  ctx.fillStyle = stunned ? '#333' : phase === 2 ? crimson : terracotta;
  ctx.beginPath();
  ctx.arc(-15, 1, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 13px "Chakra Petch", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(stunned ? '0H' : phase === 2 ? '429' : '5H', -15, 2);

  // Subtle polite eyebrow/eye on right
  ctx.fillStyle = cream;
  ctx.fillRect(10, -2, 16, 5);

  // Floating geometric sunburst crest (Claude-inspired star)
  ctx.save();
  ctx.translate(0, -56);
  ctx.rotate(time * (phase === 2 ? 3 : 1));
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

  // Floating Hourglass Fencing Rapier (Pointing left toward player)
  ctx.save();
  const thrust = lunge * 54;
  ctx.translate(-74 - thrust, 22 + Math.sin(time * 5.5) * 6);
  ctx.rotate(stunned ? 0.45 : -0.05);

  // Rapier neon blade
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

  // Ornate clockwork bell-guard
  ctx.fillStyle = terracotta;
  ctx.beginPath();
  ctx.ellipse(20, 0, 14, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Grip
  ctx.fillStyle = cream;
  ctx.fillRect(32, -6, 26, 12);
  ctx.strokeRect(32, -6, 26, 12);
  ctx.restore();
}

// ============================================================
// BOSS 5 (TRUE FINALE): 缝合总座 (OMNI-SLOP // ∞)
// Fuses Whale CRT Goggles + Wyrm Wings/Shield + Neko Ears + 5H Clock Halo!
// ============================================================
function drawOmniSlop(ctx: CanvasRenderingContext2D, s: BossRenderState): void {
  const { time, phase, stunned, lunge, impactSilhouette } = s;
  const ink = '#090b10';
  const primary = impactSilhouette ? '#0b0c10' : '#FF2A4B';
  const lime = '#D8FF00';
  const cyan = '#00F0FF';

  // 1. Glitching Dual-Ring 5H Clockwork + 503 Loading Halo
  ctx.save();
  ctx.translate(10, -24);
  ctx.rotate(time * (phase === 2 ? 4.8 : 2.2));
  ctx.strokeStyle = primary;
  ctx.lineWidth = 6;
  ctx.setLineDash([26, 12]);
  ctx.beginPath();
  ctx.arc(0, 0, 134, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.rotate(-time * 3.5);
  ctx.strokeStyle = cyan;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, Math.PI * 1.45);
  ctx.stroke();
  ctx.strokeStyle = lime;
  ctx.beginPath();
  ctx.arc(0, 0, 108, Math.PI * 1.6, Math.PI * 1.95);
  ctx.stroke();
  ctx.restore();

  // 2. Wyrm Armored Cyber-Wings (Left & Right)
  const wingBeat = Math.sin(time * 6) * 0.16;
  ctx.save();
  ctx.translate(32, -28);
  ctx.rotate(wingBeat);
  ctx.fillStyle = '#181026';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(96, -94);
  ctx.lineTo(132, -48);
  ctx.lineTo(84, 14);
  ctx.lineTo(116, 36);
  ctx.lineTo(52, 62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = lime;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(16, -6);
  ctx.lineTo(94, -64);
  ctx.stroke();
  ctx.restore();

  // 3. Monolithic Slop Core Body
  ctx.save();
  const bodyGrad = ctx.createLinearGradient(-70, -80, 70, 90);
  bodyGrad.addColorStop(0, '#00B8FF');
  bodyGrad.addColorStop(0.35, '#10D99B');
  bodyGrad.addColorStop(0.7, '#A855F7');
  bodyGrad.addColorStop(1, '#E8734A');
  ctx.fillStyle = impactSilhouette ? '#0b0c10' : bodyGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-64, -44);
  ctx.lineTo(54, -56);
  ctx.lineTo(74, 34);
  ctx.lineTo(24, 96);
  ctx.lineTo(-56, 86);
  ctx.lineTo(-76, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Central Singularity Core
  ctx.fillStyle = '#090a0f';
  ctx.beginPath();
  ctx.arc(0, 14, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = stunned ? '#555' : primary;
  drawSparkleStar(ctx, 0, 14, 24 + Math.sin(time * 10) * 3, 9, time * 3);
  ctx.restore();

  // 4. Fused Crown Head (Prismatic Cat Ears + CRT 503/429 Visor + 5H Monocle)
  ctx.save();
  ctx.translate(-12, -62);
  ctx.fillStyle = '#14111f';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;

  // Cat Ears
  ctx.beginPath();
  ctx.moveTo(-54, -22);
  ctx.lineTo(-72, -88);
  ctx.lineTo(-14, -48);
  ctx.closePath();
  ctx.fillStyle = '#A855F7';
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(14, -48);
  ctx.lineTo(72, -88);
  ctx.lineTo(54, -22);
  ctx.closePath();
  ctx.fillStyle = '#00D4FF';
  ctx.fill();
  ctx.stroke();

  // CRT Visor Head
  ctx.fillStyle = '#181424';
  drawRoundedRect(ctx, -64, -42, 128, 72, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = impactSilhouette ? lime : '#0b0914';
  drawRoundedRect(ctx, -54, -32, 108, 52, 12);
  ctx.fill();

  ctx.fillStyle = stunned ? lime : primary;
  ctx.font = '900 18px "Chakra Petch", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const faceStr = stunned ? 'NULL // 0' : Math.floor(time * 3) % 2 === 0 ? '503×429' : '∞ SLOP';
  ctx.fillText(faceStr, 0, -6);
  ctx.restore();

  // 5. Floating Em-Dash Blade + Hex Shield Orbiting Front
  ctx.save();
  ctx.translate(-92 - lunge * 44, 18 + Math.sin(time * 6) * 8);
  ctx.fillStyle = phase === 2 ? primary : lime;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-88, 0);
  ctx.lineTo(14, -14);
  ctx.lineTo(26, 0);
  ctx.lineTo(14, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.font = '900 11px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('——✦5H', -26, 1);
  ctx.restore();
}
