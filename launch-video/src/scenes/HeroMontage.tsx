import React from 'react';
import {
  AbsoluteFill,
  Series,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { DirectionalWipe, HardBeatCut } from '../components/Transitions';
import storyboard from '../storyboard.json';
import { THEME } from '../theme';

const MASK_OVERFLOW: React.CSSProperties = {
  overflow: 'hidden',
};

const MOMENTUM_BARS = [
  { name: '10-min quiet breathwork', pct: 93, color: THEME.colors.sage },
  { name: 'Strength session or 5k run', pct: 88, color: THEME.colors.accent },
  { name: 'Drink water', pct: 86, color: THEME.colors.sage },
  { name: '90-min deep work block', pct: 84, color: '#4A647D' },
  { name: 'Read 20 pages of non-fiction', pct: 79, color: THEME.colors.ochre },
];

// Deterministic 13x7 = 91 cells (0..3)
const HEATMAP_LEVELS: number[] = Array.from({ length: 91 }, (_, idx) => {
  const col = Math.floor(idx / 7);
  const row = idx % 7;
  const hash = (col * 17 + row * 31 + 7) % 10;
  if (hash <= 1) return 0;
  if (hash <= 3) return 1;
  if (hash <= 6) return 2;
  return 3;
});

const HEAT_COLORS = ['#EFECE4', '#CBD9CE', '#7FA18A', '#4D7C5F'];

/* -------------------------------------------------------------------------- */
/* Beat 1: Crisp native React Today's Sheet + live check-off animation        */
/* -------------------------------------------------------------------------- */
const BeatTodaySheet: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const sheetSpring = spring({ frame: frame - 4, fps, config: THEME.springs.smooth });
  const checkSpring = spring({ frame: frame - 100, fps, config: THEME.springs.stamp });

  const sheetY = interpolate(sheetSpring, [0, 1], [24, 0]);
  const isChecked = frame >= 100;
  const stampScale = isChecked ? interpolate(checkSpring, [0, 0.55, 1], [0.8, 1.14, 1]) : 1;
  const momentumPct = Math.round(interpolate(checkSpring, [0, 1], [88, 92]));

  const rows = [
    {
      title: '10-min quiet breathwork',
      cue: 'Right after pouring morning coffee',
      category: 'Mindfulness',
      catColor: THEME.colors.sage,
      catBg: THEME.colors.sageSoft,
      freq: 'Daily',
      pct: '93%',
      done: true,
      bounce: false,
      dots: [true, true, true, true, false, true, true],
    },
    {
      title: '90-min deep work block',
      cue: 'Before opening email or Slack',
      category: 'Deep Work',
      catColor: '#4A647D',
      catBg: '#ECF1F5',
      freq: isChecked ? '5/5 this week' : '4/5 this week',
      pct: isChecked ? '88%' : '84%',
      done: isChecked,
      bounce: !isChecked,
      animateStamp: true,
      dots: [true, true, true, true, false, false, isChecked],
    },
    {
      title: 'Drink water',
      cue: 'Keep glass filled on desk',
      category: 'Mindfulness',
      catColor: THEME.colors.sage,
      catBg: THEME.colors.sageSoft,
      freq: 'Daily',
      counter: '5/8 glasses',
      done: false,
      bounce: false,
    },
  ];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: THEME.colors.background,
        justifyContent: 'center',
        alignItems: 'center',
        padding: '48px 96px',
      }}
    >
      <div
        style={{
          width: 1180,
          transform: `translateY(${sheetY}px)`,
          display: 'flex',
          flexDirection: 'column',
          gap: 28,
        }}
      >
        {/* Clean Today's Sheet Header + Top-Right Status Pill */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: 24,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span
              style={{
                fontFamily: THEME.fonts.mono,
                fontSize: 15,
                fontWeight: 500,
                letterSpacing: '0.16em',
                color: THEME.colors.inkMuted,
              }}
            >
              SUNDAY, DECEMBER 27
            </span>
            <h2
              style={{
                margin: 0,
                fontFamily: THEME.fonts.serif,
                fontSize: 54,
                fontWeight: 500,
                letterSpacing: '-0.02em',
                color: THEME.colors.ink,
                lineHeight: 1.08,
              }}
            >
              Good evening, zoro.
            </h2>
          </div>

          {/* Top-right status pill */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 22,
              backgroundColor: THEME.colors.surface,
              border: `1.5px solid ${THEME.colors.border}`,
              borderRadius: 20,
              padding: '14px 24px',
              boxShadow: '0 6px 20px rgba(31, 29, 26, 0.05)',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontFamily: THEME.fonts.mono, fontSize: 11.5, letterSpacing: '0.1em', color: THEME.colors.inkMuted }}>
                TODAY
              </span>
              <span
                style={{
                  fontFamily: THEME.fonts.mono,
                  fontSize: 22,
                  fontWeight: 600,
                  color: THEME.colors.ink,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {isChecked ? '1/2' : '0/2'}
              </span>
            </div>

            <div style={{ width: 1.5, height: 36, backgroundColor: THEME.colors.border }} />

            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontFamily: THEME.fonts.mono, fontSize: 11.5, letterSpacing: '0.1em', color: THEME.colors.sage }}>
                30D MOMENTUM
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  style={{
                    fontFamily: THEME.fonts.mono,
                    fontSize: 22,
                    fontWeight: 600,
                    color: THEME.colors.sage,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {isChecked ? momentumPct : 88}%
                </span>
                <span style={{ width: 9, height: 9, borderRadius: 99, backgroundColor: THEME.colors.sage }} />
              </div>
            </div>
          </div>
        </div>

        {/* Section Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 4px' }}>
          <span
            style={{
              fontFamily: THEME.fonts.mono,
              fontSize: 13.5,
              fontWeight: 500,
              letterSpacing: '0.14em',
              color: THEME.colors.inkMuted,
            }}
          >
            ☀ MORNING &amp; DAILY RITUALS
          </span>
          <span
            style={{
              fontFamily: THEME.fonts.mono,
              fontSize: 14,
              fontWeight: 500,
              color: isChecked ? THEME.colors.sage : THEME.colors.inkMuted,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {isChecked ? '1/2' : '0/2'}
          </span>
        </div>

        {/* 3 Crisp Habit Rows */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {rows.map((row) => (
            <div
              key={row.title}
              style={{
                backgroundColor: row.done ? '#FBF9F4' : THEME.colors.surface,
                border: `1.5px solid ${row.animateStamp && isChecked ? THEME.colors.sage : THEME.colors.border}`,
                borderRadius: 20,
                padding: '22px 26px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 20,
                boxShadow: '0 4px 16px rgba(31, 29, 26, 0.04)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                {/* Checkbox */}
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    backgroundColor: row.done ? THEME.colors.sage : THEME.colors.background,
                    border: `2px solid ${row.done ? THEME.colors.sage : THEME.colors.borderStrong}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: THEME.colors.surface,
                    fontFamily: THEME.fonts.sans,
                    fontSize: 18,
                    fontWeight: 700,
                    transform: row.animateStamp ? `scale(${stampScale})` : 'scale(1)',
                  }}
                >
                  {row.done ? '✓' : ''}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span
                      style={{
                        fontFamily: THEME.fonts.sans,
                        fontSize: 22,
                        fontWeight: 600,
                        color: row.done ? THEME.colors.inkSubtle : THEME.colors.ink,
                        textDecoration: row.done ? 'line-through' : 'none',
                      }}
                    >
                      {row.title}
                    </span>
                    {row.bounce && (
                      <span
                        style={{
                          fontFamily: THEME.fonts.mono,
                          fontSize: 12.5,
                          fontWeight: 500,
                          padding: '3px 10px',
                          borderRadius: 999,
                          backgroundColor: THEME.colors.ochreSoft,
                          color: THEME.colors.ochre,
                        }}
                      >
                        Bounce back today
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontFamily: THEME.fonts.serif, fontStyle: 'italic', fontSize: 17, color: THEME.colors.inkMuted }}>
                      {row.cue}
                    </span>
                    <span style={{ color: THEME.colors.inkSubtle }}>·</span>
                    <span
                      style={{
                        fontFamily: THEME.fonts.mono,
                        fontSize: 12.5,
                        padding: '2px 9px',
                        borderRadius: 999,
                        backgroundColor: row.catBg,
                        color: row.catColor,
                      }}
                    >
                      {row.category}
                    </span>
                    <span style={{ fontFamily: THEME.fonts.mono, fontSize: 13, color: row.done ? THEME.colors.sage : THEME.colors.inkMuted }}>
                      {row.freq}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right dots / counter */}
              {row.counter ? (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    backgroundColor: THEME.colors.background,
                    border: `1px solid ${THEME.colors.border}`,
                    borderRadius: 999,
                    padding: '8px 16px',
                    fontFamily: THEME.fonts.mono,
                    fontSize: 15,
                    color: THEME.colors.ink,
                  }}
                >
                  <span style={{ color: THEME.colors.inkMuted }}>−</span>
                  <span>{row.counter}</span>
                  <span style={{ color: THEME.colors.inkMuted }}>+</span>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {(row.dots ?? []).map((filled, di) => (
                      <span
                        key={di}
                        style={{
                          width: 9,
                          height: 9,
                          borderRadius: 99,
                          backgroundColor: filled ? row.catColor : THEME.colors.surfaceMuted,
                        }}
                      />
                    ))}
                  </div>
                  <span
                    style={{
                      fontFamily: THEME.fonts.mono,
                      fontSize: 16,
                      fontWeight: 500,
                      color: THEME.colors.inkMuted,
                      minWidth: 44,
                      textAlign: 'right',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {row.pct}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* -------------------------------------------------------------------------- */
/* Beat 2: Split layout with sequential 90-day ink map + momentum bars        */
/* -------------------------------------------------------------------------- */
const BeatInsightsHeatmap: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const textSpring = spring({ frame: frame - 6, fps, config: THEME.springs.snappy });
  const cardSpring = spring({ frame: frame - 10, fps, config: THEME.springs.smooth });

  const eyebrowY = interpolate(textSpring, [0, 1], [120, 0]);
  const headlineY = interpolate(textSpring, [0, 1], [110, 0]);
  const cardY = interpolate(cardSpring, [0, 1], [32, 0]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: THEME.colors.background,
        padding: '64px 80px',
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 60,
      }}
    >
      {/* Left copy */}
      <div style={{ width: 520, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={MASK_OVERFLOW}>
          <div
            style={{
              transform: `translateY(${eyebrowY}%)`,
              fontFamily: THEME.fonts.mono,
              fontSize: 16,
              fontWeight: 500,
              letterSpacing: '0.18em',
              color: THEME.colors.sage,
            }}
          >
            90-DAY INK MAP
          </div>
        </div>
        <div style={MASK_OVERFLOW}>
          <div
            style={{
              transform: `translateY(${headlineY}%)`,
              fontFamily: THEME.fonts.serif,
              fontSize: 56,
              fontWeight: 500,
              lineHeight: 1.08,
              letterSpacing: '-0.02em',
              color: THEME.colors.ink,
            }}
          >
            Anti-fragile momentum that{' '}
            <span style={{ fontStyle: 'italic', color: THEME.colors.sage }}>honors rest</span>.
          </div>
        </div>
        <p
          style={{
            margin: 0,
            fontFamily: THEME.fonts.sans,
            fontSize: 20,
            lineHeight: 1.5,
            color: THEME.colors.inkSecondary,
          }}
        >
          Skipped days never break your rolling 30-day strength.
        </p>
      </div>

      {/* Right animated heatmap + momentum bars */}
      <div
        style={{
          flex: 1,
          transform: `translateY(${cardY}px)`,
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
        }}
      >
        {/* 13x7 Ink Heatmap */}
        <div
          style={{
            backgroundColor: THEME.colors.surface,
            border: `1.5px solid ${THEME.colors.border}`,
            borderRadius: 20,
            padding: 28,
            boxShadow: '0 18px 44px rgba(31, 29, 26, 0.06)',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 18,
            }}
          >
            <span style={{ fontFamily: THEME.fonts.serif, fontSize: 24, fontWeight: 500, color: THEME.colors.ink }}>
              90-day ink map
            </span>
            <span style={{ fontFamily: THEME.fonts.mono, fontSize: 13, color: THEME.colors.inkMuted }}>
              13 WEEKS · 91 DAYS
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(13, 1fr)',
              gridAutoFlow: 'column',
              gridTemplateRows: 'repeat(7, 1fr)',
              gap: 8,
            }}
          >
            {HEATMAP_LEVELS.map((level, idx) => {
              const col = Math.floor(idx / 7);
              const cellDelay = 12 + col * 3 + (idx % 7) * 0.6;
              const s = spring({ frame: frame - cellDelay, fps, config: THEME.springs.stamp });
              const scale = interpolate(s, [0, 1], [0.2, 1]);
              const op = interpolate(s, [0, 1], [0, 1]);
              return (
                <div
                  key={idx}
                  style={{
                    aspectRatio: '1',
                    borderRadius: 5,
                    backgroundColor: HEAT_COLORS[level],
                    transform: `scale(${scale})`,
                    opacity: op,
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* Sequential Momentum Bars */}
        <div
          style={{
            backgroundColor: THEME.colors.surface,
            border: `1.5px solid ${THEME.colors.border}`,
            borderRadius: 20,
            padding: '22px 28px',
            boxShadow: '0 18px 44px rgba(31, 29, 26, 0.06)',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          {MOMENTUM_BARS.map((bar, idx) => {
            const barSpring = spring({ frame: frame - (26 + idx * 10), fps, config: THEME.springs.smooth });
            const currentPct = Math.round(bar.pct * barSpring);
            return (
              <div key={bar.name} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontFamily: THEME.fonts.sans, fontSize: 15, fontWeight: 500, color: THEME.colors.ink }}>
                    {bar.name}
                  </span>
                  <span
                    style={{
                      fontFamily: THEME.fonts.mono,
                      fontSize: 14,
                      fontWeight: 500,
                      color: THEME.colors.inkMuted,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {currentPct}% strong
                  </span>
                </div>
                <div
                  style={{
                    height: 8,
                    borderRadius: 999,
                    backgroundColor: THEME.colors.surfaceMuted,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${currentPct}%`,
                      height: '100%',
                      borderRadius: 999,
                      backgroundColor: bar.color,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* -------------------------------------------------------------------------- */
/* Beat 3: Centered Hero Share Card Modal with Warm Paper -> Warm Ink flip    */
/* -------------------------------------------------------------------------- */
const BeatShareCard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const modalSpring = spring({ frame: frame - 6, fps, config: THEME.springs.smooth });
  const flipProgress = spring({ frame: frame - 80, fps, config: THEME.springs.snappy });
  const dlPress = spring({ frame: frame - 160, fps, config: THEME.springs.stamp });
  const savedPng = frame >= 164;

  const isInk = frame >= 80;
  const cardBg = isInk ? '#161412' : '#F7F5F0';
  const cardBorder = isInk ? '#2E2A26' : '#E4DFD4';
  const cardText = isInk ? '#F4F1EA' : '#1F1D1A';
  const cardMuted = isInk ? '#A8A095' : '#787168';
  const cardTile = isInk ? '#211E1B' : '#EFECE4';
  const cardCellEmpty = isInk ? '#2A2622' : '#E6E1D7';

  const modalScale = interpolate(modalSpring, [0, 1], [0.94, 1]) * 1.18;
  const cardFlipScale = 1 - 0.03 * Math.sin(flipProgress * Math.PI);
  const dlScale = 1 - 0.05 * Math.sin(dlPress * Math.PI);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: THEME.colors.background,
        padding: '32px 80px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 42,
      }}
    >
      <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span
          style={{
            fontFamily: THEME.fonts.mono,
            fontSize: 15,
            fontWeight: 500,
            letterSpacing: '0.18em',
            color: THEME.colors.accent,
          }}
        >
          CLIENT-SIDE STAMP CARD
        </span>
        <div
          style={{
            fontFamily: THEME.fonts.serif,
            fontSize: 44,
            fontWeight: 500,
            color: THEME.colors.ink,
            lineHeight: 1.1,
          }}
        >
          Share progress as a local PNG.{' '}
          <span style={{ fontStyle: 'italic', color: THEME.colors.accent }}>Zero uploads.</span>
        </div>
      </div>

      {/* Centered Hero Modal */}
      <div
        style={{
          width: 820,
          backgroundColor: THEME.colors.surface,
          border: `1.5px solid ${THEME.colors.borderStrong}`,
          borderRadius: 22,
          padding: 24,
          boxShadow: '0 28px 70px rgba(31, 29, 26, 0.12)',
          transform: `scale(${modalScale})`,
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}
      >
        {/* Canvas Stamp Card */}
        <div
          style={{
            backgroundColor: cardBg,
            border: `1.5px solid ${cardBorder}`,
            borderRadius: 16,
            padding: '28px 32px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 28,
            transform: `scale(${cardFlipScale})`,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <svg width={26} height={26} viewBox="0 0 40 40" fill="none">
                <rect x="6" y="27.5" width="15" height="6" rx="3" fill={cardText} opacity={0.45} />
                <rect x="12.5" y="17" width="15" height="6" rx="3" fill={cardText} />
                <rect x="19" y="6.5" width="15" height="6" rx="3" fill={THEME.colors.accent} />
              </svg>
              <span style={{ fontFamily: THEME.fonts.sans, fontSize: 22, fontWeight: 700, letterSpacing: '-0.04em', color: cardText }}>
                stint
              </span>
            </div>

            <div>
              <div style={{ fontFamily: THEME.fonts.mono, fontSize: 12, letterSpacing: '0.1em', color: THEME.colors.sage }}>
                30-DAY MOMENTUM
              </div>
              <div style={{ fontFamily: THEME.fonts.serif, fontSize: 64, fontWeight: 500, color: cardText, lineHeight: 1 }}>
                86%
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              {[
                ['CALM STREAK', '14d'],
                ['ACTIVE DAYS', '26/30'],
                ['REST HONORED', '4d'],
              ].map(([lbl, val]) => (
                <div
                  key={lbl}
                  style={{
                    backgroundColor: cardTile,
                    border: `1px solid ${cardBorder}`,
                    borderRadius: 10,
                    padding: '8px 12px',
                    flex: 1,
                  }}
                >
                  <div style={{ fontFamily: THEME.fonts.mono, fontSize: 9.5, color: cardMuted }}>{lbl}</div>
                  <div style={{ fontFamily: THEME.fonts.mono, fontSize: 16, fontWeight: 500, color: cardText, marginTop: 2 }}>{val}</div>
                </div>
              ))}
            </div>
          </div>

          {/* 13x7 Mini Heatmap */}
          <div
            style={{
              backgroundColor: cardTile,
              border: `1px solid ${cardBorder}`,
              borderRadius: 12,
              padding: 16,
              display: 'grid',
              gridTemplateColumns: 'repeat(13, 14px)',
              gridAutoFlow: 'column',
              gridTemplateRows: 'repeat(7, 14px)',
              gap: 5,
            }}
          >
            {HEATMAP_LEVELS.map((lv, idx) => (
              <div
                key={idx}
                style={{
                  borderRadius: 3,
                  backgroundColor: lv === 0 ? cardCellEmpty : HEAT_COLORS[lv],
                }}
              />
            ))}
          </div>
        </div>

        {/* Toggle + Download PNG controls */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                padding: '7px 14px',
                borderRadius: 999,
                fontFamily: THEME.fonts.sans,
                fontSize: 13,
                fontWeight: 600,
                backgroundColor: !isInk ? THEME.colors.ink : THEME.colors.surfaceMuted,
                color: !isInk ? THEME.colors.surface : THEME.colors.inkMuted,
              }}
            >
              Warm Paper
            </span>
            <span
              style={{
                padding: '7px 14px',
                borderRadius: 999,
                fontFamily: THEME.fonts.sans,
                fontSize: 13,
                fontWeight: 600,
                backgroundColor: isInk ? THEME.colors.ink : THEME.colors.surfaceMuted,
                color: isInk ? THEME.colors.surface : THEME.colors.inkMuted,
              }}
            >
              Warm Ink
            </span>
            <span style={{ fontFamily: THEME.fonts.mono, fontSize: 12, color: THEME.colors.inkMuted, marginLeft: 8 }}>
              Habit names: OFF · Reflection: OFF
            </span>
          </div>

          <div
            style={{
              backgroundColor: savedPng ? THEME.colors.sage : THEME.colors.ink,
              color: THEME.colors.surface,
              borderRadius: 999,
              padding: '10px 22px',
              fontFamily: THEME.fonts.sans,
              fontSize: 14,
              fontWeight: 600,
              transform: `scale(${dlScale})`,
            }}
          >
            {savedPng ? '✓ Saved PNG' : 'Download PNG'}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* -------------------------------------------------------------------------- */
/* Beat 4: Tight macro crop on Export .stint.json & Generate recovery link    */
/* -------------------------------------------------------------------------- */
const BeatLocalDurability: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardSpring = spring({ frame: frame - 6, fps, config: THEME.springs.smooth });
  const clickPress = spring({ frame: frame - 99, fps, config: THEME.springs.stamp });
  const exported = frame >= 104;

  const cardY = interpolate(cardSpring, [0, 1], [24, 0]);
  const btnScale = 1 - 0.05 * Math.sin(clickPress * Math.PI);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: THEME.colors.background,
        padding: '56px 96px',
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 64,
      }}
    >
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <span
          style={{
            fontFamily: THEME.fonts.mono,
            fontSize: 16,
            fontWeight: 500,
            letterSpacing: '0.18em',
            color: THEME.colors.sage,
          }}
        >
          100% LOCAL-FIRST
        </span>
        <div
          style={{
            fontFamily: THEME.fonts.serif,
            fontSize: 54,
            fontWeight: 500,
            lineHeight: 1.08,
            letterSpacing: '-0.02em',
            color: THEME.colors.ink,
          }}
        >
          Your data stays yours.{' '}
          <span style={{ fontStyle: 'italic', color: THEME.colors.inkMuted }}>Portable anytime.</span>
        </div>
        <p style={{ margin: 0, fontFamily: THEME.fonts.sans, fontSize: 20, lineHeight: 1.5, color: THEME.colors.inkSecondary }}>
          Zero accounts, zero cookies. Export a clean JSON snapshot or copy a client-side #hash recovery link.
        </p>
      </div>

      {/* Tight macro card scaled ~1.15x (no clipped modal header) */}
      <div
        style={{
          width: 620,
          backgroundColor: THEME.colors.surface,
          border: `1.5px solid ${THEME.colors.borderStrong}`,
          borderRadius: 22,
          padding: 32,
          boxShadow: '0 24px 60px rgba(31, 29, 26, 0.1)',
          transform: `translateY(${cardY}px) scale(1.15)`,
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: THEME.fonts.serif, fontSize: 24, fontWeight: 500, color: THEME.colors.ink }}>
            Backup &amp; Recovery
          </span>
          <span
            style={{
              fontFamily: THEME.fonts.mono,
              fontSize: 12,
              padding: '4px 10px',
              borderRadius: 999,
              backgroundColor: THEME.colors.sageSoft,
              color: THEME.colors.sage,
            }}
          >
            Storage protected
          </span>
        </div>

        <div style={{ display: 'flex', gap: 12 }}>
          <div
            style={{
              flex: 1,
              backgroundColor: exported ? THEME.colors.sage : THEME.colors.ink,
              color: THEME.colors.surface,
              borderRadius: 12,
              padding: '15px 18px',
              fontFamily: THEME.fonts.sans,
              fontSize: 16,
              fontWeight: 600,
              textAlign: 'center',
              transform: `scale(${btnScale})`,
            }}
          >
            {exported ? '✓ Exported .stint.json' : 'Export .stint.json'}
          </div>

          <div
            style={{
              flex: 1,
              backgroundColor: THEME.colors.surfaceMuted,
              border: `1px solid ${THEME.colors.borderStrong}`,
              color: THEME.colors.ink,
              borderRadius: 12,
              padding: '15px 18px',
              fontFamily: THEME.fonts.sans,
              fontSize: 16,
              fontWeight: 600,
              textAlign: 'center',
            }}
          >
            Generate recovery link
          </div>
        </div>

        <div
          style={{
            backgroundColor: THEME.colors.surfaceMuted,
            border: `1px solid ${THEME.colors.border}`,
            borderRadius: 12,
            padding: '14px 16px',
            fontFamily: THEME.fonts.mono,
            fontSize: 13,
            color: THEME.colors.inkSecondary,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {exported
            ? 'stint-backup-2026-12-27.json · 5 rituals · 455 logs'
            : 'https://stint-habit-tracker.pages.dev/#stint=v1:eJz...'}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const HeroMontage: React.FC = () => {
  const montageScene = storyboard.scenes.find((s) => s.id === 'hero-montage');
  const beats = montageScene?.beats ?? [];

  return (
    <Series>
      <Series.Sequence durationInFrames={beats[0]?.durationInFrames ?? 231}>
        <HardBeatCut>
          <BeatTodaySheet />
        </HardBeatCut>
      </Series.Sequence>

      <Series.Sequence durationInFrames={beats[1]?.durationInFrames ?? 231}>
        <DirectionalWipe direction="up" durationInFrames={14}>
          <BeatInsightsHeatmap />
        </DirectionalWipe>
      </Series.Sequence>

      <Series.Sequence durationInFrames={beats[2]?.durationInFrames ?? 231}>
        <HardBeatCut>
          <BeatShareCard />
        </HardBeatCut>
      </Series.Sequence>

      <Series.Sequence durationInFrames={beats[3]?.durationInFrames ?? 231}>
        <DirectionalWipe direction="left" durationInFrames={14}>
          <BeatLocalDurability />
        </DirectionalWipe>
      </Series.Sequence>
    </Series>
  );
};
