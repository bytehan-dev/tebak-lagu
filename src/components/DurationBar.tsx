'use client';

import type { GuessAttempt, RoundStatus } from '@/types/game';
import { formatDurationLabel, formatLiveTimer } from '@/lib/gameUtils';

interface DurationBarProps {
  stages: number[];
  stageIndex: number;
  status: RoundStatus;
  waveform: number[];
  currentTime: number;
  isPlaying: boolean;
  isFullPlayback: boolean;
  attempts: GuessAttempt[];
  onPlayStage: (durationSec: number) => void;
}

export function DurationBar({
  stages,
  stageIndex,
  status,
  waveform,
  currentTime,
  isPlaying,
  isFullPlayback,
  attempts,
  onPlayStage,
}: DurationBarProps) {
  const fullDuration = stages[stages.length - 1] ?? 16;
  const unlockedDuration =
    status === 'playing' ? (stages[stageIndex] ?? stages[0]) : fullDuration;

  const unlockedPct = Math.min(100, Math.max(0, (unlockedDuration / fullDuration) * 100));
  const playedRatio = Math.min(1, Math.max(0, currentTime / fullDuration));
  const playedPct = playedRatio * 100;

  // Keep callout pill safely inside horizontal edges even at 0.5s (3.1%)
  const clampedCalloutLeft = Math.max(9, Math.min(91, unlockedPct));
  const calloutPinOffset =
    unlockedPct < 9 ? `${Math.max(18, (unlockedPct / 9) * 50)}%` : unlockedPct > 91 ? `${Math.min(82, 50 + ((unlockedPct - 91) / 9) * 32)}%` : '50%';

  const statusClass = status === 'won' ? 'won' : status === 'lost' ? 'lost' : '';
  const displayTarget = isFullPlayback ? fullDuration : unlockedDuration;

  return (
    <section className="duration-section" aria-label="Bar durasi cuplikan lagu">
      <div className="duration-header">
        <div className="duration-now">
          <span className="timer-value">{formatLiveTimer(currentTime)}</span>
          <span className="timer-sep">/</span>
          <span className={`timer-unlocked ${statusClass}`}>
            {formatDurationLabel(displayTarget)}
          </span>
        </div>
        <span className="timer-full-label">
          Bar penuh {formatDurationLabel(fullDuration)}
        </span>
      </div>

      <div className="bar-wrap">
        {/* Floating indicator pointing at the active inner bar boundary */}
        <div
          className={`bar-callout ${statusClass}`}
          style={
            {
              left: `${clampedCalloutLeft}%`,
              '--pin-offset': calloutPinOffset,
            } as React.CSSProperties
          }
        >
          {status === 'playing'
            ? `Aktif: ${formatDurationLabel(unlockedDuration)}`
            : `Penuh: ${formatDurationLabel(fullDuration)}`}
        </div>

        {/* Full track bar containing the proportional unlocked inner bar */}
        <div
          className="full-bar"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={fullDuration}
          aria-valuenow={unlockedDuration}
          aria-label={`Durasi terbuka ${formatDurationLabel(unlockedDuration)} dari ${formatDurationLabel(fullDuration)}`}
        >
          {/* Inner active unlocked duration bar */}
          <div
            className={`inner-unlocked-bar ${statusClass}`}
            style={{ width: `${unlockedPct}%` }}
          />

          {/* Live playback progress tint inside the unlocked bar */}
          <div
            className={`inner-played-fill ${statusClass}`}
            style={{ width: `${playedPct}%` }}
          />

          {/* Real audio waveform envelope sticks */}
          <div className="waveform-layer" aria-hidden="true">
            {waveform.map((amp, idx) => {
              const barPosPct = ((idx + 0.5) / waveform.length) * 100;
              const inUnlocked = barPosPct <= Math.max(unlockedPct, 2.5);
              const inPlayed = (isPlaying || currentTime > 0.02) && barPosPct <= playedPct;
              const stickClasses = [
                'wave-stick',
                inUnlocked ? 'in-unlocked' : '',
                inPlayed ? `in-played ${statusClass}` : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <span
                  key={idx}
                  className={stickClasses}
                  style={{ height: `${Math.round(Math.max(16, amp * 82))}%` }}
                />
              );
            })}
          </div>

          {/* Vertical tick marks for each stage boundary */}
          {stages.slice(0, -1).map((sec) => {
            const leftPct = (sec / fullDuration) * 100;
            return (
              <span
                key={sec}
                className="stage-tick"
                style={{ left: `${leftPct}%` }}
                aria-hidden="true"
              />
            );
          })}

          {/* Smooth live playhead needle */}
          {(isPlaying || currentTime > 0.02) && (
            <span
              className="playhead-needle"
              style={{ left: `${Math.min(99.5, playedPct)}%` }}
              aria-hidden="true"
            />
          )}
        </div>
      </div>

      {/* 6-step duration pills (tappable for unlocked stages) */}
      <div className="stage-grid" role="group" aria-label="Tahap durasi lagu">
        {stages.map((sec, idx) => {
          const attempt = attempts.find((a) => a.stageIndex === idx);
          const isUnlocked = status !== 'playing' || idx <= stageIndex;
          const isActive = status === 'playing' && idx === stageIndex;

          const pillClass = [
            'stage-pill',
            isUnlocked ? 'is-unlocked' : '',
            isActive ? 'is-active' : '',
            attempt?.kind === 'skip' ? 'is-skipped' : '',
            attempt?.kind === 'wrong' ? 'is-wrong' : '',
            attempt?.kind === 'correct' ? 'is-correct' : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <button
              key={sec}
              id={`stage-pill-${idx}`}
              type="button"
              className={pillClass}
              disabled={!isUnlocked}
              onClick={() => onPlayStage(sec)}
              title={
                isUnlocked
                  ? `Putar cuplikan ${formatDurationLabel(sec)}`
                  : `Terbuka di tahap ${idx + 1}`
              }
            >
              {formatDurationLabel(sec, false)}s
            </button>
          );
        })}
      </div>

      <div className="bar-hint-row">
        <span>
          {status === 'playing'
            ? `Tahap ${stageIndex + 1} dari ${stages.length}`
            : status === 'won'
            ? 'Semua durasi terbuka — tekan tombol Putar untuk mendengar penuh'
            : 'Jawaban terbuka — dengarkan lagu penuh di atas'}
        </span>
        <span>Ketuk tahap untuk putar</span>
      </div>
    </section>
  );
}
