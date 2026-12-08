import { BookOpen, Flame, Play, Shield, Sparkles, Swords, Volume2, VolumeX, Zap } from 'lucide-react';
import { useState } from 'react';
import { sound } from '../game/audio';
import { BOSS_ORDER, BOSSES } from '../game/bosses';
import type { BossId, Difficulty, SaveProgress, StyleRank } from '../game/types';
import { TvBossPreview } from './TvBossPreview';

interface TitleHubProps {
  selectedBoss: BossId;
  onSelectBoss: (id: BossId) => void;
  difficulty: Difficulty;
  onChangeDifficulty: (d: Difficulty) => void;
  progress: SaveProgress;
  muted: boolean;
  onToggleMute: () => void;
  onStartSingle: (id: BossId) => void;
  onStartBossRush: () => void;
}

const RANK_COLORS: Record<StyleRank, string> = {
  'S+': '#D8FF00',
  S: '#FFE600',
  A: '#00F0FF',
  B: '#38BDF8',
  C: '#A855F7',
  D: '#94A3B8',
};

const DIFF_META: { id: Difficulty; label: string; desc: string }[] = [
  { id: 'chill', label: '休闲去味', desc: '判定宽容 · 爽快体验' },
  { id: 'standard', label: '标准弹反', desc: '推荐平衡 · 绝区零节奏' },
  { id: 'overclock', label: '超频满载', desc: '高速慢刀 · 极限挑战' },
];

