import type { GameStats, GuessAttempt, Song } from '@/types/game';

/** Format seconds using Indonesian decimal comma, e.g. 0,5 dtk / 1 dtk / 16 dtk */
export function formatDurationLabel(sec: number, showUnit = true): string {
  const rounded = Math.round(sec * 100) / 100;
  const text = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(rounded < 1 ? 1 : 1).replace('.', ',');
  return showUnit ? `${text} dtk` : text;
}

/** Format live timer with two decimal places, e.g. 0,42 dtk */
export function formatLiveTimer(sec: number): string {
  return `${Math.max(0, sec).toFixed(2).replace('.', ',')} dtk`;
}

/** Unbiased Fisher-Yates shuffle */
export function shuffleItems<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Normalize string for forgiving Indonesian & punctuation-free matching */
export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchSongs(pool: Song[], query: string, maxResults = 6): Song[] {
  const q = normalizeText(query);
  if (!q) return pool.slice(0, maxResults);

  const scored = pool
    .map((song) => {
      const titleNorm = normalizeText(song.title);
      const artistNorm = normalizeText(song.artist);
      const aliases = (song.aliases ?? []).map(normalizeText);

      let score = 0;
      if (titleNorm === q) score = 100;
      else if (titleNorm.startsWith(q)) score = 85;
      else if (titleNorm.includes(q)) score = 68;
      else if (aliases.some((a) => a.includes(q))) score = 55;
      else if (artistNorm.includes(q)) score = 40;
      else {
        const tokens = q.split(' ');
        if (tokens.every((t) => titleNorm.includes(t) || artistNorm.includes(t))) {
          score = 45;
        }
      }
      return { song, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, maxResults).map((s) => s.song);
}

/** Build 4 shuffled multiple-choice options including the exact target song */
export function buildChoiceOptions(target: Song, pool: Song[]): Song[] {
  const others = pool.filter((s) => s.id !== target.id);
  // Prefer mixing distractors from same category when possible for fun challenge
  const sameCategory = shuffleItems(others.filter((s) => s.category === target.category));
  const diffCategory = shuffleItems(others.filter((s) => s.category !== target.category));

  const distractors: Song[] = [];
  for (const s of [...sameCategory.slice(0, 2), ...diffCategory, ...sameCategory.slice(2)]) {
    if (distractors.length >= 3) break;
    if (!distractors.some((d) => d.id === s.id)) {
      distractors.push(s);
    }
  }

  return shuffleItems([target, ...distractors]);
}

export function buildShareSummary(
  song: Song,
  attempts: GuessAttempt[],
  totalStages: number,
  won: boolean,
  winDurationSec: number
): string {
  const squares = Array.from({ length: totalStages }, (_, idx) => {
    const attempt = attempts.find((a) => a.stageIndex === idx);
    if (!attempt) return '⬜';
    if (attempt.kind === 'correct') return '🟩';
    if (attempt.kind === 'wrong') return '🟥';
    return '🟨';
  }).join(' ');

  const statusLine = won
    ? `Tebak benar di ${formatDurationLabel(winDurationSec)}!`
    : 'Belum ketebak kali ini';

  return `Tebak Nada 🎧\n${squares}\n${statusLine}\nLagu: ${song.title}`;
}

export function createInitialStats(stageCount = 6): GameStats {
  return {
    played: 0,
    won: 0,
    currentStreak: 0,
    bestStreak: 0,
    totalScore: 0,
    distribution: Array(stageCount).fill(0),
  };
}

const STATS_STORAGE_KEY = 'tebak-nada-stats-v1';

export function loadStats(stageCount = 6): GameStats {
  if (typeof window === 'undefined') return createInitialStats(stageCount);
  try {
    const raw = window.localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return createInitialStats(stageCount);
    const parsed = JSON.parse(raw) as Partial<GameStats>;
    const dist = Array.isArray(parsed.distribution)
      ? Array.from({ length: stageCount }, (_, i) => Number(parsed.distribution?.[i] ?? 0))
      : Array(stageCount).fill(0);
    return {
      played: Number(parsed.played ?? 0),
      won: Number(parsed.won ?? 0),
      currentStreak: Number(parsed.currentStreak ?? 0),
      bestStreak: Number(parsed.bestStreak ?? 0),
      totalScore: Number(parsed.totalScore ?? 0),
      distribution: dist,
    };
  } catch {
    return createInitialStats(stageCount);
  }
}

export function saveStats(stats: GameStats): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}
