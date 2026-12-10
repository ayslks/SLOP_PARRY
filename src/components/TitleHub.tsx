import {
  ArrowLeftRight,
  BookOpen,
  Crown,
  Flame,
  GraduationCap,
  Play,
  Scissors,
  Settings,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { ACHIEVEMENTS } from '../game/achievements';
import { sound } from '../game/audio';
import { BOSS_ORDER, BOSSES } from '../game/bosses';
import { formatKeyCode, isOmniSlopUnlocked } from '../game/storage';
import type { BossId, Difficulty, GameSettings, SaveProgress, StyleRank } from '../game/types';
import { TvBossPreview } from './TvBossPreview';

interface TitleHubProps {
  selectedBoss: BossId;
  onSelectBoss: (id: BossId) => void;
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  progress: SaveProgress;
  onStartSingle: (id: BossId) => void;
  onStartBossRush: () => void;
  onStartCampaign: () => void;
  onStartTutorial: () => void;
  onOpenCustomSlop: () => void;
  onOpenSettings: () => void;
  onOpenAchievements: () => void;
}

const RANK_COLORS: Record<StyleRank, string> = {
  'S+': '#D8FF00',
  S: '#FFE600',
  A: '#00F0FF',
  B: '#38BDF8',
  C: '#A855F7',
  D: '#94A3B8',
};

const DIFF_META: { id: Difficulty; label: string; desc: string; danger?: boolean }[] = [
  { id: 'chill', label: '休闲去味', desc: '判定宽容 · 120 HP · 爽快体验' },
  { id: 'standard', label: '标准弹反', desc: '150ms 完美窗 · 推荐动作平衡' },
  { id: 'overclock', label: '超频满载', desc: '解锁专属高难变招与派生连段', danger: true },
  { id: 'one_hit', label: '一击必杀', desc: '1 HP 极限无伤挑战 · 超频招式库', danger: true },
];

export function TitleHub({
  selectedBoss,
  onSelectBoss,
  settings,
  onUpdateSettings,
  progress,
  onStartSingle,
  onStartBossRush,
  onStartCampaign,
  onStartTutorial,
  onOpenCustomSlop,
  onOpenSettings,
  onOpenAchievements,
}: TitleHubProps) {
  const [dossierTab, setDossierTab] = useState<'brief' | 'banlist'>('brief');
  const boss = BOSSES[selectedBoss];
  const totalBanCount = boss.slopCategories.reduce((sum, c) => sum + c.items.length, 0);
  const mainClearedCount = BOSS_ORDER.filter((id) => Boolean(progress.bestRanks[id])).length;
  const omniUnlocked = isOmniSlopUnlocked(progress);
  const kb = settings.keybinds;

  return (
    <div
      className="zzz-halftone zzz-hub-root"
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
        className="zzz-hub-header"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 24px 8px',
          gap: 12,
          flexShrink: 0,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            className="zzz-skew"
            style={{
              background: '#D8FF00',
              color: '#07080c',
              padding: '5px 16px',
              border: '3px solid #07080c',
              boxShadow: '4px 4px 0 #000',
              fontWeight: 900,
              fontSize: 20,
              letterSpacing: '0.03em',
            }}
          >
            <span className="zzz-unskew" style={{ display: 'inline-block' }}>
              八股弹反 // SLOP PARRY
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 12, fontWeight: 900, color: '#00F0FF', letterSpacing: '0.08em' }}>
              HDD CRT-ARRAY v2.0 // AI 味粉碎机
            </span>
            <span style={{ fontSize: 11, color: '#9aa3b5' }}>
              累计粉碎 <strong style={{ color: '#D8FF00' }}>{progress.totalSlopCrushed}</strong> 句 · 延迟补偿{' '}
              <strong style={{ color: '#00F0FF' }}>
                {settings.inputOffsetMs >= 0 ? `+${settings.inputOffsetMs}` : settings.inputOffsetMs}ms
              </strong>
            </span>
          </div>
        </div>

        {/* Difficulty Selector + Feature Console */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
          <div
            role="radiogroup"
            aria-label="难度选择"
            style={{
              display: 'flex',
              background: '#13151e',
              border: '2px solid #2a2f40',
              padding: 3,
              gap: 3,
            }}
          >
            {DIFF_META.map((d) => {
              const isAct = settings.difficulty === d.id;
              return (
                <button
                  key={d.id}
                  role="radio"
                  aria-checked={isAct}
                  aria-label={`${d.label}: ${d.desc}`}
                  onClick={() => {
                    sound.playUiClick();
                    onUpdateSettings({ difficulty: d.id });
                  }}
                  title={d.desc}
                  style={{
                    border: 'none',
                    cursor: 'pointer',
                    padding: '5px 10px',
                    fontSize: 11.5,
                    fontWeight: 900,
                    fontFamily: 'inherit',
                    background: isAct ? (d.danger ? '#FF2A4B' : '#D8FF00') : 'transparent',
                    color: isAct ? (d.danger ? '#FFFFFF' : '#07080c') : '#9aa3b5',
                  }}
                >
                  {d.label}
                </button>
              );
            })}
          </div>

          <button
            className="zzz-btn"
            aria-label="进入新手训练场"
            onClick={() => {
              sound.unlock();
              sound.playUiClick();
              onStartTutorial();
            }}
            style={{
              background: progress.tutorialCleared ? '#15222c' : '#00F0FF',
              color: progress.tutorialCleared ? '#00F0FF' : '#07080c',
              padding: '7px 11px',
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 12,
            }}
            title="3 分钟打工人去 AI 味实战演练"
          >
            <GraduationCap size={15} />
            <span>{progress.tutorialCleared ? '训练场' : '新手教程!'}</span>
          </button>

          <button
            className="zzz-btn"
            aria-label="打开自定义八股词库工坊"
            onClick={() => {
              sound.playUiClick();
              onOpenCustomSlop();
            }}
            style={{
              background: '#1d142c',
              color: '#e9d5ff',
              borderColor: '#A855F7',
              padding: '7px 11px',
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 12,
            }}
            title="粘贴任何 AI 废话并亲手劈碎"
          >
            <Scissors size={14} color="#D8FF00" />
            <span>自定义词库</span>
          </button>

          <button
            className="zzz-btn"
            aria-label="查看成就"
            onClick={() => {
              sound.playUiClick();
              onOpenAchievements();
            }}
            style={{
              background: '#1a1d28',
              color: '#FFE600',
              padding: '7px 10px',
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 12,
            }}
          >
            <Trophy size={14} />
            <span>
              {progress.achievements.length}/{ACHIEVEMENTS.length}
            </span>
          </button>

          <button
            className="zzz-btn"
            aria-label="打开系统设置与延迟校准"
            onClick={() => {
              sound.playUiClick();
              onOpenSettings();
            }}
            style={{
              background: '#1a1d28',
              color: '#00F0FF',
              padding: '7px 10px',
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 12,
            }}
            title="音量 · 延迟校准 · 按键重绑 · 光敏保护"
          >
            <Settings size={14} />
            <span>设置</span>
          </button>

          <button
            className="zzz-btn"
            aria-label={settings.muted ? '取消静音' : '静音'}
            onClick={() => {
              const nextMuted = sound.toggleMute();
              onUpdateSettings({ muted: nextMuted });
            }}
            style={{
              background: '#1a1d28',
              color: settings.muted ? '#FF2A4B' : '#D8FF00',
              padding: '7px 10px',
              display: 'flex',
              alignItems: 'center',
            }}
            title={settings.muted ? '开启音效与配乐' : '静音'}
          >
            {settings.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
        </div>
      </header>

      {/* Main Content: CRT TV Boss Array (Left) + Selected Boss Dossier (Right) */}
      <main
        className="zzz-hub-main"
        style={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.38fr) minmax(320px, 0.92fr)',
          gap: 18,
          padding: '6px 24px 12px',
        }}
      >
        {/* Left: 2x2 ZZZ CRT TV Channel Wall + Hidden Finale CH-05 Strip */}
        <section style={{ display: 'flex', flexDirection: 'column', minHeight: 0, gap: 9 }}>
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
                选择 AI 八股频道（各 11 套招式 + 派生变招）
              </span>
            </div>
            <span style={{ fontSize: 11, color: '#64748b', fontFamily: 'monospace' }}>
              120HZ DETERMINISTIC // CRT-WALL
            </span>
          </div>

          <div
            style={{
              flex: 1,
              minHeight: 0,
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gridTemplateRows: 'repeat(2, minmax(0, 1fr))',
              gap: 12,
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
                  aria-label={`选择频道 ${b.channel} ${b.name}`}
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
                  <div style={{ position: 'relative', flex: 1, minHeight: 0, width: '100%', overflow: 'hidden' }}>
                    <TvBossPreview bossId={id} active={isSelected} />
                    <div
                      className="zzz-crt-scanlines"
                      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
                    />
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
                          fontSize: 15,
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

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '7px 11px',
                      background: isSelected ? '#1a1e2a' : '#12141c',
                      borderTop: `2px solid ${isSelected ? '#D8FF00' : '#252938'}`,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 7 }}>
                        <span style={{ fontSize: 18, fontWeight: 900, color: isSelected ? '#D8FF00' : '#FFFFFF' }}>
                          {b.name}
                        </span>
                        <span style={{ fontSize: 10.5, fontWeight: 700, color: b.palette.primary }}>
                          {b.codename}
                        </span>
                      </div>
                      <div style={{ fontSize: 10.5, color: '#94a3b8' }}>{b.archetype}</div>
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

          {/* CH-05 True Ending Finale Boss Strip */}
          <button
            aria-label="选择隐藏最终频道 CH-05 缝合总座"
            onClick={() => {
              sound.playUiClick();
              onSelectBoss('omnislop');
            }}
            className={selectedBoss === 'omnislop' ? 'zzz-card-active' : 'zzz-card'}
            style={{
              background:
                selectedBoss === 'omnislop'
                  ? 'linear-gradient(90deg, #270c1b 0%, #161026 100%)'
                  : 'linear-gradient(90deg, #160a14 0%, #11131c 100%)',
              borderColor: selectedBoss === 'omnislop' ? '#D8FF00' : omniUnlocked ? '#FF2A4B' : '#2c2536',
              padding: '8px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              cursor: 'pointer',
              fontFamily: 'inherit',
              textAlign: 'left',
              borderRadius: 5,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span
                style={{
                  background: '#FF2A4B',
                  color: '#fff',
                  fontSize: 11,
                  fontWeight: 900,
                  padding: '2px 7px',
                }}
              >
                CH-05 FINAL
              </span>
              <div>
                <div style={{ fontSize: 14.5, fontWeight: 900, color: '#FFFFFF', display: 'flex', alignItems: 'center', gap: 7 }}>
                  <Crown size={14} color="#FFE600" />
                  <span>终极真结局：缝合总座 // OMNI-SLOP</span>
                </div>
                <div style={{ fontSize: 11, color: '#cbd5e1' }}>
                  融合四天王全部口癖与变招的万亿废话奇点 · {omniUnlocked ? '已完全解锁!' : `四天王通关进度 ${mainClearedCount}/4（或直接点击试炼）`}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {progress.bestRanks.omnislop && (
                <span
                  style={{
                    border: `2px solid ${RANK_COLORS[progress.bestRanks.omnislop]}`,
                    color: RANK_COLORS[progress.bestRanks.omnislop],
                    padding: '1px 8px',
                    fontSize: 13,
                    fontWeight: 900,
                  }}
                >
                  {progress.bestRanks.omnislop}
                </span>
              )}
              <span style={{ fontSize: 11, fontWeight: 900, color: '#D8FF00' }}>
                {selectedBoss === 'omnislop' ? '已选中 ✦' : '查看档案 →'}
              </span>
            </div>
          </button>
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
              padding: '13px 16px',
              background: `linear-gradient(120deg, ${boss.palette.dark} 0%, #161924 100%)`,
              borderBottom: `3px solid ${boss.palette.primary}`,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 11, fontWeight: 900, color: boss.palette.primary, letterSpacing: '0.1em' }}>
                TARGET DOSSIER // {boss.channel}
              </span>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 900,
                  color: '#07080c',
                  background: boss.palette.primary,
                  padding: '2px 7px',
                }}
              >
                {boss.patterns.length} 招式 · HP {boss.maxHp}
              </span>
            </div>
            <h1 style={{ margin: '5px 0 2px', fontSize: 28, fontWeight: 900, lineHeight: 1.1 }}>
              {boss.name}
              <span style={{ marginLeft: 8, fontSize: 13, fontWeight: 700, color: '#94a3b8' }}>
                {boss.codename}
              </span>
            </h1>
            <p style={{ margin: 0, fontSize: 12.5, color: '#cbd5e1', fontWeight: 700 }}>{boss.title}</p>

            <div style={{ display: 'flex', gap: 6, marginTop: 9 }}>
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
                <span>口癖黑名单 ({totalBanCount}句)</span>
              </button>
            </div>
          </div>

          {/* Dossier Body */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              padding: '12px 16px',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            {dossierTab === 'brief' ? (
              <>
                <div
                  className="zzz-hazard-dark"
                  style={{
                    padding: '9px 11px',
                    borderLeft: `4px solid ${boss.palette.primary}`,
                    backgroundColor: '#0c0e14',
                    fontSize: 12,
                    lineHeight: 1.5,
                    color: '#e2e8f0',
                  }}
                >
                  {boss.introQuote}
                </div>

                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: 11.5,
                      fontWeight: 900,
                      color: '#FFE600',
                      marginBottom: 6,
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <Sparkles size={13} />
                      <span>招牌八股杀招（看动作蓄力 + 黄光弹反）</span>
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {boss.slopPreview.map((quote, idx) => (
                      <div
                        key={idx}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 7,
                          background: '#191c28',
                          border: '1.5px solid #2c3144',
                          padding: '5px 9px',
                          fontSize: 12,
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

                <div
                  style={{
                    background: 'rgba(255, 42, 75, 0.1)',
                    border: '1.5px solid rgba(255, 42, 75, 0.55)',
                    padding: '8px 11px',
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: 900, color: '#FF2A4B', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Flame size={13} />
                    <span>BOSS 专属大招</span>
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 900, color: '#fff', marginTop: 2 }}>
                    「{boss.ultimate.name}」
                  </div>
                </div>

                <div
                  style={{
                    background: 'rgba(216, 255, 0, 0.08)',
                    border: '1.5px solid rgba(216, 255, 0, 0.45)',
                    padding: '8px 11px',
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: 900, color: '#D8FF00', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Zap size={13} />
                    <span>100% 失衡专属处决技</span>
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 900, color: '#fff', marginTop: 2 }}>
                    「{boss.executionName}」
                  </div>
                </div>
              </>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {boss.slopCategories.map((group) => (
                  <div key={group.category}>
                    <div style={{ fontSize: 11.5, fontWeight: 900, color: boss.palette.primary, marginBottom: 4 }}>
                      /// {group.category}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {group.items.map((phrase, idx) => (
                        <div
                          key={idx}
                          style={{
                            background: '#0d0f17',
                            borderLeft: `3px solid ${idx % 2 === 0 ? '#FFE600' : boss.palette.primary}`,
                            padding: '5px 8px',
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
              padding: '11px 16px 14px',
              borderTop: '2px solid #232736',
              background: '#0e1017',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <button
              className="zzz-btn"
              aria-label={`开始单挑 ${boss.name}`}
              onClick={() => {
                sound.unlock();
                sound.playUiClick();
                onStartSingle(selectedBoss);
              }}
              style={{
                width: '100%',
                padding: '12px 16px',
                background: '#D8FF00',
                color: '#07080c',
                fontSize: 17,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 9,
              }}
            >
              <Play size={19} fill="#07080c" />
              <span>开始粉碎：{boss.name}</span>
            </button>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                className="zzz-btn"
                aria-label="开启四天王连战 Boss Rush"
                onClick={() => {
                  sound.unlock();
                  sound.playUiClick();
                  onStartBossRush();
                }}
                style={{
                  padding: '9px 10px',
                  background: '#1e1622',
                  borderColor: '#FF2A4B',
                  color: '#FFFFFF',
                  fontSize: 12.5,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <Flame size={14} color="#FF2A4B" />
                <span>四天王连战</span>
                {progress.bossRushBestRank && (
                  <span style={{ background: '#FF2A4B', color: '#fff', padding: '0px 5px', fontSize: 10 }}>
                    {progress.bossRushBestRank}
                  </span>
                )}
              </button>

              <button
                className="zzz-btn"
                aria-label="开启剧情战役直到真结局 CH-05"
                onClick={() => {
                  sound.unlock();
                  sound.playUiClick();
                  onStartCampaign();
                }}
                style={{
                  padding: '9px 10px',
                  background: '#141d29',
                  borderColor: '#00F0FF',
                  color: '#FFFFFF',
                  fontSize: 12.5,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <Crown size={14} color="#FFE600" />
                <span>剧情战役 (5战)</span>
              </button>
            </div>
          </div>
        </aside>
      </main>

      {/* Bottom Compact Control Guide Strip */}
      <footer
        style={{
          flexShrink: 0,
          padding: '7px 24px 10px',
          background: '#0d0f15',
          borderTop: '2px solid #1f2332',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
          fontSize: 11.5,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <Shield size={13} color="#FFE600" />
            <strong style={{ color: '#FFE600' }}>弹反</strong>
            <kbd style={kbdStyle}>{formatKeyCode(kb.parry)}</kbd>/<kbd style={kbdStyle}>{formatKeyCode(kb.parryAlt)}</kbd>/左键/左半屏
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <Zap size={13} color="#FF2A4B" />
            <strong style={{ color: '#FF2A4B' }}>极限闪避</strong>
            <kbd style={kbdStyle}>{formatKeyCode(kb.dodge)}</kbd>/<kbd style={kbdStyle}>{formatKeyCode(kb.dodgeAlt)}</kbd>/右键/右半屏
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <ArrowLeftRight size={13} color="#FF6B00" />
            <strong style={{ color: '#FF6B00' }}>站位切换</strong>
            <kbd style={kbdStyle}>{formatKeyCode(kb.stanceFar)}</kbd>/<kbd style={kbdStyle}>{formatKeyCode(kb.stanceClose)}</kbd>
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <Swords size={13} color="#00F0FF" />
            <strong style={{ color: '#00F0FF' }}>破绽快斩 / 处决</strong>
            <kbd style={kbdStyle}>{formatKeyCode(kb.slash)}</kbd> / <kbd style={kbdStyle}>{formatKeyCode(kb.execute)}</kbd>
          </span>
        </div>
        <span style={{ color: '#64748b', fontSize: 11, fontFamily: 'monospace' }}>
          TIP: 踩着 BGM 节拍完美弹反触发 ON-BEAT 和声加成! 乱按弹反会收窄判定并涨架势!
        </span>
      </footer>
    </div>
  );
}

const kbdStyle: React.CSSProperties = {
  background: '#1c202e',
  border: '1.5px solid #3c435c',
  borderRadius: 3,
  padding: '1px 5px',
  fontSize: 10.5,
  fontWeight: 900,
  color: '#f8fafc',
  fontFamily: '"Chakra Petch", monospace',
};
