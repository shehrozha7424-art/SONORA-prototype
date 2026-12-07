import React, { useMemo, useState } from 'react';
import {
  ArrowUp,
  ListPlus,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { MusicTrack, RepeatMode } from '../types/sonora';
import { fmtTime } from '../utils/db';

interface MusicPlayerProps {
  tracks: MusicTrack[];
  activeMode: 'music' | 'audiobook' | null;
  activeTrackId: string | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeat: RepeatMode;
  queue: string[];
  volume: number;
  onPlayTrack: (trackId: string, queueIds?: string[]) => void;
  onTogglePlayPause: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (timeSec: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onVolumeChange: (val: number) => void;
  onAddToQueue: (trackId: string) => void;
  onMoveQueueUp: (index: number) => void;
  onRemoveFromQueue: (index: number) => void;
  onOpenAddToPlaylist: (trackId: string) => void;
  onMoveToAudiobooks: (trackId: string) => void;
  onDeleteTrack: (trackId: string) => void;
  onImportFiles: () => void;
}

type MusicFilter = 'all' | 'demo' | 'imported';

export const MusicPlayer: React.FC<MusicPlayerProps> = ({
  tracks,
  activeMode,
  activeTrackId,
  isPlaying,
  currentTime,
  duration,
  shuffle,
  repeat,
  queue,
  volume,
  onPlayTrack,
  onTogglePlayPause,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onVolumeChange,
  onAddToQueue,
  onMoveQueueUp,
  onRemoveFromQueue,
  onOpenAddToPlaylist,
  onMoveToAudiobooks,
  onDeleteTrack,
  onImportFiles,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<MusicFilter>('all');
  const [queueOpen, setQueueOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tracks.filter((m) => {
      if (filter === 'demo' && m.source !== 'demo') return false;
      if (filter === 'imported' && m.source !== 'imported') return false;
      if (q && !m.title.toLowerCase().includes(q) && !m.artist.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [tracks, search, filter]);

  const activeTrack =
    activeMode === 'music' ? tracks.find((t) => t.id === activeTrackId) || tracks[0] : tracks[0];
  const isMusicActive = activeMode === 'music' && activeTrack && activeTrackId === activeTrack.id;
  const displayDur = isMusicActive ? duration || activeTrack.duration : activeTrack?.duration || 0;
  const displayCur = isMusicActive ? currentTime : 0;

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
              placeholder="Search songs or artists..."
              className="bg-[var(--bg-surface)] border border-[var(--border)] focus:border-[var(--accent-border)] text-[var(--text-primary)] rounded-lg pl-8 pr-3 py-1.5 text-xs outline-none w-48"
            />
          </div>
          <div className="inline-flex bg-[var(--bg-surface)] border border-[var(--border)] rounded-lg p-0.5">
            {(['all', 'demo', 'imported'] as MusicFilter[]).map((tab) => (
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
          <span>Import Audio</span>
        </button>
      </div>

      {/* Split Panel: Track List / Queue + Full Player */}
      <div className="grid grid-cols-1 md:grid-cols-[1.25fr_1fr] gap-3 flex-1 min-h-0">
        {/* Track List or Queue */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl flex flex-col min-h-0 overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-[var(--border)] flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text-primary)] tabular-nums">
              {queueOpen ? `Playback Queue (${queue.length})` : `Tracks (${filtered.length})`}
            </span>
            <button
              type="button"
              onClick={() => setQueueOpen((v) => !v)}
              className={`px-2.5 py-1 rounded-md border text-xs cursor-pointer tabular-nums ${
                queueOpen
                  ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--text-primary)]'
                  : 'bg-[var(--bg-surface-2)] border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {queueOpen ? 'Back to Tracks' : `Queue (${queue.length})`}
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto sonora-scroll p-2 flex flex-col gap-1">
            {queueOpen ? (
              queue.length === 0 ? (
                <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                  Queue is empty.
                </div>
              ) : (
                queue.map((id, idx) => {
                  const t = tracks.find((item) => item.id === id);
                  if (!t) return null;
                  const cur = activeMode === 'music' && activeTrackId === id;
                  return (
                    <div
                      key={`${id}-${idx}`}
                      className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg border ${
                        cur
                          ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                          : 'border-transparent hover:bg-[var(--bg-surface-2)]'
                      }`}
                    >
                      <span className="text-[11px] text-[var(--text-muted)] w-5 tabular-nums">
                        {idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => onPlayTrack(id)}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                          {t.title}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] truncate">
                          {t.artist}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onMoveQueueUp(idx)}
                        title="Move up"
                        className="w-7 h-7 rounded border border-[var(--border)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveFromQueue(idx)}
                        title="Remove from queue"
                        className="w-7 h-7 rounded border border-rose-500/30 bg-rose-500/10 text-rose-300 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })
              )
            ) : filtered.length === 0 ? (
              <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                No tracks match your filter.
              </div>
            ) : (
              filtered.map((m) => {
                const isAct = activeMode === 'music' && activeTrackId === m.id;
                return (
                  <div
                    key={m.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onPlayTrack(m.id, filtered.map((x) => x.id))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') onPlayTrack(m.id, filtered.map((x) => x.id));
                    }}
                    className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg border cursor-pointer transition-colors ${
                      isAct
                        ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                        : 'border-transparent hover:bg-[var(--bg-surface-2)]'
                    }`}
                  >
                    <img
                      src={m.coverDataUrl}
                      alt={m.title}
                      className="w-9 h-9 rounded-md object-cover border border-[var(--border)] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                        {m.title}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] truncate tabular-nums">
                        {m.artist} · {fmtTime(m.duration)} · {m.source === 'demo' ? 'Demo' : 'Imported'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onAddToQueue(m.id);
                        }}
                        title="Add to queue"
                        className="px-2 py-1 rounded border border-[var(--border)] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-[11px] text-[var(--text-secondary)] cursor-pointer"
                      >
                        +Q
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenAddToPlaylist(m.id);
                        }}
                        title="Add to playlist"
                        className="w-7 h-7 rounded border border-[var(--border)] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-secondary)] flex items-center justify-center cursor-pointer"
                      >
                        <ListPlus className="w-3.5 h-3.5" />
                      </button>
                      {m.source === 'imported' && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onMoveToAudiobooks(m.id);
                            }}
                            title="Move to Audiobooks"
                            className="px-2 py-1 rounded border border-[var(--border)] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-[11px] text-[var(--text-secondary)] cursor-pointer"
                          >
                            AB
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteTrack(m.id);
                            }}
                            title="Remove imported track"
                            className="w-7 h-7 rounded border border-rose-500/30 bg-rose-500/10 text-rose-300 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Now Playing Deck */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl p-4 flex flex-col items-center justify-center gap-2.5 overflow-y-auto sonora-scroll">
          {activeTrack ? (
            <>
              <img
                src={activeTrack.coverDataUrl}
                alt={activeTrack.title}
                className="w-28 h-28 rounded-xl object-cover border border-[var(--border)] bg-[var(--bg-os)] shrink-0 block"
              />
              <div className="text-center w-full min-w-0">
                <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                  {activeTrack.title}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                  {activeTrack.artist} · {activeTrack.album}
                </p>
              </div>

              <div className="w-full">
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, Math.floor(displayDur))}
                  value={Math.floor(displayCur)}
                  onChange={(e) => {
                    if (isMusicActive) onSeek(Number(e.target.value));
                  }}
                  aria-label="Seek audio position"
                  className="sonora-range w-full"
                />
                <div className="flex justify-between text-[11px] text-[var(--text-muted)] mt-1 font-mono-num">
                  <span>{fmtTime(displayCur)}</span>
                  <span>{fmtTime(displayDur)}</span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onToggleShuffle}
                  title="Shuffle"
                  aria-label="Toggle shuffle"
                  className={`w-8 h-8 rounded-md border flex items-center justify-center cursor-pointer ${
                    shuffle
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--text-primary)]'
                      : 'bg-[var(--bg-surface-2)] border-[var(--border)] text-[var(--text-secondary)]'
                  }`}
                >
                  <Shuffle className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onPrev}
                  aria-label="Previous track"
                  className="w-9 h-9 rounded-md border border-[var(--border)] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!isMusicActive) onPlayTrack(activeTrack.id, filtered.map((x) => x.id));
                    else onTogglePlayPause();
                  }}
                  aria-label={isMusicActive && isPlaying ? 'Pause' : 'Play'}
                  className="w-11 h-11 rounded-full border border-[var(--accent-border)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white flex items-center justify-center cursor-pointer"
                >
                  {isMusicActive && isPlaying ? (
                    <Pause className="w-5 h-5" />
                  ) : (
                    <Play className="w-5 h-5 ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onNext}
                  aria-label="Next track"
                  className="w-9 h-9 rounded-md border border-[var(--border)] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onCycleRepeat}
                  title={`Repeat: ${repeat}`}
                  aria-label={`Repeat mode ${repeat}`}
                  className={`w-8 h-8 rounded-md border flex items-center justify-center cursor-pointer ${
                    repeat !== 'off'
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--text-primary)]'
                      : 'bg-[var(--bg-surface-2)] border-[var(--border)] text-[var(--text-secondary)]'
                  }`}
                >
                  {repeat === 'one' ? (
                    <Repeat1 className="w-3.5 h-3.5" />
                  ) : (
                    <Repeat className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              <div className="flex items-center gap-2 w-full text-xs text-[var(--text-secondary)]">
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(volume * 100)}
                  onChange={(e) => onVolumeChange(Number(e.target.value) / 100)}
                  aria-label="Volume"
                  className="sonora-range flex-1"
                />
                <span className="w-9 text-right font-mono-num text-[11px]">
                  {Math.round(volume * 100)}%
                </span>
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-xs text-[var(--text-muted)]">
              No tracks available. Import audio files to begin.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
