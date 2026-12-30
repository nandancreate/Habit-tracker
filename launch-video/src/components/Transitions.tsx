import React from 'react';
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { THEME } from '../theme';

export type WipeDirection = 'left' | 'up';

export interface DirectionalWipeProps {
  /** Direction the wipe sweeps toward ('left' sweeps right-to-left; 'up' sweeps bottom-to-top). */
  direction?: WipeDirection;
  /** Duration of the wipe spring in frames. */
  durationInFrames?: number;
  /** Frame delay before starting the wipe (default: 0). */
  delay?: number;
  /** 'in' reveals children via clip-path; 'out' wipes children away. */
  mode?: 'in' | 'out';
  children: React.ReactNode;
}

/**
 * Sharp, minimal editorial directional wipe using spring() + clipPath + translate.
 * Intentionally avoids opacity crossfades for crisp paper-sheet cuts.
 */
export const DirectionalWipe: React.FC<DirectionalWipeProps> = ({
  direction = 'left',
  durationInFrames = 24,
  delay = 0,
  mode = 'in',
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const progress = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: THEME.springs.snappy,
    durationInFrames,
  });

  const remaining = 1 - progress;

  let clipPath: string;
  let transform: string;

  if (mode === 'in') {
    if (direction === 'left') {
      clipPath = `inset(0 0 0 ${remaining * 100}%)`;
      transform = `translate3d(${remaining * 32}px, 0, 0)`;
    } else {
      clipPath = `inset(${remaining * 100}% 0 0 0)`;
      transform = `translate3d(0, ${remaining * 28}px, 0)`;
    }
  } else {
    if (direction === 'left') {
      clipPath = `inset(0 ${progress * 100}% 0 0)`;
      transform = `translate3d(${-progress * 24}px, 0, 0)`;
    } else {
      clipPath = `inset(0 0 ${progress * 100}% 0)`;
      transform = `translate3d(0, ${-progress * 24}px, 0)`;
    }
  }

  return (
    <AbsoluteFill
      style={{
        clipPath,
        transform,
        willChange: 'clip-path, transform',
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

export interface HardBeatCutProps {
  children: React.ReactNode;
  /** Optional 4-frame micro-scale settle on the beat cut (no opacity fade). */
  punch?: boolean;
}

/**
 * Instantaneous editorial hard cut on the beat.
 * Renders children immediately at frame 0 with zero dissolve or crossfade.
 */
export const HardBeatCut: React.FC<HardBeatCutProps> = ({
  children,
  punch = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (!punch) {
    return <AbsoluteFill>{children}</AbsoluteFill>;
  }

  const settle = spring({
    frame,
    fps,
    config: THEME.springs.stamp,
    durationInFrames: 8,
  });

  const scale = 1 + (1 - settle) * 0.012;

  return (
    <AbsoluteFill
      style={{
        transform: `scale(${scale})`,
        transformOrigin: 'center center',
        willChange: 'transform',
      }}
    >
      {children}
    </AbsoluteFill>
  );
};