export function TitleHub({
  selectedBoss,
  onSelectBoss,
  difficulty,
  onChangeDifficulty,
  progress,
  muted,
  onToggleMute,
  onStartSingle,
  onStartBossRush,
}: TitleHubProps) {
  const [dossierTab, setDossierTab] = useState<'brief' | 'banlist'>('brief');
  const boss = BOSSES[selectedBoss];
  const totalBanCount = boss.slopCategories.reduce((sum, c) => sum + c.items.length, 0);

  return (
    <div
      className="zzz-halftone"
      style={{
        width: '100vw',
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        background: `radial-gradient(circle at 75% 25%, ${boss.palette.bgTint} 0%, #0b0c10 62%)`,
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {/* Top Hazard Accent Trim */}
      <div className="zzz-hazard-lime" style={{ height: 6, width: '100%', flexShrink: 0 }} />

      {/* Header Bar */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 28px 10px',
          gap: 16,
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            className="zzz-skew"
            style={{
              background: '#D8FF00',
              color: '#07080c',
              padding: '6px 18px',
              border: '3px solid #07080c',
              boxShadow: '4px 4px 0 #000',
              fontWeight: 900,
              fontSize: 22,
              letterSpacing: '0.03em',
            }}
          >
            <span className="zzz-unskew" style={{ display: 'inline-block' }}>
              八股弹反 // SLOP PARRY
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 13, fontWeight: 900, color: '#00F0FF', letterSpacing: '0.1em' }}>
              HDD CRT-ARRAY // AI 味粉碎机
            </span>
            <span style={{ fontSize: 11, color: '#9aa3b5' }}>
              已累计粉碎 <strong style={{ color: '#D8FF00' }}>{progress.totalSlopCrushed}</strong> 句 AI 八股废话
            </span>
          </div>
        </div>

        {/* Difficulty Selector + Mute */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              display: 'flex',
              background: '#13151e',
              border: '2px solid #2a2f40',
              padding: 3,
              gap: 3,
            }}
          >
            {DIFF_META.map((d) => {
              const isAct = difficulty === d.id;
              return (
                <button
                  key={d.id}
                  onClick={() => {
                    sound.playUiClick();
                    onChangeDifficulty(d.id);
                  }}
                  title={d.desc}
                  style={{
                    border: 'none',
                    cursor: 'pointer',
                    padding: '6px 12px',
                    fontSize: 12,
                    fontWeight: 900,
                    fontFamily: 'inherit',
                    background: isAct ? (d.id === 'overclock' ? '#FF2A4B' : '#D8FF00') : 'transparent',
                    color: isAct ? (d.id === 'overclock' ? '#FFFFFF' : '#07080c') : '#9aa3b5',
                    transition: 'all 0.12s',
                  }}
                >
                  {d.label}
                </button>
              );
            })}
          </div>

          <button
            className="zzz-btn"
            onClick={() => {
              onToggleMute();
            }}
            style={{
              background: '#1a1d28',
              color: muted ? '#FF2A4B' : '#D8FF00',
              padding: '8px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
            }}
            title={muted ? '开启音效与配乐' : '静音'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            <span>{muted ? '静音' : '音效 ON'}</span>
          </button>
        </div>
      </header>

      {/* Main Content: CRT TV Boss Array (Left) + Selected Boss Dossier (Right) */}
      <main
        style={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.38fr) minmax(320px, 0.92fr)',
          gap: 22,
          padding: '8px 28px 14px',
        }}
      >
        {/* Left: 2x2 ZZZ CRT TV Channel Wall */}
        <section
          style={{
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  background: '#FF2A4B',
                  color: '#fff',
                  fontSize: 11,
                  fontWeight: 900,
                  padding: '2px 8px',
                  letterSpacing: '0.08em',
                }}
              >
                REC ● LIVE
              </span>
              <span style={{ fontSize: 13, fontWeight: 700, color: '#cbd5e1' }}>
                选择要粉碎的 AI 频道 (四大八股天王)
              </span>
            </div>
            <span style={{ fontSize: 11, color: '#64748b', fontFamily: 'monospace' }}>
              SIGNAL: 60FPS // CRT-MONITOR-WALL
            </span>
          </div>

          <div
            style={{
              flex: 1,
              minHeight: 0,
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gridTemplateRows: 'repeat(2, minmax(0, 1fr))',
              gap: 14,
            }}
          >
            {BOSS_ORDER.map((id) => {
              const b = BOSSES[id];
              const isSelected = selectedBoss === id;
              const bestRank = progress.bestRanks[id];
              const bestTime = progress.bestTimes[id];

              return (
                <button
                  key={id}
                  onClick={() => {
                    sound.playUiClick();
                    onSelectBoss(id);
                  }}
                  onDoubleClick={() => onStartSingle(id)}
                  className={isSelected ? 'zzz-card-active zzz-tv-flicker' : 'zzz-card'}
                  style={{
                    position: 'relative',
                    background: '#0e1017',
                    padding: 0,
                    textAlign: 'left',
                    cursor: 'pointer',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    borderRadius: 6,
                    fontFamily: 'inherit',
                  }}
                >
                  {/* TV Live Canvas Screen */}
                  <div style={{ position: 'relative', flex: 1, minHeight: 0, width: '100%', overflow: 'hidden' }}>
                    <TvBossPreview bossId={id} active={isSelected} />

                    {/* Scanline overlay */}
                    <div
                      className="zzz-crt-scanlines"
                      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
                    />

                    {/* Channel Badge Top-Left */}
                    <div
                      style={{
                        position: 'absolute',
                        top: 8,
                        left: 8,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <span
                        style={{
                          background: isSelected ? '#D8FF00' : '#11131b',
                          color: isSelected ? '#07080c' : b.palette.primary,
                          border: `1.5px solid ${isSelected ? '#07080c' : b.palette.primary}`,
                          fontSize: 11,
                          fontWeight: 900,
                          padding: '2px 7px',
                        }}
                      >
                        {b.channel}
                      </span>
                      <span
                        style={{
                          background: 'rgba(9, 10, 15, 0.8)',
                          color: '#e2e8f0',
                          fontSize: 10,
                          fontWeight: 700,
                          padding: '2px 6px',
                        }}
                      >
                        {'★'.repeat(b.difficultyStars)}
                        {'☆'.repeat(5 - b.difficultyStars)}
                      </span>
                    </div>

                    {/* Best Rank Badge Top-Right */}
                    {bestRank && (
                      <div
                        className="zzz-skew"
                        style={{
                          position: 'absolute',
                          top: 8,
                          right: 10,
                          background: '#090a0f',
                          border: `2px solid ${RANK_COLORS[bestRank]}`,
                          color: RANK_COLORS[bestRank],
                          padding: '1px 9px',
                          fontSize: 16,
                          fontWeight: 900,
                          boxShadow: '2px 2px 0 #000',
                        }}
                      >
                        <span className="zzz-unskew" style={{ display: 'inline-block' }}>
                          {bestRank}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* CRT TV Bottom Bezel Nameplate */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 12px',
                      background: isSelected ? '#1a1e2a' : '#12141c',
                      borderTop: `2px solid ${isSelected ? '#D8FF00' : '#252938'}`,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                        <span
                          style={{
                            fontSize: 19,
                            fontWeight: 900,
                            color: isSelected ? '#D8FF00' : '#FFFFFF',
                          }}
                        >
                          {b.name}
                        </span>
                        <span style={{ fontSize: 11, fontWeight: 700, color: b.palette.primary }}>
                          {b.codename}
                        </span>
                      </div>
                      <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 1 }}>{b.archetype}</div>
                    </div>
                    {bestTime !== undefined && (
                      <span style={{ fontSize: 11, color: '#64748b', fontFamily: 'monospace' }}>
                        {bestTime.toFixed(1)}s
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Target Dossier & Launch Console */}
        <aside
          className="zzz-card"
          style={{
            background: '#12141d',
            borderRadius: 6,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            minHeight: 0,
          }}
        >
          {/* Dossier Header Strip */}
          <div
            style={{
              padding: '14px 18px',
              background: `linear-gradient(120deg, ${boss.palette.dark} 0%, #161924 100%)`,
              borderBottom: `3px solid ${boss.palette.primary}`,
              position: 'relative',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 900,
                  color: boss.palette.primary,
                  letterSpacing: '0.12em',
                }}
              >
                TARGET DOSSIER // {boss.channel}
              </span>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 900,
                  color: '#07080c',
                  background: boss.palette.primary,
                  padding: '2px 8px',
                }}
              >
                HP {boss.maxHp} · DAZE {boss.maxDaze}
              </span>
            </div>
            <h1 style={{ margin: '6px 0 2px', fontSize: 32, fontWeight: 900, lineHeight: 1.1 }}>
              {boss.name}
              <span
                style={{
                  marginLeft: 10,
                  fontSize: 14,
                  fontWeight: 700,
                  color: '#94a3b8',
                }}
              >
                {boss.codename}
              </span>
            </h1>
            <p style={{ margin: 0, fontSize: 13, color: '#cbd5e1', fontWeight: 700 }}>{boss.title}</p>

            {/* Tab Switcher: 委托简报 vs 全网 AI 口癖图鉴 */}
            <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
              <button
                onClick={() => {
                  sound.playUiClick();
                  setDossierTab('brief');
                }}
                style={{
                  border: '1.5px solid #2f354a',
                  cursor: 'pointer',
                  padding: '4px 10px',
                  fontSize: 11.5,
                  fontWeight: 900,
                  fontFamily: 'inherit',
                  background: dossierTab === 'brief' ? '#D8FF00' : '#0c0e14',
                  color: dossierTab === 'brief' ? '#07080c' : '#94a3b8',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <Sparkles size={12} />
                <span>委托简报</span>
              </button>
              <button
                onClick={() => {
                  sound.playUiClick();
                  setDossierTab('banlist');
                }}
                style={{
                  border: '1.5px solid #2f354a',
                  cursor: 'pointer',
                  padding: '4px 10px',
                  fontSize: 11.5,
                  fontWeight: 900,
                  fontFamily: 'inherit',
                  background: dossierTab === 'banlist' ? boss.palette.primary : '#0c0e14',
                  color: dossierTab === 'banlist' ? '#07080c' : '#cbd5e1',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <BookOpen size={12} />
                <span>八股口癖黑名单 ({totalBanCount}句)</span>
              </button>
            </div>
          </div>

          {/* Dossier Body */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              padding: '14px 18px',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            {dossierTab === 'brief' ? (
              <>
                {/* Opening Trash Talk Quote */}
                <div
                  className="zzz-hazard-dark"
                  style={{
                    padding: '10px 12px',
                    borderLeft: `4px solid ${boss.palette.primary}`,
                    backgroundColor: '#0c0e14',
                    fontSize: 12.5,
                    lineHeight: 1.5,
                    color: '#e2e8f0',
                  }}
                >
                  {boss.introQuote}
                </div>

                {/* Signature AI Slop Moves Preview */}
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: 12,
                      fontWeight: 900,
                      color: '#FFE600',
                      marginBottom: 7,
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Sparkles size={14} />
                      <span>招牌 AI 八股杀招（需抓黄光弹反）</span>
                    </span>
                    <button
                      onClick={() => {
                        sound.playUiClick();
                        setDossierTab('banlist');
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#00F0FF',
                        fontSize: 11,
                        fontWeight: 900,
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                        padding: 0,
                      }}
                    >
                      查看全部 {totalBanCount} 句 →
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {boss.slopPreview.map((quote, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          background: '#191c28',
                          border: '1.5px solid #2c3144',
                          padding: '6px 10px',
                          fontSize: 12.5,
                          fontWeight: 700,
                          color: '#f8fafc',
                        }}
                      >
                        <span
                          style={{
                            color: '#07080c',
                            background: '#FFE600',
                            fontSize: 10,
                            fontWeight: 900,
                            padding: '1px 5px',
                            flexShrink: 0,
                          }}
                        >
                          0{idx + 1}
                        </span>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {quote}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Signature Boss Ultimate Preview */}
                <div
                  style={{
                    background: 'rgba(255, 42, 75, 0.1)',
                    border: '1.5px solid rgba(255, 42, 75, 0.55)',
                    padding: '9px 12px',
                  }}
                >
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 900,
                      color: '#FF2A4B',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Flame size={13} />
                    <span>BOSS 专属大招（二阶段发动 · 含破招提示）</span>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 900, color: '#fff', marginTop: 3 }}>
                    「{boss.ultimate.name}」
                  </div>
                </div>

                {/* Signature Finisher Move */}
                <div
                  style={{
                    background: 'rgba(216, 255, 0, 0.08)',
                    border: '1.5px solid rgba(216, 255, 0, 0.45)',
                    padding: '9px 12px',
                  }}
                >
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 900,
                      color: '#D8FF00',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Zap size={13} />
                    <span>100% 失衡专属处决技</span>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 900, color: '#fff', marginTop: 3 }}>
                    「{boss.executionName}」
                  </div>
                </div>
              </>
            ) : (
              /* Full Researched AI Slop & Verbal Tics Banlist */
              <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                {boss.slopCategories.map((group) => (
                  <div key={group.category}>
                    <div
                      style={{
                        fontSize: 11.5,
                        fontWeight: 900,
                        color: boss.palette.primary,
                        marginBottom: 5,
                        letterSpacing: '0.04em',
                      }}
                    >
                      /// {group.category}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {group.items.map((phrase, idx) => (
                        <div
                          key={idx}
                          style={{
                            background: '#0d0f17',
                            borderLeft: `3px solid ${idx % 2 === 0 ? '#FFE600' : boss.palette.primary}`,
                            padding: '5px 9px',
                            fontSize: 12,
                            color: '#e2e8f0',
                            lineHeight: 1.4,
                          }}
                        >
                          「{phrase}」
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Launch Buttons Footer */}
          <div
            style={{
              padding: '12px 18px 16px',
              borderTop: '2px solid #232736',
              background: '#0e1017',
              display: 'flex',
              flexDirection: 'column',
              gap: 9,
            }}
          >
            <button
              className="zzz-btn"
              onClick={() => {
                sound.unlock();
                sound.playUiClick();
                onStartSingle(selectedBoss);
              }}
              style={{
                width: '100%',
                padding: '13px 18px',
                background: '#D8FF00',
                color: '#07080c',
                fontSize: 18,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
              }}
            >
              <Play size={20} fill="#07080c" />
              <span>开始粉碎：{boss.name}</span>
            </button>

            <button
              className="zzz-btn"
              onClick={() => {
                sound.unlock();
                sound.playUiClick();
                onStartBossRush();
              }}
              style={{
                width: '100%',
                padding: '10px 16px',
                background: '#1e1622',
                borderColor: '#FF2A4B',
                color: '#FFFFFF',
                fontSize: 13.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              <Flame size={16} color="#FF2A4B" />
              <span>四天王连战 · AI 味大扫除 (BOSS RUSH)</span>
              {progress.bossRushBestRank && (
                <span
                  style={{
                    background: '#FF2A4B',
                    color: '#fff',
                    padding: '1px 6px',
                    fontSize: 11,
                  }}
                >
                  BEST {progress.bossRushBestRank}
                </span>
              )}
            </button>
          </div>
        </aside>
      </main>

      {/* Bottom Compact Control Guide Strip */}
      <footer
        style={{
          flexShrink: 0,
          padding: '8px 28px 12px',
          background: '#0d0f15',
          borderTop: '2px solid #1f2332',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          fontSize: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Shield size={14} color="#FFE600" />
            <strong style={{ color: '#FFE600' }}>黄光 ✦ 弹反</strong>
            <kbd style={kbdStyle}>SPACE</kbd> / <kbd style={kbdStyle}>J</kbd> / <kbd style={kbdStyle}>鼠标左键</kbd>
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Zap size={14} color="#FF2A4B" />
            <strong style={{ color: '#FF2A4B' }}>红光 ✕ 极限闪避</strong>
            <kbd style={kbdStyle}>K</kbd> / <kbd style={kbdStyle}>SHIFT</kbd> / <kbd style={kbdStyle}>鼠标右键</kbd>
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Swords size={14} color="#00F0FF" />
            <strong style={{ color: '#00F0FF' }}>失衡处决 / 喧响大招</strong>
            <kbd style={kbdStyle}>E</kbd>（失衡时按 <kbd style={kbdStyle}>SPACE</kbd> 亦可）
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#94a3b8' }}>
            <strong>主动快斩</strong>
            <kbd style={kbdStyle}>F</kbd>
          </span>
        </div>
        <span style={{ color: '#64748b', fontSize: 11, fontFamily: 'monospace' }}>
          TIP: 完美弹反无硬直，可连续连弹 AI 八股连击！
        </span>
      </footer>
    </div>
  );
}

const kbdStyle: React.CSSProperties = {
  background: '#1c202e',
  border: '1.5px solid #3c435c',
  borderRadius: 3,
  padding: '1px 6px',
  fontSize: 11,
  fontWeight: 900,
  color: '#f8fafc',
  fontFamily: '"Chakra Petch", monospace',
};
