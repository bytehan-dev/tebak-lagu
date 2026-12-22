'use client';

import { RefreshCw, Volume2, X } from 'lucide-react';
import type {
  DifficultyId,
  GameStats,
  SongCategory,
  SongSource,
} from '@/types/game';
import { DIFFICULTY_PRESETS } from '@/types/game';
import { formatDurationLabel } from '@/lib/gameUtils';

export type ActiveModal = 'none' | 'settings' | 'stats' | 'help';

interface ModalsProps {
  activeModal: ActiveModal;
  onClose: () => void;
  source: SongSource;
  onChangeSource: (src: SongSource) => void;
  categoryFilter: 'Semua' | SongCategory;
  onChangeCategory: (cat: 'Semua' | SongCategory) => void;
  difficulty: DifficultyId;
  onChangeDifficulty: (diff: DifficultyId) => void;
  volume: number;
  onChangeVolume: (vol: number) => void;
  onReshuffle: () => void;
  stats: GameStats;
  stages: number[];
  onlineStatusNote: string | null;
  isLoadingOnline: boolean;
}

const STUDIO_CATEGORIES: Array<'Semua' | SongCategory> = [
  'Semua',
  'Nusantara',
  'Klasik Dunia',
  'Tradisional Dunia',
];

export function Modals({
  activeModal,
  onClose,
  source,
  onChangeSource,
  categoryFilter,
  onChangeCategory,
  difficulty,
  onChangeDifficulty,
  volume,
  onChangeVolume,
  onReshuffle,
  stats,
  stages,
  onlineStatusNote,
  isLoadingOnline,
}: ModalsProps) {
  if (activeModal === 'none') return null;

  const winRate =
    stats.played > 0 ? Math.round((stats.won / stats.played) * 100) : 0;
  const maxDist = Math.max(1, ...stats.distribution);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <h2 className="modal-title">
            {activeModal === 'settings'
              ? 'Pengaturan Permainan'
              : activeModal === 'stats'
              ? 'Statistik Pemain'
              : 'Cara Bermain'}
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Tutup jendela"
          >
            <X size={18} />
          </button>
        </div>

        {activeModal === 'settings' && (
          <>
            <div className="modal-section">
              <span className="modal-label">Sumber Lagu</span>
              <div className="option-grid">
                <button
                  id="opt-source-studio"
                  type="button"
                  className={`option-chip ${source === 'studio' ? 'is-active' : ''}`}
                  onClick={() => onChangeSource('studio')}
                >
                  <span className="option-chip-title">Koleksi Studio</span>
                  <span className="option-chip-desc">
                    16 lagu instan &amp; offline (Nusantara, Klasik, Dunia)
                  </span>
                </button>
                <button
                  id="opt-source-online"
                  type="button"
                  className={`option-chip ${source === 'online' ? 'is-active' : ''}`}
                  onClick={() => onChangeSource('online')}
                  disabled={isLoadingOnline}
                >
                  <span className="option-chip-title">
                    {isLoadingOnline ? 'Memuat...' : 'Pop Online'}
                  </span>
                  <span className="option-chip-desc">
                    Pratinjau 30 dtk via iTunes API (butuh internet)
                  </span>
                </button>
              </div>
              {onlineStatusNote && (
                <div className="info-banner">
                  <span>{onlineStatusNote}</span>
                </div>
              )}
            </div>

            {source === 'studio' && (
              <div className="modal-section">
                <span className="modal-label">Kategori Koleksi</span>
                <div className="chip-wrap">
                  {STUDIO_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`filter-pill ${
                        categoryFilter === cat ? 'is-active' : ''
                      }`}
                      onClick={() => onChangeCategory(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="modal-section">
              <span className="modal-label">Skala Bar Durasi</span>
              <div className="option-grid">
                {(Object.keys(DIFFICULTY_PRESETS) as DifficultyId[]).map((id) => {
                  const preset = DIFFICULTY_PRESETS[id];
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`option-chip ${difficulty === id ? 'is-active' : ''}`}
                      onClick={() => onChangeDifficulty(id)}
                    >
                      <span className="option-chip-title">{preset.label}</span>
                      <span className="option-chip-desc">{preset.description}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="modal-section">
              <span className="modal-label">Volume Audio</span>
              <div className="volume-row">
                <Volume2 size={18} style={{ color: 'var(--ink-secondary)' }} />
                <input
                  type="range"
                  className="volume-slider"
                  min={0}
                  max={100}
                  value={Math.round(volume * 100)}
                  onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
                  aria-label="Atur volume audio"
                />
                <span className="volume-val">{Math.round(volume * 100)}%</span>
              </div>
            </div>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                onReshuffle();
                onClose();
              }}
            >
              <RefreshCw size={15} />
              <span>Acak Ulang Semua Lagu</span>
            </button>
          </>
        )}

        {activeModal === 'stats' && (
          <>
            <div className="stats-summary-grid">
              <div className="stat-box">
                <div className="stat-num">{stats.played}</div>
                <div className="stat-lbl">Main</div>
              </div>
              <div className="stat-box">
                <div className="stat-num">{winRate}%</div>
                <div className="stat-lbl">Menang</div>
              </div>
              <div className="stat-box">
                <div className="stat-num">{stats.currentStreak}</div>
                <div className="stat-lbl">Streak</div>
              </div>
              <div className="stat-box">
                <div className="stat-num">{stats.bestStreak}</div>
                <div className="stat-lbl">Terbaik</div>
              </div>
            </div>

            <div className="modal-section">
              <span className="modal-label">
                Distribusi Tebakan Benar (Total {stats.totalScore} poin)
              </span>
              <div className="hist-list">
                {stages.map((sec, idx) => {
                  const count = stats.distribution[idx] ?? 0;
                  const pct = Math.max(count > 0 ? 14 : 10, (count / maxDist) * 100);
                  return (
                    <div key={sec} className="hist-row">
                      <span className="hist-label">{formatDurationLabel(sec)}</span>
                      <div className="hist-track">
                        <div
                          className={`hist-fill ${count === 0 ? 'is-zero' : ''}`}
                          style={{ width: `${pct}%` }}
                        >
                          {count}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {activeModal === 'help' && (
          <div className="help-list">
            <div className="help-item">
              <span className="help-badge">1</span>
              <p>
                Setiap ronde memilih <strong>satu lagu secara acak</strong> tanpa
                mengulang sebelum seluruh koleksi selesai dimainkan.
              </p>
            </div>
            <div className="help-item">
              <span className="help-badge">2</span>
              <p>
                Di dalam <strong>bar penuh</strong> (misalnya 16 detik), terdapat{' '}
                <strong>bar aktif</strong> yang mulai dari durasi sangat singkat:{' '}
                <strong>0,5 dtk → 1 dtk → 2 dtk → 5 dtk → 10 dtk → 16 dtk</strong>.
              </p>
            </div>
            <div className="help-item">
              <span className="help-badge">3</span>
              <p>
                Salah menebak atau menekan <strong>Lewati</strong> akan membuka bar
                durasi berikutnya agar kamu bisa mendengar lebih panjang. Makin cepat
                tepat, makin besar poinmu!
              </p>
            </div>
            <div className="help-item">
              <span className="help-badge">4</span>
              <p>
                Pilih mode <strong>Pilihan Ganda</strong> supaya praktis di HP, atau{' '}
                <strong>Ketik Judul</strong> untuk tantangan klasik. Di menu Pengaturan
                kamu juga bisa mencoba <strong>Pop Online</strong>.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
