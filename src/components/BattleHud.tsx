import { ArrowLeft, Pause, Play, Shield, Swords, Volume2, VolumeX, Zap } from 'lucide-react';
import { BOSSES } from '../game/bosses';
import type { HudSnapshot, StyleRank } from '../game/types';

interface BattleHudProps {
  hud: HudSnapshot;
  paused: boolean;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onQuit: () => void;
  onParryClick: () => void;
  onDodgeClick: () => void;
  onSlashClick: () => void;
  onExecuteClick: () => void;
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

export function BattleHud({
  hud,
  paused,
  onTogglePause,
  onToggleMute,
  onQuit,
  onParryClick,
  onDodgeClick,
  onSlashClick,
  onExecuteClick,
  onConfirmBossUlt,
  onAdvanceStory,
}: BattleHudProps) {
  const boss = BOSSES[hud.bossId];
  const hpPct = Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100));
  const hpTrailPct = Math.max(hpPct, Math.min(100, (hud.bossHpTrail / hud.bossMaxHp) * 100));
  const dazePct = Math.max(0, Math.min(100, hud.bossDaze));
  const playerHpPct = Math.max(0, Math.min(100, (hud.playerHp / hud.playerMaxHp) * 100));
  const decibelPct = Math.max(0, Math.min(100, (hud.decibel / hud.maxDecibel) * 100));
  const rankMeta = RANK_STYLE[hud.styleRank];

  const stop = (e: React.MouseEvent) => e.stopPropagation();

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '16px 24px 18px',
        zIndex: 10,
      }}
    >
      {/* ===================== TOP HUD ROW ===================== */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 18 }}>
        {/* Left: Back / Pause / Audio + Rush Badge */}
        <div
          onMouseDown={stop}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            pointerEvents: 'auto',
            minWidth: 168,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              className="zzz-btn"
              onClick={onQuit}
              title="返回电视墙"
              style={{
                background: '#141722',
                color: '#cbd5e1',
                padding: '6px 10px',
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12,
              }}
            >
              <ArrowLeft size={14} />
              <span>撤退</span>
            </button>
            <button
              className="zzz-btn"
              onClick={onTogglePause}
              title="暂停 (ESC)"
              style={{
                background: paused ? '#D8FF00' : '#141722',
                color: paused ? '#07080c' : '#fff',
                padding: '6px 9px',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              {paused ? <Play size={14} /> : <Pause size={14} />}
            </button>
            <button
              className="zzz-btn"
              onClick={onToggleMute}
              title="切换音效"
              style={{
                background: '#141722',
                color: hud.muted ? '#FF2A4B' : '#D8FF00',
                padding: '6px 9px',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              {hud.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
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
              background: 'rgba(9, 10, 15, 0.72)',
              padding: '3px 8px',
              borderLeft: '3px solid #D8FF00',
              width: 'fit-content',
            }}
          >
            <span>TIME {hud.elapsedSec.toFixed(1)}s</span>
            {hud.isBossRush && (
              <span style={{ color: '#FF2A4B', fontWeight: 900 }}>
                RUSH {hud.rushIndex + 1}/{hud.rushTotal}
              </span>
            )}
          </div>
        </div>

        {/* Center: ZZZ Boss HP + DAZE Bar + Voice Speech Banner */}
        <div style={{ flex: 1, maxWidth: 660, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                className="zzz-skew"
                style={{
                  background: boss.palette.primary,
                  color: '#07080c',
                  fontWeight: 900,
                  fontSize: 12,
                  padding: '2px 8px',
                }}
              >
                <span className="zzz-unskew" style={{ display: 'inline-block' }}>
                  {boss.channel}
                </span>
              </span>
              <span style={{ fontSize: 22, fontWeight: 900, textShadow: '2px 2px 0 #000' }}>
                {hud.bossName}
              </span>
              <span style={{ fontSize: 12, color: '#94a3b8', fontWeight: 700 }}>
                {hud.bossCodename}
              </span>
              {hud.bossPhase === 2 && (
                <span
                  className="zzz-skew"
                  style={{
                    background: '#FF2A4B',
                    color: '#fff',
                    fontSize: 11,
                    fontWeight: 900,
                    padding: '2px 8px',
                  }}
                >
                  <span className="zzz-unskew" style={{ display: 'inline-block' }}>
                    PHASE 2 // OVERDRIVE
                  </span>
                </span>
              )}
            </div>
            <span style={{ fontSize: 13, fontWeight: 900, fontFamily: 'monospace', color: '#e2e8f0' }}>
              {hud.bossHp} / {hud.bossMaxHp}
            </span>
          </div>

          {/* Boss HP Bar (Skewed with delayed white trail!) */}
          <div
            className="zzz-skew"
            style={{
              height: 22,
              background: '#0b0d14',
              border: '2.5px solid #07080c',
              boxShadow: '4px 4px 0 #07080c',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {/* White damage trail */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                width: `${hpTrailPct}%`,
                background: '#FFFFFF',
                transition: 'width 0.08s linear',
              }}
            />
            {/* Active HP fill */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                width: `${hpPct}%`,
                background:
                  hud.bossPhase === 2
                    ? 'linear-gradient(90deg, #FF2A4B 0%, #FF6B00 100%)'
                    : `linear-gradient(90deg, ${boss.palette.secondary} 0%, ${boss.palette.primary} 100%)`,
                transition: 'width 0.05s linear',
              }}
            />
            {/* Segment ticks */}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                backgroundImage:
                  'repeating-linear-gradient(90deg, transparent, transparent 19.5%, rgba(0,0,0,0.45) 19.5%, rgba(0,0,0,0.45) 20%)',
              }}
            />
          </div>

          {/* Boss DAZE / 失衡槽 (ZZZ Signature!) */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              className="zzz-skew"
              style={{
                flex: 1,
                height: 13,
                background: '#0b0d14',
                border: '2px solid #07080c',
                boxShadow: '3px 3px 0 #07080c',
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <div
                className={dazePct >= 100 ? 'zzz-daze-max' : ''}
                style={{
                  height: '100%',
                  width: `${dazePct}%`,
                  background: dazePct >= 100 ? undefined : 'linear-gradient(90deg, #FFB800 0%, #D8FF00 100%)',
                  transition: 'width 0.06s linear',
                }}
              />
            </div>
            <span
              style={{
                fontSize: 13,
                fontWeight: 900,
                minWidth: 96,
                textAlign: 'right',
                color: dazePct >= 100 ? '#D8FF00' : '#FFE600',
                textShadow: '2px 2px 0 #000',
              }}
            >
              失衡 {dazePct}%
            </span>
          </div>

          {/* Boss Trash-Talk / Telegraph Speech Banner (hidden during active ult tracker to avoid clutter) */}
          {hud.bossBanner &&
            hud.state !== 'executing' &&
            hud.state !== 'wipeout' &&
            hud.state !== 'boss_ult_intro' &&
            hud.state !== 'boss_ult_active' && (
              <div
                className="zzz-skew"
                style={{
                  marginTop: 4,
                  alignSelf: 'center',
                  background: 'rgba(10, 12, 19, 0.9)',
                  border: `2px solid ${hud.bossPhase === 2 ? '#FF2A4B' : boss.palette.primary}`,
                  boxShadow: '4px 4px 0 #000',
                  padding: '6px 18px',
                  maxWidth: '100%',
                }}
              >
                <div
                  className="zzz-unskew"
                  style={{
                    fontSize: 13.5,
                    fontWeight: 900,
                    color: '#f8fafc',
                    textAlign: 'center',
                  }}
                >
                  {hud.bossBanner}
                </div>
              </div>
            )}

          {/* Top HUD Boss Ultimate Reminder & Live Tracker
              - Shown right after 1st-time confirm modal closes AND throughout boss_ult_active
              - Shown directly (without any modal) on all non-first Boss Ultimate triggers! */}
          {hud.bossUltimate && !hud.bossUltimate.showModal && (
            <div
              style={{
                marginTop: 6,
                background: 'rgba(14, 8, 16, 0.94)',
                border: '2.5px solid #FF2A4B',
                boxShadow: '4px 4px 0 #07080c, 0 0 24px rgba(255, 42, 75, 0.35)',
                padding: '8px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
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
                  <span style={{ fontSize: 14, fontWeight: 900, color: '#FFE600' }}>
                    {hud.bossUltimate.name}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  {/* Live Gimmick Metric (Token burned / Ban risk %) */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                    <span style={{ color: '#94a3b8', fontWeight: 700 }}>
                      {hud.bossUltimate.metricLabel}:
                    </span>
                    <span
                      style={{
                        color: '#FF2A4B',
                        fontWeight: 900,
                        fontFamily: 'monospace',
                        fontSize: 13,
                      }}
                    >
                      {hud.bossUltimate.metricValue}
                    </span>
                  </div>

                  {/* Counter Interrupt Progress Pips */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ fontSize: 11, color: '#D8FF00', fontWeight: 900 }}>
                      破招 {hud.bossUltimate.countersDone}/{hud.bossUltimate.countersRequired}
                    </span>
                    {Array.from({ length: hud.bossUltimate.countersRequired }).map((_, idx) => (
                      <span
                        key={idx}
                        style={{
                          width: 14,
                          height: 10,
                          display: 'inline-block',
                          transform: 'skewX(-12deg)',
                          border: '1.5px solid #D8FF00',
                          background:
                            idx < hud.bossUltimate!.countersDone ? '#D8FF00' : 'transparent',
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div
                style={{
                  fontSize: 12.5,
                  fontWeight: 900,
                  color: '#FFFFFF',
                  background: 'rgba(216, 255, 0, 0.16)',
                  borderLeft: '4px solid #D8FF00',
                  padding: '5px 10px',
                }}
              >
                {hud.bossUltimate.activeReminder}
              </div>
            </div>
          )}
        </div>

        {/* Right: Stylish Rank Badge + Combo + Slop Crushed */}
        <div
          style={{
            minWidth: 168,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            gap: 6,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 11, color: '#94a3b8', fontWeight: 700 }}>{rankMeta.label}</div>
              <div style={{ fontSize: 12, fontWeight: 900, color: '#D8FF00' }}>
                已粉碎 {hud.slopCrushed} 句
              </div>
            </div>
            <div
              className="zzz-skew"
              style={{
                width: 58,
                height: 54,
                background: rankMeta.bg,
                color: rankMeta.fg,
                border: '3px solid #07080c',
                boxShadow: '4px 4px 0 #07080c',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 30,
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
                padding: '2px 12px',
                boxShadow: '3px 3px 0 #000',
              }}
            >
              <span
                className="zzz-unskew"
                style={{
                  display: 'inline-block',
                  fontSize: 22,
                  fontWeight: 900,
                  color: '#00F0FF',
                }}
              >
                {hud.combo} <span style={{ fontSize: 12, color: '#fff' }}>COMBO</span>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ===================== CONTEXTUAL ACTION PROMPT (Docked cleanly above bottom bar) ===================== */}
      <div
        style={{
          marginTop: 'auto',
          marginBottom: 14,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
        }}
      >
        {hud.canExecute && (
          <button
            onMouseDown={stop}
            onClick={onExecuteClick}
            className="zzz-btn zzz-pulse-prompt"
            style={{
              pointerEvents: 'auto',
              background: '#D8FF00',
              color: '#07080c',
              padding: '12px 30px',
              fontSize: 20,
              border: '3px solid #07080c',
              boxShadow: '6px 6px 0 #000, 0 0 36px rgba(216, 255, 0, 0.55)',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <span className="zzz-unskew" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Zap size={22} fill="#07080c" />
              <span>
                失衡处决就绪！按 [SPACE / E] 粉碎 ({hud.stunRemaining.toFixed(1)}s)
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
              padding: '8px 24px',
              fontSize: 17,
              fontWeight: 900,
              boxShadow: '4px 4px 0 #000',
            }}
          >
            <span className="zzz-unskew" style={{ display: 'inline-block' }}>
              ⚔ 狂按 [SPACE / J / 左键] 追加连斩！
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
                    : 'rgba(255, 230, 0, 0.94)',
              color: hud.activePrompt.type === 'dodge' ? '#FFFFFF' : '#07080c',
              border: '2.5px solid #07080c',
              boxShadow: '4px 4px 0 #07080c',
              padding: '5px 18px',
              fontSize: 14,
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
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 18 }}>
        {/* Bottom-Left: Player HP + ZZZ Decibel 3000 Meter */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            minWidth: 310,
            background: 'rgba(11, 13, 20, 0.84)',
            border: '2px solid #262b3d',
            padding: '10px 14px',
            boxShadow: '4px 4px 0 #050609',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  background: '#D8FF00',
                  color: '#07080c',
                  fontSize: 10,
                  fontWeight: 900,
                  padding: '2px 6px',
                }}
              >
                AGENT
              </span>
              <span style={{ fontSize: 14, fontWeight: 900 }}>人类校准员 // 退格刃</span>
            </div>
            <span
              style={{
                fontSize: 13,
                fontWeight: 900,
                fontFamily: 'monospace',
                color: playerHpPct <= 30 ? '#FF2A4B' : '#D8FF00',
              }}
            >
              HP {hud.playerHp}/{hud.playerMaxHp}
            </span>
          </div>

          {/* Player HP Bar */}
          <div
            className="zzz-skew"
            style={{
              height: 14,
              background: '#161925',
              border: '2px solid #07080c',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                height: '100%',
                width: `${playerHpPct}%`,
                background:
                  playerHpPct <= 30
                    ? '#FF2A4B'
                    : 'linear-gradient(90deg, #9BF00B 0%, #D8FF00 100%)',
                transition: 'width 0.1s linear',
              }}
            />
          </div>

          {/* ZZZ Decibel 3000 Ultimate Gauge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                fontSize: 11,
                fontWeight: 900,
                color: hud.canUltimate ? '#00F0FF' : '#94a3b8',
                minWidth: 74,
              }}
            >
              喧响 {hud.decibel}
            </span>
            <div
              className="zzz-skew"
              style={{
                flex: 1,
                height: 10,
                background: '#161925',
                border: '1.5px solid #07080c',
                overflow: 'hidden',
              }}
            >
              <div
                className={hud.canUltimate ? 'zzz-daze-max' : ''}
                style={{
                  height: '100%',
                  width: `${decibelPct}%`,
                  background: hud.canUltimate
                    ? undefined
                    : 'linear-gradient(90deg, #38BDF8 0%, #00F0FF 100%)',
                  transition: 'width 0.1s linear',
                }}
              />
            </div>
            <span
              style={{
                fontSize: 10,
                fontWeight: 900,
                color: hud.canUltimate ? '#D8FF00' : '#64748b',
              }}
            >
              {hud.canUltimate ? '[E] MAX!' : '/3000'}
            </span>
          </div>
        </div>

        {/* Bottom-Right: Clickable / Keyboard Tactical Action Keycaps */}
        <div
          onMouseDown={stop}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            pointerEvents: 'auto',
          }}
        >
          <button
            className="zzz-btn"
            onClick={onParryClick}
            style={{
              background: '#FFE600',
              color: '#07080c',
              padding: '9px 15px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              minWidth: 92,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 14 }}>
              <Shield size={15} />
              <span>弹反</span>
            </div>
            <span style={{ fontSize: 10, opacity: 0.78 }}>SPACE / 左键</span>
          </button>

          <button
            className="zzz-btn"
            onClick={onDodgeClick}
            style={{
              background: '#FF2A4B',
              color: '#FFFFFF',
              padding: '9px 15px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              minWidth: 92,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 14 }}>
              <Zap size={15} />
              <span>闪避</span>
            </div>
            <span style={{ fontSize: 10, opacity: 0.85 }}>K / SHIFT / 右键</span>
          </button>

          <button
            className="zzz-btn"
            onClick={onSlashClick}
            style={{
              background: '#1e2230',
              color: '#e2e8f0',
              padding: '9px 13px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              minWidth: 74,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13 }}>
              <Swords size={14} />
              <span>快斩</span>
            </div>
            <span style={{ fontSize: 10, opacity: 0.75 }}>F</span>
          </button>

          <button
            className="zzz-btn"
            onClick={onExecuteClick}
            disabled={!hud.canExecute && !hud.canUltimate}
            style={{
              background: hud.canExecute || hud.canUltimate ? '#00F0FF' : '#141722',
              color: hud.canExecute || hud.canUltimate ? '#07080c' : '#475569',
              padding: '9px 15px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              minWidth: 96,
              opacity: hud.canExecute || hud.canUltimate ? 1 : 0.6,
              cursor: hud.canExecute || hud.canUltimate ? 'pointer' : 'not-allowed',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 14 }}>
              <Zap size={15} />
              <span>{hud.canExecute ? '失衡处决' : '喧响大招'}</span>
            </div>
            <span style={{ fontSize: 10 }}>E {hud.canExecute || hud.canUltimate ? 'READY!' : ''}</span>
          </button>
        </div>
      </div>

      {/* ===================== ZZZ STORY DIALOGUE BANNER (Intro & Phase 2 Showdown) ===================== */}
      {hud.storyDialogue && (
        <div
          onMouseDown={stop}
          onClick={onAdvanceStory}
          style={{
            position: 'absolute',
            left: '50%',
            bottom: 112,
            transform: 'translateX(-50%)',
            width: 'min(760px, calc(100vw - 64px))',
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
              padding: '14px 20px 15px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                marginBottom: 7,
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
              <span style={{ fontSize: 11, color: '#64748b', fontFamily: 'monospace' }}>
                点击 / SPACE 继续 →
              </span>
            </div>

            <div
              style={{
                fontSize: 17,
                fontWeight: 900,
                color: '#F8FAFC',
                lineHeight: 1.55,
              }}
            >
              「{hud.storyDialogue.text}」
            </div>
          </div>
        </div>
      )}

      {/* ===================== FIRST-TIME BOSS ULTIMATE CONFIRM MODAL ===================== */}
      {hud.bossUltimate && hud.bossUltimate.showModal && (
        <div
          onMouseDown={stop}
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(6, 7, 12, 0.62)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'auto',
            padding: 24,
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

            <div style={{ padding: '20px 26px 22px' }}>
              {/* Top Warning Header */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  marginBottom: 8,
                }}
              >
                <span
                  className="zzz-skew"
                  style={{
                    background: '#FF2A4B',
                    color: '#FFFFFF',
                    fontSize: 12,
                    fontWeight: 900,
                    padding: '3px 12px',
                    letterSpacing: '0.1em',
                  }}
                >
                  <span className="zzz-unskew" style={{ display: 'inline-block' }}>
                    ⚠ 首次触发提示 // {hud.bossUltimate.englishTag}
                  </span>
                </span>

                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 900,
                    color: '#94a3b8',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  战斗已暂停 · 阅读后点击确认
                </span>
              </div>

              {/* Big Boss Ultimate Name */}
              <div
                style={{
                  fontSize: 30,
                  fontWeight: 900,
                  color: '#FFFFFF',
                  lineHeight: 1.2,
                  textShadow: '3px 3px 0 #000',
                }}
              >
                {hud.bossName} 大招：{hud.bossUltimate.name}
              </div>

              {/* Flavor Mechanic Description */}
              <div style={{ fontSize: 14.5, color: '#cbd5e1', marginTop: 7, lineHeight: 1.55 }}>
                {hud.bossUltimate.flavorText}
              </div>

              {/* ULTRA-PROMINENT COUNTER STRATEGY BOX */}
              <div
                style={{
                  marginTop: 15,
                  background: '#D8FF00',
                  color: '#07080c',
                  border: '3px solid #07080c',
                  boxShadow: '5px 5px 0 #07080c',
                  padding: '13px 16px',
                }}
              >
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 900,
                    letterSpacing: '0.08em',
                    marginBottom: 4,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <Zap size={15} fill="#07080c" />
                  <span>【破招应对手段（确认后将常驻显示在屏幕上方）】</span>
                </div>
                <div style={{ fontSize: 16.5, fontWeight: 900, lineHeight: 1.48 }}>
                  {hud.bossUltimate.counterHint}
                </div>
              </div>

              {/* Interactive Confirm CTA Button */}
              <div style={{ marginTop: 18, display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  className="zzz-btn"
                  disabled={!hud.bossUltimate.canConfirm}
                  onClick={onConfirmBossUlt}
                  style={{
                    background: hud.bossUltimate.canConfirm ? '#00F0FF' : '#334155',
                    color: '#07080c',
                    padding: '11px 28px',
                    fontSize: 16,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    opacity: hud.bossUltimate.canConfirm ? 1 : 0.7,
                  }}
                >
                  <Zap size={17} fill="#07080c" />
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
          onMouseDown={stop}
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(7, 8, 12, 0.78)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'auto',
          }}
        >
          <div
            className="zzz-card-active"
            style={{
              background: '#12151f',
              padding: '26px 34px',
              textAlign: 'center',
              minWidth: 320,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 900, color: '#00F0FF', letterSpacing: '0.14em' }}>
              SIGNAL PAUSED
            </div>
            <h2 style={{ margin: '6px 0 18px', fontSize: 30, fontWeight: 900, color: '#D8FF00' }}>
              战斗暂停
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                className="zzz-btn"
                onClick={onTogglePause}
                style={{ background: '#D8FF00', color: '#07080c', padding: '11px 20px', fontSize: 16 }}
              >
                继续粉碎 (ESC)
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
}
