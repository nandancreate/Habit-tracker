import React from 'react';
import { AbsoluteFill, Composition, Series } from 'remotion';
import { Hook } from './scenes/Hook';
import { Reveal } from './scenes/Reveal';
import { HeroMontage } from './scenes/HeroMontage';
import { Outro } from './scenes/Outro';
import { DirectionalWipe, HardBeatCut } from './components/Transitions';
import { Soundtrack } from './audio/Soundtrack';
import storyboard from './storyboard.json';
import { THEME } from './theme';

export const StintLaunchVideo: React.FC = () => {
  const [hookScene, revealScene, montageScene, outroScene] = storyboard.scenes;

  return (
    <AbsoluteFill style={{ backgroundColor: THEME.colors.background }}>
      <Series>
        <Series.Sequence durationInFrames={hookScene.durationInFrames}>
          <HardBeatCut>
            <Hook />
          </HardBeatCut>
        </Series.Sequence>

        <Series.Sequence durationInFrames={revealScene.durationInFrames}>
          <HardBeatCut>
            <Reveal />
          </HardBeatCut>
        </Series.Sequence>

        <Series.Sequence durationInFrames={montageScene.durationInFrames}>
          <DirectionalWipe direction="left" durationInFrames={16}>
            <HeroMontage />
          </DirectionalWipe>
        </Series.Sequence>

        <Series.Sequence durationInFrames={outroScene.durationInFrames}>
          <HardBeatCut>
            <Outro />
          </HardBeatCut>
        </Series.Sequence>
      </Series>
      <Soundtrack />
    </AbsoluteFill>
  );
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="StintLaunch"
      component={StintLaunchVideo}
      durationInFrames={storyboard.durationInFrames}
      fps={storyboard.fps}
      width={storyboard.width}
      height={storyboard.height}
    />
  );
};
