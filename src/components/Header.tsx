'use client';

import { AudioLines, BarChart3, Flame, HelpCircle, SlidersHorizontal } from 'lucide-react';

interface HeaderProps {
  streak: number;
  score: number;
  onOpenStats: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
}

export function Header({
  streak,
  score,
  onOpenStats,
  onOpenSettings,
  onOpenHelp,
}: HeaderProps) {
  return (
    <header className="app-header">
      <div className="brand-group">
        <div className="brand-mark" aria-hidden="true">
          <AudioLines size={19} strokeWidth={2.4} />
        </div>
        <div>
          <h1 className="brand-title">Tebak Nada</h1>
          <p className="brand-sub">Tebak lagu acak</p>
        </div>
      </div>

      <div className="header-actions">
        <div className="stat-chip" title="Streak menang beruntun">
          <Flame size={14} strokeWidth={2.4} />
          <span>{streak}</span>
        </div>

        <button
          id="btn-open-stats"
          type="button"
          className="icon-btn"
          onClick={onOpenStats}
          aria-label="Lihat statistik permainan"
          title={`Statistik · ${score} poin`}
        >
          <BarChart3 size={18} />
        </button>

        <button
          id="btn-open-settings"
          type="button"
          className="icon-btn"
          onClick={onOpenSettings}
          aria-label="Pengaturan lagu dan durasi"
          title="Pengaturan"
        >
          <SlidersHorizontal size={18} />
        </button>

        <button
          id="btn-open-help"
          type="button"
          className="icon-btn"
          onClick={onOpenHelp}
          aria-label="Cara bermain"
          title="Cara bermain"
        >
          <HelpCircle size={18} />
        </button>
      </div>
    </header>
  );
}
