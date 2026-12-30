import React from 'react';
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { THEME } from '../theme';

export interface CameraConfig {
  fromScale?: number;
  toScale?: number;
  fromX?: number;
  toX?: number;
  fromY?: number;
  toY?: number;
}

export interface DeviceFrameProps {
  asset: string;
  camera?: CameraConfig;
  url?: string;
  durationInFrames?: number;
  enterDelay?: number;
  style?: React.CSSProperties;
}

export const DeviceFrame: React.FC<DeviceFrameProps> = ({
  asset,
  camera,
  url = 'stint-habit-tracker.pages.dev',
  durationInFrames = 255,
  enterDelay = 0,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const localFrame = Math.max(0, frame - enterDelay);

  const enterProgress = spring({
    frame: localFrame,
    fps,
    config: THEME.springs.smooth,
  });

  const frameTranslateY = interpolate(enterProgress, [0, 1], [22, 0]);
  const frameOpacity = interpolate(enterProgress, [0, 0.6], [0, 1], {
    extrapolateRight: 'clamp',
  });

  const cameraProgress = spring({
    frame: localFrame,
    fps,
    config: THEME.springs.camera,
    durationInFrames: Math.max(60, durationInFrames - enterDelay),
  });

  const fromScale = camera?.fromScale ?? 1.0;
  const toScale = camera?.toScale ?? 1.18;
  const fromX = camera?.fromX ?? 0;
  const toX = camera?.toX ?? 0;
  const fromY = camera?.fromY ?? 12;
  const toY = camera?.toY ?? -24;

  const scale = interpolate(cameraProgress, [0, 1], [fromScale, toScale]);
  const translateX = interpolate(cameraProgress, [0, 1], [fromX, toX]);
  const translateY = interpolate(cameraProgress, [0, 1], [fromY, toY]);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        borderRadius: 16,
        backgroundColor: THEME.colors.surface,
        border: `1px solid ${THEME.colors.border}`,
        boxShadow:
          '0 28px 64px rgba(31, 29, 26, 0.09), 0 6px 20px rgba(31, 29, 26, 0.04)',
        overflow: 'hidden',
        opacity: frameOpacity,
        transform: `translate3d(0, ${frameTranslateY}px, 0)`,
        ...style,
      }}
    >
      {/* Minimal warm-paper browser chrome */}
      <div
        style={{
          height: 44,
          padding: '0 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: THEME.colors.surfaceMuted,
          borderBottom: `1px solid ${THEME.colors.border}`,
          flexShrink: 0,
        }}
      >
        {/* Traffic dots in muted ink, ochre, sage */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: 72 }}>
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: '50%',
              backgroundColor: THEME.colors.inkSubtle,
              display: 'block',
            }}
          />
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: '50%',
              backgroundColor: THEME.colors.ochre,
              opacity: 0.78,
              display: 'block',
            }}
          />
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: '50%',
              backgroundColor: THEME.colors.sage,
              opacity: 0.82,
              display: 'block',
            }}
          />
        </div>

        {/* URL bar */}
        <div
          style={{
            height: 26,
            padding: '0 16px',
            borderRadius: 6,
            backgroundColor: THEME.colors.surface,
            border: `1px solid ${THEME.colors.border}`,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            minWidth: 280,
            justifyContent: 'center',
          }}
        >
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              backgroundColor: THEME.colors.sage,
              display: 'block',
            }}
          />
          <span
            style={{
              fontFamily: THEME.fonts.mono,
              fontSize: 12,
              fontWeight: 500,
              letterSpacing: '0.01em',
              color: THEME.colors.inkMuted,
            }}
          >
            {url}
          </span>
        </div>

        {/* Right spacer for optical centering */}
        <div style={{ width: 72 }} />
      </div>

      {/* Viewport with spring-driven camera zoom & pan */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: '16 / 10',
          overflow: 'hidden',
          backgroundColor: THEME.colors.background,
        }}
      >
        <Img
          src={staticFile(asset)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
            transformOrigin: 'center center',
            transform: `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale})`,
            willChange: 'transform',
          }}
        />
      </div>
    </div>
  );
};
