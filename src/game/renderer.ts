import { drawBossRig } from './bossRenderer';
import type {
  ActiveSlopAttack,
  Afterimage,
  AttackKind,
  BattlePhaseState,
  BossConfig,
  CharShard,
  FloatingCallout,
  Particle,
  PlayerPose,
  PlayerStance,
  TelegraphType,
} from './types';

export const VIRTUAL_W = 1280;
export const VIRTUAL_H = 720;
export const PLAYER_FAR_X = 212;
export const PLAYER_CLOSE_X = 356;
export const PLAYER_BASE_X = PLAYER_FAR_X;
export const PLAYER_BASE_Y = 472;
export const PARRY_LINE_FAR_X = 300;
export const PARRY_LINE_CLOSE_X = 444;
export const PARRY_LINE_X = PARRY_LINE_FAR_X;
export const BOSS_BASE_X = 1044;
export const BOSS_BASE_Y = 398;

export function getStancePlayerX(stance: PlayerStance): number {
  return stance === 'close' ? PLAYER_CLOSE_X : PLAYER_FAR_X;
}

export function getStanceParryLineX(stance: PlayerStance): number {
  return stance === 'close' ? PARRY_LINE_CLOSE_X : PARRY_LINE_FAR_X;
}

export interface RenderFrameState {
  boss: BossConfig;
  time: number;
  phase: 1 | 2;
  state: BattlePhaseState;
  bossHpRatio: number;
  bossHitFlash: number;
  bossWindup: number;
  bossLunge: number;
  bossStunned: boolean;
  bossTelegraphType: TelegraphType | null;
  bossTelegraphKind: AttackKind | null;
  bossTelegraphCharge: number;
  bossRecoveryOpen: boolean;

  playerX: number;
  playerY: number;
  playerStance: PlayerStance;
  parryLineX: number;
  playerPosturePct: number;
  playerPostureBroken: boolean;
  playerPose: PlayerPose;
  playerPoseTimer: number;
  playerHitFlash: number;
  playerInvuln: boolean;
  parryArcTimer: number;
  parryArcSuccess: boolean;
  afterimages: Afterimage[];

  attacks: ActiveSlopAttack[];
  shards: CharShard[];
  particles: Particle[];
  callouts: FloatingCallout[];

  shakeX: number;
  shakeY: number;
  cameraZoom: number;
  cameraTilt: number;
  cameraPanX: number;
  impactFrameTimer: number;
  impactAccent: string;
  slowMoIntensity: number;
  chromaticAmount: number;
  beatPhase: number;

  reducedFlash: boolean;
  textScale: number;
  blindReadMode: boolean;

  executeHits: number;
  executeBanner: string;
  executeCutAngle: number;
  wipeoutTimer: number;

  bossUltActive: boolean;
  bossUltIntroProgress: number;
  bossUltDangerRatio: number;
  bossUltMetricText: string;

