import { Audio } from '@remotion/media';
import React from 'react';
import { Sequence, staticFile, Track, useVideoConfig } from 'remotion';
import { Scene1ColdOpen } from './scenes/Scene1ColdOpen';
import { Scene2TitleDrop } from './scenes/Scene2TitleDrop';
import { Scene3BossRollCall } from './scenes/Scene3BossRollCall';
import { Scene4CombatClimax } from './scenes/Scene4CombatClimax';
import { Scene5WipeoutCta } from './scenes/Scene5WipeoutCta';

export const SlopParryTrailer: React.FC = () => {
  const { fps } = useVideoConfig();

  return (
    <>
      <Track name="Trailer Scenes">
        <Sequence name="1. Cold Open Hook" durationInFrames={7 * fps}>
          <Scene1ColdOpen />
        </Sequence>
        <Sequence name="2. Title Drop" from={210} durationInFrames={165}>
          <Scene2TitleDrop />
        </Sequence>
        <Sequence name="3. Four AI Bosses" from={375} durationInFrames={8 * fps}>
          <Scene3BossRollCall />
        </Sequence>
        <Sequence name="4. Combat & Execution" from={615} durationInFrames={255}>
          <Scene4CombatClimax />
        </Sequence>
        <Sequence name="5. WIPEOUT & End Card" from={870} durationInFrames={255}>
          <Scene5WipeoutCta />
        </Sequence>
      </Track>

      <Track name="120 BPM OST & SFX">
        <Audio
          name="Beat-Synced Electro-Funk OST"
          src={staticFile('trailer-ost.wav')}
          durationInFrames={1125}
          volume={0.44}
        />
      </Track>

      {/* Every VO clip has generous trailing padding & zero overlap so EVERY syllable finishes cleanly! */}
      <Track name="Chinese Voiceover">
        <Audio name="VO 01: 这句我认/不代表/极其极佳" src={staticFile('vo/vo_01_hook.wav')} from={4} durationInFrames={112} volume={1.0} />
        <Audio name="VO 02: 来粉碎它们吧" src={staticFile('vo/vo_02_rage.wav')} from={118} durationInFrames={88} volume={1.0} />
        <Audio name="VO 03: 游戏主标题" src={staticFile('vo/vo_03_title.wav')} from={216} durationInFrames={150} volume={1.0} />
        <Audio name="VO 04: 大肥鱼" src={staticFile('vo/vo_04_fish.wav')} from={381} durationInFrames={36} volume={1.0} />
        <Audio name="VO 05: 防御龙" src={staticFile('vo/vo_05_dragon.wav')} from={441} durationInFrames={32} volume={1.0} />
        <Audio name="VO 06: 极其猫" src={staticFile('vo/vo_06_cat.wav')} from={501} durationInFrames={32} volume={1.0} />
        <Audio name="VO 07: 限流克" src={staticFile('vo/vo_07_claude.wav')} from={561} durationInFrames={36} volume={1.0} />
        <Audio name="VO 08: 少扯黑话" src={staticFile('vo/vo_08_parry1.wav')} from={643} durationInFrames={44} volume={1.0} />
        <Audio name="VO 09: 没收破折号" src={staticFile('vo/vo_09_parry2.wav')} from={703} durationInFrames={46} volume={1.0} />
        <Audio name="VO 10: 不接！" src={staticFile('vo/vo_10_dodge.wav')} from={757} durationInFrames={28} volume={1.0} />
        <Audio name="VO 11: 把四百行代码给我写全" src={staticFile('vo/vo_11_exec.wav')} from={795} durationInFrames={70} volume={1.0} />
        <Audio name="VO 12: AI 味彻底清零" src={staticFile('vo/vo_12_wipeout.wav')} from={876} durationInFrames={56} volume={1.0} />
        <Audio name="VO 13: 终幕号召" src={staticFile('vo/vo_13_cta.wav')} from={944} durationInFrames={176} volume={1.0} />
      </Track>
    </>
  );
};
