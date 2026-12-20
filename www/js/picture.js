// Draws a verse as a square picture (1080 × 1080) for sharing on Facebook or Messenger.

export const STYLES = {
  paper: { bg: ['#fbf8f1', '#efe6d2'], ink: '#1b1a17', ref: '#7a1f2b', mark: '#7a1f2b' },
  maroon: { bg: ['#7a1f2b', '#4e1119'], ink: '#fff8ee', ref: '#f3d9a4', mark: '#f3d9a4' },
  night: { bg: ['#1c1b19', '#0e0e0d'], ink: '#f1ece2', ref: '#e2bb68', mark: '#e2bb68' },
};
const SIZE = 1080, PAD = 110;

function wrap(ctx, text, width) {
  const words = text.split(/\s+/).filter(Boolean); const lines = []; let line = '';
  for (const w of words) {
    const tryLine = line ? line + ' ' + w : w;
    if (ctx.measureText(tryLine).width <= width || !line) line = tryLine; else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  return lines;
}

// Returns the canvas. text: the verse text; ref: e.g. "John 3:16 (KJV)".
export function draw(canvas, { text, ref, style = 'paper', serif = 'Literata, Georgia, serif', sans = 'Atkinson, Arial, sans-serif' }) {
  const s = STYLES[style] || STYLES.paper;
  canvas.width = SIZE; canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, SIZE); g.addColorStop(0, s.bg[0]); g.addColorStop(1, s.bg[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, SIZE, SIZE);
  // the biggest letters that fit, between 34 and 76 px
  const width = SIZE - PAD * 2, maxH = SIZE - PAD * 2 - 170;
  let size = 76, lines;
  for (; size >= 34; size -= 2) {
    ctx.font = `400 ${size}px ${serif}`;
    lines = wrap(ctx, `“${text}”`, width);
    if (lines.length * size * 1.38 <= maxH) break;
  }
  const lh = size * 1.38, blockH = lines.length * lh;
  let y = (SIZE - blockH - 120) / 2 + size;
  ctx.fillStyle = s.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  for (const l of lines) { ctx.fillText(l, SIZE / 2, y); y += lh; }
  ctx.fillStyle = s.mark; ctx.fillRect(SIZE / 2 - 40, y - size * 0.35, 80, 4);
  ctx.fillStyle = s.ref; ctx.font = `700 44px ${sans}`;
  ctx.fillText(ref, SIZE / 2, y + 60);
  ctx.globalAlpha = 0.7; ctx.font = `400 30px ${sans}`; ctx.fillStyle = s.ink;
  ctx.fillText('Light Bible', SIZE / 2, SIZE - 60);
  ctx.globalAlpha = 1;
  return canvas;
}

// The longest text that still reads well on one picture.
export const MAX_CHARS = 600;
