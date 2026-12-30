import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { THEME } from '../theme';

const MASK_OVERFLOW: React.CSSProperties = {
  overflow: 'hidden',
};

export const Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Strict top-down stagger: logo (4) -> tagline (16) -> subline (28) -> URL/CTA pills (40)
  const lockupSpring = spring({ frame: frame - 4, fps, config: THEME.springs.smooth });
  const headlineSpring = spring({ frame: frame - 16, fps, config: THEME.springs.smooth });
  const sublineSpring = spring({ frame: frame - 28, fps, config: THEME.springs.smooth });
  const pillsSpring = spring({ frame: frame - 40, fps, config: THEME.springs.smooth });

  // Cursor glide + click on "Open stint" around 0:21.5 (frame 96-104 relative)
  const cursorMove = spring({ frame: frame - 66, fps, config: THEME.springs.smooth });
  const clickDown = spring({ frame: frame - 96, fps, config: THEME.springs.stamp });
  const clickRelease = spring({ frame: frame - 104, fps, config: THEME.springs.stamp });
  const ctaScale = 1 - 0.06 * clickDown + 0.06 * clickRelease;

  const cursorX = interpolate(cursorMove, [0, 1], [120, 0]);
  const cursorY = interpolate(cursorMove, [0, 1], [80, 0]);
  const cursorOpacity = interpolate(frame, [62, 74], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const lockupY = interpolate(lockupSpring, [0, 1], [110, 0]);
  const headlineY = interpolate(headlineSpring, [0, 1], [110, 0]);
  const sublineY = interpolate(sublineSpring, [0, 1], [115, 0]);
  const pillTranslateY = interpolate(pillsSpring, [0, 1], [28, 0]);
  const pillOpacity = interpolate(pillsSpring, [0, 0.25], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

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
          textAlign: 'center',
          gap: 24,
          maxWidth: 1120,
          paddingLeft: 48,
          paddingRight: 48,
        }}
      >
        <div style={MASK_OVERFLOW}>
          <div
            style={{
              transform: `translateY(${lockupY}%)`,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 16,
            }}
          >
            <svg width={52} height={52} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect x="6" y="27.5" width="15" height="6" rx="3" fill={THEME.colors.ink} opacity={0.45} />
              <rect x="12.5" y="17" width="15" height="6" rx="3" fill={THEME.colors.ink} />
              <rect x="19" y="6.5" width="15" height="6" rx="3" fill={THEME.colors.accent} />
            </svg>
            <span
              style={{
                fontFamily: THEME.fonts.sans,
                fontSize: 54,
                fontWeight: 700,
                letterSpacing: '-0.04em',
                color: THEME.colors.ink,
                lineHeight: 1,
              }}
            >
              stint
            </span>
          </div>
        </div>

        <div style={MASK_OVERFLOW}>
          <div
            style={{
              transform: `translateY(${headlineY}%)`,
              fontFamily: THEME.fonts.serif,
              fontStyle: 'italic',
              fontSize: 70,
              fontWeight: 500,
              lineHeight: 1.12,
              letterSpacing: '-0.02em',
              color: THEME.colors.ink,
            }}
          >
            Small stints, lasting change.
          </div>
        </div>

        <div style={MASK_OVERFLOW}>
          <div
            style={{
              transform: `translateY(${sublineY}%)`,
              fontFamily: THEME.fonts.mono,
              fontSize: 20,
              fontWeight: 500,
              letterSpacing: '0.08em',
              color: THEME.colors.inkMuted,
            }}
          >
            100% local-first · Zero login · Self-hosted
          </div>
        </div>

        <div
          style={{
            marginTop: 14,
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            opacity: pillOpacity,
            transform: `translateY(${pillTranslateY}px)`,
            position: 'relative',
          }}
        >
          <div
            style={{
              backgroundColor: THEME.colors.surface,
              border: `1.5px solid ${THEME.colors.borderStrong}`,
              borderRadius: 999,
              padding: '16px 28px',
              fontFamily: THEME.fonts.mono,
              fontSize: 20,
              fontWeight: 500,
              color: THEME.colors.inkSecondary,
            }}
          >
            stint-habit-tracker.pages.dev
          </div>

          <div
            style={{
              position: 'relative',
              backgroundColor: THEME.colors.accent,
              borderRadius: 999,
              padding: '16px 34px',
              fontFamily: THEME.fonts.sans,
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: '-0.01em',
              color: THEME.colors.surface,
              transform: `scale(${ctaScale})`,
              boxShadow:
                clickDown > 0.3 && clickRelease < 0.8
                  ? '0 4px 14px rgba(184, 91, 63, 0.35)'
                  : '0 10px 26px rgba(184, 91, 63, 0.22)',
            }}
          >
            Open stint

            <svg
              width={26}
              height={26}
              viewBox="0 0 24 24"
              fill="none"
              style={{
                position: 'absolute',
                right: 12,
                bottom: -14,
                opacity: cursorOpacity,
                transform: `translate(${cursorX}px, ${cursorY}px) scale(${ctaScale})`,
                filter: 'drop-shadow(0 2px 4px rgba(31,29,26,0.22))',
              }}
            >
              <path
                d="M5 3L19 11L12 13L9 20L5 3Z"
                fill={THEME.colors.ink}
                stroke={THEME.colors.surface}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