  bossBubble: { text: string; alpha: number } | null;
  playerBubble: { text: string; alpha: number } | null;
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  thickness: number,
  rot = 0,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? radius : thickness;
    const a = (i * Math.PI) / 4;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function renderArenaFrame(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  frame: RenderFrameState,
): void {
  const { boss, time, impactFrameTimer, slowMoIntensity, state, reducedFlash } = frame;
  const isImpact = impactFrameTimer > 0 && !reducedFlash;
  const isWipeout = state === 'wipeout';

  ctx.save();
  // Full-bleed stage backdrop so tall/ultrawide screens have zero awkward black bars
  if (isImpact) {
    ctx.fillStyle = frame.impactAccent;
    ctx.fillRect(0, 0, viewW, viewH);
  } else {
    const fullBg = ctx.createLinearGradient(0, 0, 0, viewH);
    fullBg.addColorStop(0, '#090a0f');
    fullBg.addColorStop(0.55, boss.palette.bgTint);
    fullBg.addColorStop(1, '#08090d');
    ctx.fillStyle = fullBg;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  // Uniform scale keeping 16:9 combat space centered without jarring hard letterbox cutoffs
  const scale = Math.min(viewW / VIRTUAL_W, viewH / VIRTUAL_H);
  const offsetX = (viewW - VIRTUAL_W * scale) / 2;
  const offsetY = (viewH - VIRTUAL_H * scale) / 2;

  ctx.translate(offsetX, offsetY);
  ctx.scale(scale, scale);

  // Dynamic ZZZ Camera transform (Zoom + Tilt + Pan + Directional Shake)
  ctx.save();
  ctx.translate(VIRTUAL_W / 2 + frame.shakeX + frame.cameraPanX, VIRTUAL_H / 2 + frame.shakeY);
  const wipeoutZoom = isWipeout ? 1.12 + Math.sin(frame.wipeoutTimer * 0.9) * 0.03 : 1;
  const zoom = frame.cameraZoom * wipeoutZoom;
  ctx.scale(zoom, zoom);
  ctx.rotate(frame.cameraTilt + (isWipeout ? -0.045 : 0));
  ctx.translate(-VIRTUAL_W / 2, -VIRTUAL_H / 2);

  // 1. Background Stage (or Sakuga Impact Frame backdrop!)
  if (isImpact) {
    drawImpactBackdrop(ctx, frame.impactAccent);
  } else {
    drawArenaBackground(ctx, frame);
  }

  // 2. Slow-mo chromatic/vignette tint
  if (slowMoIntensity > 0.05 && !isImpact) {
    ctx.fillStyle = `rgba(10, 6, 30, ${slowMoIntensity * 0.42})`;
    ctx.fillRect(-100, -100, VIRTUAL_W + 200, VIRTUAL_H + 200);
  }

  // 2.5. Boss Ultimate Dramatic Arena Effects (Behind & Around Combatants)
  if (frame.bossUltActive && !isImpact) {
    drawBossUltimateBackdrop(ctx, frame);
  }

  // 3. Parry Zone Reticle on Stage Floor
  if (!isImpact && state !== 'executing' && !isWipeout) {
    drawParryZoneGuide(ctx, frame);
  }

  // 4. Red-flash Danger Lanes (ground warnings)
  for (const atk of frame.attacks) {
    if (!atk.resolved && atk.kind === 'dodge') {
      drawRedDangerLane(ctx, atk, time);
    }
  }

  // 5. Boss Character Rig (Action-first Impact-Synced Telegraphs!)
  drawBossRig(ctx, BOSS_BASE_X, BOSS_BASE_Y, 1.08, {
    id: boss.id,
    time,
    phase: frame.phase,
    hitFlash: frame.bossHitFlash,
    windup: frame.bossWindup,
    lunge: frame.bossLunge,
    stunned: frame.bossStunned,
    hpRatio: frame.bossHpRatio,
    impactSilhouette: isImpact,
    telegraphType: frame.bossTelegraphType,
    telegraphKind: frame.bossTelegraphKind,
    telegraphCharge: frame.bossTelegraphCharge,
    recoveryOpen: frame.bossRecoveryOpen,
    defeatDissolve: isWipeout ? Math.min(1, frame.wipeoutTimer / 2.8) : 0,
  });

  // 6. Player Dodge Afterimages
  for (const img of frame.afterimages) {
    ctx.save();
    ctx.globalAlpha = img.alpha * 0.55;
    drawProtagonist(ctx, img.x, img.y, img.pose, 0, false, time, true, img.color, frame.playerStance, 0);
    ctx.restore();
  }

  // 7. Player Protagonist (人类校准员 + BACKSPACE 退格斩舰刀)
  drawProtagonist(
    ctx,
    frame.playerX,
    frame.playerY,
    frame.playerPose,
    frame.playerPoseTimer,
    frame.playerHitFlash > 0,
    time,
    isImpact,
    isImpact ? '#0b0c10' : '#D8FF00',
    frame.playerStance,
    frame.playerPosturePct,
  );

  // 8. Parry Arc Shield Flash
  if (frame.parryArcTimer > 0) {
    drawParryArcEffect(ctx, frame.playerX + 68, frame.playerY - 22, frame.parryArcTimer, frame.parryArcSuccess);
  }

  // 9. Incoming AI Slop Text Blades & Telegraph Cross-Stars
  for (const atk of frame.attacks) {
    if (!atk.resolved) {
      drawSlopAttack(ctx, atk, time, boss.palette.primary, frame.textScale, frame.blindReadMode, frame.reducedFlash);
    }
  }

  // 10. Shattered Chinese Character Shards
  drawCharShards(ctx, frame.shards);

  // 11. Combat Sparks, Slashes & Shockwaves
  drawParticles(ctx, frame.particles);

  // 12. Comic Speedlines during Impact / Execution / Heavy Slow-mo
  if (isImpact || state === 'executing' || slowMoIntensity > 0.35) {
    drawSpeedlines(
      ctx,
      isImpact ? '#090a0f' : state === 'executing' ? '#D8FF00' : '#00F0FF',
      isImpact ? 0.5 : 0.25,
      time,
    );
  }

  // 13. Floating Comic Callouts (PERFECT! / 失衡! / +240)
  drawCallouts(ctx, frame.callouts);

  // 13.2. Live In-Battle Comic Speech Bubbles above Boss & Protagonist
  if (!isImpact && state !== 'executing' && !isWipeout) {
    if (frame.bossBubble && frame.bossBubble.alpha > 0.05) {
      drawComicSpeechBubble(
        ctx,
        BOSS_BASE_X - 40,
        BOSS_BASE_Y - 184,
        frame.bossBubble.text,
        boss.palette.primary,
        '#0c0e16',
        frame.bossBubble.alpha,
        'right',
      );
    }
    if (frame.playerBubble && frame.playerBubble.alpha > 0.05) {
      drawComicSpeechBubble(
        ctx,
        frame.playerX + 44,
        frame.playerY - 196,
        frame.playerBubble.text,
        '#D8FF00',
        '#0c0e16',
        frame.playerBubble.alpha,
        'left',
      );
    }
  }

  // 13.5. Boss Ultimate Foreground VFX (Lightning Strikes / Ban Hammer / Scanner)
  if (frame.bossUltActive && !isImpact) {
    drawBossUltimateForeground(ctx, frame);
  }

  ctx.restore(); // end camera transform

  // 14. Execution Cut-In Overlays (Screen-space dramatic ZZZ bars & diagonal slashes)
  if (state === 'executing') {
    drawExecutionOverlay(ctx, frame);
  }

  // 15. Iconic ZZZ WIPEOUT Screen-Space Stamp
  if (isWipeout) {
    drawWipeoutOverlay(ctx, frame);
  }

  ctx.restore(); // restore back to full viewport coordinates

  // 16. Subtle CRT Vignette & Chromatic Pulse hugging real viewport edges
  drawScreenPolish(ctx, viewW, viewH, frame.chromaticAmount, isImpact);
}

function drawImpactBackdrop(ctx: CanvasRenderingContext2D, accent: string): void {
  ctx.fillStyle = accent;
  ctx.fillRect(-120, -120, VIRTUAL_W + 240, VIRTUAL_H + 240);

  // High-contrast diagonal comic ink burst
  ctx.save();
  ctx.translate(VIRTUAL_W * 0.45, VIRTUAL_H * 0.5);
  ctx.fillStyle = '#FFFFFF';
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 1100, Math.sin(a) * 1100);
    ctx.lineTo(Math.cos(a + 0.14) * 1100, Math.sin(a + 0.14) * 1100);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawArenaBackground(ctx: CanvasRenderingContext2D, frame: RenderFrameState): void {
  const { boss, time, phase } = frame;
  const p = boss.palette;

  // Deep gradient sky (extended generously beyond virtual bounds for full-bleed viewports)
  const bg = ctx.createLinearGradient(0, -360, 0, VIRTUAL_H + 360);
  bg.addColorStop(0, '#090a0f');
  bg.addColorStop(0.55, p.bgTint);
  bg.addColorStop(1, '#08090d');
  ctx.fillStyle = bg;
  ctx.fillRect(-600, -500, VIRTUAL_W + 1200, VIRTUAL_H + 1000);

  // Giant Radial Halftone Sunburst behind Boss
  ctx.save();
  ctx.translate(BOSS_BASE_X, BOSS_BASE_Y - 10);
  ctx.rotate(time * (phase === 2 ? 0.35 : 0.12));
  const rays = 16;
  ctx.fillStyle = phase === 2 ? 'rgba(255, 42, 75, 0.08)' : 'rgba(255, 255, 255, 0.035)';
  for (let i = 0; i < rays; i++) {
    const a = (i * Math.PI * 2) / rays;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 860, Math.sin(a) * 860);
    ctx.lineTo(Math.cos(a + Math.PI / rays) * 860, Math.sin(a + Math.PI / rays) * 860);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // ZZZ-Style Retro Audio Equalizer City Towers in Midground
  const eqCount = 26;
  const beatPhase = (time * (boss.audio.bpm / 60)) % 1;
  const beatBounce = Math.pow(1 - beatPhase, 3);
  ctx.save();
  for (let i = 0; i < eqCount; i++) {
    const bx = i * 52 - 10;
    const wave = Math.abs(Math.sin(i * 0.65 + time * 1.8));
    const h = 55 + wave * 120 + beatBounce * (i % 3 === 0 ? 55 : 22);
    const by = 528 - h;
    ctx.fillStyle = i % 5 === 0 ? `${p.primary}22` : 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(bx, by, 38, h);
    ctx.fillStyle = phase === 2 ? '#FF2A4B88' : `${p.primary}77`;
    ctx.fillRect(bx, by, 38, 4);
  }
  ctx.restore();

  // Giant Slanted Industrial Watermark Text in Arena Background
  ctx.save();
  ctx.translate(VIRTUAL_W / 2, 275);
  ctx.transform(1, 0, -0.18, 1, 0, 0);
  ctx.font = '900 132px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.fillText(boss.codename, 0, 0);
  ctx.restore();

  // Scrolling Retro LED Ticker Tape along horizon (extended horizontally)
  const horizonY = 528;
  ctx.save();
  ctx.fillStyle = '#11131b';
  ctx.fillRect(-600, horizonY - 26, VIRTUAL_W + 1200, 26);
  ctx.strokeStyle = phase === 2 ? '#FF2A4B' : p.primary;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-600, horizonY - 26);
  ctx.lineTo(VIRTUAL_W + 600, horizonY - 26);
  ctx.moveTo(-600, horizonY);
  ctx.lineTo(VIRTUAL_W + 600, horizonY);
  ctx.stroke();

  const tickerText = boss.tickerTape.join('   ///   ') + '   ///   ';
  const scrollPx = (time * (phase === 2 ? 135 : 80)) % 950;
  ctx.font = '700 13px "Chakra Petch", monospace';
  ctx.fillStyle = phase === 2 ? '#FF2A4B' : '#D8FF00';
  ctx.textBaseline = 'middle';
  ctx.fillText(tickerText + tickerText + tickerText, -500 - scrollPx, horizonY - 12);
  ctx.restore();

  // Perspective Asphalt Combat Floor with Neon Grid (extended for tall screens)
  const floorGrad = ctx.createLinearGradient(0, horizonY, 0, VIRTUAL_H + 450);
  floorGrad.addColorStop(0, '#131620');
  floorGrad.addColorStop(0.65, '#090b10');
  floorGrad.addColorStop(1, '#07080c');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(-600, horizonY, VIRTUAL_W + 1200, VIRTUAL_H - horizonY + 500);

  // Perspective Grid Lines
  ctx.save();
  ctx.strokeStyle = phase === 2 ? 'rgba(255, 42, 75, 0.24)' : `${p.primary}30`;
  ctx.lineWidth = 1.5;
  const vpX = VIRTUAL_W * 0.5;
  for (let i = -12; i <= 12; i++) {
    ctx.beginPath();
    ctx.moveTo(vpX + i * 76, horizonY);
    ctx.lineTo(vpX + i * 320, VIRTUAL_H + 320);
    ctx.stroke();
  }
  for (let row = 1; row <= 7; row++) {
    const t = Math.pow(row / 5, 1.5);
    const y = horizonY + t * (VIRTUAL_H - horizonY);
    ctx.beginPath();
    ctx.moveTo(-600, y);
    ctx.lineTo(VIRTUAL_W + 600, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParryZoneGuide(ctx: CanvasRenderingContext2D, frame: RenderFrameState): void {
  // Draw BOTH spatial stance zones (FAR vs CLOSE) + dynamic active parry sight-line + Hi-Fi Rush beat pulse!
  const hasYellowNear = frame.attacks.some((a) => !a.resolved && a.kind === 'parry' && a.progress > 0.58);
  const hasRedNear = frame.attacks.some((a) => !a.resolved && a.kind === 'dodge' && a.progress > 0.52);
  const activeLineX = frame.parryLineX;
  const beatGlow = Math.pow(1 - frame.beatPhase, 3);

  ctx.save();

  // Floor tactical zone markers for FAR vs CLOSE spacing
  const zones: { x: number; label: string; active: boolean; accent: string }[] = [
    { x: PLAYER_FAR_X, label: '游离 [A] · 稳健回架势', active: frame.playerStance === 'far', accent: '#00F0FF' },
    { x: PLAYER_CLOSE_X, label: '近身 [D] · +30% 压制', active: frame.playerStance === 'close', accent: '#FF6B00' },
  ];
  for (const z of zones) {
    ctx.strokeStyle = z.active ? z.accent : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = z.active ? 2.5 : 1.5;
    ctx.fillStyle = z.active ? `${z.accent}1a` : 'rgba(255, 255, 255, 0.02)';
    ctx.beginPath();
    ctx.ellipse(z.x, 560, 56, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = z.active ? z.accent : 'rgba(148, 163, 184, 0.45)';
    ctx.font = '900 10.5px "Noto Sans SC", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(z.label, z.x, 588);
  }

  // Active vertical parry line
  const lineColor = hasRedNear
    ? 'rgba(255, 42, 75, 0.78)'
    : hasYellowNear
      ? 'rgba(216, 255, 0, 0.85)'
      : `rgba(216, 255, 0, ${0.15 + beatGlow * 0.28})`;

  ctx.strokeStyle = lineColor;
  ctx.lineWidth = hasYellowNear || hasRedNear ? 3 : 1.5 + beatGlow * 1.4;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(activeLineX, 270);
  ctx.lineTo(activeLineX, 565);
  ctx.stroke();
  ctx.setLineDash([]);

  // Beat-pulsing floor reticle ring at active Parry Line!
  const beatRadius = 32 + beatGlow * 14;
  ctx.strokeStyle = hasYellowNear
    ? '#D8FF00'
    : hasRedNear
      ? '#FF2A4B'
      : `rgba(0, 240, 255, ${0.28 + beatGlow * 0.55})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(activeLineX, 558, beatRadius, 10 + beatGlow * 3, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = hasRedNear ? '#FF2A4B' : hasYellowNear ? '#D8FF00' : '#00F0FF';
  ctx.font = '700 11px "Chakra Petch", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(hasRedNear ? 'DODGE!' : 'PARRY LINE', activeLineX, 576);
  ctx.restore();
}

function drawRedDangerLane(ctx: CanvasRenderingContext2D, atk: ActiveSlopAttack, time: number): void {
  const pulse = 0.4 + Math.sin(time * 32) * 0.25;
  ctx.save();
  const y = atk.targetY;
  const grad = ctx.createLinearGradient(0, y - 48, 0, y + 48);
  grad.addColorStop(0, 'rgba(255, 42, 75, 0)');
  grad.addColorStop(0.5, `rgba(255, 42, 75, ${pulse * 0.55})`);
  grad.addColorStop(1, 'rgba(255, 42, 75, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, y - 52, VIRTUAL_W, 104);

  // Sweeping red laser lock lines
  ctx.strokeStyle = `rgba(255, 42, 75, ${0.4 + atk.progress * 0.6})`;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([16, 10]);
  ctx.beginPath();
  ctx.moveTo(atk.startX, y - 28 * (1 - Math.min(1, atk.progress)));
  ctx.lineTo(140, y - 28 * (1 - Math.min(1, atk.progress)));
  ctx.moveTo(atk.startX, y + 28 * (1 - Math.min(1, atk.progress)));
  ctx.lineTo(140, y + 28 * (1 - Math.min(1, atk.progress)));
  ctx.stroke();
  ctx.restore();
}

function drawProtagonist(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  pose: PlayerPose,
  poseTimer: number,
  hitFlash: boolean,
  time: number,
  silhouette: boolean,
  accentColor: string,
  stance: PlayerStance = 'far',
  posturePct = 0,
): void {
  ctx.save();
  ctx.translate(x, y);

  // Ground contact shadow + High Posture Warning Ring
  if (!silhouette) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(0, 86, 52, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    if (posturePct >= 45) {
      const ratio = Math.min(1, posturePct / 100);
      ctx.strokeStyle = pose === 'posture_broken' ? '#FF2A4B' : posturePct >= 80 ? '#FF6B00' : '#FFE600';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 86, 58, 16, 0, -Math.PI, -Math.PI + Math.PI * 2 * ratio);
      ctx.stroke();
    }
  }

  const breathe = Math.sin(time * 5.2) * 3;
  let bodyLean = stance === 'close' ? 0.16 : 0.06;
  let swordAngle = stance === 'close' ? -0.44 : -0.62;
  let swordShiftX = stance === 'close' ? 16 : 10;
  let swordShiftY = -12;

  if (pose === 'parry_up') {
    bodyLean = 0.22;
    swordAngle = -1.32;
    swordShiftX = 34;
    swordShiftY = -36;
  } else if (pose === 'parry_down') {
    bodyLean = 0.24;
    swordAngle = 0.85;
    swordShiftX = 36;
    swordShiftY = -4;
  } else if (pose === 'counter' || pose === 'slash' || pose === 'execute') {
    bodyLean = 0.34;
    swordAngle = 0.45 - Math.min(1, poseTimer * 4) * 1.9;
    swordShiftX = 48;
    swordShiftY = -18;
  } else if (pose === 'dodge') {
    bodyLean = -0.35;
    swordAngle = -1.95;
    swordShiftX = -24;
    swordShiftY = -20;
  } else if (pose === 'hurt') {
    bodyLean = -0.32;
    swordAngle = -2.2;
  } else if (pose === 'posture_broken') {
    bodyLean = -0.42 + Math.sin(time * 38) * 0.06;
    swordAngle = 1.45;
    swordShiftX = -8;
    swordShiftY = 20;
  }

  const ink = '#090a0f';
  const jacket = silhouette ? accentColor : hitFlash ? '#FF2A4B' : '#D8FF00';
  const pants = silhouette ? accentColor : '#151822';
  const skin = silhouette ? accentColor : '#FDE8D8';

  ctx.rotate(bodyLean);

  // Fluttering Cyber Scarf (ZZZ Streetwear signature!)
  ctx.save();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  const scarfWave = Math.sin(time * 11) * 14;
  ctx.beginPath();
  ctx.moveTo(-10, -44 + breathe);
  ctx.quadraticCurveTo(-56, -52 + scarfWave, -92, -30 - scarfWave * 0.6);
  ctx.stroke();
  ctx.strokeStyle = silhouette ? accentColor : '#00F0FF';
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.restore();

  // Legs (Wide streetwear cargo pants + neon sneakers)
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.fillStyle = pants;
  // Back leg
  ctx.beginPath();
  ctx.moveTo(-14, 18);
  ctx.lineTo(-34, 78);
  ctx.lineTo(-10, 82);
  ctx.lineTo(4, 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front leg
  ctx.beginPath();
  ctx.moveTo(4, 18);
  ctx.lineTo(30, 78);
  ctx.lineTo(8, 82);
  ctx.lineTo(-8, 28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Chunky ZZZ sneakers
  ctx.fillStyle = jacket;
  ctx.fillRect(-38, 74, 30, 12);
  ctx.strokeRect(-38, 74, 30, 12);
  ctx.fillRect(6, 74, 32, 12);
  ctx.strokeRect(6, 74, 32, 12);

  // Cropped Techwear Jacket Torso
  ctx.fillStyle = '#1D202C';
  ctx.beginPath();
  ctx.moveTo(-22, -46 + breathe);
  ctx.lineTo(20, -46 + breathe);
  ctx.lineTo(24, 22);
  ctx.lineTo(-22, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Acid-Lime Tech Jacket Vest Overlay
  ctx.fillStyle = jacket;
  ctx.beginPath();
  ctx.moveTo(-26, -48 + breathe);
  ctx.lineTo(22, -48 + breathe);
  ctx.lineTo(28, -4 + breathe);
  ctx.lineTo(-26, -8 + breathe);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head + Stylized Spiky Hair + Glowing Cyber Visor
  ctx.save();
  ctx.translate(2, -72 + breathe);
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, 0, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Stylish dark spiky hair + headphones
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

  // Glowing Cyan-Lime Visor Shades
  ctx.fillStyle = '#090a0f';
  ctx.fillRect(0, -8, 24, 11);
  ctx.fillStyle = silhouette ? '#FFFFFF' : '#00F0FF';
  ctx.fillRect(4, -5, 18, 5);

  // Chunky DJ Headphones on ear
  ctx.fillStyle = jacket;
  ctx.beginPath();
  ctx.arc(-8, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // ========================================================
  // SIGNATURE WEAPON: 「⌫ BACKSPACE 退格斩舰刀」
  // ========================================================
  ctx.save();
  ctx.translate(swordShiftX, swordShiftY + breathe);
  ctx.rotate(swordAngle);

  // Blade Smear Trail during active swings
  if (pose === 'parry_up' || pose === 'parry_down' || pose === 'slash' || pose === 'counter' || pose === 'execute') {
    ctx.save();
    ctx.strokeStyle = pose === 'counter' || pose === 'execute' ? '#00F0FF' : '#D8FF00';
    ctx.lineWidth = 22;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(-20, 0, 128, -0.75, 0.55);
    ctx.stroke();
    ctx.restore();
  }

  // Mechanical Keycap Hilt Guard
  ctx.fillStyle = '#252936';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.fillRect(-16, -24, 22, 48);
  ctx.strokeRect(-16, -24, 22, 48);

  // Giant Heavy Tech Blade Body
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

  // Acid-Lime Plasma Cutting Edge
  ctx.fillStyle = silhouette ? '#0b0c10' : '#D8FF00';
  ctx.beginPath();
  ctx.moveTo(8, -18);
  ctx.lineTo(128, -16);
  ctx.lineTo(154, 4);
  ctx.lineTo(126, -6);
  ctx.lineTo(8, -8);
  ctx.closePath();
  ctx.fill();

  // Stenciled "⌫ DEL" mechanical keycap lettering on blade
  if (!silhouette) {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 13px "Chakra Petch", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('⌫ BACKSPACE', 16, 4);
  }

  ctx.restore();
  ctx.restore();
}

function drawParryArcEffect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  timer: number,
  success: boolean,
): void {
  const alpha = Math.min(1, timer * 4.5);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;

  const r = success ? 105 + (0.25 - timer) * 140 : 78;
  ctx.strokeStyle = success ? '#D8FF00' : 'rgba(255, 255, 255, 0.7)';
  ctx.lineWidth = success ? 12 : 6;
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI * 0.44, Math.PI * 0.44);
  ctx.stroke();

  if (success) {
    ctx.strokeStyle = '#00F0FF';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, r + 14, -Math.PI * 0.38, Math.PI * 0.38);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSlopAttack(
  ctx: CanvasRenderingContext2D,
  atk: ActiveSlopAttack,
  time: number,
  bossPrimary: string,
  textScale = 1,
  blindReadMode = false,
  reducedFlash = false,
): void {
  const isParry = atk.kind === 'parry';
  const mainColor = isParry ? '#FFE600' : '#FF2A4B';
  const secondaryColor = isParry ? '#D8FF00' : '#FF6B00';

  ctx.save();

  // 1. Converging ZZZ Timing Ring right at the Target Impact Point
  const remaining = Math.max(0, 1 - atk.progress);
  const inSweetSpot = isParry
    ? atk.progress >= 0.84 && atk.progress <= 1.09
    : atk.progress >= 0.8 && atk.progress <= 1.1;

  ctx.save();
  ctx.translate(atk.targetX, atk.targetY);
  const ringR = 26 + remaining * 96;
  ctx.strokeStyle = inSweetSpot ? '#FFFFFF' : mainColor;
  ctx.lineWidth = inSweetSpot ? 6 : 3;
  ctx.globalAlpha = Math.min(0.95, 0.25 + atk.progress * 0.8);
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(22, ringR), 0, Math.PI * 2);
  ctx.stroke();

  // Inner sweet-spot target circle
  ctx.strokeStyle = mainColor;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 2. Iconic ZZZ Golden Cross-Star (✦) or Crimson X-Flash (✕) Telegraph Bloom!
  if (atk.progress >= 0.56 && atk.progress <= 1.06 && !reducedFlash) {
    const flashPeak = 1 - Math.abs(atk.progress - 0.86) / 0.28;
    const starScale = Math.max(0.2, Math.min(1.35, flashPeak * 1.45));
    ctx.save();
    ctx.translate(atk.x - 24, atk.y);
    ctx.fillStyle = mainColor;
    ctx.globalAlpha = Math.min(1, flashPeak + 0.25);
    drawFourPointStar(ctx, 0, 0, 74 * starScale, 12 * starScale, isParry ? 0 : Math.PI / 4);
    ctx.fillStyle = '#FFFFFF';
    drawFourPointStar(ctx, 0, 0, 44 * starScale, 7 * starScale, isParry ? 0 : Math.PI / 4);
    ctx.restore();
  }

  // Blind-Read Challenge Mode: hide text banner so player reads pure Boss motion + energy crescent!
  if (blindReadMode) {
    ctx.save();
    ctx.translate(atk.x, atk.y);
    ctx.rotate(atk.angle * 0.35);
    ctx.strokeStyle = mainColor;
    ctx.lineWidth = inSweetSpot ? 12 : 8;
    ctx.beginPath();
    ctx.arc(16, 0, 36, Math.PI * 0.65, Math.PI * 1.35);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(12, 0, 30, Math.PI * 0.72, Math.PI * 1.28);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    return;
  }

  // 3. The Flying AI Slop Text Blade Banner itself!
  ctx.save();
  ctx.translate(atk.x, atk.y);
  ctx.rotate(atk.angle * 0.45);

  // Measure crisp text box (auto-fit font size + user accessibility textScale!)
  const baseFont = atk.text.length > 22 ? 17.5 : atk.text.length > 17 ? 19.5 : 21.5;
  const fontSize = Math.round(baseFont * textScale * 10) / 10;
  ctx.font = `900 ${fontSize}px "Noto Sans SC", sans-serif`;
  const textW = ctx.measureText(atk.text).width;
  ctx.font = `900 ${Math.round(13 * textScale)}px "Chakra Petch", "Noto Sans SC", monospace`;
  const tagW = atk.tag ? ctx.measureText(atk.tag).width + 24 : 0;
  const padX = 20;
  const boxW = Math.max(190, textW + tagW + padX * 2);
  const boxH = Math.round(52 * Math.max(0.92, Math.min(1.22, textScale)));

  // Motion speed streak tail behind the text blade
  const streakGrad = ctx.createLinearGradient(0, 0, boxW * 0.9, 0);
  streakGrad.addColorStop(0, isParry ? 'rgba(255, 230, 0, 0.55)' : 'rgba(255, 42, 75, 0.65)');
  streakGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = streakGrad;
  ctx.beginPath();
  ctx.moveTo(0, -boxH * 0.42);
  ctx.lineTo(boxW * 0.95, -boxH * 0.14);
  ctx.lineTo(boxW * 0.95, boxH * 0.14);
  ctx.lineTo(0, boxH * 0.42);
  ctx.closePath();
  ctx.fill();

  // Slanted ZZZ Comic Blade Container (pointing sharp left!)
  ctx.transform(1, 0, -0.18, 1, 0, 0);

  // Hard offset brutalist shadow
  ctx.fillStyle = '#050609';
  ctx.beginPath();
  ctx.moveTo(-boxW * 0.48 - 18, 4);
  ctx.lineTo(-boxW * 0.48 + 8, -boxH / 2 + 5);
  ctx.lineTo(boxW * 0.52 + 6, -boxH / 2 + 5);
  ctx.lineTo(boxW * 0.52 + 6, boxH / 2 + 5);
  ctx.lineTo(-boxW * 0.48 + 8, boxH / 2 + 5);
  ctx.closePath();
  ctx.fill();

  // Main Slop Banner Body
  ctx.fillStyle = inSweetSpot ? mainColor : isParry ? '#11141E' : '#260812';
  ctx.strokeStyle = inSweetSpot ? '#FFFFFF' : mainColor;
  ctx.lineWidth = inSweetSpot ? 5 : 3.5;
  ctx.beginPath();
  ctx.moveTo(-boxW * 0.48 - 22, 0);
  ctx.lineTo(-boxW * 0.48 + 4, -boxH / 2);
  ctx.lineTo(boxW * 0.52, -boxH / 2);
  ctx.lineTo(boxW * 0.52, boxH / 2);
  ctx.lineTo(-boxW * 0.48 + 4, boxH / 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Left glowing cutting-tip edge
  ctx.fillStyle = secondaryColor;
  ctx.beginPath();
  ctx.moveTo(-boxW * 0.48 - 22, 0);
  ctx.lineTo(-boxW * 0.48 + 4, -boxH / 2);
  ctx.lineTo(-boxW * 0.48 + 14, -boxH / 2);
  ctx.lineTo(-boxW * 0.48 - 10, 0);
  ctx.lineTo(-boxW * 0.48 + 14, boxH / 2);
  ctx.lineTo(-boxW * 0.48 + 4, boxH / 2);
  ctx.closePath();
  ctx.fill();

  // Tag badge (e.g. <think>, 503, ✦ 极佳, 429)
  let textStartX = -boxW * 0.48 + 20;
  if (atk.tag) {
    ctx.fillStyle = isParry ? bossPrimary : '#FF2A4B';
    ctx.fillRect(textStartX, -15, tagW - 8, 30);
    ctx.fillStyle = '#090a0f';
    ctx.font = '900 13px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(atk.tag, textStartX + (tagW - 8) / 2, 1);
    textStartX += tagW;
  }

  // Crisp AI Slop Chinese Text
  ctx.font = `900 ${fontSize}px "Noto Sans SC", sans-serif`;
  ctx.fillStyle = inSweetSpot ? '#090a0f' : '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(atk.text, textStartX, 1);

  // Feint pulsing indicator badge
  if (atk.isFeint && atk.progress < 0.78) {
    ctx.fillStyle = '#FF4D9E';
    ctx.font = '900 12px "Chakra Petch", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('⚡ 变奏慢刀', boxW * 0.5 - 6, -boxH / 2 - 9);
  }

  // Key hint pill right over the blade when approaching sweet spot
  if (atk.progress > 0.46 && atk.progress < 1.05) {
    const pulse = 1 + Math.sin(time * 28) * 0.08;
    ctx.save();
    ctx.translate(-boxW * 0.48 - 10, -boxH / 2 - 18);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = mainColor;
    ctx.fillRect(-38, -12, 76, 22);
    ctx.fillStyle = '#090a0f';
    ctx.font = '900 12px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isParry ? '✦ 弹反!' : '✕ 闪避!', 0, -1);
    ctx.restore();
  }

  ctx.restore();
  ctx.restore();
}

function drawCharShards(ctx: CanvasRenderingContext2D, shards: CharShard[]): void {
  for (const sh of shards) {
    const alpha = Math.min(1, sh.life / Math.max(0.15, sh.maxLife * 0.35));
    ctx.save();
    ctx.translate(sh.x, sh.y);
    ctx.rotate(sh.rot);
    ctx.scale(sh.scale, sh.scale);
    ctx.globalAlpha = alpha;

    // Shattered comic glyph block
    ctx.fillStyle = sh.bgColor;
    ctx.strokeStyle = sh.color;
    ctx.lineWidth = 2.5;
    ctx.fillRect(-15, -15, 30, 30);
    ctx.strokeRect(-15, -15, 30, 30);

    // Diagonal crack line across character
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-14, 10);
    ctx.lineTo(14, -10);
    ctx.stroke();

    ctx.fillStyle = sh.color;
    ctx.font = '900 19px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sh.char, 0, 1);
    ctx.restore();
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (const pt of particles) {
    const t = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = t;

    if (pt.kind === 'ring') {
      const r = pt.size * (1.8 - t);
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = Math.max(1.5, 9 * t);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(4, r), 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.kind === 'slash') {
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.angle ?? 0);
      const len = (pt.length ?? 220) * (1.35 - t * 0.45);
      const w = Math.max(2, pt.size * t);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.moveTo(-len / 2, 0);
      ctx.lineTo(0, -w);
      ctx.lineTo(len / 2, 0);
      ctx.lineTo(0, w);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-len * 0.4, 0);
      ctx.lineTo(0, -w * 0.45);
      ctx.lineTo(len * 0.4, 0);
      ctx.lineTo(0, w * 0.45);
      ctx.closePath();
      ctx.fill();
    } else if (pt.kind === 'star') {
      ctx.fillStyle = pt.color;
      drawFourPointStar(ctx, pt.x, pt.y, pt.size * t * 1.4, pt.size * t * 0.35, pt.angle ?? 0);
    } else if (pt.kind === 'line' || pt.kind === 'spark') {
      const speedAng = Math.atan2(pt.vy, pt.vx);
      ctx.translate(pt.x, pt.y);
      ctx.rotate(speedAng);
      ctx.fillStyle = pt.color;
      ctx.fillRect(-pt.size * 2.2, -pt.size * 0.45, pt.size * 4.4, pt.size * 0.9);
    } else if (pt.kind === 'smoke') {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (1.4 - t * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawCallouts(ctx: CanvasRenderingContext2D, callouts: FloatingCallout[]): void {
  for (const c of callouts) {
    const t = c.life / c.maxLife;
    const pop = t > 0.82 ? 1 + (t - 0.82) * 3.2 : 1;
    const alpha = Math.min(1, t * 2.6);

    ctx.save();
    ctx.translate(c.x, c.y);
    if (c.skew !== false) ctx.transform(1, 0, -0.18, 1, 0, 0);
    ctx.scale(c.scale * pop, c.scale * pop);
    ctx.globalAlpha = alpha;

    ctx.font = '900 34px "Chakra Petch", "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = c.stroke;
    ctx.strokeText(c.text, 0, 0);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, 0, 0);

    if (c.subtext) {
      ctx.font = '900 15px "Noto Sans SC", sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeText(c.subtext, 0, 26);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(c.subtext, 0, 26);
    }

    ctx.restore();
  }
}

function drawSpeedlines(
  ctx: CanvasRenderingContext2D,
  color: string,
  alpha: number,
  time: number,
): void {
  ctx.save();
  ctx.translate(VIRTUAL_W / 2, VIRTUAL_H / 2);
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  const count = 42;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.floor(time * 24) * 0.13;
    const inner = 390 + ((i * 37) % 160);
    const outer = 860;
    ctx.lineWidth = i % 3 === 0 ? 5 : 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
    ctx.stroke();
  }
  ctx.restore();
}

function drawExecutionOverlay(ctx: CanvasRenderingContext2D, frame: RenderFrameState): void {
  // Cinematic Letterbox Bars
  ctx.fillStyle = '#07080c';
  ctx.fillRect(0, 0, VIRTUAL_W, 56);
  ctx.fillRect(0, VIRTUAL_H - 56, VIRTUAL_W, 56);

  // Electric Lime trim lines
  ctx.fillStyle = '#D8FF00';
  ctx.fillRect(0, 56, VIRTUAL_W, 4);
  ctx.fillRect(0, VIRTUAL_H - 60, VIRTUAL_W, 4);

  // Diagonal comic cut-in slogan ribbon
  ctx.save();
  ctx.translate(VIRTUAL_W * 0.5, 138);
  ctx.rotate(-0.04);
  ctx.fillStyle = '#090a0f';
  ctx.strokeStyle = '#D8FF00';
  ctx.lineWidth = 4;
  ctx.fillRect(-390, -34, 780, 68);
  ctx.strokeRect(-390, -34, 780, 68);

  ctx.fillStyle = '#D8FF00';
  ctx.font = '900 32px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(frame.executeBanner || frame.boss.executionName, 0, 1);
  ctx.restore();

  // Giant hit count badge
  if (frame.executeHits > 0) {
    ctx.save();
    ctx.translate(225, 290);
    ctx.transform(1, 0, -0.2, 1, 0, 0);
    ctx.font = '900 72px "Chakra Petch", sans-serif';
    ctx.strokeStyle = '#090a0f';
    ctx.lineWidth = 12;
    ctx.textAlign = 'center';
    const hitStr = `${frame.executeHits} HIT!`;
    ctx.strokeText(hitStr, 0, 0);
    ctx.fillStyle = '#00F0FF';
    ctx.fillText(hitStr, 0, 0);
    ctx.restore();
  }
}

function drawWipeoutOverlay(ctx: CanvasRenderingContext2D, frame: RenderFrameState): void {
  const t = Math.min(1, frame.wipeoutTimer / 0.35);

  // Diagonal brutalist dark band right through center
  ctx.save();
  ctx.translate(VIRTUAL_W / 2, VIRTUAL_H / 2);
  ctx.rotate(-0.1);

  const bandH = 190 * t;
  ctx.fillStyle = 'rgba(9, 10, 15, 0.88)';
  ctx.fillRect(-900, -bandH / 2, 1800, bandH);

  // Acid-lime hazard stripes top/bottom of Wipeout banner
  ctx.fillStyle = '#D8FF00';
  ctx.fillRect(-900, -bandH / 2 - 8, 1800, 8);
  ctx.fillRect(-900, bandH / 2, 1800, 8);

  if (t > 0.4) {
    ctx.transform(1, 0, -0.18, 1, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Chromatic shadow
    ctx.font = '900 116px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#00F0FF';
    ctx.fillText('WIPEOUT', -5, -14);
    ctx.fillStyle = '#FF2A4B';
    ctx.fillText('WIPEOUT', 5, -10);
    ctx.fillStyle = '#D8FF00';
    ctx.fillText('WIPEOUT', 0, -12);

    ctx.font = '900 26px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(`AI 味已清零 // ${frame.boss.name} 彻底粉碎`, 0, 62);
  }
  ctx.restore();

  // Story Epilogue Subtitle Strip during WIPEOUT
  if (t > 0.65) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (t - 0.65) / 0.35);
    ctx.fillStyle = 'rgba(9, 10, 15, 0.9)';
    ctx.strokeStyle = '#D8FF00';
    ctx.lineWidth = 2.5;
    ctx.fillRect(190, VIRTUAL_H - 122, VIRTUAL_W - 380, 74);
    ctx.strokeRect(190, VIRTUAL_H - 122, VIRTUAL_W - 380, 74);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 15px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`${frame.boss.name}：${frame.boss.defeatQuote}`, VIRTUAL_W / 2, VIRTUAL_H - 98);
    ctx.font = '900 17px "Noto Sans SC", sans-serif';
    ctx.fillStyle = '#D8FF00';
    ctx.fillText(
      `人类校准员：「${frame.boss.story.victoryPlayerLine}」`,
      VIRTUAL_W / 2,
      VIRTUAL_H - 68,
    );
    ctx.restore();
  }
}

function drawComicSpeechBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  borderColor: string,
  bgColor: string,
  alpha: number,
  side: 'left' | 'right',
): void {
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.font = '900 15px "Noto Sans SC", sans-serif';
  const textW = ctx.measureText(text).width;
  const w = Math.min(390, Math.max(150, textW + 30));
  const h = 38;
  const clampedX = Math.max(w / 2 + 24, Math.min(VIRTUAL_W - w / 2 - 24, x));

  ctx.translate(clampedX, y);
  ctx.transform(1, 0, -0.1, 1, 0, 0);

  // Offset comic drop shadow
  ctx.fillStyle = '#050609';
  ctx.fillRect(-w / 2 + 4, -h / 2 + 4, w, h);

  // Bubble rectangle
  ctx.fillStyle = bgColor;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2.5;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeRect(-w / 2, -h / 2, w, h);

  // Pointer tail
  const tailX = side === 'left' ? -w * 0.24 : w * 0.24;
  ctx.beginPath();
  ctx.moveTo(tailX - 8, h / 2 - 1);
  ctx.lineTo(tailX + (side === 'left' ? -14 : 14), h / 2 + 13);
  ctx.lineTo(tailX + 8, h / 2 - 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 1, w - 18);
  ctx.restore();
}

