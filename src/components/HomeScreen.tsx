import React from 'react';
import {
  BookOpen,
  Headphones,
  ListMusic,
  Music,
  Pause,
  Play,
  Settings,
  SkipBack,
  SkipForward,
  Upload,
} from 'lucide-react';
import { AudiobookItem, BookItem, MusicTrack, ViewName } from '../types/sonora';

interface HomeScreenProps {
  booksCount: number;
  musicCount: number;
  audiobooksCount: number;
  playlistsCount: number;
  lastBook: BookItem | undefined;
  activeAudio: { mode: 'music' | 'audiobook'; item: MusicTrack | AudiobookItem } | null;
  isPlaying: boolean;
  onNavigate: (view: ViewName) => void;
  onImportFiles: () => void;
  onOpenBook: (id: string) => void;
  onTogglePlayPause: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  booksCount,
  musicCount,
  audiobooksCount,
  playlistsCount,
  lastBook,
  activeAudio,
  isPlaying,
  onNavigate,
  onImportFiles,
  onOpenBook,
  onTogglePlayPause,
  onPrevTrack,
  onNextTrack,
}) => {
  const navTiles: { view: ViewName; label: string; meta: string; icon: React.ReactNode }[] = [
    {
      view: 'books',
      label: 'Books',
      meta: `${booksCount} ${booksCount === 1 ? 'title' : 'titles'}`,
      icon: <BookOpen className="w-5 h-5" />,
    },
    {
      view: 'music',
      label: 'Music',
      meta: `${musicCount} ${musicCount === 1 ? 'track' : 'tracks'}`,
      icon: <Music className="w-5 h-5" />,
    },
    {
      view: 'audiobooks',
      label: 'Audiobooks',
      meta: `${audiobooksCount} ${audiobooksCount === 1 ? 'title' : 'titles'}`,
      icon: <Headphones className="w-5 h-5" />,
    },
    {
      view: 'playlists',
      label: 'Playlists',
      meta: `${playlistsCount} ${playlistsCount === 1 ? 'list' : 'lists'}`,
      icon: <ListMusic className="w-5 h-5" />,
    },
    {
      view: 'settings',
      label: 'Settings',
      meta: 'System & storage',
      icon: <Settings className="w-5 h-5" />,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Device Home Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl font-semibold tracking-[0.14em] text-[var(--text-primary)] leading-tight">
            SONORA
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Dedicated reading and portable audio environment
          </p>
        </div>
        <button
          type="button"
          onClick={onImportFiles}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] border border-[var(--accent-border)] text-white text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0"
        >
          <Upload className="w-3.5 h-3.5 shrink-0" />
          <span>Import Files</span>
        </button>
      </div>

      {/* Primary Device Navigation Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
        {navTiles.map((tile) => (
          <button
            key={tile.view}
            type="button"
            onClick={() => onNavigate(tile.view)}
            className="bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-2)] border border-[var(--border)] hover:border-[var(--accent-border)] rounded-xl p-3.5 flex flex-col items-start justify-between gap-3 text-left cursor-pointer transition-colors min-h-[100px]"
          >
            <div className="w-9 h-9 rounded-lg bg-[var(--accent-soft)] text-[#b7a7de] flex items-center justify-center shrink-0">
              {tile.icon}
            </div>
            <div className="w-full min-w-0">
              <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                {tile.label}
              </div>
              <div className="text-[11.5px] text-[var(--text-secondary)] tabular-nums truncate mt-0.5">
                {tile.meta}
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Continue Reading & Now Playing */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch">
        {/* Continue Reading Card */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-[11px] font-medium tracking-[0.06em] text-[var(--text-muted)]">
            <span>Continue Reading</span>
            {lastBook && (
              <span className="text-[var(--text-secondary)]">
                {lastBook.source === 'demo' ? 'Demo' : `Imported · ${lastBook.format.toUpperCase()}`}
              </span>
            )}
          </div>

          {lastBook ? (
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => onOpenBook(lastBook.id)}
                className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
              >
                <img
                  src={lastBook.coverDataUrl}
                  alt={lastBook.title}
                  className="w-[52px] h-[72px] rounded-md object-cover border border-[var(--border)] bg-[var(--bg-surface-2)] shrink-0 block"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {lastBook.title}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                    {lastBook.author}
                  </div>
                  <div className="w-full h-1.5 bg-[var(--bg-os)] border border-[var(--border)] rounded-full overflow-hidden mt-2">
                    <div
                      className="h-full bg-[var(--accent)] rounded-full"
                      style={{ width: `${lastBook.progressPct || 0}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">
                    {lastBook.progressPct || 0}% completed
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => onOpenBook(lastBook.id)}
                className="px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-xs font-medium text-[var(--text-primary)] cursor-pointer shrink-0"
              >
                Read
              </button>
            </div>
          ) : (
            <div className="py-6 text-center text-xs text-[var(--text-muted)]">
              No books in library yet.
            </div>
          )}
        </div>

        {/* Now Playing Card */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-[11px] font-medium tracking-[0.06em] text-[var(--text-muted)]">
            <span>Now Playing</span>
            {activeAudio && (
              <span className="text-[var(--text-secondary)]">
                {activeAudio.mode === 'audiobook' ? 'Audiobook' : 'Music'} ·{' '}
                {activeAudio.item.source === 'demo' ? 'Demo' : 'Imported'}
              </span>
            )}
          </div>

          {activeAudio ? (
            <div className="flex items-center gap-3 min-w-0 my-auto">
              <button
                type="button"
                onClick={() =>
                  onNavigate(activeAudio.mode === 'audiobook' ? 'audiobooks' : 'music')
                }
                className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
              >
                <img
                  src={activeAudio.item.coverDataUrl}
                  alt={activeAudio.item.title}
                  className="w-16 h-16 rounded-lg object-cover border border-[var(--border)] bg-[var(--bg-surface-2)] shrink-0 block"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {activeAudio.item.title}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                    {activeAudio.mode === 'audiobook'
                      ? (activeAudio.item as AudiobookItem).author
                      : (activeAudio.item as MusicTrack).artist}
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onPrevTrack}
                  aria-label="Previous"
                  className="w-9 h-9 rounded-md border border-[var(--border)] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onTogglePlayPause}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="w-9 h-9 rounded-md border border-[var(--accent-border)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] flex items-center justify-center text-white cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                </button>
                <button
                  type="button"
                  onClick={onNextTrack}
                  aria-label="Next"
                  className="w-9 h-9 rounded-md border border-[var(--border)] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="py-6 text-center text-xs text-[var(--text-muted)]">
              No audio loaded.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
