// Reading plans: the chapters of the Bible spread evenly over a number of days, in Bible order.
// Pure functions, so they are easy to check: same plan and day always give the same chapters.

const NT_FIRST = 'MAT';

export const PLANS = [
  { id: 'year', days: 365, part: 'all' },   // whole Bible in a year
  { id: 'nt90', days: 90, part: 'nt' },     // New Testament in 90 days
];

// books: [{ id, chapters }] in Bible order (from the KJV built into the app)
export function chaptersFor(plan, books) {
  const start = plan.part === 'nt' ? books.findIndex(b => b.id === NT_FIRST) : 0;
  const out = [];
  for (const b of books.slice(Math.max(0, start))) for (let c = 1; c <= b.chapters; c++) out.push([b.id, c]);
  return out;
}

// Day d (0-based) gets chapters floor(d*N/D) .. floor((d+1)*N/D) - 1, so every chapter is read once.
export function dayChapters(plan, books, d) {
  const all = chaptersFor(plan, books);
  const D = plan.days, N = all.length;
  if (d < 0 || d >= D) return [];
  return all.slice(Math.floor(d * N / D), Math.floor((d + 1) * N / D));
}

export function todayISO(now = new Date()) {
  const y = now.getFullYear(), m = String(now.getMonth() + 1).padStart(2, '0'), d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Which plan day is today (0-based), counting calendar days in the phone's own time.
export function dayIndex(startISO, now = new Date()) {
  const [y, m, d] = startISO.split('-').map(Number);
  const start = new Date(y, m - 1, d);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today - start) / 864e5);
}

// Checks a saved plan, so damaged storage can't break the app.
export function clean(p) {
  if (!p || typeof p !== 'object') return null;
  const plan = PLANS.find(x => x.id === p.id); if (!plan) return null;
  if (typeof p.start !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(p.start)) return null;
  const done = Array.isArray(p.done) ? [...new Set(p.done.filter(n => Number.isInteger(n) && n >= 0 && n < plan.days))].sort((a, b) => a - b) : [];
  const remind = typeof p.remind === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(p.remind) ? p.remind : null;
  return { id: plan.id, start: p.start, done, remind };
}
