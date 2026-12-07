import React, { useState } from 'react';
import { Pencil, Play, Plus, Trash2, X } from 'lucide-react';
import { MusicTrack, Playlist } from '../types/sonora';
import { fmtTime } from '../utils/db';

interface PlaylistsViewProps {
  playlists: Playlist[];
  tracks: MusicTrack[];
  onCreatePlaylist: () => void;
  onRenamePlaylist: (playlist: Playlist) => void;
  onDeletePlaylist: (playlist: Playlist) => void;
  onOpenAddSongs: (playlistId: string) => void;
  onRemoveSongFromPlaylist: (playlistId: string, index: number) => void;
  onPlayPlaylist: (trackIds: string[], startIndex: number) => void;
}

export const PlaylistsView: React.FC<PlaylistsViewProps> = ({
  playlists,
  tracks,
  onCreatePlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onOpenAddSongs,
  onRemoveSongFromPlaylist,
  onPlayPlaylist,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(playlists[0]?.id || null);

  const activePl =
    playlists.find((p) => p.id === selectedId) || playlists[0] || null;
  const songsInPl = activePl
    ? activePl.trackIds
        .map((id) => tracks.find((t) => t.id === id))
        .filter((t): t is MusicTrack => Boolean(t))
    : [];

  return (
    <div className="grid grid-cols-1 md:grid-cols-[250px_1fr] gap-3 h-full min-h-0">
      {/* Playlists Sidebar */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl flex flex-col min-h-0 overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-[var(--border)] flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--text-primary)] tabular-nums">
            Playlists ({playlists.length})
          </span>
          <button
            type="button"
            onClick={onCreatePlaylist}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] border border-[var(--accent-border)] text-white text-xs font-medium cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto sonora-scroll p-2 flex flex-col gap-1">
          {playlists.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--text-muted)]">
              Create a playlist to organize music.
            </div>
          ) : (
            playlists.map((pl) => {
              const isSel = activePl?.id === pl.id;
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => setSelectedId(pl.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg border cursor-pointer transition-colors ${
                    isSel
                      ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                      : 'border-transparent hover:bg-[var(--bg-surface-2)]'
                  }`}
                >
                  <div className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                    {pl.name}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                    {pl.trackIds.length} {pl.trackIds.length === 1 ? 'song' : 'songs'}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Selected Playlist Songs */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl flex flex-col min-h-0 overflow-hidden">
        {activePl ? (
          <>
            <div className="px-3.5 py-2.5 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                {activePl.name} ({songsInPl.length})
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  disabled={songsInPl.length === 0}
                  onClick={() =>
                    onPlayPlaylist(
                      songsInPl.map((s) => s.id),
                      0
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-40 border border-[var(--accent-border)] text-white text-xs font-medium cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  <span>Play All</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAddSongs(activePl.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-xs text-[var(--text-primary)] cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Songs</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRenamePlaylist(activePl)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-xs text-[var(--text-primary)] cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  <span>Rename</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePlaylist(activePl)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-rose-500/35 bg-rose-500/15 hover:bg-rose-500/25 text-xs text-rose-200 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Delete</span>
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto sonora-scroll p-2 flex flex-col gap-1">
              {songsInPl.length === 0 ? (
                <div className="py-12 text-center text-xs text-[var(--text-muted)]">
                  This playlist has no songs yet. Click &ldquo;Add Songs&rdquo; above.
                </div>
              ) : (
                songsInPl.map((song, idx) => (
                  <div
                    key={`${song.id}-${idx}`}
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      onPlayPlaylist(
                        songsInPl.map((s) => s.id),
                        idx
                      )
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        onPlayPlaylist(
                          songsInPl.map((s) => s.id),
                          idx
                        );
                      }
                    }}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-[var(--bg-surface-2)] cursor-pointer transition-colors"
                  >
                    <span className="text-[11px] text-[var(--text-muted)] w-5 tabular-nums">
                      {idx + 1}
                    </span>
                    <img
                      src={song.coverDataUrl}
                      alt={song.title}
                      className="w-9 h-9 rounded-md object-cover border border-[var(--border)] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                        {song.title}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] truncate tabular-nums">
                        {song.artist} · {fmtTime(song.duration)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveSongFromPlaylist(activePl.id, idx);
                      }}
                      title="Remove from playlist"
                      aria-label={`Remove ${song.title} from playlist`}
                      className="w-7 h-7 rounded border border-rose-500/30 bg-rose-500/10 text-rose-300 flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </>
        ) : (
          <div className="py-12 text-center text-xs text-[var(--text-muted)]">
            Select or create a playlist.
          </div>
        )}
      </div>
    </div>
  );
};
