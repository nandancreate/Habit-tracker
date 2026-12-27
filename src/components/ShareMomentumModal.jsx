import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Download, Share2, Type, X } from 'lucide-react';
import {
  computeShareCardStats,
  formatSharePlainText,
} from '../utils/shareStats.js';
import { toDateStr } from '../utils/behavioral.js';

const THEMES = {
  paper: {
    id: 'paper',
    label: 'Warm Paper',
    bg: '#F7F5F0',
    surface: '#EFECE5',
    border: '#DFD9CE',
    ink: '#1F1D1A',
    inkMuted: '#6E675E',
    sage: '#4F6D5A',
    sageMid: '#8FA696',
    sageSoft: '#D9E2DC',
    ochre: '#B8893A',
    ochreSoft: '#EFE3CA',
    terracotta: '#B85B3F',
    emptyCell: '#E6E1D7',
  },
  ink: {
    id: 'ink',
    label: 'Warm Ink',
    bg: '#161412',
    surface: '#211E1B',
    border: '#342F2A',
    ink: '#F4F1EA',
    inkMuted: '#A8A095',
    sage: '#7EA58B',
    sageMid: '#587863',
    sageSoft: '#2E4034',
    ochre: '#D6A857',
    ochreSoft: '#3D3221',
    terracotta: '#D47356',
    emptyCell: '#2A2622',
  },
};

const RATIOS = {
  portrait: { id: 'portrait', label: '4:5', width: 1080, height: 1350 },
  landscape: { id: 'landscape', label: '16:9', width: 1200, height: 675 },
};

const FONT_SANS = "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif";
const FONT_SERIF = "'Newsreader', Georgia, serif";
const FONT_MONO = "'JetBrains Mono', ui-monospace, monospace";

const drawRoundedRect = (ctx, x, y, w, h, r) => {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
};

