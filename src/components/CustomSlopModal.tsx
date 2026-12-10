import { Play, Scissors, Sparkles, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { sound } from '../game/audio';
import { BOSS_ORDER, BOSSES } from '../game/bosses';
import { parseCustomSlopPhrases } from '../game/storage';
import type { BossId } from '../game/types';

interface CustomSlopModalProps {
  initialText: string;
  defaultBoss: BossId;
  onSaveText: (text: string) => void;
  onLaunchCustom: (bossId: BossId, phrases: string[]) => void;
  onClose: () => void;
}

const PRESET_SAMPLES: { label: string; text: string }[] = [
  {
    label: '大厂周报黑话',
    text: `本周核心聚焦于打通底层逻辑，找准业务核心抓手。
通过多维度精准施策，全面赋能私域生态闭环！
拉齐团队颗粒度，沉淀可复用方法论，实现降维打击与双向奔赴。
综上所述，让我们共同期待下个季度的跨越式增长！`,
  },
  {
    label: '甲方需求折磨',
    text: `要一种五彩斑斓的黑，感觉要大气但不要太张扬。
这版挺好的，但感觉缺少一点说不清的灵魂与高级感！
下班前先给我出十版不同方向的参考方案吧，辛苦啦！
其实我们还是觉得第一版最有最初的味道，再改回第一版微调一下。`,
  },
  {
    label: 'AI 邮件腔',
    text: `希望这封邮件找到你时一切安好！
值得注意的是，在当今快节奏的数字化时代，这不仅仅是一次同步——而是团队协同的范式转移！
如果你愿意，我还可以为你生成一份包含五个维度的行动对比表格！`,
  },
];

export function CustomSlopModal({
  initialText,
  defaultBoss,
  onSaveText,
  onLaunchCustom,
  onClose,
}: CustomSlopModalProps) {
  const [text, setText] = useState(initialText || PRESET_SAMPLES[0]!.text);
  const [bossId, setBossId] = useState<BossId>(defaultBoss);

  const phrases = useMemo(() => parseCustomSlopPhrases(text), [text]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="自定义 AI 八股词库粉碎机"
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
          maxHeight: '90vh',
          background: '#11141e',
          borderColor: '#A855F7',
          boxShadow: '7px 7px 0 #A855F7, 0 0 42px rgba(168,85,247,0.28)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            padding: '14px 20px',
            background: '#171326',
            borderBottom: '2px solid #352852',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Scissors size={20} color="#D8FF00" />
            <div>
              <div style={{ fontSize: 18, fontWeight: 900, color: '#fff' }}>
                自定义八股粉碎工坊 // CUSTOM SLOP STUDIO
              </div>
              <div style={{ fontSize: 11.5, color: '#c4b5fd' }}>
                把任何让你血压飙升的 AI 废话 / 甲方需求 / 周报粘贴进来，亲手弹反劈碎！
              </div>
            </div>
          </div>
          <button
            className="zzz-btn"
            aria-label="关闭自定义词库"
            onClick={onClose}
            style={{ background: '#1e2230', color: '#fff', padding: '6px 10px', display: 'flex' }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ padding: '16px 20px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Quick Presets */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, fontWeight: 900, color: '#94a3b8' }}>一键填入模板：</span>
            {PRESET_SAMPLES.map((sample) => (
              <button
                key={sample.label}
                className="zzz-btn"
                onClick={() => {
                  sound.playUiClick();
                  setText(sample.text);
                  onSaveText(sample.text);
                }}
                style={{ background: '#1c1830', color: '#e9d5ff', padding: '4px 10px', fontSize: 11.5 }}
              >
                {sample.label}
              </button>
            ))}
          </div>

          <textarea
            aria-label="粘贴自定义 AI 八股文本"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              onSaveText(e.target.value);
            }}
            placeholder="在此粘贴任意 AI 生成的长文、公文黑话或吐槽语录（按换行或标点自动切片成弹反文字刀）..."
            style={{
              width: '100%',
              minHeight: 132,
              background: '#0b0d14',
              color: '#f8fafc',
              border: '2px solid #3c345c',
              padding: '10px 12px',
              fontSize: 13.5,
              lineHeight: 1.55,
              fontFamily: 'inherit',
              resize: 'vertical',
              userSelect: 'text',
              WebkitUserSelect: 'text',
            }}
          />

          {/* Live Sliced Blades Preview */}
          <div style={{ background: '#0c0e14', border: '1.5px solid #262c3f', padding: '10px 12px' }}>
            <div style={{ fontSize: 12, fontWeight: 900, color: '#FFE600', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sparkles size={13} />
              <span>已自动切分为 {phrases.length} 道攻击文字刃预览：</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 96, overflowY: 'auto' }}>
              {phrases.length > 0 ? (
                phrases.map((p, idx) => (
                  <span
                    key={idx}
                    style={{
                      background: '#191d2b',
                      borderLeft: '3px solid #FFE600',
                      padding: '3px 8px',
                      fontSize: 11.5,
                      color: '#f1f5f9',
                    }}
                  >
                    {p}
                  </span>
                ))
              ) : (
                <span style={{ fontSize: 12, color: '#64748b' }}>请输入至少一句 3 字以上的文字…</span>
              )}
            </div>
          </div>

          {/* Boss Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, fontWeight: 900, color: '#cbd5e1' }}>选择承载 Boss 骨架：</span>
            {BOSS_ORDER.map((id) => {
              const b = BOSSES[id];
              const act = bossId === id;
              return (
                <button
                  key={id}
                  onClick={() => {
                    sound.playUiClick();
                    setBossId(id);
                  }}
                  style={{
                    border: `2px solid ${act ? b.palette.primary : '#2b3145'}`,
                    background: act ? b.palette.primary : '#161925',
                    color: act ? '#07080c' : '#cbd5e1',
                    padding: '5px 11px',
                    fontSize: 12,
                    fontWeight: 900,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  {b.channel} {b.name}
                </button>
              );
            })}
          </div>
        </div>

        <div
          style={{
            padding: '12px 20px',
            background: '#0d0f16',
            borderTop: '2px solid #222636',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 10,
          }}
        >
          <button
            className="zzz-btn"
            onClick={onClose}
            style={{ background: '#1e2230', color: '#cbd5e1', padding: '9px 16px', fontSize: 13 }}
          >
            取消
          </button>
          <button
            className="zzz-btn"
            disabled={phrases.length === 0}
            onClick={() => {
              sound.unlock();
              sound.playUiClick();
              onSaveText(text);
              onLaunchCustom(bossId, phrases);
            }}
            style={{
              background: phrases.length > 0 ? '#D8FF00' : '#334155',
              color: '#07080c',
              padding: '9px 22px',
              fontSize: 14.5,
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              opacity: phrases.length > 0 ? 1 : 0.6,
            }}
          >
            <Play size={16} fill="#07080c" />
            <span>装载词库并开斩！</span>
          </button>
        </div>
      </div>
    </div>
  );
}
