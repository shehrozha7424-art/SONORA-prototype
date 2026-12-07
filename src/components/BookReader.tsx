import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Bookmark as BookmarkIcon, ChevronLeft, ChevronRight, Trash2, X } from 'lucide-react';
import { BookChapter, BookItem, Bookmark, ReaderTheme } from '../types/sonora';
import { loadPdfDocument, PDFDocumentProxy } from '../utils/parsers';

interface BookReaderProps {
  book: BookItem;
  readerTheme: ReaderTheme;
  readerFontSize: number;
  pdfScale: number;
  autoSaveProgress: boolean;
  bookmarks: Bookmark[];
  onBack: () => void;
  onChangeTheme: (theme: ReaderTheme) => void;
  onChangeFontSize: (size: number) => void;
  onChangePdfScale: (scale: number) => void;
  onSaveProgress: (
    bookId: string,
    currentPage: number,
    currentBlockIndex: number,
    progressPct: number,
    totalPages?: number
  ) => void;
  onToggleBookmark: (book: BookItem, pageIndex: number, blockIndex: number, excerpt: string) => void;
  onDeleteBookmark: (id: string) => void;
}

const SAFE_TAGS = new Set([
  'p', 'div', 'span', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'em', 'i', 'strong', 'b', 'u', 'blockquote', 'pre', 'code',
  'ul', 'ol', 'li', 'br', 'hr', 'img', 'figure', 'figcaption', 'sup', 'sub',
]);

function domNodeToReact(node: ChildNode, key: string): React.ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return null;
  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (!SAFE_TAGS.has(tag)) {
    return Array.from(el.childNodes).map((c, idx) => domNodeToReact(c, `${key}-${idx}`));
  }
  if (tag === 'br') return <br key={key} />;
  if (tag === 'hr') return <hr key={key} />;
  if (tag === 'img') {
    const src = el.getAttribute('src') || '';
    if (!src.startsWith('data:image/')) return null;
    return <img key={key} src={src} alt={el.getAttribute('alt') || ''} />;
  }

  const children = Array.from(el.childNodes).map((c, idx) => domNodeToReact(c, `${key}-${idx}`));
  return React.createElement(tag, { key }, children);
}

