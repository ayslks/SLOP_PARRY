import { useState } from 'react';
import { BattleArena } from './components/BattleArena';
import { ResultModal } from './components/ResultModal';
import { TitleHub } from './components/TitleHub';
import { sound } from './game/audio';
import { BOSS_ORDER } from './game/bosses';
import { loadProgress, saveBattleProgress } from './game/storage';
import type { BattleResult, BossId, Difficulty, SaveProgress } from './game/types';

type ScreenMode = 'hub' | 'battle';

export function App() {
  const [screen, setScreen] = useState<ScreenMode>('hub');
  const [selectedBoss, setSelectedBoss] = useState<BossId>('dafeiyu');
  const [difficulty, setDifficulty] = useState<Difficulty>('standard');
  const [progress, setProgress] = useState<SaveProgress>(() => loadProgress());
  const [muted, setMuted] = useState(false);

  // Active Battle Session State
  const [activeBoss, setActiveBoss] = useState<BossId>('dafeiyu');
  const [isBossRush, setIsBossRush] = useState(false);
  const [rushIndex, setRushIndex] = useState(0);
  const [carryHp, setCarryHp] = useState<number | undefined>(undefined);
  const [battleSeed, setBattleSeed] = useState(1);
  const [result, setResult] = useState<BattleResult | null>(null);

  const handleToggleMute = () => {
    const nextMuted = sound.toggleMute();
    setMuted(nextMuted);
  };

  const startSingleBoss = (id: BossId) => {
    setSelectedBoss(id);
    setActiveBoss(id);
    setIsBossRush(false);
    setRushIndex(0);
    setCarryHp(undefined);
    setResult(null);
    setBattleSeed((s) => s + 1);
    setScreen('battle');
  };

  const startBossRush = () => {
    const first = BOSS_ORDER[0];
    setSelectedBoss(first);
    setActiveBoss(first);
    setIsBossRush(true);
    setRushIndex(0);
    setCarryHp(undefined);
    setResult(null);
    setBattleSeed((s) => s + 1);
    setScreen('battle');
  };

  const handleBattleEnd = (res: BattleResult, remainingHp: number) => {
    const rushCleared = res.isBossRush && res.victory && rushIndex === BOSS_ORDER.length - 1;
    const updated = saveBattleProgress({
      bossId: res.bossId,
      victory: res.victory,
      rank: res.rank,
      clearTimeSec: res.clearTimeSec,
      slopCrushed: res.slopCrushed,
      bossRushCleared: rushCleared,
    });
    setProgress(updated);
    if (res.isBossRush && res.victory) {
      setCarryHp(remainingHp);
    }
    setResult(res);
  };

  const handleRetry = () => {
    setResult(null);
    if (isBossRush && result && !result.victory) {
      // Restart Boss Rush cleanly or retry current boss
      setCarryHp(undefined);
    }
    setBattleSeed((s) => s + 1);
  };

  const handleNextBoss = (nextId: BossId) => {
    setResult(null);
    setSelectedBoss(nextId);
    setActiveBoss(nextId);
    if (isBossRush) {
      setRushIndex((i) => i + 1);
    } else {
      setCarryHp(undefined);
    }
    setBattleSeed((s) => s + 1);
  };

  const handleBackToHub = () => {
    sound.stopBgm();
    sound.playUiClick();
    setResult(null);
    setScreen('hub');
  };

  return (
    <>
      {screen === 'hub' ? (
        <TitleHub
          selectedBoss={selectedBoss}
          onSelectBoss={setSelectedBoss}
          difficulty={difficulty}
          onChangeDifficulty={setDifficulty}
          progress={progress}
          muted={muted}
          onToggleMute={handleToggleMute}
          onStartSingle={startSingleBoss}
          onStartBossRush={startBossRush}
        />
      ) : (
        <BattleArena
          key={`${activeBoss}-${difficulty}-${isBossRush}-${rushIndex}-${battleSeed}`}
          bossId={activeBoss}
          difficulty={difficulty}
          isBossRush={isBossRush}
          rushIndex={rushIndex}
          carryHp={carryHp}
          battleSeed={battleSeed}
          onBattleEnd={handleBattleEnd}
          onQuit={handleBackToHub}
          onMuteSync={setMuted}
        />
      )}

      {result && (
        <ResultModal
          result={result}
          onRetry={handleRetry}
          onNextBoss={handleNextBoss}
          onBackToHub={handleBackToHub}
        />
      )}
    </>
  );
}

export default App;
