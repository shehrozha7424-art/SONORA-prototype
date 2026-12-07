import React, { useMemo, useState } from 'react';
import { Pause, Play, RotateCcw, RotateCw, Search, Trash2, Upload } from 'lucide-react';
import { AudiobookItem } from '../types/sonora';
import { fmtTime } from '../utils/db';

interface AudiobooksLibraryProps {
  audiobooks: AudiobookItem[];
  activeMode: 'music' | 'audiobook' | null;
  activeId: string | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  speed: number;
  sleepMinutes: number;
  onPlayAudiobook: (id: string) => void;
  onTogglePlayPause: () => void;
  onSeek: (timeSec: number) => void;
  onSkip: (deltaSec: number) => void;
  onChangeSpeed: (speed: number) => void;
  onChangeSleep: (minutes: number) => void;
  onMoveToMusic: (id: string) => void;
  onDeleteAudiobook: (id: string) => void;
  onImportFiles: () => void;
}

type AbFilter = 'all' | 'demo' | 'imported';

export const AudiobooksLibrary: React.FC<AudiobooksLibraryProps> = ({
  audiobooks,
  activeMode,
  activeId,
  isPlaying,
  currentTime,
  duration,
  speed,
  sleepMinutes,
  onPlayAudiobook,
  onTogglePlayPause,
  onSeek,
  onSkip,
  onChangeSpeed,
  onChangeSleep,
  onMoveToMusic,
  onDeleteAudiobook,
  onImportFiles,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<AbFilter>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return audiobooks.filter((a) => {
      if (filter === 'demo' && a.source !== 'demo') return false;
      if (filter === 'imported' && a.source !== 'imported') return false;
      if (q && !a.title.toLowerCase().includes(q) && !a.author.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [audiobooks, search, filter]);

  const activeAb =
    activeMode === 'audiobook'
      ? audiobooks.find((a) => a.id === activeId) || audiobooks[0]
      : audiobooks[0];
  const isAbActive = activeMode === 'audiobook' && activeAb && activeId === activeAb.id;
  const displayDur = isAbActive ? duration || activeAb.duration : activeAb?.duration || 0;
  const displayCur = isAbActive ? currentTime : activeAb?.progressSeconds || 0;

  return (
    <div className="flex flex-col gap-3 h-full min-h-0">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search audiobooks..."
              className="bg-[var(--bg-surface)] border border-[var(--border)] focus:border-[var(--accent-border)] text-[var(--text-primary)] rounded-lg pl-8 pr-3 py-1.5 text-xs outline-none w-48"
            />
          </div>
          <div className="inline-flex bg-[var(--bg-surface)] border border-[var(--border)] rounded-lg p-0.5">
            {(['all', 'demo', 'imported'] as AbFilter[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-2.5 py-1 text-xs rounded-md cursor-pointer capitalize whitespace-nowrap ${
                  filter === tab
                    ? 'bg-[var(--accent-soft)] text-[var(--text-primary)] font-medium'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onImportFiles}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] border border-[var(--accent-border)] text-white text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Import Audiobooks</span>
        </button>
      </div>

      {/* Split Panel */}
      <div className="grid grid-cols-1 md:grid-cols-[1.25fr_1fr] gap-3 flex-1 min-h-0">
        {/* Audiobook Cards */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl flex flex-col min-h-0 overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-[var(--border)] text-xs font-semibold text-[var(--text-primary)] tabular-nums">
            Audiobook Library ({filtered.length})
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto sonora-scroll p-2.5">
            {filtered.length === 0 ? (
              <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                No audiobooks match your filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {filtered.map((ab) => {
                  const isAct = activeMode === 'audiobook' && activeId === ab.id;
                  const pct =
                    ab.duration > 0
                      ? Math.min(100, Math.round(((ab.progressSeconds || 0) / ab.duration) * 100))
                      : 0;
                  return (
                    <div
                      key={ab.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => onPlayAudiobook(ab.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') onPlayAudiobook(ab.id);
                      }}
                      className={`p-2.5 rounded-xl border flex gap-2.5 cursor-pointer transition-colors ${
                        isAct
                          ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                          : 'bg-[var(--bg-surface-2)] border-[var(--border)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <img
                        src={ab.coverDataUrl}
                        alt={ab.title}
                        className="w-14 h-14 rounded-md object-cover border border-[var(--border)] shrink-0"
                      />
                      <div className="flex-1 min-w-0 flex flex-col gap-1">
                        <div className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                          {ab.title}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] truncate">
                          {ab.author}
                        </div>
                        <div className="w-full h-1 bg-[var(--bg-os)] border border-[var(--border)] rounded-full overflow-hidden mt-1">
                          <div
                            className="h-full bg-[var(--accent)] rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[10.5px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                          <span>
                            {ab.progressSeconds > 1
                              ? `Resume ${fmtTime(ab.progressSeconds)}`
                              : fmtTime(ab.duration)}
                          </span>
                          <span>{ab.source === 'demo' ? 'Demo' : 'Imported'}</span>
                        </div>
                        {ab.source === 'imported' && (
                          <div className="flex gap-1.5 mt-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onMoveToMusic(ab.id);
                              }}
                              className="px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--bg-os)] text-[10.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                            >
                              Move to Music
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteAudiobook(ab.id);
                              }}
                              aria-label={`Remove ${ab.title}`}
                              className="w-6 h-6 rounded border border-rose-500/30 bg-rose-500/10 text-rose-300 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Audiobook Player Deck */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl p-4 flex flex-col items-center justify-center gap-2.5 overflow-y-auto sonora-scroll">
          {activeAb ? (
            <>
              <img
                src={activeAb.coverDataUrl}
                alt={activeAb.title}
                className="w-28 h-28 rounded-xl object-cover border border-[var(--border)] bg-[var(--bg-os)] shrink-0 block"
              />
              <div className="text-center w-full min-w-0">
                <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                  {activeAb.title}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                  {activeAb.author} · {activeAb.narrator}
                </p>
              </div>

              <div className="w-full">
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, Math.floor(displayDur))}
                  value={Math.floor(displayCur)}
                  onChange={(e) => {
                    if (isAbActive) onSeek(Number(e.target.value));
                  }}
                  aria-label="Seek audiobook position"
                  className="sonora-range w-full"
                />
                <div className="flex justify-between text-[11px] text-[var(--text-muted)] mt-1 font-mono-num">
                  <span>{fmtTime(displayCur)}</span>
                  <span>{fmtTime(displayDur)}</span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onSkip(-15)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[var(--border)] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-xs text-[var(--text-primary)] cursor-pointer tabular-nums"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>15s</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!isAbActive) onPlayAudiobook(activeAb.id);
                    else onTogglePlayPause();
                  }}
                  aria-label={isAbActive && isPlaying ? 'Pause' : 'Play'}
                  className="w-11 h-11 rounded-full border border-[var(--accent-border)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white flex items-center justify-center cursor-pointer"
                >
                  {isAbActive && isPlaying ? (
                    <Pause className="w-5 h-5" />
                  ) : (
                    <Play className="w-5 h-5 ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onSkip(30)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[var(--border)] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-xs text-[var(--text-primary)] cursor-pointer tabular-nums"
                >
                  <span>30s</span>
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 w-full text-xs text-[var(--text-secondary)]">
                <label className="flex items-center gap-1.5">
                  <span>Speed</span>
                  <select
                    value={speed}
                    onChange={(e) => onChangeSpeed(Number(e.target.value))}
                    className="bg-[var(--bg-os)] border border-[var(--border)] text-[var(--text-primary)] rounded-md px-2 py-1 text-xs outline-none"
                  >
                    {[0.75, 1.0, 1.25, 1.5, 1.75, 2.0].map((sp) => (
                      <option key={sp} value={sp}>
                        {sp}x
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-1.5">
                  <span>Sleep</span>
                  <select
                    value={sleepMinutes}
                    onChange={(e) => onChangeSleep(Number(e.target.value))}
                    className="bg-[var(--bg-os)] border border-[var(--border)] text-[var(--text-primary)] rounded-md px-2 py-1 text-xs outline-none"
                  >
                    {[0, 5, 15, 30, 45, 60].map((m) => (
                      <option key={m} value={m}>
                        {m === 0 ? 'Off' : `${m} min`}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-xs text-[var(--text-muted)]">
              No audiobooks available. Import audio files to begin.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
