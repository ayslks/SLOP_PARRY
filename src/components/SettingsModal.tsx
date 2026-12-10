import { Activity, Eye, Keyboard, RotateCcw, Sliders, Volume2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { sound } from '../game/audio';
import { DEFAULT_KEYBINDS, DEFAULT_SETTINGS, formatKeyCode } from '../game/storage';
import type { GameSettings, KeyBindings } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}

type SettingsTab = 'audio' | 'controls' | 'calibration' | 'accessibility';

const KEYBIND_LABELS: { key: keyof KeyBindings; label: string; desc: string }[] = [
  { key: 'parry', label: '弹反 (主按键)', desc: '黄光弹反 / 剧情推进 / 处决连斩' },
  { key: 'parryAlt', label: '弹反 (备用键)', desc: '双键连弹手感更佳' },
  { key: 'dodge', label: '闪避 (主按键)', desc: '红光极限闪避' },
  { key: 'dodgeAlt', label: '闪避 (备用键)', desc: '小指或右手顺手位' },
  { key: 'slash', label: '主动快斩', desc: 'Boss 收招破绽期打全额伤害' },
  { key: 'execute', label: '失衡处决 / 喧响大招', desc: '失衡 100% 或喧响 3000 时发动' },
  { key: 'stanceClose', label: '近身压制站位', desc: '+30% 弹反伤害与失衡压制' },
  { key: 'stanceFar', label: '游离后撤站位', desc: '更安全且架势回复翻倍' },
  { key: 'pause', label: '暂停菜单', desc: '随时暂停或调整设置' },
];

