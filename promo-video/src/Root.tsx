import React from 'react';
import { Composition, Folder } from 'remotion';
import { Scene1ColdOpen } from './scenes/Scene1ColdOpen';
import { Scene2TitleDrop } from './scenes/Scene2TitleDrop';
import { Scene3BossRollCall } from './scenes/Scene3BossRollCall';
import { Scene4CombatClimax } from './scenes/Scene4CombatClimax';
import { Scene5WipeoutCta } from './scenes/Scene5WipeoutCta';
import { SlopParryTrailer } from './SlopParryTrailer';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="SlopParryTrailer"
        component={SlopParryTrailer}
        durationInFrames={1125}
        fps={30}
        width={1920}
        height={1080}
      />

      <Folder name="Scenes">
        <Composition
          id="Scene1ColdOpen"
          component={Scene1ColdOpen}
          durationInFrames={210}
          fps={30}
          width={1920}
          height={1080}
        />
        <Composition
          id="Scene2TitleDrop"
          component={Scene2TitleDrop}
          durationInFrames={165}
          fps={30}
          width={1920}
          height={1080}
        />
        <Composition
          id="Scene3BossRollCall"
          component={Scene3BossRollCall}
          durationInFrames={240}
          fps={30}
          width={1920}
          height={1080}
        />
        <Composition
          id="Scene4CombatClimax"
          component={Scene4CombatClimax}
          durationInFrames={255}
          fps={30}
          width={1920}
          height={1080}
        />
        <Composition
          id="Scene5WipeoutCta"
          component={Scene5WipeoutCta}
          durationInFrames={255}
          fps={30}
          width={1920}
          height={1080}
        />
      </Folder>
    </>
  );
};
