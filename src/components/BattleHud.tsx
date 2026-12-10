import {
  ArrowLeft,
  ArrowLeftRight,
  GraduationCap,
  Pause,
  Play,
  Settings,
  Shield,
  Swords,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { forwardRef, useImperativeHandle, useRef } from 'react';
import { BOSSES } from '../game/bosses';
import { formatKeyCode } from '../game/storage';
import type { FastHudTelemetry, HudSnapshot, KeyBindings, StyleRank } from '../game/types';

export interface BattleHudHandle {
  applyFastTelemetry: (fast: FastHudTelemetry) => void;
}

interface BattleHudProps {
  hud: HudSnapshot;
  keybinds: KeyBindings;
  paused: boolean;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onQuit: () => void;
  onParryClick: (ts?: number) => void;
  onDodgeClick: (ts?: number) => void;
  onSlashClick: (ts?: number) => void;
  onExecuteClick: () => void;
  onToggleStance: () => void;
  onConfirmBossUlt: () => void;
  onAdvanceStory: () => void;
}

const RANK_STYLE: Record<StyleRank, { bg: string; fg: string; label: string }> = {
  'S+': { bg: '#D8FF00', fg: '#07080c', label: 'AI 味彻底清零' },
  S: { bg: '#FFE600', fg: '#07080c', label: '顶级去魅' },
  A: { bg: '#00F0FF', fg: '#07080c', label: '干脆利落' },
  B: { bg: '#38BDF8', fg: '#07080c', label: '初见成效' },
  C: { bg: '#A855F7', fg: '#FFFFFF', label: '尚有 AI 味' },
  D: { bg: '#334155', fg: '#E2E8F0', label: '热身中' },
};

export const BattleHud = forwardRef<BattleHudHandle, BattleHudProps>(function BattleHud(
  {
    hud,
    keybinds,
    paused,
    onTogglePause,
    onToggleMute,
    onOpenSettings,
    onQuit,
    onParryClick,
    onDodgeClick,
    onSlashClick,
    onExecuteClick,
    onToggleStance,
    onConfirmBossUlt,
    onAdvanceStory,
  },
  ref,
) {
  // Imperative DOM refs for 60Hz continuous telemetry (ZERO React re-renders!)
  const timeTextRef = useRef<HTMLSpanElement | null>(null);
  const bossHpTextRef = useRef<HTMLSpanElement | null>(null);
  const bossHpFillRef = useRef<HTMLDivElement | null>(null);
  const bossHpTrailRef = useRef<HTMLDivElement | null>(null);
  const bossDazeFillRef = useRef<HTMLDivElement | null>(null);
  const bossDazeTextRef = useRef<HTMLSpanElement | null>(null);
  const playerHpTextRef = useRef<HTMLSpanElement | null>(null);
  const playerHpFillRef = useRef<HTMLDivElement | null>(null);
  const playerPostureFillRef = useRef<HTMLDivElement | null>(null);
  const playerPostureTextRef = useRef<HTMLSpanElement | null>(null);
  const decibelTextRef = useRef<HTMLSpanElement | null>(null);
  const decibelFillRef = useRef<HTMLDivElement | null>(null);
  const stunTimeRef = useRef<HTMLSpanElement | null>(null);
  const beatDotRef = useRef<HTMLDivElement | null>(null);
  const ultIntroTextRef = useRef<HTMLSpanElement | null>(null);
  const ultMetricRef = useRef<HTMLSpanElement | null>(null);

  useImperativeHandle(ref, () => ({
    applyFastTelemetry(t: FastHudTelemetry) {
      if (timeTextRef.current) {
        timeTextRef.current.textContent = `TIME ${t.elapsedSec.toFixed(1)}s`;
      }
      const hpPct = Math.max(0, Math.min(100, (t.bossHp / Math.max(1, t.bossMaxHp)) * 100));
      const trailPct = Math.max(hpPct, Math.min(100, (t.bossHpTrail / Math.max(1, t.bossMaxHp)) * 100));
      if (bossHpTextRef.current) {
        bossHpTextRef.current.textContent = `${t.bossHp} / ${t.bossMaxHp}`;
      }
      if (bossHpFillRef.current) {
        bossHpFillRef.current.style.width = `${hpPct}%`;
      }
      if (bossHpTrailRef.current) {
        bossHpTrailRef.current.style.width = `${trailPct}%`;
      }

      const dazePct = Math.max(0, Math.min(100, t.bossDazePct));
      if (bossDazeFillRef.current) {
        bossDazeFillRef.current.style.width = `${dazePct}%`;
        bossDazeFillRef.current.className = dazePct >= 100 ? 'zzz-daze-max' : '';
      }
      if (bossDazeTextRef.current) {
        bossDazeTextRef.current.textContent = t.bossDazeDecaying
          ? `失衡 ${dazePct}% ↓`
          : `失衡 ${dazePct}%`;
        bossDazeTextRef.current.style.color =
          dazePct >= 100 ? '#D8FF00' : t.bossDazeDecaying ? '#94a3b8' : '#FFE600';
      }

      const pHpPct = Math.max(0, Math.min(100, (t.playerHp / Math.max(1, t.playerMaxHp)) * 100));
      if (playerHpTextRef.current) {
        playerHpTextRef.current.textContent = `HP ${t.playerHp}/${t.playerMaxHp}`;
        playerHpTextRef.current.style.color = pHpPct <= 30 ? '#FF2A4B' : '#D8FF00';
      }
      if (playerHpFillRef.current) {
        playerHpFillRef.current.style.width = `${pHpPct}%`;
        playerHpFillRef.current.style.background =
          pHpPct <= 30 ? '#FF2A4B' : 'linear-gradient(90deg, #9BF00B 0%, #D8FF00 100%)';
      }

      const postPct = Math.max(0, Math.min(100, t.playerPosturePct));
      if (playerPostureFillRef.current) {
        playerPostureFillRef.current.style.width = `${postPct}%`;
        playerPostureFillRef.current.style.background =
          t.playerPostureBroken || postPct >= 80
            ? '#FF2A4B'
            : postPct >= 50
              ? '#FF9F1C'
              : '#FFE600';
      }
      if (playerPostureTextRef.current) {
        playerPostureTextRef.current.textContent = t.playerPostureBroken
          ? '架势崩溃!'
          : `架势 ${postPct}%`;
        playerPostureTextRef.current.style.color =
          t.playerPostureBroken || postPct >= 80 ? '#FF2A4B' : '#FFE600';
      }

      const decPct = Math.max(0, Math.min(100, (t.decibel / Math.max(1, t.maxDecibel)) * 100));
      if (decibelTextRef.current) {
        decibelTextRef.current.textContent = `喧响 ${t.decibel}`;
      }
      if (decibelFillRef.current) {
        decibelFillRef.current.style.width = `${decPct}%`;
      }

      if (stunTimeRef.current) {
        stunTimeRef.current.textContent = `${t.stunRemaining.toFixed(1)}s`;
      }

      if (beatDotRef.current) {
        const beatBump = Math.pow(1 - t.beatPhase, 3);
        const s = 1 + beatBump * 0.45;
        beatDotRef.current.style.transform = `scale(${s.toFixed(2)})`;
        beatDotRef.current.style.opacity = `${(0.45 + beatBump * 0.55).toFixed(2)}`;
      }

      if (ultIntroTextRef.current && t.bossUltIntroLeft > 0) {
        ultIntroTextRef.current.textContent = `BOSS 大招预警 ${t.bossUltIntroLeft.toFixed(1)}s`;
      }
      if (ultMetricRef.current && t.bossUltMetricValue) {
        ultMetricRef.current.textContent = t.bossUltMetricValue;
      }
    },
  }));

  const boss = BOSSES[hud.bossId];
  const rankMeta = RANK_STYLE[hud.styleRank];
  const stopPointer = (e: React.SyntheticEvent) => e.stopPropagation();

  const parryKeyStr = `${formatKeyCode(keybinds.parry)}/${formatKeyCode(keybinds.parryAlt)}`;
  const dodgeKeyStr = `${formatKeyCode(keybinds.dodge)}/${formatKeyCode(keybinds.dodgeAlt)}`;
  const slashKeyStr = formatKeyCode(keybinds.slash);
  const execKeyStr = formatKeyCode(keybinds.execute);
  const stanceKeysStr = `${formatKeyCode(keybinds.stanceFar)}/${formatKeyCode(keybinds.stanceClose)}`;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '14px 18px 16px',
        zIndex: 10,
      }}
    >
      {/* ===================== TOP HUD ROW ===================== */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        {/* Left: Back / Pause / Audio / Settings + Timer + Beat Indicator */}
        <div
          onMouseDown={stopPointer}
          onPointerDown={stopPointer}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            pointerEvents: 'auto',
            minWidth: 168,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <button
              className="zzz-btn"
              onClick={onQuit}
              aria-label="撤退返回电视墙"
              title="返回电视墙"
              style={{
                background: '#141722',
                color: '#cbd5e1',
                padding: '6px 9px',
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 12,
              }}
            >
              <ArrowLeft size={14} />
              <span>撤退</span>
            </button>
            <button
              className="zzz-btn"
              onClick={onTogglePause}
              aria-label={paused ? '继续游戏' : '暂停游戏'}
              title={`暂停 (${formatKeyCode(keybinds.pause)})`}
              style={{
                background: paused ? '#D8FF00' : '#141722',
                color: paused ? '#07080c' : '#fff',
                padding: '6px 8px',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              {paused ? <Play size={14} /> : <Pause size={14} />}
            </button>
            <button
              className="zzz-btn"
              onClick={onToggleMute}
              aria-label={hud.muted ? '取消静音' : '静音'}
              title="切换静音"
              style={{
                background: '#141722',
                color: hud.muted ? '#FF2A4B' : '#D8FF00',
                padding: '6px 8px',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              {hud.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
            <button
              className="zzz-btn"
              onClick={onOpenSettings}
              aria-label="打开设置与延迟校准"
              title="设置与校准"
              style={{
                background: '#141722',
                color: '#00F0FF',
                padding: '6px 8px',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <Settings size={14} />
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 11,
              fontFamily: 'monospace',
              color: '#94a3b8',
              background: 'rgba(9, 10, 15, 0.78)',
              padding: '3px 8px',
              borderLeft: '3px solid #D8FF00',
              width: 'fit-content',
            }}
          >
            <div
              ref={beatDotRef}
              title="节拍脉冲 · 踩拍弹反触发 ON-BEAT 和声加成!"
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: '#00F0FF',
                boxShadow: '0 0 8px #00F0FF',
              }}
            />
            <span ref={timeTextRef}>TIME 0.0s</span>
            {hud.isBossRush && (
              <span style={{ color: '#FF2A4B', fontWeight: 900 }}>
                {hud.mode === 'campaign' ? 'CAMPAIGN' : 'RUSH'} {hud.rushIndex + 1}/{hud.rushTotal}
              </span>
            )}
            {hud.difficulty === 'one_hit' && (
              <span style={{ color: '#FF2A4B', fontWeight: 900 }}>1HP</span>
            )}
            {hud.blindReadMode && (
              <span style={{ color: '#A855F7', fontWeight: 900 }}>盲读</span>
            )}
          </div>
        </div>

        {/* Center: ZZZ Boss HP + DAZE Bar + Tutorial Objective / Boss Ult */}
        <div style={{ flex: 1, maxWidth: 660, display: 'flex', flexDirection: 'column', gap: 5 }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              <span
                className="zzz-skew"
                style={{
                  background: boss.palette.primary,
                  color: '#07080c',
                  fontWeight: 900,
                  fontSize: 11.5,
                  padding: '2px 7px',
                }}
              >
                <span className="zzz-unskew" style={{ display: 'inline-block' }}>
                  {hud.mode === 'tutorial' ? 'DOJO' : boss.channel}
                </span>
              </span>
              <span style={{ fontSize: 20, fontWeight: 900, textShadow: '2px 2px 0 #000' }}>
                {hud.mode === 'tutorial' ? '训练靶机 · 大肥鱼' : hud.bossName}
              </span>
              <span style={{ fontSize: 11.5, color: '#94a3b8', fontWeight: 700 }}>
                {hud.mode === 'custom_slop' ? 'CUSTOM SLOP MODE' : hud.bossCodename}
              </span>
              {hud.bossPhase === 2 && (
                <span
                  className="zzz-skew"
                  style={{
                    background: '#FF2A4B',
                    color: '#fff',
                    fontSize: 10.5,
                    fontWeight: 900,
                    padding: '2px 7px',
                  }}
                >
                  <span className="zzz-unskew" style={{ display: 'inline-block' }}>
                    PHASE 2
                  </span>
                </span>
              )}
              {hud.bossRecoveryOpen && (
                <span
                  className="zzz-skew"
                  style={{
                    background: '#D8FF00',
                    color: '#07080c',
                    fontSize: 10.5,
                    fontWeight: 900,
                    padding: '2px 7px',
                  }}
                >
                  <span className="zzz-unskew" style={{ display: 'inline-block' }}>
                    ✦ 破绽窗口 · 快斩!
                  </span>
                </span>
              )}
            </div>
            <span
              ref={bossHpTextRef}
              style={{ fontSize: 12.5, fontWeight: 900, fontFamily: 'monospace', color: '#e2e8f0' }}
            >
              {hud.bossMaxHp} / {hud.bossMaxHp}
            </span>
          </div>

          {/* Boss HP Bar (Driven directly via refs!) */}
          <div
            className="zzz-skew"
            style={{
              height: 20,
              background: '#0b0d14',
              border: '2.5px solid #07080c',
              boxShadow: '4px 4px 0 #07080c',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            <div
              ref={bossHpTrailRef}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                background: '#FFFFFF',
              }}
            />
            <div
              ref={bossHpFillRef}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                background:
                  hud.bossPhase === 2
                    ? 'linear-gradient(90deg, #FF2A4B 0%, #FF6B00 100%)'
                    : `linear-gradient(90deg, ${boss.palette.secondary} 0%, ${boss.palette.primary} 100%)`,
              }}
            />
            <div
              style={{
                position: 'absolute',
                inset: 0,
                backgroundImage:
                  'repeating-linear-gradient(90deg, transparent, transparent 19.5%, rgba(0,0,0,0.45) 19.5%, rgba(0,0,0,0.45) 20%)',
              }}
            />
          </div>

          {/* Boss DAZE Bar with Sekiro Decay indicator */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              className="zzz-skew"
              style={{
                flex: 1,
                height: 12,
                background: '#0b0d14',
                border: '2px solid #07080c',
                boxShadow: '3px 3px 0 #07080c',
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <div
                ref={bossDazeFillRef}
                style={{
                  height: '100%',
                  width: '0%',
                  background: 'linear-gradient(90deg, #FFB800 0%, #D8FF00 100%)',
                }}
              />
            </div>
            <span
              ref={bossDazeTextRef}
              style={{
                fontSize: 12.5,
                fontWeight: 900,
                minWidth: 102,
                textAlign: 'right',
                color: '#FFE600',
                textShadow: '2px 2px 0 #000',
              }}
            >
              失衡 0%
            </span>
          </div>

          {/* Interactive Tutorial Objective Banner */}
          {hud.tutorial && hud.tutorial.active && (
            <div
              style={{
                marginTop: 4,
                background: 'rgba(10, 14, 24, 0.94)',
                border: '2.5px solid #00F0FF',
                boxShadow: '4px 4px 0 #07080c',
                padding: '8px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: 5,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: '#00F0FF', fontSize: 13.5, fontWeight: 900 }}>
                  <GraduationCap size={16} />
                  <span>{hud.tutorial.stepTitle}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ fontSize: 11.5, color: '#D8FF00', fontWeight: 900 }}>
                    进度 {hud.tutorial.progress}/{hud.tutorial.required}
                  </span>
                  {Array.from({ length: hud.tutorial.required }).map((_, i) => (
                    <span
                      key={i}
                      style={{
                        width: 14,
                        height: 9,
                        display: 'inline-block',
                        border: '1.5px solid #D8FF00',
                        background: i < hud.tutorial!.progress ? '#D8FF00' : 'transparent',
                      }}
                    />
                  ))}
                </div>
              </div>
              <div style={{ fontSize: 12.5, color: '#f8fafc', fontWeight: 700, lineHeight: 1.4 }}>
                {hud.tutorial.instruction}
              </div>
            </div>
          )}

          {/* Boss Trash-Talk / Telegraph Speech Banner */}
          {hud.bossBanner &&
            !hud.tutorial &&
            hud.state !== 'executing' &&
            hud.state !== 'wipeout' &&
            hud.state !== 'boss_ult_intro' &&
            hud.state !== 'boss_ult_active' && (
              <div
                className="zzz-skew"
                style={{
                  marginTop: 3,
                  alignSelf: 'center',
                  background: 'rgba(10, 12, 19, 0.9)',
                  border: `2px solid ${hud.bossPhase === 2 ? '#FF2A4B' : boss.palette.primary}`,
                  boxShadow: '4px 4px 0 #000',
                  padding: '5px 16px',
                  maxWidth: '100%',
                }}
              >
                <div
                  className="zzz-unskew"
                  style={{ fontSize: 13, fontWeight: 900, color: '#f8fafc', textAlign: 'center' }}
                >
                  {hud.bossBanner}
                </div>
              </div>
            )}

          {/* Top HUD Boss Ultimate Tracker */}
          {hud.bossUltimate && !hud.bossUltimate.showModal && (
            <div
              style={{
                marginTop: 4,
                background: 'rgba(14, 8, 16, 0.94)',
                border: '2.5px solid #FF2A4B',
                boxShadow: '4px 4px 0 #07080c',
                padding: '7px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: 5,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <span
                    ref={ultIntroTextRef}
                    style={{
                      background: hud.bossUltimate.isTelegraphing ? '#FFE600' : '#FF2A4B',
                      color: hud.bossUltimate.isTelegraphing ? '#07080c' : '#fff',
                      fontSize: 10.5,
                      fontWeight: 900,
                      padding: '2px 7px',
                    }}
                  >
                    {hud.bossUltimate.isTelegraphing
                      ? `BOSS 大招预警 ${hud.bossUltimate.introTimeLeft.toFixed(1)}s`
                      : 'BOSS 大招中'}
                  </span>
                  <span style={{ fontSize: 13.5, fontWeight: 900, color: '#FFE600' }}>
                    {hud.bossUltimate.name}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
                    <span style={{ color: '#94a3b8', fontWeight: 700 }}>{hud.bossUltimate.metricLabel}:</span>
                    <span
                      ref={ultMetricRef}
                      style={{ color: '#FF2A4B', fontWeight: 900, fontFamily: 'monospace', fontSize: 13 }}
                    >
                      {hud.bossUltimate.metricValue}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ fontSize: 11, color: '#D8FF00', fontWeight: 900 }}>
                      破招 {hud.bossUltimate.countersDone}/{hud.bossUltimate.countersRequired}
                    </span>
                    {Array.from({ length: hud.bossUltimate.countersRequired }).map((_, idx) => (
                      <span
                        key={idx}
                        style={{
                          width: 13,
                          height: 9,
                          display: 'inline-block',
                          transform: 'skewX(-12deg)',
                          border: '1.5px solid #D8FF00',
                          background: idx < hud.bossUltimate!.countersDone ? '#D8FF00' : 'transparent',
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 900,
                  color: '#FFFFFF',
                  background: 'rgba(216, 255, 0, 0.16)',
                  borderLeft: '4px solid #D8FF00',
                  padding: '4px 9px',
                }}
              >
                {hud.bossUltimate.activeReminder}
              </div>
            </div>
          )}
        </div>

        {/* Right: Rank Badge + Combo + On-Beat */}
        <div
          style={{
            minWidth: 158,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            gap: 5,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 700 }}>{rankMeta.label}</div>
              <div style={{ fontSize: 12, fontWeight: 900, color: '#D8FF00' }}>
                已粉碎 {hud.slopCrushed} 句
              </div>
              {hud.onBeatParries > 0 && (
                <div style={{ fontSize: 10.5, fontWeight: 900, color: '#FF4D9E' }}>
                  ♪ 踩拍 ×{hud.onBeatParries}
                </div>
              )}
            </div>
            <div
              className="zzz-skew"
              style={{
                width: 54,
                height: 50,
                background: rankMeta.bg,
                color: rankMeta.fg,
                border: '3px solid #07080c',
                boxShadow: '4px 4px 0 #07080c',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 28,
                fontWeight: 900,
              }}
            >
              <span className="zzz-unskew">{hud.styleRank}</span>
            </div>
          </div>

          {hud.combo > 1 && (
            <div
              className="zzz-skew"
              style={{
                background: '#090a0f',
                border: '2px solid #00F0FF',
                padding: '2px 11px',
                boxShadow: '3px 3px 0 #000',
              }}
            >
              <span
                className="zzz-unskew"
                style={{ display: 'inline-block', fontSize: 20, fontWeight: 900, color: '#00F0FF' }}
              >
                {hud.combo} <span style={{ fontSize: 11, color: '#fff' }}>COMBO</span>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ===================== CONTEXTUAL ACTION PROMPT ===================== */}
      <div
        style={{
          marginTop: 'auto',
          marginBottom: 10,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 8,
        }}
      >
        {hud.canExecute && (
          <button
            onMouseDown={stopPointer}
            onPointerDown={stopPointer}
            onClick={onExecuteClick}
            aria-label="发动失衡处决"
            className="zzz-btn zzz-pulse-prompt"
            style={{
              pointerEvents: 'auto',
              background: '#D8FF00',
              color: '#07080c',
              padding: '11px 26px',
              fontSize: 19,
              border: '3px solid #07080c',
              boxShadow: '6px 6px 0 #000, 0 0 32px rgba(216, 255, 0, 0.5)',
              display: 'flex',
              alignItems: 'center',
              gap: 9,
            }}
          >
            <span className="zzz-unskew" style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <Zap size={20} fill="#07080c" />
              <span>
                失衡处决就绪！按 [{execKeyStr} / SPACE] (<span ref={stunTimeRef}>4.5s</span>)
              </span>
            </span>
          </button>
        )}

        {hud.state === 'executing' && (
          <div
            className="zzz-skew zzz-pulse-prompt"
            style={{
              background: '#090a0f',
              border: '3px solid #00F0FF',
              color: '#00F0FF',
              padding: '7px 22px',
              fontSize: 16,
              fontWeight: 900,
              boxShadow: '4px 4px 0 #000',
            }}
          >
            <span className="zzz-unskew" style={{ display: 'inline-block' }}>
              ⚔ 狂按 [{parryKeyStr} / 触屏] 追加连斩！
            </span>
          </div>
        )}

        {!hud.canExecute &&
          (hud.state === 'fighting' || hud.state === 'boss_ult_active') &&
          hud.activePrompt.type && (
            <div
              className="zzz-skew"
              style={{
                background:
                  hud.activePrompt.type === 'dodge'
                    ? 'rgba(255, 42, 75, 0.92)'
                    : hud.activePrompt.type === 'ultimate'
                      ? 'rgba(0, 240, 255, 0.92)'
                      : hud.activePrompt.type === 'punish'
                        ? 'rgba(216, 255, 0, 0.94)'
                        : 'rgba(255, 230, 0, 0.94)',
                color: hud.activePrompt.type === 'dodge' ? '#FFFFFF' : '#07080c',
                border: '2.5px solid #07080c',
                boxShadow: '4px 4px 0 #07080c',
                padding: '4px 16px',
                fontSize: 13.5,
                fontWeight: 900,
              }}
            >
              <span className="zzz-unskew" style={{ display: 'inline-block' }}>
                {hud.activePrompt.label}
              </span>
            </div>
          )}
      </div>

      {/* ===================== BOTTOM HUD ROW ===================== */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        {/* Bottom-Left: Player HP + Posture Bar + Decibel 3000 + Stance Pill */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            minWidth: 295,
            maxWidth: '100%',
            background: 'rgba(11, 13, 20, 0.88)',
            border: `2px solid ${hud.playerPostureBroken ? '#FF2A4B' : '#262b3d'}`,
            padding: '9px 13px',
            boxShadow: '4px 4px 0 #050609',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span
                style={{
                  background: hud.playerStance === 'close' ? '#FF6B00' : '#00F0FF',
                  color: '#07080c',
                  fontSize: 10,
                  fontWeight: 900,
                  padding: '2px 6px',
                }}
              >
                {hud.playerStance === 'close' ? '近身 +30%' : '游离 · 安全'}
              </span>
              <span style={{ fontSize: 13.5, fontWeight: 900 }}>人类校准员</span>
            </div>
            <span
              ref={playerHpTextRef}
              style={{ fontSize: 12.5, fontWeight: 900, fontFamily: 'monospace', color: '#D8FF00' }}
            >
              HP {hud.playerMaxHp}/{hud.playerMaxHp}
            </span>
          </div>

          {/* Player HP Bar */}
          <div
            className="zzz-skew"
            style={{ height: 12, background: '#161925', border: '2px solid #07080c', overflow: 'hidden' }}
          >
            <div
              ref={playerHpFillRef}
              style={{
                height: '100%',
                width: '100%',
                background: 'linear-gradient(90deg, #9BF00B 0%, #D8FF00 100%)',
              }}
            />
          </div>

          {/* Player Posture / 架势槽 (Sekiro Resource!) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              ref={playerPostureTextRef}
              style={{ fontSize: 10.5, fontWeight: 900, color: '#FFE600', minWidth: 66 }}
            >
              架势 0%
            </span>
            <div
              className="zzz-skew"
              style={{ flex: 1, height: 8, background: '#161925', border: '1.5px solid #07080c', overflow: 'hidden' }}
            >
              <div
                ref={playerPostureFillRef}
                style={{ height: '100%', width: '0%', background: '#FFE600' }}
              />
            </div>
            <span style={{ fontSize: 9.5, color: '#64748b', fontWeight: 700 }}>满值破防</span>
          </div>

          {/* ZZZ Decibel 3000 Ultimate Gauge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              ref={decibelTextRef}
              style={{
                fontSize: 10.5,
                fontWeight: 900,
                color: hud.canUltimate ? '#00F0FF' : '#94a3b8',
                minWidth: 66,
              }}
            >
              喧响 0
            </span>
            <div
              className="zzz-skew"
              style={{ flex: 1, height: 9, background: '#161925', border: '1.5px solid #07080c', overflow: 'hidden' }}
            >
              <div
                ref={decibelFillRef}
                className={hud.canUltimate ? 'zzz-daze-max' : ''}
                style={{
                  height: '100%',
                  width: '0%',
                  background: hud.canUltimate ? undefined : 'linear-gradient(90deg, #38BDF8 0%, #00F0FF 100%)',
                }}
              />
            </div>
            <span style={{ fontSize: 10, fontWeight: 900, color: hud.canUltimate ? '#D8FF00' : '#64748b' }}>
              {hud.canUltimate ? `[${execKeyStr}] MAX!` : '/3000'}
            </span>
          </div>
        </div>

        {/* Bottom-Right: Clickable / Touch-Friendly Tactical Action Keycaps */}
        <div
          onMouseDown={stopPointer}
          onPointerDown={stopPointer}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            pointerEvents: 'auto',
            flexWrap: 'wrap',
          }}
        >
          <button
            className="zzz-btn"
            aria-label="切换近身与游离站位"
            onPointerDown={(e) => {
              e.stopPropagation();
              onToggleStance();
            }}
            style={{
              background: hud.playerStance === 'close' ? '#FF6B00' : '#141722',
              color: hud.playerStance === 'close' ? '#07080c' : '#00F0FF',
              padding: '8px 11px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              minWidth: 74,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12.5 }}>
              <ArrowLeftRight size={13} />
              <span>{hud.playerStance === 'close' ? '切游离' : '切近身'}</span>
            </div>
            <span style={{ fontSize: 9.5, opacity: 0.8 }}>{stanceKeysStr}</span>
          </button>

          <button
            className="zzz-btn"
            aria-label="弹反攻击"
            onPointerDown={(e) => {
              e.stopPropagation();
              onParryClick(e.timeStamp);
            }}
            style={{
              background: '#FFE600',
              color: '#07080c',
              padding: '8px 13px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              minWidth: 84,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13.5 }}>
              <Shield size={14} />
              <span>弹反</span>
            </div>
            <span style={{ fontSize: 9.5, opacity: 0.78 }}>{parryKeyStr} / 左半屏</span>
          </button>

          <button
            className="zzz-btn"
            aria-label="闪避攻击"
            onPointerDown={(e) => {
              e.stopPropagation();
              onDodgeClick(e.timeStamp);
            }}
            style={{
              background: '#FF2A4B',
              color: '#FFFFFF',
              padding: '8px 13px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              minWidth: 84,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13.5 }}>
              <Zap size={14} />
              <span>闪避</span>
            </div>
            <span style={{ fontSize: 9.5, opacity: 0.85 }}>{dodgeKeyStr} / 右半屏</span>
          </button>

          <button
            className="zzz-btn"
            aria-label="主动快斩"
            onPointerDown={(e) => {
              e.stopPropagation();
              onSlashClick(e.timeStamp);
            }}
            style={{
              background: hud.bossRecoveryOpen ? '#D8FF00' : '#1e2230',
              color: hud.bossRecoveryOpen ? '#07080c' : '#e2e8f0',
              padding: '8px 11px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              minWidth: 68,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12.5 }}>
              <Swords size={13} />
              <span>快斩</span>
            </div>
            <span style={{ fontSize: 9.5, opacity: 0.8 }}>{slashKeyStr}</span>
          </button>

          <button
            className="zzz-btn"
            aria-label="发动失衡处决或喧响终结技"
            onPointerDown={(e) => {
              e.stopPropagation();
              if (hud.canExecute || hud.canUltimate) onExecuteClick();
            }}
            disabled={!hud.canExecute && !hud.canUltimate}
            style={{
              background: hud.canExecute || hud.canUltimate ? '#00F0FF' : '#141722',
              color: hud.canExecute || hud.canUltimate ? '#07080c' : '#475569',
              padding: '8px 12px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              minWidth: 84,
              opacity: hud.canExecute || hud.canUltimate ? 1 : 0.58,
              cursor: hud.canExecute || hud.canUltimate ? 'pointer' : 'not-allowed',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13 }}>
              <Zap size={14} />
              <span>{hud.canExecute ? '失衡处决' : '喧响大招'}</span>
            </div>
            <span style={{ fontSize: 9.5 }}>{execKeyStr} {hud.canExecute || hud.canUltimate ? 'READY!' : ''}</span>
          </button>
        </div>
      </div>

      {/* ===================== ZZZ STORY DIALOGUE BANNER ===================== */}
      {hud.storyDialogue && (
        <div
          onMouseDown={stopPointer}
          onPointerDown={stopPointer}
          onClick={onAdvanceStory}
          style={{
            position: 'absolute',
            left: '50%',
            bottom: 124,
            transform: 'translateX(-50%)',
            width: 'min(760px, calc(100vw - 48px))',
            pointerEvents: 'auto',
            cursor: 'pointer',
            zIndex: 25,
          }}
        >
          <div
            style={{
              background: 'rgba(10, 12, 19, 0.94)',
              border: `3px solid ${hud.storyDialogue.accent}`,
              boxShadow: `6px 6px 0 #050609, 0 0 28px ${hud.storyDialogue.accent}33`,
              padding: '13px 18px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                marginBottom: 6,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <span
                  className="zzz-skew"
                  style={{
                    background: hud.storyDialogue.accent,
                    color: '#07080c',
                    fontSize: 12,
                    fontWeight: 900,
                    padding: '2px 10px',
                  }}
                >
                  <span className="zzz-unskew" style={{ display: 'inline-block' }}>
                    {hud.storyDialogue.speakerName}
                  </span>
                </span>
                <span style={{ fontSize: 11.5, color: '#94a3b8', fontWeight: 700 }}>
                  {hud.storyDialogue.tag}
                </span>
              </div>
              <span style={{ fontSize: 11, color: '#64748b', fontFamily: 'monospace' }}>点击 / SPACE 继续 →</span>
            </div>
            <div style={{ fontSize: 16.5, fontWeight: 900, color: '#F8FAFC', lineHeight: 1.5 }}>
              「{hud.storyDialogue.text}」
            </div>
          </div>
        </div>
      )}

      {/* ===================== FIRST-TIME BOSS ULTIMATE CONFIRM MODAL ===================== */}
      {hud.bossUltimate && hud.bossUltimate.showModal && (
        <div
          onMouseDown={stopPointer}
          onPointerDown={stopPointer}
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(6, 7, 12, 0.65)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'auto',
            padding: 20,
            zIndex: 30,
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 680,
              background: 'rgba(11, 12, 18, 0.97)',
              border: '3px solid #FF2A4B',
              boxShadow: '8px 8px 0 #FF2A4B, 0 0 60px rgba(255, 42, 75, 0.45)',
              overflow: 'hidden',
            }}
          >
            <div className="zzz-hazard-red" style={{ height: 8, width: '100%' }} />
            <div style={{ padding: '18px 24px 20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8 }}>
                <span
                  className="zzz-skew"
                  style={{
                    background: '#FF2A4B',
                    color: '#FFFFFF',
                    fontSize: 12,
                    fontWeight: 900,
                    padding: '3px 12px',
                  }}
                >
                  <span className="zzz-unskew" style={{ display: 'inline-block' }}>
                    ⚠ 首次触发提示 // {hud.bossUltimate.englishTag}
                  </span>
                </span>
                <span style={{ fontSize: 11.5, fontWeight: 900, color: '#94a3b8' }}>战斗已暂停 · 阅读后点击确认</span>
              </div>

              <div style={{ fontSize: 28, fontWeight: 900, color: '#FFFFFF', lineHeight: 1.2 }}>
                {hud.bossName} 大招：{hud.bossUltimate.name}
              </div>
              <div style={{ fontSize: 14, color: '#cbd5e1', marginTop: 7, lineHeight: 1.55 }}>
                {hud.bossUltimate.flavorText}
              </div>

              <div
                style={{
                  marginTop: 14,
                  background: '#D8FF00',
                  color: '#07080c',
                  border: '3px solid #07080c',
                  boxShadow: '5px 5px 0 #07080c',
                  padding: '12px 15px',
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 900, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Zap size={15} fill="#07080c" />
                  <span>【破招应对手段（确认后将常驻显示在屏幕上方）】</span>
                </div>
                <div style={{ fontSize: 16, fontWeight: 900, lineHeight: 1.48 }}>{hud.bossUltimate.counterHint}</div>
              </div>

              <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  className="zzz-btn"
                  disabled={!hud.bossUltimate.canConfirm}
                  onClick={onConfirmBossUlt}
                  style={{
                    background: hud.bossUltimate.canConfirm ? '#00F0FF' : '#334155',
                    color: '#07080c',
                    padding: '10px 26px',
                    fontSize: 15.5,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    opacity: hud.bossUltimate.canConfirm ? 1 : 0.7,
                  }}
                >
                  <Zap size={16} fill="#07080c" />
                  <span>知道了！开始破招 (确认 / SPACE)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== PAUSE OVERLAY ===================== */}
      {paused && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="战斗暂停"
          onMouseDown={stopPointer}
          onPointerDown={stopPointer}
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(7, 8, 12, 0.78)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'auto',
            zIndex: 40,
          }}
        >
          <div
            className="zzz-card-active"
            style={{
              background: '#12151f',
              padding: '24px 32px',
              textAlign: 'center',
              minWidth: 320,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 900, color: '#00F0FF', letterSpacing: '0.14em' }}>
              SIGNAL PAUSED
            </div>
            <h2 style={{ margin: '6px 0 18px', fontSize: 28, fontWeight: 900, color: '#D8FF00' }}>战斗暂停</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                className="zzz-btn"
                onClick={onTogglePause}
                style={{ background: '#D8FF00', color: '#07080c', padding: '11px 20px', fontSize: 15.5 }}
              >
                继续粉碎 ({formatKeyCode(keybinds.pause)})
              </button>
              <button
                className="zzz-btn"
                onClick={onOpenSettings}
                style={{
                  background: '#182236',
                  color: '#00F0FF',
                  padding: '10px 20px',
                  fontSize: 14,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 7,
                }}
              >
                <Settings size={15} />
                <span>系统设置 · 延迟校准 · 光敏保护</span>
              </button>
              <button
                className="zzz-btn"
                onClick={onQuit}
                style={{ background: '#1e2230', color: '#FFFFFF', padding: '10px 20px', fontSize: 14 }}
              >
                返回电视墙选关
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
