export type SongCategory = 'Nusantara' | 'Klasik Dunia' | 'Tradisional Dunia' | 'Pop Online';

export type SongSource = 'studio' | 'online';

export type DifficultyId = 'klasik' | 'santai';

export type GuessMode = 'choice' | 'type';

export type InstrumentType =
  | 'piano'
  | 'epiano'
  | 'marimba'
  | 'gamelan'
  | 'pluck'
  | 'lead'
  | 'bass'
  | 'pad'
  | 'strings';

export type DrumType = 'kick' | 'snare' | 'hihat' | 'clap' | 'shaker';

/** [noteNameOrMidi, startBeat, durationBeats, velocity (0..1)] */
export type NoteTuple = [string, number, number, number?];

/** [drumType, startBeat, velocity (0..1)] */
export type DrumTuple = [DrumType, number, number?];

export interface InstrumentTrack {
  instrument: InstrumentType;
  gain: number;
  pan?: number;
  notes: NoteTuple[];
}

export interface StudioSongArrangement {
  bpm: number;
  durationSec?: number; // target full snippet duration, defaults to 16
  swing?: number; // optional swing feel 0..0.25
  tracks: InstrumentTrack[];
  drums?: DrumTuple[];
  drumGain?: number;
}

export interface Song {
  id: string;
  title: string;
  artist: string; // composer, region, or singer
  category: SongCategory;
  year: string;
  trivia: string;
  accentColor: string; // warm curated studio accent for reveal card
  source: SongSource;
  previewUrl?: string; // for online iTunes preview mode
  artworkUrl?: string;
  aliases?: string[]; // alternative titles for forgiving Indonesian search
  arrangement?: StudioSongArrangement;
}

export interface DifficultyPreset {
  id: DifficultyId;
  label: string;
  description: string;
  /** Cumulative unlock durations in seconds (last item = full bar) */
  stages: number[];
  points: number[];
}

export const DIFFICULTY_PRESETS: Record<DifficultyId, DifficultyPreset> = {
  klasik: {
    id: 'klasik',
    label: 'Klasik (0,5–16 dtk)',
    description: 'Mulai dari cuplikan super singkat 0,5 detik seperti Heardle.',
    stages: [0.5, 1, 2, 5, 10, 16],
    points: [1000, 850, 700, 500, 300, 150],
  },
  santai: {
    id: 'santai',
    label: 'Santai (1–20 dtk)',
    description: 'Mulai dari 1 detik dengan durasi penuh lebih panjang.',
    stages: [1, 2, 4, 7, 12, 20],
    points: [800, 680, 560, 420, 260, 140],
  },
};

export type AttemptKind = 'skip' | 'wrong' | 'correct';

export interface GuessAttempt {
  stageIndex: number;
  durationSec: number;
  kind: AttemptKind;
  guessText?: string;
  guessedSongId?: string;
}

export type RoundStatus = 'playing' | 'won' | 'lost';

export interface GameStats {
  played: number;
  won: number;
  currentStreak: number;
  bestStreak: number;
  totalScore: number;
  /** Win counts indexed by stage index (0..5) */
  distribution: number[];
}

export interface PlaybackSnapshot {
  isPlaying: boolean;
  currentTime: number;
  targetEnd: number;
  isFullPlayback: boolean;
}
