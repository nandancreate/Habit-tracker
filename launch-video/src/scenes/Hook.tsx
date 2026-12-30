import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { THEME } from '../theme';

const MASK_OVERFLOW: React.CSSProperties = {
  overflow: 'hidden',
};

export const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const eyebrowSpring = spring({
    frame: frame - 6,
    fps,
    config: THEME.springs.snappy,
  });

  const line1Spring = spring({
    frame: frame - 16,
    fps,
    config: THEME.springs.smooth,
  });

  const line2Spring = spring({
    frame: frame - 24,
    fps,
    config: THEME.springs.smooth,
  });

  const ruleSpring = spring({
    frame: frame - 34,
    fps,
    config: THEME.springs.snappy,
  });

  const sublineSpring = spring({
    frame: frame - 42,
    fps,
    config: THEME.springs.smooth,
  });

  const eyebrowY = interpolate(eyebrowSpring, [0, 1], [115, 0]);
  const line1Y = interpolate(line1Spring, [0, 1], [110, 0]);
  const line2Y = interpolate(line2Spring, [0, 1], [110, 0]);
  const ruleScaleX = interpolate(ruleSpring, [0, 1], [0, 1]);
  const sublineY = interpolate(sublineSpring, [0, 1], [115, 0]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: THEME.colors.background,
        justifyContent: 'center',
        paddingLeft: THEME.spacing.pageX * 1.5,
        paddingRight: THEME.spacing.pageX * 1.5,
      }}
    >
      <div
        style={{
          maxWidth: 1380,
          display: 'flex',
          flexDirection: 'column',
          gap: 28,
        }}
      >
        <div style={MASK_OVERFLOW}>
          <div
            style={{
              transform: `translateY(${eyebrowY}%)`,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 12,
              fontFamily: THEME.fonts.mono,
              fontSize: 18,
              fontWeight: 500,
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              color: THEME.colors.accent,
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: 2,
                backgroundColor: THEME.colors.accent,
                display: 'inline-block',
              }}
            />
            NO ACCOUNTS · NO TRACKING
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <div style={MASK_OVERFLOW}>
            <div
              style={{
                transform: `translateY(${line1Y}%)`,
                fontFamily: THEME.fonts.sans,
                fontSize: 88,
                fontWeight: 700,
                lineHeight: 1.06,
                letterSpacing: '-0.035em',
                color: THEME.colors.ink,
              }}
            >
              Habit trackers shouldn&apos;t
            </div>
          </div>

          <div style={MASK_OVERFLOW}>
            <div
              style={{
                transform: `translateY(${line2Y}%)`,
                fontFamily: THEME.fonts.sans,
                fontSize: 88,
                fontWeight: 700,
                lineHeight: 1.06,
                letterSpacing: '-0.035em',
                color: THEME.colors.ink,
              }}
            >
              feel like{' '}
              <span
                style={{
                  fontFamily: THEME.fonts.serif,
                  fontStyle: 'italic',
                  fontWeight: 500,
                  color: THEME.colors.accent,
                }}
              >
                surveillance.
              </span>
            </div>
          </div>
        </div>

        <div
          style={{
            width: 140,
            height: 2,
            backgroundColor: THEME.colors.borderStrong,
            transformOrigin: 'left center',
            transform: `scaleX(${ruleScaleX})`,
          }}
        />

        <div style={MASK_OVERFLOW}>
          <div
            style={{
              transform: `translateY(${sublineY}%)`,
              fontFamily: THEME.fonts.serif,
              fontSize: 36,
              fontWeight: 400,
              lineHeight: 1.35,
              color: THEME.colors.inkSecondary,
            }}
          >
            Just warm paper, honest momentum, and today.
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
