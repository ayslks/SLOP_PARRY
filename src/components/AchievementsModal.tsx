import { Trophy, X } from 'lucide-react';
import { ACHIEVEMENTS } from '../game/achievements';
import { sound } from '../game/audio';
import type { AchievementId } from '../game/types';

interface AchievementsModalProps {
  unlocked: AchievementId[];
  onClose: () => void;
}

export function AchievementsModal({ unlocked, onClose }: AchievementsModalProps) {
  const unlockedSet = new Set(unlocked);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="成就图鉴"
      onMouseDown={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 70,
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
          width: 'min(760px, 100%)',
          maxHeight: '88vh',
          background: '#11141e',
          borderColor: '#FFE600',
          boxShadow: '7px 7px 0 #FFE600',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            padding: '14px 20px',
            background: '#171925',
            borderBottom: '2px solid #2b3044',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Trophy size={20} color="#FFE600" />
            <div>
              <div style={{ fontSize: 18, fontWeight: 900, color: '#fff' }}>
                去味战绩与成就 ({unlocked.length} / {ACHIEVEMENTS.length})
              </div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>ACHIEVEMENTS // PLAYSTYLE MASTERY</div>
            </div>
          </div>
          <button
            className="zzz-btn"
            aria-label="关闭成就"
            onClick={() => {
              sound.playUiClick();
              onClose();
            }}
            style={{ background: '#1e2230', color: '#fff', padding: '6px 10px', display: 'flex' }}
          >
            <X size={16} />
          </button>
        </div>

        <div
          style={{
            padding: '16px 20px',
            overflowY: 'auto',
            flex: 1,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
            gap: 10,
          }}
        >
          {ACHIEVEMENTS.map((ach) => {
            const done = unlockedSet.has(ach.id);
            return (
              <div
                key={ach.id}
                style={{
                  background: done ? '#161b29' : '#0d0f16',
                  border: `2px solid ${done ? ach.color : '#222638'}`,
                  padding: '10px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  opacity: done ? 1 : 0.56,
                }}
              >
                <div
                  style={{
                    width: 42,
                    height: 42,
                    background: done ? ach.color : '#1b1f2e',
                    color: done ? '#07080c' : '#64748b',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 20,
                    fontWeight: 900,
                    flexShrink: 0,
                  }}
                >
                  {ach.icon}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 900, color: done ? '#fff' : '#94a3b8' }}>
                    {ach.title}
                  </div>
                  <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 2 }}>{ach.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