export function SettingsModal({ settings, onChange, onClose }: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>('audio');
  const [rebindingKey, setRebindingKey] = useState<keyof KeyBindings | null>(null);

  // Latency Calibration Wizard State (120 BPM = 500ms interval)
  const [calRunning, setCalRunning] = useState(false);
  const [calPulse, setCalPulse] = useState(false);
  const [calSamples, setCalSamples] = useState<number[]>([]);
  const lastBeatPerfRef = useRef<number>(0);
  const beatCountRef = useRef<number>(0);

  // Key Rebinding Listener
  useEffect(() => {
    if (!rebindingKey) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape' && rebindingKey !== 'pause') {
        setRebindingKey(null);
        return;
      }
      sound.playUiClick();
      onChange({
        keybinds: {
          ...settings.keybinds,
          [rebindingKey]: e.code,
        },
      });
      setRebindingKey(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [rebindingKey, settings.keybinds, onChange]);

  // Calibration Metronome Loop
  useEffect(() => {
    if (!calRunning) return;
    const INTERVAL_MS = 500; // 120 BPM
    beatCountRef.current = 0;

    const triggerBeat = () => {
      const now = performance.now();
      lastBeatPerfRef.current = now;
      const isAccent = beatCountRef.current % 4 === 0;
      beatCountRef.current++;
      sound.playCalibrationBeat(isAccent);
      setCalPulse(true);
      window.setTimeout(() => setCalPulse(false), 110);
    };

    triggerBeat();
    const timer = window.setInterval(triggerBeat, INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [calRunning]);

  const recordCalibrationTap = (eventTs?: number) => {
    if (!calRunning || lastBeatPerfRef.current <= 0) return;
    const now = eventTs && eventTs > 0 ? eventTs : performance.now();
    const INTERVAL_MS = 500;
    let delta = now - lastBeatPerfRef.current;
    // Wrap to signed [-250, +250]ms around nearest beat
    while (delta > INTERVAL_MS / 2) delta -= INTERVAL_MS;
    while (delta < -INTERVAL_MS / 2) delta += INTERVAL_MS;
    const clamped = Math.round(Math.max(-150, Math.min(150, delta)));

    setCalSamples((prev) => {
      const next = [...prev, clamped].slice(-8);
      if (next.length >= 4) {
        const avg = Math.round(next.reduce((a, b) => a + b, 0) / next.length);
        onChange({ inputOffsetMs: avg });
      }
      return next;
    });
  };

  useEffect(() => {
    if (!calRunning) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'KeyJ') {
        e.preventDefault();
        recordCalibrationTap(e.timeStamp);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calRunning]);

  const avgCal =
    calSamples.length > 0
      ? Math.round(calSamples.reduce((a, b) => a + b, 0) / calSamples.length)
      : settings.inputOffsetMs;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="游戏设置与校准"
      onMouseDown={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 70,
        background: 'rgba(7, 8, 12, 0.85)',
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
          width: 'min(740px, 100%)',
          maxHeight: '90vh',
          background: '#11141e',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div className="zzz-hazard-lime" style={{ height: 6, width: '100%' }} />

        {/* Header */}
        <div
          style={{
            padding: '14px 20px',
            background: '#161a26',
            borderBottom: '2px solid #262c3f',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Sliders size={20} color="#D8FF00" />
            <div>
              <div style={{ fontSize: 18, fontWeight: 900, color: '#FFFFFF' }}>系统设置与延迟校准</div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>SETTINGS // AUDIO · CONTROLS · CALIBRATION · ACCESSIBILITY</div>
            </div>
          </div>
          <button
            className="zzz-btn"
            aria-label="关闭设置"
            onClick={() => {
              setCalRunning(false);
              sound.playUiClick();
              onClose();
            }}
            style={{ background: '#1e2230', color: '#fff', padding: '6px 10px', display: 'flex', alignItems: 'center' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Tab Bar */}
        <div
          style={{
            display: 'flex',
            gap: 6,
            padding: '10px 20px',
            background: '#0d0f16',
            borderBottom: '2px solid #222636',
            flexWrap: 'wrap',
          }}
        >
          {(
            [
              { id: 'audio', label: '音频与音量', icon: Volume2 },
              { id: 'calibration', label: '延迟校准向导', icon: Activity },
              { id: 'controls', label: '按键重绑', icon: Keyboard },
              { id: 'accessibility', label: '无障碍与光敏保护', icon: Eye },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  sound.playUiClick();
                  setCalRunning(false);
                  setTab(item.id);
                }}
                style={{
                  border: `2px solid ${active ? '#D8FF00' : '#2a3044'}`,
                  background: active ? '#D8FF00' : '#151824',
                  color: active ? '#07080c' : '#cbd5e1',
                  padding: '7px 13px',
                  fontSize: 12.5,
                  fontWeight: 900,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Icon size={14} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div style={{ padding: '18px 22px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {tab === 'audio' && (
            <>
              <ToggleRow
                label="全局静音"
                desc="快速关闭全部背景音乐与战斗音效（自动保存）"
                checked={settings.muted}
                onToggle={() => onChange({ muted: !settings.muted })}
              />
              <SliderRow
                label="主音量 (Master)"
                value={Math.round(settings.masterVolume * 100)}
                unit="%"
                min={0}
                max={100}
                onChange={(v) => onChange({ masterVolume: v / 100 })}
              />
              <SliderRow
                label="动态配乐音量 (BGM)"
                value={Math.round(settings.bgmVolume * 100)}
                unit="%"
                min={0}
                max={100}
                onChange={(v) => onChange({ bgmVolume: v / 100 })}
              />
              <SliderRow
                label="弹反与战斗音效 (SFX)"
                value={Math.round(settings.sfxVolume * 100)}
                unit="%"
                min={0}
                max={100}
                onChange={(v) => onChange({ sfxVolume: v / 100 })}
              />
              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                <button
                  className="zzz-btn"
                  onClick={() => sound.playPerfectParry(2, true)}
                  style={{ background: '#00F0FF', color: '#07080c', padding: '8px 14px', fontSize: 12.5 }}
                >
                  试听：踩拍完美弹反和声 ♪
                </button>
                <button
                  className="zzz-btn"
                  onClick={() => sound.playExtremeEvasion()}
                  style={{ background: '#1e2230', color: '#fff', padding: '8px 14px', fontSize: 12.5 }}
                >
                  试听：极限闪避音效
                </button>
              </div>
            </>
          )}

          {tab === 'calibration' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                style={{
                  background: '#0c0e14',
                  border: '2px solid #262d42',
                  padding: '14px 16px',
                  fontSize: 13,
                  lineHeight: 1.55,
                  color: '#cbd5e1',
                }}
              >
                蓝牙耳机、电视屏幕或不同浏览器会引入 20–120ms 的音画延迟。点击下方开始节拍器，跟着
                <strong style={{ color: '#D8FF00' }}> 120 BPM 滴答声与亮灯 </strong>
                连续按 <kbd style={kbdMini}>SPACE</kbd> 或点击校准按钮 6 次，系统会自动计算您的最佳输入补偿！
              </div>

              {/* Live Metronome Visualizer */}
              <div
                style={{
                  background: '#161a26',
                  border: `2.5px solid ${calPulse ? '#D8FF00' : '#2a3044'}`,
                  padding: '18px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 12,
                  transition: 'border-color 0.08s',
                }}
              >
                <div
                  style={{
                    width: 68,
                    height: 68,
                    borderRadius: '50%',
                    background: calPulse ? '#D8FF00' : '#1e2230',
                    border: '3px solid #07080c',
                    boxShadow: calPulse ? '0 0 32px rgba(216,255,0,0.75)' : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 22,
                    fontWeight: 900,
                    color: calPulse ? '#07080c' : '#64748b',
                    transform: calPulse ? 'scale(1.14)' : 'scale(1)',
                    transition: 'transform 0.07s',
                  }}
                >
                  ♪
                </div>

                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    className="zzz-btn"
                    onClick={() => {
                      sound.unlock();
                      setCalSamples([]);
                      setCalRunning((r) => !r);
                    }}
                    style={{
                      background: calRunning ? '#FF2A4B' : '#D8FF00',
                      color: calRunning ? '#fff' : '#07080c',
                      padding: '9px 18px',
                      fontSize: 13.5,
                    }}
                  >
                    {calRunning ? '停止节拍器' : '启动校准节拍器 (120 BPM)'}
                  </button>

                  {calRunning && (
                    <button
                      className="zzz-btn"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        recordCalibrationTap(e.timeStamp);
                      }}
                      style={{
                        background: '#00F0FF',
                        color: '#07080c',
                        padding: '9px 22px',
                        fontSize: 13.5,
                      }}
                    >
                      踩拍点击 / 按 SPACE ({calSamples.length}/8)
                    </button>
                  )}
                </div>

                {calSamples.length > 0 && (
                  <div style={{ fontSize: 12, fontFamily: 'monospace', color: '#94a3b8' }}>
                    最近采样: {calSamples.map((s) => `${s >= 0 ? '+' : ''}${s}ms`).join(' / ')} → 建议补偿{' '}
                    <strong style={{ color: '#D8FF00' }}>{avgCal >= 0 ? `+${avgCal}` : avgCal}ms</strong>
                  </div>
                )}
              </div>

              <SliderRow
                label="手动微调输入延迟补偿"
                value={settings.inputOffsetMs}
                unit="ms"
                min={-150}
                max={150}
                onChange={(v) => onChange({ inputOffsetMs: v })}
              />
            </div>
          )}

          {tab === 'controls' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <span style={{ fontSize: 12, color: '#94a3b8' }}>
                  点击任意按键后按下新键即可重绑（鼠标左/右键与触屏左右半屏始终可用）
                </span>
                <button
                  className="zzz-btn"
                  onClick={() => {
                    sound.playUiClick();
                    onChange({ keybinds: { ...DEFAULT_KEYBINDS } });
                  }}
                  style={{
                    background: '#1e2230',
                    color: '#cbd5e1',
                    padding: '5px 10px',
                    fontSize: 11.5,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <RotateCcw size={12} />
                  <span>恢复默认键位</span>
                </button>
              </div>
              {KEYBIND_LABELS.map((item) => {
                const isListening = rebindingKey === item.key;
                return (
                  <div
                    key={item.key}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: '#161a26',
                      border: `1.5px solid ${isListening ? '#D8FF00' : '#262d42'}`,
                      padding: '8px 12px',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 900, color: '#f8fafc' }}>{item.label}</div>
                      <div style={{ fontSize: 11, color: '#94a3b8' }}>{item.desc}</div>
                    </div>
                    <button
                      className="zzz-btn"
                      onClick={() => setRebindingKey(item.key)}
                      style={{
                        minWidth: 110,
                        padding: '6px 12px',
                        fontSize: 12.5,
                        background: isListening ? '#D8FF00' : '#0c0e14',
                        color: isListening ? '#07080c' : '#00F0FF',
                      }}
                    >
                      {isListening ? '请按键...' : formatKeyCode(settings.keybinds[item.key])}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'accessibility' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <ToggleRow
                label="🛡 光敏保护 · 减弱强闪烁 (Photosensitivity Safe)"
                desc="关闭全屏黑白高对比冲击帧与强烈星闪，改用柔和边框与电火花反馈"
                checked={settings.reducedFlash}
                onToggle={() => onChange({ reducedFlash: !settings.reducedFlash })}
              />
              <ToggleRow
                label="减弱镜头剧烈晃动与倾斜 (Reduced Motion)"
                desc="将震屏、变焦冲击与宽银幕倾角幅度降低 75%，缓解晕动不适"
                checked={settings.reducedMotion}
                onToggle={() => onChange({ reducedMotion: !settings.reducedMotion })}
              />
              <SliderRow
                label="攻击文字字号缩放 (Text Scale)"
                value={Math.round(settings.textScale * 100)}
                unit="%"
                min={85}
                max={135}
                onChange={(v) => onChange({ textScale: v / 100 })}
              />
              <SliderRow
                label="无障碍判定窗口辅助 (Window Assist)"
                value={settings.windowAssistMs}
                unit="ms"
                min={0}
                max={80}
                onChange={(v) => onChange({ windowAssistMs: v })}
              />
              <ToggleRow
                label="👁 硬核盲读模式（隐藏文字 · 纯读 Boss 动作）"
                desc="隐藏飞行文字框，仅保留 Boss 蓄力体态、武器反光与能量弧——检验真正的 3A 读招手感！"
                checked={settings.blindReadMode}
                onToggle={() => onChange({ blindReadMode: !settings.blindReadMode })}
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '12px 20px',
            background: '#0d0f16',
            borderTop: '2px solid #222636',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <button
            className="zzz-btn"
            onClick={() => {
              sound.playUiClick();
              onChange({ ...DEFAULT_SETTINGS });
            }}
            style={{ background: '#1a1e2b', color: '#94a3b8', padding: '8px 14px', fontSize: 12 }}
          >
            重置全部设置
          </button>
          <button
            className="zzz-btn"
            onClick={() => {
              setCalRunning(false);
              sound.playUiClick();
              onClose();
            }}
            style={{ background: '#D8FF00', color: '#07080c', padding: '9px 22px', fontSize: 14 }}
          >
            保存并返回
          </button>
        </div>
      </div>
    </div>
  );
}

function SliderRow({
  label,
  value,
  unit,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <div
      style={{
        background: '#161a26',
        border: '1.5px solid #262d42',
        padding: '10px 14px',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
        <span style={{ fontWeight: 900, color: '#f8fafc' }}>{label}</span>
        <span style={{ fontWeight: 900, fontFamily: 'monospace', color: '#D8FF00' }}>
          {value > 0 && min < 0 ? `+${value}` : value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ width: '100%', accentColor: '#D8FF00', cursor: 'pointer' }}
      />
    </div>
  );
}

function ToggleRow({
  label,
  desc,
  checked,
  onToggle,
}: {
  label: string;
  desc: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      style={{
        background: '#161a26',
        border: `1.5px solid ${checked ? '#D8FF00' : '#262d42'}`,
        padding: '10px 14px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 14,
      }}
    >
      <div>
        <div style={{ fontSize: 13.5, fontWeight: 900, color: '#f8fafc' }}>{label}</div>
        <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 2 }}>{desc}</div>
      </div>
      <button
        className="zzz-btn"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => {
          sound.playUiClick();
          onToggle();
        }}
        style={{
          minWidth: 68,
          padding: '6px 12px',
          fontSize: 12,
          background: checked ? '#D8FF00' : '#0c0e14',
          color: checked ? '#07080c' : '#94a3b8',
        }}
      >
        {checked ? '已开启' : '关闭'}
      </button>
    </div>
  );
}

const kbdMini: React.CSSProperties = {
  background: '#1c202e',
  border: '1px solid #475569',
  padding: '1px 5px',
  borderRadius: 3,
  fontFamily: 'monospace',
  color: '#fff',
};
