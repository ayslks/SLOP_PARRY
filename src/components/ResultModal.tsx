import { ArrowRight, Home, RotateCcw, Trophy } from 'lucide-react';
import { BOSS_ORDER, BOSSES } from '../game/bosses';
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
  const curIdx = BOSS_ORDER.indexOf(result.bossId);
  const hasNextBoss = curIdx >= 0 && curIdx < BOSS_ORDER.length - 1;
  const nextBossId = hasNextBoss ? BOSS_ORDER[curIdx + 1] : null;
  const isRushMidway = result.isBossRush && result.victory && hasNextBoss;
  const isRushComplete = result.isBossRush && result.victory && !hasNextBoss;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: 'rgba(7, 8, 12, 0.86)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        className="zzz-card-active"
        style={{
          width: '100%',
          maxWidth: 680,
          background: '#11131c',
          overflow: 'hidden',
          borderColor: result.victory ? '#D8FF00' : '#FF2A4B',
          boxShadow: result.victory
            ? '8px 8px 0 #D8FF00, 0 0 50px rgba(216,255,0,0.22)'
            : '8px 8px 0 #FF2A4B, 0 0 50px rgba(255,42,75,0.22)',
        }}
      >
        {/* Top Hazard Strip */}
        <div
          className={result.victory ? 'zzz-hazard-lime' : 'zzz-hazard-red'}
          style={{ height: 8, width: '100%' }}
        />

        {/* Header + Giant Slammed Rank Stamp */}
        <div
          style={{
            padding: '20px 26px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '2px solid #242938',
            background: '#161925',
          }}
        >
          <div>
            <div
              style={{
                fontSize: 12,
                fontWeight: 900,
                letterSpacing: '0.14em',
                color: result.victory ? '#00F0FF' : '#FF2A4B',
              }}
            >
              {isRushComplete
                ? 'BOSS RUSH CLEARED // 四天王全数粉碎'
                : result.victory
                  ? 'WIPEOUT RECEIPT // 委托粉碎完成'
                  : 'SIGNAL LOST // 被 AI 八股同化'}
            </div>
            <h2 style={{ margin: '4px 0 4px', fontSize: 32, fontWeight: 900 }}>
              {result.victory ? `${result.bossName} · AI 味已清零` : `败于 ${result.bossName}`}
            </h2>
            <div style={{ fontSize: 13, color: '#94a3b8' }}>
              {result.victory ? boss.defeatQuote : '「提示：黄光 ✦ 弹反无硬直，红光 ✕ 按 K/右键 极限闪避！」'}
            </div>
          </div>

          <div
            className="zzz-rank-slam"
            style={{
              width: 94,
              height: 94,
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
            <span
              style={{
                fontSize: 44,
                fontWeight: 900,
                lineHeight: 1,
                color: RANK_COLORS[result.rank],
              }}
            >
              {result.rank}
            </span>
          </div>
        </div>

        {/* Metrics Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: 10,
            padding: '16px 26px',
          }}
        >
          <StatTile label="总评分 SCORE" value={result.score.toLocaleString()} accent="#D8FF00" />
          <StatTile label="通关用时" value={`${result.clearTimeSec.toFixed(1)}s`} accent="#FFFFFF" />
          <StatTile label="最高连击 MAX COMBO" value={`${result.maxCombo} HIT`} accent="#00F0FF" />
          <StatTile label="完美弹反 PERFECT" value={`${result.perfectParries} 次`} accent="#FFE600" />
          <StatTile label="极限闪避 EVASION" value={`${result.extremeEvasions} 次`} accent="#FF4D9E" />
          <StatTile
            label="承受伤害"
            value={result.damageTaken === 0 ? 'NO DAMAGE!' : `-${result.damageTaken}`}
            accent={result.damageTaken === 0 ? '#D8FF00' : '#FF2A4B'}
          />
        </div>

        {/* Crushed AI Slop Receipt List */}
        <div style={{ padding: '0 26px 18px' }}>
          <div
            style={{
              background: '#0c0e14',
              border: '1.5px solid #262b3d',
              padding: '10px 14px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 8,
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
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {result.crushedSamples.map((txt, idx) => (
                  <span
                    key={idx}
                    style={{
                      background: '#171a26',
                      border: '1px solid #2f354a',
                      padding: '3px 8px',
                      fontSize: 12,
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
              <div style={{ fontSize: 12, color: '#64748b' }}>暂无已粉碎记录，再试一次精准抓黄光吧！</div>
            )}
          </div>
        </div>

        {/* Action Footer */}
        <div
          style={{
            padding: '14px 26px 20px',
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
              padding: '10px 16px',
              fontSize: 14,
              display: 'flex',
              alignItems: 'center',
              gap: 7,
            }}
          >
            <Home size={16} />
            <span>返回电视墙</span>
          </button>

          <button
            className="zzz-btn"
            onClick={onRetry}
            style={{
              background: result.victory && nextBossId ? '#262b3d' : '#D8FF00',
              color: result.victory && nextBossId ? '#FFFFFF' : '#07080c',
              padding: '10px 18px',
              fontSize: 14,
              display: 'flex',
              alignItems: 'center',
              gap: 7,
            }}
          >
            <RotateCcw size={16} />
            <span>{result.victory ? '再打一次冲 S+' : '立即重战'}</span>
          </button>

          {result.victory && nextBossId && (
            <button
              className="zzz-btn"
              onClick={() => onNextBoss(nextBossId)}
              style={{
                background: '#D8FF00',
                color: '#07080c',
                padding: '10px 22px',
                fontSize: 15,
                display: 'flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <span>
                {isRushMidway
                  ? `连战下一位：${BOSSES[nextBossId].name}`
                  : `挑战下一频道：${BOSSES[nextBossId].name}`}
              </span>
              <ArrowRight size={17} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function StatTile({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div
      style={{
        background: '#161924',
        border: '1.5px solid #262b3d',
        padding: '9px 12px',
      }}
    >
      <div style={{ fontSize: 10.5, fontWeight: 700, color: '#94a3b8' }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 900, color: accent, marginTop: 2 }}>{value}</div>
    </div>
  );
}
