'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Shuffle,
  SkipForward,
} from 'lucide-react';
import { STUDIO_SONGS } from '@/data/songs';
import {
  TebakNadaAudioEngine,
  generateDeterministicWaveform,
} from '@/lib/audioEngine';
import {
  buildChoiceOptions,
  buildShareSummary,
  createInitialStats,
  formatDurationLabel,
  loadStats,
  saveStats,
  shuffleItems,
} from '@/lib/gameUtils';
import { fetchOnlinePopSongs } from '@/lib/onlineSongs';
import type {
  DifficultyId,
  GameStats,
  GuessAttempt,
  GuessMode,
  RoundStatus,
  Song,
  SongCategory,
  SongSource,
} from '@/types/game';
import { DIFFICULTY_PRESETS } from '@/types/game';
import { Header } from '@/components/Header';
import { AudioStage } from '@/components/AudioStage';
import { DurationBar } from '@/components/DurationBar';
import { GuessControls } from '@/components/GuessControls';
import { type ActiveModal, Modals } from '@/components/Modals';

export function TebakNadaApp() {
  const engineRef = useRef<TebakNadaAudioEngine | null>(null);

  // Settings & song source
  const [source, setSource] = useState<SongSource>('studio');
  const [categoryFilter, setCategoryFilter] = useState<'Semua' | SongCategory>('Semua');
  const [difficulty, setDifficulty] = useState<DifficultyId>('klasik');
  const [guessMode, setGuessMode] = useState<GuessMode>('choice');
  const [volume, setVolume] = useState(0.85);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');

  // Song decks
  const [onlineSongs, setOnlineSongs] = useState<Song[]>([]);
  const [isLoadingOnline, setIsLoadingOnline] = useState(false);
  const [onlineStatusNote, setOnlineStatusNote] = useState<string | null>(null);

  const [deck, setDeck] = useState<Song[]>([]);
  const [deckCursor, setDeckCursor] = useState(0);
  const [roundNumber, setRoundNumber] = useState(1);

  // Active round state
  const [stageIndex, setStageIndex] = useState(0);
  const [status, setStatus] = useState<RoundStatus>('playing');
  const [attempts, setAttempts] = useState<GuessAttempt[]>([]);
  const [pointsEarned, setPointsEarned] = useState(0);
  const [winDurationSec, setWinDurationSec] = useState<number | null>(null);
  const [choiceOptions, setChoiceOptions] = useState<Song[]>([]);
  const [isShaking, setIsShaking] = useState(false);

  // Audio playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isFullPlayback, setIsFullPlayback] = useState(false);
  const [spectrum, setSpectrum] = useState<number[]>(() => Array(12).fill(0.08));
  const [waveform, setWaveform] = useState<number[]>(() =>
    generateDeterministicWaveform('tebak-nada-init', 16, 56)
  );
  const [audioError, setAudioError] = useState<string | null>(null);

  // Persistent stats & feedback toast
  const [stats, setStats] = useState<GameStats>(() => createInitialStats(6));
  const [toast, setToast] = useState<string | null>(null);
  const [hasCopied, setHasCopied] = useState(false);

  const preset = DIFFICULTY_PRESETS[difficulty];
  const stages = preset.stages;
  const fullDuration = stages[stages.length - 1] ?? 16;

  const activePool = useMemo(() => {
    if (source === 'online' && onlineSongs.length >= 4) {
      return onlineSongs;
    }
    if (categoryFilter === 'Semua') {
      return STUDIO_SONGS;
    }
    const filtered = STUDIO_SONGS.filter((s) => s.category === categoryFilter);
    return filtered.length >= 4 ? filtered : STUDIO_SONGS;
  }, [source, onlineSongs, categoryFilter]);

  const currentSong = deck[deckCursor] ?? null;
  const unlockedDuration =
    status === 'playing' ? (stages[stageIndex] ?? stages[0]) : fullDuration;

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2400);
  }, []);

  const resetRoundForSong = useCallback((song: Song, pool: Song[]) => {
    engineRef.current?.stop();
    setStageIndex(0);
    setStatus('playing');
    setAttempts([]);
    setPointsEarned(0);
    setWinDurationSec(null);
    setCurrentTime(0);
    setIsFullPlayback(false);
    setAudioError(null);
    setHasCopied(false);
    setChoiceOptions(buildChoiceOptions(song, pool));
    setWaveform(generateDeterministicWaveform(song.id, 16, 56));
  }, []);

  const applyPool = useCallback(
    (pool: Song[], resetRoundCount = false) => {
      const shuffled = shuffleItems(pool);
      setDeck(shuffled);
      setDeckCursor(0);
      if (resetRoundCount) {
        setRoundNumber(1);
      }
      if (shuffled[0]) {
        resetRoundForSong(shuffled[0], pool);
      }
    },
    [resetRoundForSong]
  );

  // Initialize Audio Engine, saved stats, and initial random deck once on mount
  useEffect(() => {
    const engine = new TebakNadaAudioEngine();
    engine.setCallbacks({
      onProgress: (snap) => {
        setIsPlaying(snap.isPlaying);
        setCurrentTime(snap.currentTime);
        setIsFullPlayback(snap.isFullPlayback);
      },
      onSpectrum: (levels) => {
        setSpectrum(levels);
      },
    });
    engineRef.current = engine;

    const initTimer = window.setTimeout(() => {
      setStats(loadStats(6));
      applyPool(STUDIO_SONGS, true);
    }, 0);

    return () => {
      window.clearTimeout(initTimer);
      engine.dispose();
      engineRef.current = null;
    };
  }, [applyPool]);

  useEffect(() => {
    engineRef.current?.setVolume(volume);
  }, [volume]);

  const handleChangeCategory = useCallback(
    (nextCategory: 'Semua' | SongCategory) => {
      setCategoryFilter(nextCategory);
      if (source === 'studio') {
        const filtered =
          nextCategory === 'Semua'
            ? STUDIO_SONGS
            : STUDIO_SONGS.filter((s) => s.category === nextCategory);
        const nextPool = filtered.length >= 4 ? filtered : STUDIO_SONGS;
        applyPool(nextPool, true);
      }
    },
    [source, applyPool]
  );

  // Pre-render studio song buffer to extract REAL audio waveform immediately
  useEffect(() => {
    if (!currentSong || currentSong.source !== 'studio') return;
    let cancelled = false;
    const engine = engineRef.current;
    if (!engine) return;

    void engine
      .getSongBuffer(currentSong, fullDuration)
      .then(() => {
        if (cancelled) return;
        setWaveform(engine.getWaveform(currentSong, fullDuration));
      })
      .catch(() => {
        // Keep deterministic waveform silently
      });

    return () => {
      cancelled = true;
    };
  }, [currentSong, fullDuration]);

  const handlePlayDuration = useCallback(
    async (durationSec: number, playFull = false) => {
      if (!currentSong || !engineRef.current) return;
      setAudioError(null);
      try {
        await engineRef.current.playSnippet(
          currentSong,
          durationSec,
          fullDuration,
          playFull
        );
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Audio tidak dapat diputar. Periksa volume atau izin browser.';
        setAudioError(msg);
      }
    },
    [currentSong, fullDuration]
  );

  const handleTogglePlay = useCallback(() => {
    if (!engineRef.current || !currentSong) return;
    if (isPlaying) {
      engineRef.current.stop();
      return;
    }
    const wantFull = status !== 'playing';
    void handlePlayDuration(wantFull ? fullDuration : unlockedDuration, wantFull);
  }, [isPlaying, status, fullDuration, unlockedDuration, handlePlayDuration, currentSong]);

  const commitRoundResult = useCallback(
    (won: boolean, finalStageIdx: number, earned: number) => {
      setStats((prev) => {
        const nextDist = [...prev.distribution];
        if (won && finalStageIdx >= 0 && finalStageIdx < nextDist.length) {
          nextDist[finalStageIdx] += 1;
        }
        const nextStreak = won ? prev.currentStreak + 1 : 0;
        const next: GameStats = {
          played: prev.played + 1,
          won: prev.won + (won ? 1 : 0),
          currentStreak: nextStreak,
          bestStreak: Math.max(prev.bestStreak, nextStreak),
          totalScore: prev.totalScore + earned,
          distribution: nextDist,
        };
        saveStats(next);
        return next;
      });
    },
    []
  );

  const handleSkip = useCallback(() => {
    if (status !== 'playing' || !currentSong) return;
    engineRef.current?.stop();

    const curDuration = stages[stageIndex] ?? stages[0];
    const nextAttempts: GuessAttempt[] = [
      ...attempts,
      { stageIndex, durationSec: curDuration, kind: 'skip' },
    ];
    setAttempts(nextAttempts);

    if (stageIndex + 1 >= stages.length) {
      setStatus('lost');
      setPointsEarned(0);
      commitRoundResult(false, stageIndex, 0);
      return;
    }

    const nextIdx = stageIndex + 1;
    setStageIndex(nextIdx);
    const nextDuration = stages[nextIdx];
    void handlePlayDuration(nextDuration, false);
  }, [status, currentSong, stages, stageIndex, attempts, commitRoundResult, handlePlayDuration]);

  const handleGuessSong = useCallback(
    (picked: Song) => {
      if (status !== 'playing' || !currentSong) return;
      const curDuration = stages[stageIndex] ?? stages[0];

      if (picked.id === currentSong.id) {
        const earned = preset.points[stageIndex] ?? 150;
        setAttempts((prev) => [
          ...prev,
          {
            stageIndex,
            durationSec: curDuration,
            kind: 'correct',
            guessText: picked.title,
            guessedSongId: picked.id,
          },
        ]);
        setStatus('won');
        setPointsEarned(earned);
        setWinDurationSec(curDuration);
        commitRoundResult(true, stageIndex, earned);
        showToast(`Mantap! +${earned} poin`);
        void handlePlayDuration(fullDuration, true);
        return;
      }

      // Wrong guess -> shake & unlock next bar
      setIsShaking(true);
      window.setTimeout(() => setIsShaking(false), 360);
      engineRef.current?.stop();

      setAttempts((prev) => [
        ...prev,
        {
          stageIndex,
          durationSec: curDuration,
          kind: 'wrong',
          guessText: picked.title,
          guessedSongId: picked.id,
        },
      ]);

      if (stageIndex + 1 >= stages.length) {
        setStatus('lost');
        setPointsEarned(0);
        commitRoundResult(false, stageIndex, 0);
        return;
      }

      const nextIdx = stageIndex + 1;
      setStageIndex(nextIdx);
      showToast(`Belum tepat — dibuka ${formatDurationLabel(stages[nextIdx])}`);
    },
    [
      status,
      currentSong,
      stages,
      stageIndex,
      preset.points,
      commitRoundResult,
      showToast,
      handlePlayDuration,
      fullDuration,
    ]
  );

  const handleNextRandomSong = useCallback(() => {
    if (activePool.length === 0) return;
    let nextDeck = deck;
    let nextCursor = deckCursor + 1;

    if (nextCursor >= nextDeck.length) {
      // Avoid repeating the immediately previous song when reshuffling
      let fresh = shuffleItems(activePool);
      if (fresh.length > 1 && currentSong && fresh[0].id === currentSong.id) {
        fresh = [...fresh.slice(1), fresh[0]];
      }
      nextDeck = fresh;
      nextCursor = 0;
      setDeck(nextDeck);
      showToast('Semua lagu selesai — diacak ulang!');
    }

    setDeckCursor(nextCursor);
    setRoundNumber((r) => r + 1);
    resetRoundForSong(nextDeck[nextCursor], activePool);
  }, [activePool, deck, deckCursor, currentSong, resetRoundForSong, showToast]);

  const handleReshuffleAll = useCallback(() => {
    const fresh = shuffleItems(activePool);
    setDeck(fresh);
    setDeckCursor(0);
    setRoundNumber(1);
    if (fresh[0]) {
      resetRoundForSong(fresh[0], activePool);
    }
    showToast('Antrean lagu berhasil diacak ulang');
  }, [activePool, resetRoundForSong, showToast]);

  const handleChangeSource = useCallback(
    async (nextSource: SongSource) => {
      if (nextSource === 'studio') {
        setSource('studio');
        setOnlineStatusNote(null);
        const filtered =
          categoryFilter === 'Semua'
            ? STUDIO_SONGS
            : STUDIO_SONGS.filter((s) => s.category === categoryFilter);
        applyPool(filtered.length >= 4 ? filtered : STUDIO_SONGS, true);
        return;
      }

      setIsLoadingOnline(true);
      setOnlineStatusNote(null);
      try {
        const fetched = await fetchOnlinePopSongs();
        setOnlineSongs(fetched);
        setSource('online');
        applyPool(fetched, true);
        setOnlineStatusNote(`Berhasil memuat ${fetched.length} lagu pop online.`);
        showToast('Mode Pop Online aktif!');
      } catch {
        setSource('studio');
        setOnlineStatusNote(
          'Mode Pop Online tidak bisa dijangkau saat ini. Tetap menggunakan Koleksi Studio.'
        );
      } finally {
        setIsLoadingOnline(false);
      }
    },
    [categoryFilter, applyPool, showToast]
  );

  const handleShare = useCallback(async () => {
    if (!currentSong) return;
    const text = buildShareSummary(
      currentSong,
      attempts,
      stages.length,
      status === 'won',
      winDurationSec ?? unlockedDuration
    );

    try {
      await navigator.clipboard.writeText(text);
      setHasCopied(true);
      showToast('Skor disalin ke clipboard!');
      window.setTimeout(() => setHasCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setHasCopied(true);
        showToast('Skor disalin ke clipboard!');
      } catch {
        showToast('Tidak dapat menyalin otomatis');
      } finally {
        document.body.removeChild(textarea);
      }
    }
  }, [currentSong, attempts, stages.length, status, winDurationSec, unlockedDuration, showToast]);

  // Desktop keyboard shortcuts (Space play/pause, N next round)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeModal !== 'none') {
        if (e.key === 'Escape') setActiveModal('none');
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key.toLowerCase() === 'n' && status !== 'playing') {
        handleNextRandomSong();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, handleTogglePlay, status, handleNextRandomSong]);

  const nextStageDuration =
    stageIndex + 1 < stages.length ? stages[stageIndex + 1] : null;

  return (
    <main className="app-shell">
      <Header
        streak={stats.currentStreak}
        score={stats.totalScore}
        onOpenStats={() => setActiveModal('stats')}
        onOpenSettings={() => setActiveModal('settings')}
        onOpenHelp={() => setActiveModal('help')}
      />

      <div className="studio-deck">
        {/* Top Meta Bar */}
        <div className="deck-meta">
          <div className="round-label">
            <span className="round-index">
              #{roundNumber} · {deck.length > 0 ? deckCursor + 1 : 0}/{deck.length}
            </span>
            <span className="deck-category">
              {source === 'online'
                ? 'Pop Online'
                : categoryFilter === 'Semua'
                ? 'Koleksi Acak'
                : categoryFilter}
            </span>
          </div>

          <button
            id="btn-skip-song-random"
            type="button"
            className="shuffle-btn"
            onClick={handleNextRandomSong}
            title="Ganti lagu acak lain"
          >
            <Shuffle size={13} />
            <span>Acak Lain</span>
          </button>
        </div>

        {/* Audio Stage / Song Reveal */}
        <AudioStage
          song={currentSong}
          status={status}
          isPlaying={isPlaying}
          spectrum={spectrum}
          unlockedDuration={unlockedDuration}
          pointsEarned={pointsEarned}
          winDurationSec={winDurationSec}
          isLoadingOnline={isLoadingOnline}
        />

        {/* Signature Full Bar + Active Inner Duration Bar */}
        <DurationBar
          stages={stages}
          stageIndex={stageIndex}
          status={status}
          waveform={waveform}
          currentTime={currentTime}
          isPlaying={isPlaying}
          isFullPlayback={isFullPlayback}
          attempts={attempts}
          onPlayStage={(sec) => void handlePlayDuration(sec, sec >= fullDuration)}
        />

        {audioError && (
          <div className="notice-banner" role="alert">
            <AlertCircle size={16} />
            <span>{audioError}</span>
          </div>
        )}

        {/* Primary Transport Row */}
        <div className="transport-row">
          <button
            id="btn-play-toggle"
            type="button"
            className={`play-btn-main ${isPlaying ? 'is-playing' : ''} ${
              status === 'won' ? 'is-won' : ''
            }`}
            onClick={handleTogglePlay}
            aria-label={isPlaying ? 'Hentikan audio' : 'Putar cuplikan lagu'}
            disabled={!currentSong}
          >
            {isPlaying ? (
              <Pause size={26} fill="currentColor" strokeWidth={1.8} />
            ) : (
              <Play size={26} fill="currentColor" strokeWidth={1.8} style={{ marginLeft: 3 }} />
            )}
          </button>

          {status === 'playing' ? (
            <>
              <button
                id="btn-skip-duration"
                type="button"
                className="skip-btn"
                onClick={handleSkip}
                disabled={!currentSong}
              >
                <span className="skip-btn-title">
                  <SkipForward size={15} />
                  <span>{nextStageDuration !== null ? 'Lewati' : 'Menyerah'}</span>
                </span>
                <span className="skip-btn-sub">
                  {nextStageDuration !== null
                    ? `Buka bar ${formatDurationLabel(nextStageDuration)}`
                    : 'Lihat jawaban lagu'}
                </span>
              </button>

              <button
                id="btn-replay-clip"
                type="button"
                className="replay-pill"
                onClick={() => void handlePlayDuration(unlockedDuration, false)}
                aria-label="Ulangi cuplikan dari awal"
                title="Ulangi dari awal"
                disabled={!currentSong}
              >
                <RotateCcw size={16} />
              </button>
            </>
          ) : (
            <button
              id="btn-play-full"
              type="button"
              className="skip-btn"
              onClick={() => void handlePlayDuration(fullDuration, true)}
            >
              <span className="skip-btn-title">Putar Penuh</span>
              <span className="skip-btn-sub">
                Dengarkan {formatDurationLabel(fullDuration)} lengkap
              </span>
            </button>
          )}
        </div>

        {/* Guessing Controls OR Post-Round Actions */}
        {status === 'playing' ? (
          <GuessControls
            guessMode={guessMode}
            onChangeMode={setGuessMode}
            songPool={activePool}
            choiceOptions={choiceOptions}
            attempts={attempts}
            isShaking={isShaking}
            onGuessSong={handleGuessSong}
          />
        ) : (
          <div className="result-actions">
            <button
              id="btn-next-random"
              type="button"
              className="next-song-btn"
              onClick={handleNextRandomSong}
            >
              <span>Lagu Acak Berikutnya</span>
              <ArrowRight size={18} strokeWidth={2.5} />
            </button>

            <div className="result-secondary-row">
              <button
                id="btn-share-result"
                type="button"
                className="secondary-btn"
                onClick={() => void handleShare()}
              >
                {hasCopied ? <Check size={16} /> : <Share2 size={16} />}
                <span>{hasCopied ? 'Tersalin!' : 'Bagikan Skor'}</span>
              </button>
              <button
                id="btn-open-stats-inline"
                type="button"
                className="secondary-btn"
                onClick={() => setActiveModal('stats')}
              >
                <span>Lihat Statistik</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <footer className="app-footer">
        <span>{activePool.length} lagu acak</span>
        <span>·</span>
        <span>Spasi: Putar</span>
        <span>·</span>
        <span>{source === 'studio' ? 'Audio Studio Offline' : 'iTunes Preview'}</span>
      </footer>

      <Modals
        activeModal={activeModal}
        onClose={() => setActiveModal('none')}
        source={source}
        onChangeSource={(src) => void handleChangeSource(src)}
        categoryFilter={categoryFilter}
        onChangeCategory={handleChangeCategory}
        difficulty={difficulty}
        onChangeDifficulty={setDifficulty}
        volume={volume}
        onChangeVolume={setVolume}
        onReshuffle={handleReshuffleAll}
        stats={stats}
        stages={stages}
        onlineStatusNote={onlineStatusNote}
        isLoadingOnline={isLoadingOnline}
      />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </main>
  );
}
