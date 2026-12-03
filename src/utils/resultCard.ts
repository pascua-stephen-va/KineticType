import { TestSessionResult } from '../types';

/**
 * Renders a crisp high-DPI shareable score card PNG onto an offscreen canvas.
 */
export async function renderResultCardPngBlob(
  result: TestSessionResult,
  userName: string
): Promise<Blob | null> {
  if (typeof document === 'undefined') return null;

  const width = 1200;
  const height = 630;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deep slate architectural backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, '#070f21');
  bgGrad.addColorStop(1, '#111b33');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle top accent bar
  const barGrad = ctx.createLinearGradient(0, 0, width, 0);
  barGrad.addColorStop(0, '#4cd7f6');
  barGrad.addColorStop(1, '#4edea3');
  ctx.fillStyle = barGrad;
  ctx.fillRect(0, 0, width, 8);

  // Outer card frame
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, width - 72, height - 72);

  // Brand header
  ctx.fillStyle = '#dae2fd';
  ctx.font = '700 34px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('KineticType', 76, 108);

  ctx.fillStyle = '#4cd7f6';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  const modeBadge =
    result.testFormat === 'daily'
      ? 'DAILY CHALLENGE'
      : result.testFormat === 'words'
        ? `${result.wordCountTarget ?? 50} WORDS`
        : result.testFormat === 'quote'
          ? 'FULL QUOTE'
          : `${result.durationSec}s TIMED`;
  ctx.fillText(
    `${result.difficulty.toUpperCase()}  ·  ${modeBadge}  ·  ${result.id}`,
    76,
    144
  );

  // Typist name on top right
  ctx.textAlign = 'right';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText(userName || 'Guest', width - 76, 104);
  ctx.font = '400 15px "JetBrains Mono", monospace';
  ctx.fillText(new Date(result.completedAt).toLocaleDateString('en-US', { dateStyle: 'medium' }), width - 76, 134);
  ctx.textAlign = 'left';

  // Primary Hero Metrics
  const drawStat = (
    x: number,
    y: number,
    label: string,
    value: string,
    accent: string,
    sub: string
  ) => {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 17px "JetBrains Mono", monospace';
    ctx.fillText(label, x, y);

    ctx.fillStyle = accent;
    ctx.font = '700 84px "JetBrains Mono", monospace';
    ctx.fillText(value, x, y + 84);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 17px "JetBrains Mono", monospace';
    ctx.fillText(sub, x, y + 118);
  };

  drawStat(76, 238, 'NET SPEED', `${result.wpm}`, '#4cd7f6', 'WPM');
  drawStat(
    360,
    238,
    'ACCURACY',
    `${result.accuracy}%`,
    '#4edea3',
    `${result.errorChars} ${result.errorChars === 1 ? 'error' : 'errors'}`
  );
  drawStat(670, 238, 'CONSISTENCY', `${Math.round(result.consistency)}%`, '#dae2fd', 'cadence');
  drawStat(940, 238, 'GROSS CPM', `${result.cpm}`, '#dae2fd', `${result.elapsedSec}s run`);

  // Mini WPM Sparkline along bottom
  const timeline = result.wpmTimeline.length >= 2 ? result.wpmTimeline : [result.wpm, result.wpm];
  const chartX = 76;
  const chartY = 435;
  const chartW = width - 152;
  const chartH = 96;
  const maxVal = Math.max(40, ...timeline) * 1.1;
  const minVal = Math.max(0, Math.min(...timeline) * 0.75);
  const span = Math.max(10, maxVal - minVal);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(chartX, chartY + chartH);
  ctx.lineTo(chartX + chartW, chartY + chartH);
  ctx.stroke();

  ctx.beginPath();
  timeline.forEach((val, idx) => {
    const px = chartX + (idx / Math.max(1, timeline.length - 1)) * chartW;
    const py = chartY + chartH - ((val - minVal) / span) * (chartH - 12);
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.strokeStyle = '#4cd7f6';
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Footer watermark line
  ctx.fillStyle = '#64748b';
  ctx.font = '500 16px "JetBrains Mono", monospace';
  ctx.fillText('KineticType Benchmark · Powered by WebVibe', 76, height - 56);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export async function copyOrDownloadResultCard(
  result: TestSessionResult,
  userName: string
): Promise<'copied' | 'downloaded' | 'failed'> {
  const blob = await renderResultCardPngBlob(result, userName);
  if (!blob) return 'failed';

  // Prefer clipboard PNG copy when browser permits it
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      'write' in navigator.clipboard &&
      typeof ClipboardItem !== 'undefined'
    ) {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      return 'copied';
    }
  } catch {
    // Fallback cleanly to PNG download
  }

  try {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kinetictype-${result.wpm}wpm-${result.id.toLowerCase()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}
