export type ViewName =
  | 'home'
  | 'books'
  | 'reader'
  | 'music'
  | 'audiobooks'
  | 'playlists'
  | 'settings';

export type MediaSource = 'demo' | 'imported';

export type OsTheme = 'navy' | 'charcoal';
export type ReaderTheme = 'light' | 'dark' | 'warm';
export type AudioOutputMode = 'Speakers' | '3.5mm Jack' | 'Bluetooth';
export type RepeatMode = 'off' | 'all' | 'one';

export interface BookChapter {
  title: string;
  html: string;
}

export interface BookItem {
  id: string;
  title: string;
  author: string;
  source: MediaSource;
  format: 'structured' | 'epub' | 'pdf';
  coverDataUrl: string;
  chapters?: BookChapter[];
  fileBlob?: Blob;
  totalPages?: number | null;
  currentPage: number;
  currentBlockIndex: number;
  progressPct: number;
  lastOpenedAt: number | null;
  addedAt: number;
  sizeBytes: number;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  source: MediaSource;
  duration: number;
  coverDataUrl: string;
  fileBlob: Blob;
  addedAt: number;
  sizeBytes: number;
}

export interface AudiobookItem {
  id: string;
  title: string;
  author: string;
  narrator: string;
  source: MediaSource;
  duration: number;
  progressSeconds: number;
  coverDataUrl: string;
  fileBlob: Blob;
  lastPlayedAt: number | null;
  addedAt: number;
  sizeBytes: number;
}

export interface Playlist {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: number;
}

export interface Bookmark {
  id: string;
  bookId: string;
  label: string;
  pageIndex: number;
  blockIndex: number;
  excerpt: string;
  createdAt: number;
}

export interface SonoraSettings {
  osTheme: OsTheme;
  readerTheme: ReaderTheme;
  readerFontSize: number;
  pdfScale: number;
  volume: number;
  audioOutput: AudioOutputMode;
  autoSaveProgress: boolean;
  audiobookSpeed: number;
  wifiConnected: boolean;
  lastBookId: string | null;
  lastAudioMode: 'music' | 'audiobook' | null;
  lastAudioId: string | null;
}

export interface ImportedSummaryEntry {
  category: 'Books' | 'Music' | 'Audiobooks';
  title: string;
  id: string;
  kind: 'book' | 'music' | 'audiobook';
}
