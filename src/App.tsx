import { useEffect, useState } from 'react';
import { AchievementsModal } from './components/AchievementsModal';
import { BattleArena } from './components/BattleArena';
import { CustomSlopModal } from './components/CustomSlopModal';
import { ResultModal } from './components/ResultModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleHub } from './components/TitleHub';
import { sound } from './game/audio';
import { ALL_BOSS_ORDER, BOSS_ORDER } from './game/bosses';
import {
  loadProgress,
  saveBattleProgress,
  saveCustomSlopText,
  saveSettings,
} from './game/storage';
import type { BattleMode, BattleResult, BossId, GameSettings, SaveProgress } from './game/types';

type ScreenMode = 'hub' | 'battle';

export function App() {
  const [screen, setScreen] = useState<ScreenMode>('hub');
  const [selectedBoss, setSelectedBoss] = useState<BossId>('dafeiyu');
  const [progress, setProgress] = useState<SaveProgress>(() => loadProgress());

  // Hub Modals
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [customSlopOpen, setCustomSlopOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);

  // Active Battle Session State
  const [activeBoss, setActiveBoss] = useState<BossId>('dafeiyu');
  const [battleMode, setBattleMode] = useState<BattleMode>('single');
  const [isBossRush, setIsBossRush] = useState(false);
  const [rushIndex, setRushIndex] = useState(0);
  const [carryHp, setCarryHp] = useState<number | undefined>(undefined);
  const [battleSeed, setBattleSeed] = useState(1);
  const [customPhrases, setCustomPhrases] = useState<string[]>([]);
  const [result, setResult] = useState<BattleResult | null>(null);

  // Sync saved audio settings on first boot
  useEffect(() => {
    sound.applySettings(progress.settings);
  }, [progress.settings]);

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    const updated = saveSettings(patch);
    sound.applySettings(updated.settings);
    setProgress(updated);
  };

  const launchBattle = (opts: {
    bossId: BossId;
    mode: BattleMode;
    isBossRush: boolean;
    customPhrases?: string[];
  }) => {
    setSelectedBoss(opts.bossId);
    setActiveBoss(opts.bossId);
    setBattleMode(opts.mode);
    setIsBossRush(opts.isBossRush);
    setRushIndex(0);
    setCarryHp(undefined);
    setCustomPhrases(opts.customPhrases ?? []);
    setResult(null);
    setBattleSeed((s) => s + 1);
    setScreen('battle');
  };

  const startSingleBoss = (id: BossId) => {
    launchBattle({ bossId: id, mode: 'single', isBossRush: false });
  };

  const startBossRush = () => {
    launchBattle({ bossId: BOSS_ORDER[0]!, mode: 'boss_rush', isBossRush: true });
  };

  const startCampaign = () => {
    launchBattle({ bossId: ALL_BOSS_ORDER[0]!, mode: 'campaign', isBossRush: true });
  };

  const startTutorial = () => {
    launchBattle({ bossId: 'dafeiyu', mode: 'tutorial', isBossRush: false });
  };

  const startCustomSlop = (bossId: BossId, phrases: string[]) => {
    setCustomSlopOpen(false);
    launchBattle({ bossId, mode: 'custom_slop', isBossRush: false, customPhrases: phrases });
  };

  const handleBattleEnd = (res: BattleResult, remainingHp: number) => {
    const rushCleared =
      res.mode === 'boss_rush' && res.victory && rushIndex === BOSS_ORDER.length - 1;
    const campaignCleared =
      res.mode === 'campaign' && res.victory && rushIndex === ALL_BOSS_ORDER.length - 1;

    const { progress: updated, newlyUnlocked } = saveBattleProgress({
      result: res,
      bossRushCleared: rushCleared,
      campaignCleared,
    });
    setProgress(updated);
    if (res.isBossRush && res.victory) {
      setCarryHp(remainingHp);
    }
    setResult({ ...res, newlyUnlockedAchievements: newlyUnlocked });
  };

  const handleRetry = () => {
    setResult(null);
    if (isBossRush && result && !result.victory) {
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
          settings={progress.settings}
          onUpdateSettings={handleUpdateSettings}
          progress={progress}
          onStartSingle={startSingleBoss}
          onStartBossRush={startBossRush}
          onStartCampaign={startCampaign}
          onStartTutorial={startTutorial}
          onOpenCustomSlop={() => setCustomSlopOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenAchievements={() => setAchievementsOpen(true)}
        />
      ) : (
        <BattleArena
          key={`${activeBoss}-${battleMode}-${progress.settings.difficulty}-${isBossRush}-${rushIndex}-${battleSeed}`}
          bossId={activeBoss}
          difficulty={progress.settings.difficulty}
          mode={battleMode}
          isBossRush={isBossRush}
          rushIndex={rushIndex}
          carryHp={carryHp}
          battleSeed={battleSeed}
          settings={progress.settings}
          customPhrases={customPhrases}
          onUpdateSettings={handleUpdateSettings}
          onBattleEnd={handleBattleEnd}
          onQuit={handleBackToHub}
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

      {settingsOpen && screen === 'hub' && (
        <SettingsModal
          settings={progress.settings}
          onChange={handleUpdateSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {customSlopOpen && (
        <CustomSlopModal
          initialText={progress.customSlopText}
          defaultBoss={selectedBoss === 'omnislop' ? 'dafeiyu' : selectedBoss}
          onSaveText={(txt) => setProgress(saveCustomSlopText(txt))}
          onLaunchCustom={startCustomSlop}
          onClose={() => setCustomSlopOpen(false)}
        />
      )}

      {achievementsOpen && (
        <AchievementsModal
          unlocked={progress.achievements}
          onClose={() => setAchievementsOpen(false)}
        />
      )}
    </>
  );
}

export default App;
