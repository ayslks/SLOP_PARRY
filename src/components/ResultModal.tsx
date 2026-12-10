import { ArrowRight, Award, Home, RotateCcw, Trophy } from 'lucide-react';
import { ACHIEVEMENT_MAP } from '../game/achievements';
import { ALL_BOSS_ORDER, BOSS_ORDER, BOSSES } from '../game/bosses';
import type { BattleResult, BossId, StyleRank } from '../game/types';

interface ResultModalProps {
  result: BattleResult;
  onRetry: () => void;
  onNextBoss: (nextId: BossId) => void;
  onBackToHub: () => void;
}

const RANK_COLORS: Record<StyleRank, string> = {
  'S+': '#D8FF00',
  S: '#FFE600',
  A: '#00F0FF',
  B: '#38BDF8',
  C: '#A855F7',
  D: '#FF2A4B',
};

export function ResultModal({ result, onRetry, onNextBoss, onBackToHub }: ResultModalProps) {
  const boss = BOSSES[result.bossId];
  const orderList: BossId[] = result.mode === 'campaign' ? ALL_BOSS_ORDER : BOSS_ORDER;
  const curIdx = orderList.indexOf(result.bossId);
  const hasNextBoss = result.mode !== 'tutorial' && result.mode !== 'custom_slop' && curIdx >= 0 && curIdx < orderList.length - 1;
  const nextBossId = hasNextBoss ? orderList[curIdx + 1]! : null;
  const isRushMidway = result.isBossRush && result.victory && hasNextBoss;
  const isRushComplete = result.isBossRush && result.victory && !hasNextBoss;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="战斗结算单"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: 'rgba(7, 8, 12, 0.86)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
      }}
    >
      <div
        className="zzz-card-active"
        style={{
          width: '100%',
          maxWidth: 720,
          maxHeight: '92vh',
          background: '#11131c',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          borderColor: result.victory ? '#D8FF00' : '#FF2A4B',
          boxShadow: result.victory
            ? '8px 8px 0 #D8FF00, 0 0 50px rgba(216,255,0,0.22)'
            : '8px 8px 0 #FF2A4B, 0 0 50px rgba(255,42,75,0.22)',
        }}
      >
        <div className={result.victory ? 'zzz-hazard-lime' : 'zzz-hazard-red'} style={{ height: 8, width: '100%', flexShrink: 0 }} />

        {/* Header */}
        <div
          style={{
            padding: '16px 24px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '2px solid #242938',
            background: '#161925',
            gap: 12,
          }}
        >
          <div>
            <div
              style={{
                fontSize: 11.5,
                fontWeight: 900,
                letterSpacing: '0.12em',
                color: result.victory ? '#00F0FF' : '#FF2A4B',
              }}
            >
              {result.mode === 'tutorial'
                ? 'DOJO GRADUATED // 岗前实战考核通过'
                : isRushComplete
                  ? result.mode === 'campaign'
                    ? 'TRUE ENDING CLEARED // 全网 AI 味彻底清零!'
                    : 'BOSS RUSH CLEARED // 四天王全数粉碎'
                  : result.victory
                    ? `WIPEOUT RECEIPT // ${result.difficulty.toUpperCase()} · SEED #${result.seed}`
                    : `SIGNAL LOST // 被 AI 八股同化 · SEED #${result.seed}`}
            </div>
            <h2 style={{ margin: '4px 0 3px', fontSize: 28, fontWeight: 900 }}>
              {result.mode === 'tutorial'
                ? '训练场毕业！准备迎战四大天王'
                : result.victory
                  ? `${result.bossName} · AI 味已清零`
                  : `败于 ${result.bossName}`}
            </h2>
            <div style={{ fontSize: 12.5, color: '#94a3b8' }}>
              {result.victory
                ? boss.defeatQuote
                : '「提示：盯紧 Boss 蓄力体态再出刀！乱按会涨架势并缩窄判定，等 Boss 收招破绽再按 F 快斩！」'}
            </div>
          </div>

          <div
            className="zzz-rank-slam"
            style={{
              width: 88,
              height: 88,
              background: '#090a0f',
              border: `4px solid ${RANK_COLORS[result.rank]}`,
              boxShadow: `5px 5px 0 ${RANK_COLORS[result.rank]}`,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <span style={{ fontSize: 10, color: '#94a3b8', fontWeight: 900 }}>RANK</span>
            <span style={{ fontSize: 40, fontWeight: 900, lineHeight: 1, color: RANK_COLORS[result.rank] }}>
              {result.rank}
            </span>
          </div>
        </div>

        {/* Scrollable Middle */}
        <div style={{ overflowY: 'auto', flex: 1 }}>
          {/* Playstyle Medals Strip */}
          {result.medals.length > 0 && (
            <div style={{ padding: '12px 24px 0', display: 'flex', flexWrap: 'wrap', gap: 7 }}>
              {result.medals.map((m) => (
                <div
                  key={m.id}
                  style={{
                    background: '#171b28',
                    border: `2px solid ${m.color}`,
                    padding: '4px 10px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 12,
                    fontWeight: 900,
                  }}
                >
                  <Award size={14} color={m.color} />
                  <span style={{ color: m.color }}>{m.label}</span>
                  <span style={{ color: '#94a3b8', fontSize: 11 }}>+{m.bonus}</span>
                </div>
              ))}
            </div>
          )}

          {/* Newly Unlocked Achievements Toast Banner */}
          {result.newlyUnlockedAchievements.length > 0 && (
            <div style={{ padding: '10px 24px 0' }}>
              <div
                style={{
                  background: 'rgba(216, 255, 0, 0.12)',
                  border: '2px solid #D8FF00',
                  padding: '8px 12px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 900, color: '#D8FF00' }}>🏆 新解锁成就：</span>
                {result.newlyUnlockedAchievements.map((id) => {
                  const def = ACHIEVEMENT_MAP[id];
                  return (
                    <span
                      key={id}
                      style={{
                        background: '#0d0f16',
                        border: `1.5px solid ${def.color}`,
                        color: '#fff',
                        padding: '2px 8px',
                        fontSize: 12,
                        fontWeight: 900,
                      }}
                    >
                      {def.icon} {def.title}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Metrics Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: 8,
              padding: '14px 24px',
            }}
          >
            <StatTile label="总评分 SCORE" value={result.score.toLocaleString()} accent="#D8FF00" />
            <StatTile label="通关用时" value={`${result.clearTimeSec.toFixed(1)}s`} accent="#FFFFFF" />
            <StatTile label="最高连击" value={`${result.maxCombo} HIT`} accent="#00F0FF" />
            <StatTile label="完美弹反" value={`${result.perfectParries} 次`} accent="#FFE600" />
            <StatTile label="♪ 踩拍共振" value={`${result.onBeatParries} 次`} accent="#FF4D9E" />
            <StatTile label="极限闪避" value={`${result.extremeEvasions} 次`} accent="#38BDF8" />
            <StatTile label="架势崩溃" value={result.postureBreaks === 0 ? '0 次!' : `${result.postureBreaks} 次`} accent={result.postureBreaks === 0 ? '#D8FF00' : '#FF6B00'} />
            <StatTile
              label="承受伤害"
              value={result.damageTaken === 0 ? 'NO DMG!' : `-${result.damageTaken}`}
              accent={result.damageTaken === 0 ? '#D8FF00' : '#FF2A4B'}
            />
          </div>

          {/* Crushed AI Slop Receipt List */}
          <div style={{ padding: '0 24px 14px' }}>
            <div style={{ background: '#0c0e14', border: '1.5px solid #262b3d', padding: '9px 13px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 7,
                  fontSize: 12,
                  fontWeight: 900,
                  color: '#FFE600',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Trophy size={14} />
                  本局已物理粉碎的 AI 八股废话（共 {result.slopCrushed} 句）
                </span>
                <span style={{ color: '#64748b', fontFamily: 'monospace' }}>BACKSPACE // DELETED</span>
              </div>
              {result.crushedSamples.length > 0 ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {result.crushedSamples.map((txt, idx) => (
                    <span
                      key={idx}
                      style={{
                        background: '#171a26',
                        border: '1px solid #2f354a',
                        padding: '3px 7px',
                        fontSize: 11.5,
                        color: '#94a3b8',
                        textDecoration: 'line-through',
                        textDecorationColor: '#D8FF00',
                        textDecorationThickness: 2,
                      }}
                    >
                      {txt}
                    </span>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: 12, color: '#64748b' }}>暂无已粉碎记录，再试一次精准抓动作吧！</div>
              )}
            </div>
          </div>
        </div>

        {/* Action Footer */}
        <div
          style={{
            padding: '12px 24px 16px',
            background: '#0d0f16',
            borderTop: '2px solid #232736',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <button
            className="zzz-btn"
            onClick={onBackToHub}
            style={{
              background: '#1a1e2b',
              color: '#e2e8f0',
              padding: '9px 15px',
              fontSize: 13.5,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Home size={15} />
            <span>返回电视墙</span>
          </button>

          <button
            className="zzz-btn"
            onClick={onRetry}
            style={{
              background: result.victory && nextBossId ? '#262b3d' : '#D8FF00',
              color: result.victory && nextBossId ? '#FFFFFF' : '#07080c',
              padding: '9px 16px',
              fontSize: 13.5,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <RotateCcw size={15} />
            <span>{result.victory ? '再打一次冲 S+' : '立即重战'}</span>
          </button>

          {result.victory && nextBossId && (
            <button
              className="zzz-btn"
              onClick={() => onNextBoss(nextBossId)}
              style={{
                background: '#D8FF00',
                color: '#07080c',
                padding: '9px 20px',
                fontSize: 14.5,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <span>
                {isRushMidway
                  ? `连战下一位：${BOSSES[nextBossId].name}`
                  : `挑战下一频道：${BOSSES[nextBossId].name}`}
              </span>
              <ArrowRight size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function StatTile({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div style={{ background: '#161924', border: '1.5px solid #262b3d', padding: '7px 10px' }}>
      <div style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8' }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 900, color: accent, marginTop: 2 }}>{value}</div>
    </div>
  );
}
