'use client';

import { useMemo, useState } from 'react';
import {
  Check,
  Keyboard,
  ListChecks,
  Search,
  SkipForward,
  X,
} from 'lucide-react';
import type { GuessAttempt, GuessMode, Song } from '@/types/game';
import { formatDurationLabel, matchSongs } from '@/lib/gameUtils';

interface GuessControlsProps {
  guessMode: GuessMode;
  onChangeMode: (mode: GuessMode) => void;
  songPool: Song[];
  choiceOptions: Song[];
  attempts: GuessAttempt[];
  isShaking: boolean;
  onGuessSong: (song: Song) => void;
}

export function GuessControls({
  guessMode,
  onChangeMode,
  songPool,
  choiceOptions,
  attempts,
  isShaking,
  onGuessSong,
}: GuessControlsProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);

  const wrongIds = useMemo(
    () =>
      new Set(
        attempts
          .filter((a) => a.kind === 'wrong' && a.guessedSongId)
          .map((a) => a.guessedSongId as string)
      ),
    [attempts]
  );

  const filteredSongs = useMemo(
    () => matchSongs(songPool, query, 6),
    [songPool, query]
  );

  const handleSubmitText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    const picked = filteredSongs[highlightIdx] ?? filteredSongs[0];
    if (picked) {
      onGuessSong(picked);
      setQuery('');
      setIsOpen(false);
      setHighlightIdx(0);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setIsOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((prev) => Math.min(filteredSongs.length - 1, prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((prev) => Math.max(0, prev - 1));
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <section className={`guess-area ${isShaking ? 'is-shaking' : ''}`} aria-label="Area tebakan lagu">
      <div className="mode-switch" role="tablist" aria-label="Cara menebak">
        <button
          id="tab-mode-choice"
          type="button"
          role="tab"
          aria-selected={guessMode === 'choice'}
          className={`mode-tab ${guessMode === 'choice' ? 'is-active' : ''}`}
          onClick={() => onChangeMode('choice')}
        >
          <ListChecks size={15} />
          <span>Pilihan Ganda</span>
        </button>
        <button
          id="tab-mode-type"
          type="button"
          role="tab"
          aria-selected={guessMode === 'type'}
          className={`mode-tab ${guessMode === 'type' ? 'is-active' : ''}`}
          onClick={() => onChangeMode('type')}
        >
          <Keyboard size={15} />
          <span>Ketik Judul</span>
        </button>
      </div>

      {guessMode === 'choice' ? (
        <div className="choice-grid">
          {choiceOptions.map((opt, idx) => {
            const eliminated = wrongIds.has(opt.id);
            return (
              <button
                key={opt.id}
                id={`choice-option-${idx}`}
                type="button"
                disabled={eliminated}
                className={`choice-btn ${eliminated ? 'is-eliminated' : ''}`}
                onClick={() => onGuessSong(opt)}
              >
                <span className="choice-title">{opt.title}</span>
                <span className="choice-artist">{opt.artist}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <form className="search-wrap" onSubmit={handleSubmitText} autoComplete="off">
          <div className="search-row">
            <Search size={17} className="search-icon" aria-hidden="true" />
            <input
              id="guess-search-input"
              type="text"
              className="search-input"
              placeholder="Ketik judul lagu atau pencipta..."
              value={query}
              onFocus={() => setIsOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setHighlightIdx(0);
                setIsOpen(true);
              }}
              onKeyDown={handleKeyDown}
              aria-label="Cari dan tebak judul lagu"
            />
            <button
              id="btn-submit-guess"
              type="submit"
              className="submit-btn"
              disabled={!query.trim() || filteredSongs.length === 0}
            >
              Tebak
            </button>
          </div>

          {isOpen && (
            <div className="autocomplete-list" role="listbox" aria-label="Saran judul lagu">
              {filteredSongs.length > 0 ? (
                filteredSongs.map((song, idx) => (
                  <button
                    key={song.id}
                    type="button"
                    role="option"
                    aria-selected={idx === highlightIdx}
                    className={`autocomplete-item ${
                      idx === highlightIdx ? 'is-selected' : ''
                    }`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onGuessSong(song);
                      setQuery('');
                      setIsOpen(false);
                      setHighlightIdx(0);
                    }}
                  >
                    <span className="ac-title">{song.title}</span>
                    <span className="ac-meta">{song.artist}</span>
                  </button>
                ))
              ) : (
                <div className="autocomplete-item">
                  <span className="ac-meta">Judul lagu tidak ditemukan di daftar.</span>
                </div>
              )}
            </div>
          )}
        </form>
      )}

      {attempts.length > 0 && (
        <div className="attempts-list" aria-label="Riwayat tebakan ronde ini">
          {attempts.map((attempt, idx) => (
            <div key={`${attempt.stageIndex}-${idx}`} className="attempt-row">
              <div className="attempt-left">
                <span className={`attempt-dot ${attempt.kind}`} aria-hidden="true">
                  {attempt.kind === 'correct' ? (
                    <Check size={12} strokeWidth={3} />
                  ) : attempt.kind === 'wrong' ? (
                    <X size={12} strokeWidth={3} />
                  ) : (
                    <SkipForward size={11} strokeWidth={2.5} />
                  )}
                </span>
                <span className="attempt-text">
                  {attempt.kind === 'skip'
                    ? 'Dilewati untuk tambah durasi'
                    : attempt.guessText ?? 'Tebakan'}
                </span>
              </div>
              <span className="attempt-time">
                {formatDurationLabel(attempt.durationSec)}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
