'use client';

import { CheckCircle2, Disc3, XCircle } from 'lucide-react';
import type { RoundStatus, Song } from '@/types/game';
import { formatDurationLabel } from '@/lib/gameUtils';

interface AudioStageProps {
  song: Song | null;
  status: RoundStatus;
  isPlaying: boolean;
  spectrum: number[];
  unlockedDuration: number;
  pointsEarned: number;
  winDurationSec: number | null;
  isLoadingOnline: boolean;
}

export function AudioStage({
  song,
  status,
  isPlaying,
  spectrum,
  unlockedDuration,
  pointsEarned,
  winDurationSec,
  isLoadingOnline,
}: AudioStageProps) {
  const stageClass = [
    'audio-stage',
    isPlaying ? 'is-playing' : '',
    status === 'won' ? 'is-won' : '',
    status === 'lost' ? 'is-lost' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (isLoadingOnline || !song) {
    return (
      <div className="audio-stage">
        <div className="mystery-display">
          <div className="vinyl-disc is-spinning">
            <div className="vinyl-label">
              <div className="vinyl-spindle" />
            </div>
          </div>
          <div className="mystery-copy">
            <p className="mystery-title">Memuat lagu acak...</p>
            <p className="mystery-desc">Menyiapkan cuplikan audio terbaik untukmu.</p>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'playing') {
    return (
      <div className={stageClass}>
        <div className="mystery-display">
          <div className={`vinyl-disc ${isPlaying ? 'is-spinning' : ''}`} aria-hidden="true">
            <div className="vinyl-label">
              <div className="vinyl-spindle" />
            </div>
          </div>
          <div className="mystery-copy">
            <p className="mystery-title">
              {isPlaying ? 'Dengarkan baik-baik...' : 'Lagu Misteri'}
            </p>
            <p className="mystery-desc">
              {isPlaying
                ? `Memutar cuplikan ${formatDurationLabel(unlockedDuration)} pertama.`
                : `Tekan Putar untuk mendengar ${formatDurationLabel(unlockedDuration)} pertama, lalu tebak judulnya.`}
            </p>
          </div>
        </div>

        <div className="vu-meter" aria-hidden="true">
          {spectrum.map((lvl, idx) => (
            <span
              key={idx}
              className={`vu-bar ${isPlaying && lvl > 0.14 ? 'is-active' : ''}`}
              style={{ height: `${Math.round(Math.max(18, lvl * 100))}%` }}
            />
          ))}
        </div>
      </div>
    );
  }

  // Revealed state (Won / Lost)
  const initial = song.title.trim().charAt(0).toUpperCase() || '♪';

  return (
    <div className={stageClass}>
      <div className="reveal-card">
        <div className="reveal-top">
          <div
            className="reveal-art"
            style={!song.artworkUrl ? { background: song.accentColor } : undefined}
          >
            {song.artworkUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={song.artworkUrl} alt={`Sampul ${song.title}`} />
            ) : song.category === 'Klasik Dunia' ? (
              <Disc3 size={30} strokeWidth={2.2} />
            ) : (
              initial
            )}
          </div>
          <div className="reveal-meta">
            <div className={`reveal-status ${status}`}>
              {status === 'won' ? (
                <>
                  <CheckCircle2 size={14} />
                  <span>
                    Benar di {formatDurationLabel(winDurationSec ?? unlockedDuration)} · +{pointsEarned} poin
                  </span>
                </>
              ) : (
                <>
                  <XCircle size={14} />
                  <span>Kesempatan habis</span>
                </>
              )}
            </div>
            <h2 className="reveal-title">{song.title}</h2>
            <p className="reveal-artist">
              {song.artist} · {song.year}
            </p>
          </div>
        </div>

        <p className="reveal-trivia">{song.trivia}</p>
      </div>
    </div>
  );
}
