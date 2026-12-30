import React from 'react';
import { Audio, Sequence, interpolate, staticFile } from 'remotion';
import storyboard from '../storyboard.json';

export const HAS_AUDIO_FILES = true;

export interface AudioCue {
  id: string;
  type: 'music' | 'sfx';
  file: string;
  startFrame: number;
  endFrame?: number;
  volume: number;
}

const AUDIO_CUES: readonly AudioCue[] = storyboard.audioCues as AudioCue[];

export const Soundtrack: React.FC = () => {
  if (!HAS_AUDIO_FILES) {
    return null;
  }

  return (
    <>
      {AUDIO_CUES.map((cue) => {
        const durationInFrames =
          cue.endFrame !== undefined ? cue.endFrame - cue.startFrame : undefined;

        const volumeProp =
          cue.type === 'music' && durationInFrames
            ? (f: number) =>
                interpolate(
                  f,
                  [0, 20, Math.max(21, durationInFrames - 30), durationInFrames],
                  [0, cue.volume, cue.volume, 0],
                  { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
                )
            : cue.volume;

        return (
          <Sequence
            key={cue.id}
            name={`audio:${cue.id}`}
            from={cue.startFrame}
            durationInFrames={durationInFrames}
          >
            <Audio src={staticFile(cue.file)} volume={volumeProp} />
          </Sequence>
        );
      })}
    </>
  );
};
