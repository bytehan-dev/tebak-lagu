import type { Song } from '@/types/game';
import { shuffleItems } from '@/lib/gameUtils';

interface ITunesResult {
  trackId: number;
  trackName?: string;
  artistName?: string;
  previewUrl?: string;
  artworkUrl100?: string;
  releaseDate?: string;
  primaryGenreName?: string;
}

const SEARCH_QUERIES = [
  'pop indonesia hits',
  'sheila on 7',
  'tulus',
  'hindia',
  'dewa 19',
  'mahalini',
  'coldplay',
  'bruno mars',
];

const ACCENTS = ['#e8873c', '#3da876', '#d99a2b', '#d45549', '#569c8e'];

/**
 * Optional online mode using the public iTunes Search API (30s previews).
 * Falls back cleanly with an error when offline or blocked.
 */
export async function fetchOnlinePopSongs(customQuery?: string): Promise<Song[]> {
  const chosenQuery =
    customQuery?.trim() ||
    SEARCH_QUERIES[Math.floor(Math.random() * SEARCH_QUERIES.length)];

  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
    chosenQuery
  )}&entity=song&country=ID&limit=18`;

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 7000);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json = (await res.json()) as { results?: ITunesResult[] };
    const seenTitles = new Set<string>();
    const songs: Song[] = [];

    for (const item of json.results ?? []) {
      if (!item.previewUrl || !item.trackName || !item.artistName) continue;
      const cleanKey = `${item.trackName.toLowerCase()}-${item.artistName.toLowerCase()}`;
      if (seenTitles.has(cleanKey)) continue;
      seenTitles.add(cleanKey);

      songs.push({
        id: `itunes-${item.trackId}`,
        title: item.trackName,
        artist: item.artistName,
        category: 'Pop Online',
        year: item.releaseDate ? item.releaseDate.slice(0, 4) : 'Pop',
        trivia: item.primaryGenreName
          ? `Genre: ${item.primaryGenreName} · Pratinjau 30 detik dari iTunes.`
          : 'Pratinjau lagu 30 detik dari katalog iTunes.',
        accentColor: ACCENTS[songs.length % ACCENTS.length],
        source: 'online',
        previewUrl: item.previewUrl,
        artworkUrl: item.artworkUrl100?.replace('100x100', '300x300'),
        aliases: [item.artistName],
      });
    }

    if (songs.length < 4) {
      throw new Error('Hasil lagu online terlalu sedikit.');
    }

    return shuffleItems(songs);
  } finally {
    window.clearTimeout(timeout);
  }
}