const truncateText = (ctx, text, maxWidth) => {
  if (!text) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped.trimEnd()}…`;
};

const drawStintMark = (ctx, x, y, size, palette) => {
  const scale = size / 40;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Bottom bar
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = palette.ink;
  drawRoundedRect(ctx, 6, 27.5, 15, 6, 3);
  ctx.fill();

  // Middle bar
  ctx.globalAlpha = 1;
  ctx.fillStyle = palette.ink;
  drawRoundedRect(ctx, 12.5, 17, 15, 6, 3);
  ctx.fill();

  // Top bar (terracotta)
  ctx.fillStyle = palette.terracotta;
  drawRoundedRect(ctx, 19, 6.5, 15, 6, 3);
  ctx.fill();

  ctx.restore();
};

const drawHeatmap = (ctx, x, y, w, h, heatmap91, palette) => {
  const cols = 13;
  const rows = 7;
  const gap = Math.max(5, Math.round(w * 0.014));
  const cellSize = Math.floor(
    Math.min((w - gap * (cols - 1)) / cols, (h - gap * (rows - 1)) / rows)
  );
  const gridW = cellSize * cols + gap * (cols - 1);
  const gridH = cellSize * rows + gap * (rows - 1);
  const startX = x + Math.floor((w - gridW) / 2);
  const startY = y + Math.floor((h - gridH) / 2);
  const radius = Math.max(3, Math.round(cellSize * 0.22));

  for (let idx = 0; idx < 91; idx++) {
    const col = Math.floor(idx / rows);
    const row = idx % rows;
    const cx = startX + col * (cellSize + gap);
    const cy = startY + row * (cellSize + gap);
    const day = heatmap91?.[idx];

    let fill = palette.emptyCell;
    if (day?.state === 'high') fill = palette.sage;
    else if (day?.state === 'partial') fill = palette.sageMid;
    else if (day?.state === 'rest') fill = palette.ochre;

    ctx.fillStyle = fill;
    drawRoundedRect(ctx, cx, cy, cellSize, cellSize, radius);
    ctx.fill();
  }
};

const renderShareCard = (
  canvas,
  { stats, palette, ratio, dateStr, showCalmStreak, showTopHabit, showTodayMark }
) => {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = Math.max(2, typeof window !== 'undefined' ? window.devicePixelRatio || 2 : 2);
  const { width, height } = ratio;

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Background
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle outer frame
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 24, 24, width - 48, height - 48, 28);
  ctx.stroke();

  if (ratio.id === 'portrait') {
    const padX = 76;
    const contentW = width - padX * 2;

    // Header: logo + wordmark + date
    drawStintMark(ctx, padX, 68, 44, palette);
    ctx.fillStyle = palette.ink;
    ctx.font = `700 32px ${FONT_SANS}`;
    ctx.textBaseline = 'middle';
    ctx.fillText('stint', padX + 58, 90);

    ctx.fillStyle = palette.inkMuted;
    ctx.font = `500 20px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(dateStr, width - padX, 90);
    ctx.textAlign = 'left';

    // Tagline
    ctx.fillStyle = palette.inkMuted;
    ctx.font = `italic 400 28px ${FONT_SERIF}`;
    ctx.fillText('Small stints, lasting change.', padX, 150);

    // Hero momentum
    ctx.fillStyle = palette.sage;
    ctx.font = `500 18px ${FONT_MONO}`;
    ctx.fillText('30-DAY MOMENTUM', padX, 232);

    ctx.fillStyle = palette.ink;
    ctx.font = `500 132px ${FONT_SERIF}`;
    ctx.fillText(`${stats.avgMomentum ?? 0}%`, padX, 336);

    // Stat cards row
    const statItems = [];
    if (showCalmStreak) {
      statItems.push({
        label: 'CALM STREAK',
        value: `${stats.currentCalmStreak ?? 0}d`,
      });
    }
    statItems.push({
      label: 'ACTIVE (30D)',
      value: `${stats.activeDaysLast30 ?? 0}d`,
    });
    statItems.push({
      label: 'REST HONORED',
      value: `${stats.restDaysHonoredLast30 ?? 0}d`,
    });

    const cardGap = 18;
    const statW = (contentW - cardGap * (statItems.length - 1)) / statItems.length;
    const statY = 442;
    const statH = 122;

    statItems.forEach((item, idx) => {
      const sx = padX + idx * (statW + cardGap);
      ctx.fillStyle = palette.surface;
      drawRoundedRect(ctx, sx, statY, statW, statH, 18);
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = palette.inkMuted;
      ctx.font = `500 16px ${FONT_MONO}`;
      ctx.fillText(item.label, sx + 24, statY + 38);

      ctx.fillStyle = palette.ink;
      ctx.font = `600 40px ${FONT_SANS}`;
      ctx.fillText(item.value, sx + 24, statY + 86);
    });

    // Heatmap card
    const mapY = 594;
    const hasTopHabit = showTopHabit && Boolean(stats.topHabitSummary?.name);
    const hasMark = showTodayMark && Boolean(stats.todayMarkQuote?.note);
    const mapH = hasTopHabit || hasMark ? 370 : 470;

    ctx.fillStyle = palette.surface;
    drawRoundedRect(ctx, padX, mapY, contentW, mapH, 22);
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = palette.inkMuted;
    ctx.font = `500 17px ${FONT_MONO}`;
    ctx.fillText('13-WEEK RHYTHM', padX + 28, mapY + 38);

    drawHeatmap(
      ctx,
      padX + 28,
      mapY + 62,
      contentW - 56,
      mapH - 90,
      stats.heatmap91,
      palette
    );

    // Optional privacy-toggled sections
    let nextY = mapY + mapH + 24;
    if (hasTopHabit) {
      ctx.fillStyle = palette.surface;
      drawRoundedRect(ctx, padX, nextY, contentW, 88, 18);
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.stroke();

      ctx.fillStyle = palette.sage;
      ctx.font = `500 15px ${FONT_MONO}`;
      ctx.fillText('TOP RITUAL', padX + 24, nextY + 30);

      ctx.fillStyle = palette.ink;
      ctx.font = `600 24px ${FONT_SANS}`;
      const label = truncateText(
        ctx,
        `${stats.topHabitSummary.name} · ${stats.topHabitSummary.momentum}%`,
        contentW - 48
      );
      ctx.fillText(label, padX + 24, nextY + 62);
      nextY += 108;
    }

    if (hasMark) {
      ctx.fillStyle = palette.surface;
      drawRoundedRect(ctx, padX, nextY, contentW, 112, 18);
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.stroke();

      ctx.fillStyle = palette.ochre;
      ctx.font = `500 15px ${FONT_MONO}`;
      const moodLabel = stats.todayMarkQuote.mood
        ? `TODAY'S MARK · ${stats.todayMarkQuote.mood.toUpperCase()}`
        : "TODAY'S MARK";
      ctx.fillText(moodLabel, padX + 24, nextY + 30);

      ctx.fillStyle = palette.ink;
      ctx.font = `italic 400 24px ${FONT_SERIF}`;
      const quote = truncateText(
        ctx,
        `"${stats.todayMarkQuote.note}"`,
        contentW - 48
      );
      ctx.fillText(quote, padX + 24, nextY + 72);
    }

    // Footer
    ctx.fillStyle = palette.inkMuted;
    ctx.font = `500 16px ${FONT_MONO}`;
    ctx.fillText('stint · rendered locally', padX, height - 64);
  } else {
    // Landscape 16:9 (1200x675)
    const padX = 64;
    const leftW = 480;
    const rightX = padX + leftW + 44;
    const rightW = width - rightX - padX;

    drawStintMark(ctx, padX, 58, 38, palette);
    ctx.fillStyle = palette.ink;
    ctx.font = `700 28px ${FONT_SANS}`;
    ctx.textBaseline = 'middle';
    ctx.fillText('stint', padX + 50, 77);

    ctx.fillStyle = palette.inkMuted;
    ctx.font = `italic 400 22px ${FONT_SERIF}`;
    ctx.fillText('Small stints, lasting change.', padX, 122);

    ctx.fillStyle = palette.sage;
    ctx.font = `500 15px ${FONT_MONO}`;
    ctx.fillText('30-DAY MOMENTUM', padX, 184);

    ctx.fillStyle = palette.ink;
    ctx.font = `500 104px ${FONT_SERIF}`;
    ctx.fillText(`${stats.avgMomentum ?? 0}%`, padX, 268);

    const statItems = [];
    if (showCalmStreak) {
      statItems.push({
        label: 'CALM STREAK',
        value: `${stats.currentCalmStreak ?? 0}d`,
      });
    }
    statItems.push({
      label: 'ACTIVE (30D)',
      value: `${stats.activeDaysLast30 ?? 0}d`,
    });
    statItems.push({
      label: 'REST HONORED',
      value: `${stats.restDaysHonoredLast30 ?? 0}d`,
    });

    const statGap = 12;
    const statW = (leftW - statGap * (statItems.length - 1)) / statItems.length;
    const statY = 356;
    statItems.forEach((item, idx) => {
      const sx = padX + idx * (statW + statGap);
      ctx.fillStyle = palette.surface;
      drawRoundedRect(ctx, sx, statY, statW, 92, 14);
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = palette.inkMuted;
      ctx.font = `500 12px ${FONT_MONO}`;
      ctx.fillText(item.label, sx + 16, statY + 28);

      ctx.fillStyle = palette.ink;
      ctx.font = `600 28px ${FONT_SANS}`;
      ctx.fillText(item.value, sx + 16, statY + 64);
    });

    let optY = 472;
    if (showTopHabit && stats.topHabitSummary?.name) {
      ctx.fillStyle = palette.sage;
      ctx.font = `500 13px ${FONT_MONO}`;
      ctx.fillText('TOP RITUAL', padX, optY);
      ctx.fillStyle = palette.ink;
      ctx.font = `600 19px ${FONT_SANS}`;
      const line = truncateText(
        ctx,
        `${stats.topHabitSummary.name} · ${stats.topHabitSummary.momentum}%`,
        leftW
      );
      ctx.fillText(line, padX, optY + 26);
      optY += 56;
    }

    if (showTodayMark && stats.todayMarkQuote?.note) {
      ctx.fillStyle = palette.inkMuted;
      ctx.font = `italic 400 20px ${FONT_SERIF}`;
      const quote = truncateText(ctx, `"${stats.todayMarkQuote.note}"`, leftW);
      ctx.fillText(quote, padX, optY + 12);
    }

    // Right column: heatmap card
    ctx.fillStyle = palette.surface;
    drawRoundedRect(ctx, rightX, 60, rightW, height - 148, 22);
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = palette.inkMuted;
    ctx.font = `500 15px ${FONT_MONO}`;
    ctx.fillText('13-WEEK RHYTHM', rightX + 28, 96);

    ctx.textAlign = 'right';
    ctx.fillText(dateStr, rightX + rightW - 28, 96);
    ctx.textAlign = 'left';

    drawHeatmap(
      ctx,
      rightX + 24,
      124,
      rightW - 48,
      height - 236,
      stats.heatmap91,
      palette
    );

    ctx.fillStyle = palette.inkMuted;
    ctx.font = `500 14px ${FONT_MONO}`;
    ctx.fillText('stint · rendered locally', padX, height - 52);
  }
};

