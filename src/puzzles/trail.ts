import { STARTER_PUZZLES } from './starterPacks.ts';

export const CHAPTERS = [
  { name: 'Pine Hollow', topic: 'Captures & escapes', levels: ['fp-1', 'fp-2', 'fp-3', 'sp-1', 'sp-2'] },
  { name: 'Moonrise Pass', topic: 'Forks & pins', levels: ['fpk-3', 'fpk-4', 'fpk-1', 'fpk-2', 'fpk-5'] },
  { name: 'Crown Peak', topic: 'Checkmates', levels: ['m1-1', 'm1-2', 'm1-3', 'm2-1', 'm2-2'] },
];

export const TRAIL = CHAPTERS.flatMap((chapter) =>
  chapter.levels.map((id) => ({
    ...STARTER_PUZZLES.find((puzzle) => puzzle.id === id)!,
    chapter,
  }))
);

interface SavedTrail {
  solved: number;
  dates: string[];
}

const key = 'knightfall.trail.v1';
let fallback: SavedTrail | undefined;

export function getTrailProgress() {
  let saved: SavedTrail = { solved: 0, dates: [] };
  try {
    const data = fallback ?? JSON.parse(localStorage.getItem(key) ?? 'null');
    saved = {
      solved: Number.isInteger(data?.solved) && data.solved >= 0 && data.solved <= TRAIL.length
        ? data.solved : 0,
      dates: Array.isArray(data?.dates)
        ? data.dates.filter((day: unknown) => typeof day === 'string' && /^\d{4}-\d\d-\d\d$/.test(day))
        : [],
    };
  } catch {
    // Storage can be blocked by browser settings. Keep the trail playable in memory.
  }
  return {
    solved: saved.solved,
    dates: [...new Set(saved.dates)].sort(),
    total: TRAIL.length,
    nextTitle: TRAIL[saved.solved]?.title ?? 'Trail complete',
  };
}

// Pack practice and replays count toward daily activity, but cannot skip trail levels.
export function recordPuzzleSolve(trailIndex?: number) {
  const { solved, dates } = getTrailProgress();
  const now = new Date();
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, '0')).join('-');
  const saved = {
    solved: trailIndex === solved && solved < TRAIL.length ? solved + 1 : solved,
    dates: dates.includes(today) ? dates : [...dates, today].sort(),
  };
  try {
    localStorage.setItem(key, JSON.stringify(saved));
    fallback = undefined;
  } catch {
    // A full or read-only store may still allow reads of the previous value.
    fallback = saved;
  }
  return saved.solved;
}