function SafeHtmlProse({ html }: { html: string }) {
  const nodes = useMemo(() => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div>${html}</div>`, 'text/html');
    const wrapper = doc.body.firstElementChild;
    if (!wrapper) return null;
    return Array.from(wrapper.childNodes).map((c, idx) => domNodeToReact(c, `n-${idx}`));
  }, [html]);

  return <>{nodes}</>;
}

function extractBlocksFromChapters(chapters: BookChapter[]): string[] {
  const blocks: string[] = [];
  const parser = new DOMParser();
  for (const ch of chapters) {
    const doc = parser.parseFromString(ch.html, 'text/html');
    const children = Array.from(doc.body.children);
    if (children.length === 0 && doc.body.textContent?.trim()) {
      const p = doc.createElement('p');
      p.textContent = doc.body.textContent.trim();
      blocks.push(p.outerHTML);
    } else {
      for (const node of children) {
        const tag = node.tagName.toLowerCase();
        if (tag === 'script' || tag === 'style') continue;
        if (tag === 'div' && node.children.length > 3) {
          Array.from(node.children).forEach((sub) => blocks.push(sub.outerHTML));
        } else {
          blocks.push(node.outerHTML);
        }
      }
    }
  }
  return blocks.length > 0 ? blocks : ['<p>No readable content found.</p>'];
}

export const BookReader: React.FC<BookReaderProps> = ({
  book,
  readerTheme,
  readerFontSize,
  pdfScale,
  autoSaveProgress,
  bookmarks,
  onBack,
  onChangeTheme,
  onChangeFontSize,
  onChangePdfScale,
  onSaveProgress,
  onToggleBookmark,
  onDeleteBookmark,
}) => {
  const isPdf = book.format === 'pdf';
  const stageRef = useRef<HTMLDivElement>(null);
  const pdfCanvasRef = useRef<HTMLCanvasElement>(null);

  const [pages, setPages] = useState<string[]>(['']);
  const [pageAnchors, setPageAnchors] = useState<number[]>([0]);
  const [currentPage, setCurrentPage] = useState<number>(isPdf ? Math.max(1, book.currentPage || 1) : 0);
  const [totalPages, setTotalPages] = useState<number>(isPdf ? book.totalPages || 1 : 1);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pdfFallbackUrl, setPdfFallbackUrl] = useState<string | null>(null);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [stageSize, setStageSize] = useState({ w: 700, h: 420 });

  const bookBookmarks = useMemo(
    () => bookmarks.filter((bm) => bm.bookId === book.id),
    [bookmarks, book.id]
  );

  // Measure reading stage dynamically
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => setStageSize({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Paginate EPUB / structured chapters when stage size or font size changes
  const paginate = useCallback(
    (preserveBlockIndex: number) => {
      if (isPdf) return;
      const availW = Math.min(680, Math.max(260, stageSize.w - 88));
      const availH = Math.max(220, stageSize.h - 40);

      const measurer = document.createElement('div');
      measurer.className = 'reader-prose';
      measurer.style.cssText = `position:fixed;left:-9999px;top:0;width:${availW}px;height:auto;visibility:hidden;font-size:${readerFontSize}px;`;
      document.body.appendChild(measurer);

      const blocks = extractBlocksFromChapters(book.chapters || []);
      const nextPages: string[] = [];
      const nextAnchors: number[] = [];
      let curHtml = '';
      let curAnchor = 0;

      for (let i = 0; i < blocks.length; i++) {
        const testHtml = curHtml + blocks[i];
        measurer.innerHTML = testHtml;
        if (measurer.scrollHeight > availH && curHtml !== '') {
          nextPages.push(curHtml);
          nextAnchors.push(curAnchor);
          curHtml = blocks[i];
          curAnchor = i;
        } else {
          curHtml = testHtml;
        }
      }
      if (curHtml) {
        nextPages.push(curHtml);
        nextAnchors.push(curAnchor);
      }
      document.body.removeChild(measurer);

      const finalPages = nextPages.length ? nextPages : ['<p></p>'];
      const finalAnchors = nextAnchors.length ? nextAnchors : [0];
      let target = 0;
      for (let p = 0; p < finalAnchors.length; p++) {
        if (finalAnchors[p] <= preserveBlockIndex) target = p;
      }
      setPages(finalPages);
      setPageAnchors(finalAnchors);
      setTotalPages(finalPages.length);
      setCurrentPage(Math.min(target, finalPages.length - 1));
    },
    [book.chapters, isPdf, readerFontSize, stageSize.h, stageSize.w]
  );

  // Initial pagination for text books
  const currentAnchorRef = useRef<number>(book.currentBlockIndex || 0);
  useEffect(() => {
    if (!isPdf) {
      paginate(currentAnchorRef.current);
    }
  }, [isPdf, paginate]);

  // Load PDF document
  useEffect(() => {
    if (!isPdf || !book.fileBlob) return;
    let cancelled = false;
    let fallbackUrl: string | null = null;

    loadPdfDocument(book.fileBlob)
      .then((doc) => {
        if (cancelled) return;
        setPdfDoc(doc);
        setTotalPages(doc.numPages);
        setCurrentPage((p) => Math.min(Math.max(1, p), doc.numPages));
      })
      .catch(() => {
        if (cancelled || !book.fileBlob) return;
        fallbackUrl = URL.createObjectURL(book.fileBlob);
        setPdfFallbackUrl(fallbackUrl);
      });

    return () => {
      cancelled = true;
      if (fallbackUrl) URL.revokeObjectURL(fallbackUrl);
    };
  }, [book.fileBlob, isPdf]);

  // Render active PDF page onto canvas
  useEffect(() => {
    if (!isPdf || !pdfDoc || !pdfCanvasRef.current) return;
    let cancelled = false;

    pdfDoc.getPage(currentPage).then((page) => {
      if (cancelled || !pdfCanvasRef.current) return;
      const canvas = pdfCanvasRef.current;
      const dpr = window.devicePixelRatio || 1;
      const vp = page.getViewport({ scale: pdfScale });
      canvas.width = Math.floor(vp.width * dpr);
      canvas.height = Math.floor(vp.height * dpr);
      canvas.style.width = `${Math.floor(vp.width)}px`;
      canvas.style.height = `${Math.floor(vp.height)}px`;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      page.render({ canvasContext: ctx, viewport: vp, canvas });
    });

    return () => {
      cancelled = true;
    };
  }, [currentPage, isPdf, pdfDoc, pdfScale]);

  // Save reading progress automatically
  useEffect(() => {
    const displayPage = isPdf ? currentPage : currentPage + 1;
    const pct = totalPages <= 1 ? 100 : Math.round((displayPage / totalPages) * 100);
    const blockIdx = isPdf ? 0 : pageAnchors[currentPage] || 0;
    currentAnchorRef.current = blockIdx;

    if (autoSaveProgress) {
      onSaveProgress(book.id, currentPage, blockIdx, pct, totalPages);
    }
  }, [autoSaveProgress, book.id, currentPage, isPdf, onSaveProgress, pageAnchors, totalPages]);

  const changePage = useCallback(
    (delta: number) => {
      setCurrentPage((prev) => {
        if (isPdf) {
          return Math.min(totalPages, Math.max(1, prev + delta));
        }
        return Math.min(totalPages - 1, Math.max(0, prev + delta));
      });
    },
    [isPdf, totalPages]
  );

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') changePage(1);
      else if (e.key === 'ArrowLeft') changePage(-1);
      else if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [changePage, onBack]);

  const displayPage = isPdf ? currentPage : currentPage + 1;
  const pct = totalPages <= 1 ? 100 : Math.round((displayPage / totalPages) * 100);
  const isCurrentBookmarked = bookBookmarks.some((bm) => bm.pageIndex === currentPage);

  const handleBookmarkClick = () => {
    let excerpt = '';
    if (!isPdf && pages[currentPage]) {
      const doc = new DOMParser().parseFromString(pages[currentPage], 'text/html');
      excerpt = (doc.body.textContent || '').trim().slice(0, 72) + '...';
    }
    const blockIdx = isPdf ? 0 : pageAnchors[currentPage] || 0;
    onToggleBookmark(book, currentPage, blockIdx, excerpt);
  };

  return (
    <div
      className="reader-shell flex-1 min-h-0 flex flex-col relative"
      data-reader-theme={readerTheme}
    >
      {/* Reader Top Bar */}
      <div className="min-h-11 py-1.5 shrink-0 bg-[var(--r-surface)] border-b border-[var(--r-border)] text-[var(--r-text)] px-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="h-7 inline-flex items-center gap-1 px-2.5 rounded-md border border-[var(--r-border)] text-xs hover:opacity-80 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Library</span>
          </button>
          <span className="text-[13px] font-semibold truncate max-w-[160px] sm:max-w-[260px]">
            {book.title}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap md:flex-nowrap shrink-0">
          {(['light', 'dark', 'warm'] as ReaderTheme[]).map((theme) => (
            <button
              key={theme}
              type="button"
              onClick={() => onChangeTheme(theme)}
              className={`h-7 px-2 rounded-md border text-xs capitalize cursor-pointer whitespace-nowrap ${
                readerTheme === theme
                  ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                  : 'border-[var(--r-border)] hover:opacity-80'
              }`}
            >
              {theme}
            </button>
          ))}

          <button
            type="button"
            onClick={() =>
              isPdf
                ? onChangePdfScale(Math.max(0.65, Number((pdfScale - 0.15).toFixed(2))))
                : onChangeFontSize(Math.max(13, readerFontSize - 1))
            }
            title="Decrease size"
            className="h-7 px-2 rounded-md border border-[var(--r-border)] text-xs hover:opacity-80 cursor-pointer whitespace-nowrap"
          >
            A−
          </button>
          <button
            type="button"
            onClick={() =>
              isPdf
                ? onChangePdfScale(Math.min(2.2, Number((pdfScale + 0.15).toFixed(2))))
                : onChangeFontSize(Math.min(25, readerFontSize + 1))
            }
            title="Increase size"
            className="h-7 px-2 rounded-md border border-[var(--r-border)] text-xs hover:opacity-80 cursor-pointer whitespace-nowrap"
          >
            A+
          </button>

          <button
            type="button"
            onClick={handleBookmarkClick}
            title="Toggle bookmark on this page"
            aria-label="Toggle bookmark"
            className={`h-7 px-2 rounded-md border text-xs inline-flex items-center justify-center cursor-pointer ${
              isCurrentBookmarked
                ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                : 'border-[var(--r-border)] hover:opacity-80'
            }`}
          >
            <BookmarkIcon className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setBookmarksOpen((v) => !v)}
            className="h-7 px-2.5 rounded-md border border-[var(--r-border)] text-xs hover:opacity-80 cursor-pointer whitespace-nowrap"
          >
            Bookmarks ({bookBookmarks.length})
          </button>
        </div>
      </div>

      {/* Reading Stage */}
      <div
        ref={stageRef}
        className="flex-1 min-h-0 bg-[var(--r-bg)] text-[var(--r-text)] flex flex-col items-center justify-center overflow-hidden relative px-11 py-5"
      >
        {isPdf ? (
          pdfDoc ? (
            <div className="w-full h-full overflow-auto sonora-scroll flex items-start justify-center">
              <canvas ref={pdfCanvasRef} className="pdf-canvas-themed" />
            </div>
          ) : pdfFallbackUrl ? (
            <iframe
              src={`${pdfFallbackUrl}#page=${currentPage}`}
              title={book.title}
              className="w-full h-full border-0 rounded-md bg-white"
            />
          ) : (
            <div className="text-xs opacity-70">Loading PDF pages...</div>
          )
        ) : (
          <>
            <button
              type="button"
              onClick={() => changePage(-1)}
              aria-label="Previous page"
              className="absolute left-0 top-0 bottom-0 w-11 flex items-center justify-center text-[var(--r-muted)] opacity-50 hover:opacity-100 cursor-pointer transition-opacity"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div
              className="w-full max-w-[680px] h-full overflow-hidden reader-prose"
              style={{ fontSize: `${readerFontSize}px` }}
            >
              <SafeHtmlProse html={pages[currentPage] || ''} />
            </div>
            <button
              type="button"
              onClick={() => changePage(1)}
              aria-label="Next page"
              className="absolute right-0 top-0 bottom-0 w-11 flex items-center justify-center text-[var(--r-muted)] opacity-50 hover:opacity-100 cursor-pointer transition-opacity"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {/* Bookmarks Slide-over Drawer */}
      {bookmarksOpen && (
        <div className="absolute top-11 right-0 bottom-10 w-72 bg-[var(--bg-surface)] border-l border-[var(--border)] z-20 p-3 flex flex-col gap-2.5 overflow-y-auto sonora-scroll">
          <div className="flex items-center justify-between">
            <strong className="text-xs text-[var(--text-primary)]">
              Bookmarks ({bookBookmarks.length})
            </strong>
            <button
              type="button"
              onClick={() => setBookmarksOpen(false)}
              className="w-6 h-6 rounded border border-[var(--border)] bg-[var(--bg-surface-2)] text-[var(--text-secondary)] flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {bookBookmarks.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              No bookmarks yet. Tap the bookmark icon to mark a page.
            </div>
          ) : (
            bookBookmarks.map((bm) => (
              <div
                key={bm.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (isPdf) {
                    setCurrentPage(bm.pageIndex);
                  } else {
                    paginate(bm.blockIndex || 0);
                  }
                  setBookmarksOpen(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (isPdf) setCurrentPage(bm.pageIndex);
                    else paginate(bm.blockIndex || 0);
                    setBookmarksOpen(false);
                  }
                }}
                className="p-2.5 rounded-lg bg-[var(--bg-os)] border border-[var(--border)] hover:border-[var(--accent-border)] flex items-start justify-between gap-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[var(--text-primary)]">{bm.label}</div>
                  {bm.excerpt && (
                    <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 line-clamp-2">
                      {bm.excerpt}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteBookmark(bm.id);
                  }}
                  aria-label="Delete bookmark"
                  className="w-6 h-6 rounded border border-rose-500/30 bg-rose-500/10 text-rose-300 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* Reader Bottom Bar */}
      <div className="h-10 shrink-0 bg-[var(--r-surface)] border-t border-[var(--r-border)] text-[var(--r-muted)] px-3.5 flex items-center justify-between gap-3 text-xs tabular-nums">
        <button
          type="button"
          onClick={() => changePage(-1)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--r-border)] text-[var(--r-text)] hover:opacity-80 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Prev Page</span>
        </button>
        <div className="flex items-center gap-3">
          <span>
            Page {displayPage} of {totalPages}
          </span>
          <span>{pct}%</span>
        </div>
        <button
          type="button"
          onClick={() => changePage(1)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--r-border)] text-[var(--r-text)] hover:opacity-80 cursor-pointer"
        >
          <span>Next Page</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