export default function ShareMomentumModal({
  open,
  onClose,
  state,
  activeDate,
  onToast,
}) {
  const canvasRef = useRef(null);
  const [themeKey, setThemeKey] = useState('paper');
  const [ratioKey, setRatioKey] = useState('portrait');
  const [showCalmStreak, setShowCalmStreak] = useState(true);
  const [showTopHabit, setShowTopHabit] = useState(false);
  const [showTodayMark, setShowTodayMark] = useState(false);
  const [busy, setBusy] = useState(false);

  const dateStr = toDateStr(activeDate || new Date());
  const stats = useMemo(
    () => computeShareCardStats(state, dateStr),
    [state, dateStr]
  );

  const canWebShareFiles = useMemo(() => {
    try {
      if (
        typeof navigator === 'undefined' ||
        typeof navigator.canShare !== 'function' ||
        typeof File === 'undefined'
      ) {
        return false;
      }
      const probe = new File([''], 'stint.png', { type: 'image/png' });
      return navigator.canShare({ files: [probe] });
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    renderShareCard(canvasRef.current, {
      stats,
      palette: THEMES[themeKey],
      ratio: RATIOS[ratioKey],
      dateStr,
      showCalmStreak,
      showTopHabit,
      showTodayMark,
    });
  }, [
    open,
    stats,
    themeKey,
    ratioKey,
    dateStr,
    showCalmStreak,
    showTopHabit,
    showTodayMark,
  ]);

  if (!open) return null;

  const getPngBlob = () =>
    new Promise((resolve, reject) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        reject(new Error('Canvas not ready'));
        return;
      }
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not export PNG'));
      }, 'image/png');
    });

  const filename = `stint-momentum-${dateStr}.png`;
  const userProfile = state?.userProfile || state?.user || {};

  const handleDownload = async () => {
    setBusy(true);
    try {
      const blob = await getPngBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      onToast?.('Momentum card downloaded');
    } catch {
      onToast?.('Unable to export PNG');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyImage = async () => {
    setBusy(true);
    try {
      if (
        typeof ClipboardItem === 'undefined' ||
        !navigator?.clipboard?.write
      ) {
        onToast?.('Image copy not supported here — use Download PNG');
        return;
      }
      const blob = await getPngBlob();
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob }),
      ]);
      onToast?.('Image copied to clipboard');
    } catch {
      onToast?.('Image copy not supported here — use Download PNG');
    } finally {
      setBusy(false);
    }
  };

  const handleNativeShare = async () => {
    setBusy(true);
    try {
      const blob = await getPngBlob();
      const file = new File([blob], filename, { type: 'image/png' });
      const text = formatSharePlainText(stats, userProfile, {
        includeHabitNames: showTopHabit,
        includeTodayMark: showTodayMark,
      });
      await navigator.share({
        title: 'stint momentum',
        text,
        files: [file],
      });
    } catch (err) {
      if (err?.name !== 'AbortError') {
        onToast?.('Share cancelled or unavailable');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCopyText = async () => {
    try {
      const text = formatSharePlainText(stats, userProfile, {
        includeHabitNames: showTopHabit,
        includeTodayMark: showTodayMark,
      });
      await navigator.clipboard.writeText(text);
      onToast?.('Summary copied to clipboard');
    } catch {
      onToast?.('Unable to copy text');
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className="modal-panel modal-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-momentum-title"
        style={{ maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto' }}
      >
        <div className="modal-header">
          <h2 id="share-momentum-title" className="modal-title">
            Share momentum
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <div className="modal-body">
          <div className="share-canvas-wrap">
            <canvas
              ref={canvasRef}
              aria-label="Momentum share card preview"
              style={{
                maxHeight: ratioKey === 'portrait' ? '340px' : '260px',
                width: 'auto',
              }}
            />
          </div>

          <div className="share-options-grid">
            <div className="form-group">
              <span className="form-label">Card theme</span>
              <div style={{ display: 'flex', gap: '8px' }}>
                {Object.values(THEMES).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className="secondary-btn"
                    aria-pressed={themeKey === t.id}
                    onClick={() => setThemeKey(t.id)}
                    style={{
                      flex: 1,
                      justifyContent: 'center',
                      borderColor:
                        themeKey === t.id ? 'var(--sage)' : undefined,
                      background:
                        themeKey === t.id ? 'var(--sage-soft)' : undefined,
                      color: themeKey === t.id ? 'var(--sage)' : undefined,
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-group">
              <span className="form-label">Aspect ratio</span>
              <div style={{ display: 'flex', gap: '8px' }}>
                {Object.values(RATIOS).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className="secondary-btn"
                    aria-pressed={ratioKey === r.id}
                    onClick={() => setRatioKey(r.id)}
                    style={{
                      flex: 1,
                      justifyContent: 'center',
                      borderColor:
                        ratioKey === r.id ? 'var(--sage)' : undefined,
                      background:
                        ratioKey === r.id ? 'var(--sage-soft)' : undefined,
                      color: ratioKey === r.id ? 'var(--sage)' : undefined,
                    }}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <label className="toggle-row">
              <span>Show calm streak</span>
              <input
                type="checkbox"
                checked={showCalmStreak}
                onChange={(e) => setShowCalmStreak(e.target.checked)}
              />
            </label>
            <label className="toggle-row">
              <span>Include top ritual name</span>
              <input
                type="checkbox"
                checked={showTopHabit}
                onChange={(e) => setShowTopHabit(e.target.checked)}
              />
            </label>
            <label className="toggle-row">
              <span>Include today&apos;s mark</span>
              <input
                type="checkbox"
                checked={showTodayMark}
                onChange={(e) => setShowTodayMark(e.target.checked)}
              />
            </label>
          </div>

          <p
            style={{
              margin: 0,
              fontSize: '12px',
              color: 'var(--ink-secondary)',
              textAlign: 'center',
            }}
          >
            Rendered locally on your device. Nothing is uploaded.
          </p>
        </div>

        <div className="modal-footer" style={{ flexWrap: 'wrap' }}>
          <button
            type="button"
            className="secondary-btn"
            onClick={handleCopyText}
            disabled={busy}
          >
            <Type size={14} strokeWidth={1.75} />
            Copy text
          </button>
          <button
            type="button"
            className="secondary-btn"
            onClick={handleCopyImage}
            disabled={busy}
          >
            <Copy size={14} strokeWidth={1.75} />
            Copy Image
          </button>
          {canWebShareFiles && (
            <button
              type="button"
              className="secondary-btn"
              onClick={handleNativeShare}
              disabled={busy}
            >
              <Share2 size={14} strokeWidth={1.75} />
              Share
            </button>
          )}
          <button
            type="button"
            className="primary-btn"
            onClick={handleDownload}
            disabled={busy}
          >
            <Download size={14} strokeWidth={1.75} />
            Download PNG
          </button>
        </div>
      </div>
    </div>
  );
}
