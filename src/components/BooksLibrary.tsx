import React, { useMemo, useState } from 'react';
import { Search, Trash2, Upload } from 'lucide-react';
import { BookItem } from '../types/sonora';

interface BooksLibraryProps {
  books: BookItem[];
  onOpenBook: (id: string) => void;
  onDeleteBook: (id: string) => void;
  onImportFiles: () => void;
}

type BookFilter = 'all' | 'recent' | 'demo' | 'imported';

export const BooksLibrary: React.FC<BooksLibraryProps> = ({
  books,
  onOpenBook,
  onDeleteBook,
  onImportFiles,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<BookFilter>('all');

  const recentBooks = useMemo(() => {
    return [...books]
      .filter((b) => b.lastOpenedAt !== null)
      .sort((a, b) => (b.lastOpenedAt || 0) - (a.lastOpenedAt || 0))
      .slice(0, 4);
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = books.filter((b) => {
      if (filter === 'demo' && b.source !== 'demo') return false;
      if (filter === 'imported' && b.source !== 'imported') return false;
      if (filter === 'recent' && !b.lastOpenedAt) return false;
      if (q && !b.title.toLowerCase().includes(q) && !b.author.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    if (filter === 'recent') {
      return [...list].sort((a, b) => (b.lastOpenedAt || 0) - (a.lastOpenedAt || 0));
    }
    return list;
  }, [books, search, filter]);

  const renderCard = (book: BookItem) => (
    <div
      key={book.id}
      role="button"
      tabIndex={0}
      onClick={() => onOpenBook(book.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenBook(book.id);
        }
      }}
      className="bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-2)] border border-[var(--border)] hover:border-[var(--accent-border)] rounded-xl p-2.5 flex flex-col gap-2 cursor-pointer transition-colors"
    >
      <img
        src={book.coverDataUrl}
        alt={book.title}
        className="w-full aspect-[2/3] object-cover rounded-md bg-[var(--bg-os)] border border-[var(--border)]"
      />
      <div className="text-[13px] font-semibold text-[var(--text-primary)] line-clamp-2 leading-snug">
        {book.title}
      </div>
      <div className="text-[11.5px] text-[var(--text-secondary)] truncate">{book.author}</div>
      <div className="w-full h-1 bg-[var(--bg-os)] border border-[var(--border)] rounded-full overflow-hidden mt-auto">
        <div
          className="h-full bg-[var(--accent)] rounded-full"
          style={{ width: `${book.progressPct || 0}%` }}
        />
      </div>
      <div className="flex items-center justify-between gap-1 text-[11px] text-[var(--text-muted)] tabular-nums">
        <span className="truncate">
          {book.source === 'demo' ? 'Demo' : `Imported · ${book.format.toUpperCase()}`} ·{' '}
          {book.progressPct || 0}%
        </span>
        {book.source === 'imported' && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDeleteBook(book.id);
            }}
            title="Remove imported book"
            aria-label={`Remove ${book.title}`}
            className="w-6 h-6 rounded border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-3.5">
      {/* Search, Filters & Import */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search books or authors..."
              className="bg-[var(--bg-surface)] border border-[var(--border)] focus:border-[var(--accent-border)] text-[var(--text-primary)] rounded-lg pl-8 pr-3 py-1.5 text-xs outline-none w-52"
            />
          </div>

          <div className="inline-flex bg-[var(--bg-surface)] border border-[var(--border)] rounded-lg p-0.5">
            {(['all', 'recent', 'demo', 'imported'] as BookFilter[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-2.5 py-1 text-xs rounded-md cursor-pointer transition-colors capitalize whitespace-nowrap ${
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
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] border border-[var(--accent-border)] text-white text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Import EPUB / PDF</span>
        </button>
      </div>

      {/* Recently Opened */}
      {filter === 'all' && !search.trim() && recentBooks.length > 0 && (
        <div>
          <div className="text-[11px] font-medium tracking-[0.06em] text-[var(--text-muted)] mb-2">
            Recently Opened
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
            {recentBooks.map(renderCard)}
          </div>
        </div>
      )}

      {/* Main Books Grid */}
      <div>
        <div className="text-[11px] font-medium tracking-[0.06em] text-[var(--text-muted)] mb-2 tabular-nums">
          {filter === 'recent' ? 'Recently Opened' : 'Library'} ({filteredBooks.length})
        </div>
        {filteredBooks.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
            {filteredBooks.map(renderCard)}
          </div>
        ) : (
          <div className="py-10 text-center text-xs text-[var(--text-muted)] border border-[var(--border)] rounded-xl bg-[var(--bg-surface)]">
            No books match your search or filter.
          </div>
        )}
      </div>
    </div>
  );
};
