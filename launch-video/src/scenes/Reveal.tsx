import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { THEME } from '../theme';

const MASK_OVERFLOW: React.CSSProperties = {
  overflow: 'hidden',
};

export const Reveal: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const metaSpring = spring({ frame: frame - 4, fps, config: THEME.springs.snappy });
  const bar1Spring = spring({ frame: frame - 8, fps, config: THEME.springs.stamp });
  const bar2Spring = spring({ frame: frame - 14, fps, config: THEME.springs.stamp });
  const bar3Spring = spring({ frame: frame - 20, fps, config: THEME.springs.stamp });
  const wordmarkSpring = spring({ frame: frame - 26, fps, config: THEME.springs.snappy });
  const taglineSpring = spring({ frame: frame - 38, fps, config: THEME.springs.smooth });

  const metaY = interpolate(metaSpring, [0, 1], [120, 0]);
  const bar1Y = interpolate(bar1Spring, [0, 1], [10, 0]);
  const bar2Y = interpolate(bar2Spring, [0, 1], [10, 0]);
  const bar3Y = interpolate(bar3Spring, [0, 1], [10, 0]);
  const bar1Op = interpolate(frame, [8, 16], [0, 0.45], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const bar2Op = interpolate(frame, [14, 22], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const bar3Op = interpolate(frame, [20, 28], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const wordmarkY = interpolate(wordmarkSpring, [0, 1], [110, 0]);
  const taglineY = interpolate(taglineSpring, [0, 1], [115, 0]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: THEME.colors.background,
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 28,
        }}
      >
        <div style={MASK_OVERFLOW}>
          <div
            style={{
              transform: `translateY(${metaY}%)`,
              fontFamily: THEME.fonts.mono,
              fontSize: 17,
              fontWeight: 500,
              letterSpacing: '0.2em',
              textTransform: 'uppercase',
              color: THEME.colors.inkMuted,
            }}
          >
            LOCAL-FIRST DAILY RITUALS
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
          <svg
            width={112}
            height={112}
            viewBox="0 0 40 40"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect
              x="6"
              y="27.5"
              width="15"
              height="6"
              rx="3"
              fill={THEME.colors.ink}
              opacity={bar1Op}
              style={{ transform: `translateY(${bar1Y}px)` }}
            />
            <rect
              x="12.5"
              y="17"
              width="15"
              height="6"
              rx="3"
              fill={THEME.colors.ink}
              opacity={bar2Op}
              style={{ transform: `translateY(${bar2Y}px)` }}
            />
            <rect
              x="19"
              y="6.5"
              width="15"
              height="6"
              rx="3"
              fill={THEME.colors.accent}
              opacity={bar3Op}
              style={{ transform: `translateY(${bar3Y}px)` }}
            />
          </svg>

          <div style={MASK_OVERFLOW}>
            <div
              style={{
                transform: `translateY(${wordmarkY}%)`,
                fontFamily: THEME.fonts.sans,
                fontSize: 124,
                fontWeight: 700,
                lineHeight: 0.96,
                letterSpacing: '-0.04em',
                color: THEME.colors.ink,
                paddingBottom: 8,
              }}
            >
              stint
            </div>
          </div>
        </div>

        <div style={MASK_OVERFLOW}>
          <div
            style={{
              transform: `translateY(${taglineY}%)`,
              fontFamily: THEME.fonts.serif,
              fontStyle: 'italic',
              fontSize: 44,
              fontWeight: 400,
              lineHeight: 1.25,
              color: THEME.colors.inkSecondary,
            }}
          >
            Small stints, lasting change.
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