function drawBossUltimateBackdrop(ctx: CanvasRenderingContext2D, frame: RenderFrameState): void {
  const { boss, time, bossUltIntroProgress, bossUltDangerRatio } = frame;
  const kind = boss.ultimate.kind;
  const intensity = Math.min(1, 0.35 + bossUltIntroProgress * 0.65);

  ctx.save();
  // Darken arena dramatically to make the Ultimate pop
  ctx.fillStyle = `rgba(6, 7, 13, ${0.46 * intensity})`;
  ctx.fillRect(-500, -400, VIRTUAL_W + 1000, VIRTUAL_H + 800);

  if (kind === 'deepseek_thunder_think') {
    // Thundercloud overhead glow + swirling high-voltage <think> rings around Boss
    const cloudGrad = ctx.createLinearGradient(0, 0, 0, 290);
    cloudGrad.addColorStop(0, `rgba(0, 140, 255, ${0.52 * intensity})`);
    cloudGrad.addColorStop(0.55, `rgba(76, 29, 149, ${0.32 * intensity})`);
    cloudGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = cloudGrad;
    ctx.fillRect(-300, -160, VIRTUAL_W + 600, 440);

    // High-voltage rotating thunder circles behind 大肥鱼
    ctx.save();
    ctx.translate(BOSS_BASE_X, BOSS_BASE_Y);
    for (let r = 0; r < 3; r++) {
      ctx.save();
      ctx.rotate(time * (r % 2 === 0 ? 2.6 : -2.1) + r);
      ctx.strokeStyle = r === 1 ? '#D8FF00' : '#00E5FF';
      ctx.lineWidth = r === 0 ? 4 : 2.5;
      ctx.setLineDash([28, 16]);
      ctx.beginPath();
      ctx.arc(0, 0, 155 + r * 42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.setLineDash([]);
    ctx.restore();

    // Streaming token-drain particles siphoning from Player -> Boss
    ctx.font = '900 13px "Chakra Petch", monospace';
    for (let i = 0; i < 14; i++) {
      const flow = ((time * 0.9 + i * 0.17) % 1);
      const sx = PLAYER_BASE_X + flow * (BOSS_BASE_X - PLAYER_BASE_X);
      const sy = PLAYER_BASE_Y - 30 - Math.sin(flow * Math.PI) * 125 + Math.sin(i * 4.2) * 32;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0, 229, 255, 0.72)' : 'rgba(216, 255, 0, 0.72)';
      ctx.fillText(i % 3 === 0 ? '-512 TOK' : '<think>', sx, sy);
    }
  } else if (kind === 'gpt_compliance_matrix') {
    // 3 towering emerald/red holographic Compliance Firewall pillars + giant "——" em-dashes
    for (let i = 0; i < 3; i++) {
      const px = 460 + i * 190;
      const pulse = 0.25 + Math.sin(time * 7 + i * 1.4) * 0.14;
      const wallGrad = ctx.createLinearGradient(px - 36, 0, px + 36, 0);
      wallGrad.addColorStop(0, 'rgba(16, 217, 155, 0)');
      wallGrad.addColorStop(0.5, i === 1 ? `rgba(255, 42, 75, ${pulse})` : `rgba(16, 217, 155, ${pulse})`);
      wallGrad.addColorStop(1, 'rgba(16, 217, 155, 0)');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(px - 42, 60, 84, 510);

      // Giant sweeping em-dash bars ("——")
      const barY = 170 + ((time * 140 + i * 150) % 340);
      ctx.fillStyle = i === 1 ? 'rgba(255, 42, 75, 0.55)' : 'rgba(16, 217, 155, 0.55)';
      ctx.fillRect(px - 58, barY, 116, 8);
    }
  } else if (kind === 'gemini_hallucination_storm') {
    // Swirling prismatic kaleidoscope burst + 2 translucent Gemini Neko mirage clones!
    ctx.save();
    ctx.translate(BOSS_BASE_X, BOSS_BASE_Y);
    ctx.rotate(time * 1.2);
    const colors = ['rgba(78,134,255,0.16)', 'rgba(168,85,247,0.18)', 'rgba(255,77,158,0.18)'];
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      ctx.fillStyle = colors[i % 3];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 900, Math.sin(a) * 900);
      ctx.lineTo(Math.cos(a + 0.22) * 900, Math.sin(a + 0.22) * 900);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Two orbiting mirage clones of 极其猫
    [-1, 1].forEach((dir, idx) => {
      const cx = BOSS_BASE_X - 110 + Math.cos(time * 2.4 + idx * Math.PI) * 115;
      const cy = BOSS_BASE_Y + dir * 108 + Math.sin(time * 3.1) * 24;
      ctx.save();
      ctx.globalAlpha = 0.34;
      drawBossRig(ctx, cx, cy, 0.68, {
        id: 'jiqimao',
        time: time + idx * 1.5,
        phase: 2,
        hitFlash: 0,
        windup: 0.4,
        lunge: 0,
        stunned: false,
        hpRatio: frame.bossHpRatio,
      });
      ctx.restore();
    });

    // Drifting rainbow distractor buzzwords
    const decoys = ['极其✦', '极佳!', '璀璨画卷', 'Delve', '交织碰撞', '2099期刊'];
    ctx.font = '900 22px "Noto Sans SC", sans-serif';
    decoys.forEach((word, i) => {
      const dx = 1280 - ((time * (210 + i * 35) + i * 240) % 1400);
      const dy = 140 + ((i * 89) % 340);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 77, 158, 0.32)' : 'rgba(0, 240, 255, 0.3)';
      ctx.fillText(word, dx, dy);
    });
  } else if (kind === 'claude_cn_ban_scan') {
    // Crimson Risk-Control Radar Sweep from 限流克 toward Player!
    const sweep = Math.sin(time * 3.8) * 0.22;
    ctx.save();
    ctx.translate(BOSS_BASE_X - 12, BOSS_BASE_Y - 65);
    ctx.rotate(sweep);
    const radarGrad = ctx.createLinearGradient(0, 0, -900, 0);
    radarGrad.addColorStop(0, 'rgba(255, 42, 75, 0.48)');
    radarGrad.addColorStop(1, 'rgba(255, 42, 75, 0.04)');
    ctx.fillStyle = radarGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-950, -170);
    ctx.lineTo(-950, 220);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Giant looming crimson "ACCOUNT SUSPENDED" Risk Terminal Stamp
    ctx.save();
    ctx.translate(640, 285);
    ctx.rotate(-0.04);
    ctx.strokeStyle = `rgba(255, 42, 75, ${0.45 + bossUltDangerRatio * 0.45})`;
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 8]);
    ctx.strokeRect(-260, -56, 520, 112);
    ctx.setLineDash([]);
    ctx.fillStyle = `rgba(255, 42, 75, ${0.14 + bossUltDangerRatio * 0.2})`;
    ctx.fillRect(-260, -56, 520, 112);

    ctx.fillStyle = 'rgba(255, 68, 98, 0.55)';
    ctx.font = '900 30px "Chakra Petch", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('RISK CONTROL // CN_IP SCAN', 0, -10);
    ctx.font = '900 18px "Noto Sans SC", sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.fillText(`封号进度：${Math.round(bossUltDangerRatio * 100)}%  (切勿弹反中文红光!)`, 0, 26);
    ctx.restore();
  } else if (kind === 'omni_slop_singularity') {
    // Rotating prismatic vortex fusing all 4 boss colors + orbiting glitch emblems!
    ctx.save();
    ctx.translate(640, 340);
    ctx.rotate(time * 1.4);
    const cols = ['rgba(0,212,255,0.16)', 'rgba(16,217,155,0.16)', 'rgba(168,85,247,0.18)', 'rgba(255,42,75,0.18)'];
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI * 2) / 16;
      ctx.fillStyle = cols[i % 4]!;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 960, Math.sin(a) * 960);
      ctx.lineTo(Math.cos(a + 0.19) * 960, Math.sin(a + 0.19) * 960);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawBossUltimateForeground(ctx: CanvasRenderingContext2D, frame: RenderFrameState): void {
  const { boss, time, bossUltDangerRatio } = frame;
  const kind = boss.ultimate.kind;

  if (kind === 'deepseek_thunder_think') {
    // Jagged crackling electric lightning bolts flashing down periodically!
    const boltSeed = Math.floor(time * 9);
    if (boltSeed % 3 !== 0) {
      const boltX = 360 + ((boltSeed * 197) % 620);
      ctx.save();
      ctx.strokeStyle = '#00F0FF';
      ctx.lineWidth = 5;
      ctx.shadowColor = '#00D4FF';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      let cx = boltX;
      let cy = 0;
      ctx.moveTo(cx, cy);
      for (let seg = 1; seg <= 7; seg++) {
        cx += ((boltSeed * 31 + seg * 73) % 70) - 35;
        cy = seg * 80;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  } else if (kind === 'claude_cn_ban_scan') {
    // Looming crimson BAN HAMMER hovering over player, descending as banRisk -> 100%
    const dropY = 120 + bossUltDangerRatio * 205;
    ctx.save();
    ctx.translate(PLAYER_BASE_X + 12, dropY);
    ctx.rotate(Math.sin(time * 12) * 0.04);

    // Hammer Head
    ctx.fillStyle = '#2B0711';
    ctx.strokeStyle = '#FF2A4B';
    ctx.lineWidth = 4;
    ctx.fillRect(-58, -24, 116, 48);
    ctx.strokeRect(-58, -24, 116, 48);

    // Handle pointing up
    ctx.fillStyle = '#18181b';
    ctx.fillRect(-9, -95, 18, 72);
    ctx.strokeRect(-9, -95, 18, 72);

    ctx.fillStyle = '#FF2A4B';
    ctx.font = '900 18px "Chakra Petch", "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('封号 BAN', 0, 1);
    ctx.restore();
  }
}

function drawScreenPolish(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  chromatic: number,
  isImpact: boolean,
): void {
  if (isImpact) return;

  // Chromatic border pulse on heavy hits (hugs actual viewport edges)
  if (chromatic > 0.05) {
    ctx.save();
    ctx.strokeStyle = `rgba(0, 240, 255, ${chromatic * 0.45})`;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);
    ctx.strokeStyle = `rgba(255, 42, 75, ${chromatic * 0.45})`;
    ctx.lineWidth = 10;
    ctx.strokeRect(13, 13, w - 26, h - 26);
    ctx.restore();
  }

  // Subtle retro CRT vignette
  const vig = ctx.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.36,
    w / 2,
    h / 2,
    Math.max(w, h) * 0.72,
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}
