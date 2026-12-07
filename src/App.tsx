import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioOutputMode,
  AudiobookItem,
  BookItem,
  Bookmark,
  ImportedSummaryEntry,
  MusicTrack,
  Playlist,
  RepeatMode,
  SonoraSettings,
  ViewName,
} from './types/sonora';
import { makeCoverDataUrl } from './utils/artwork';
import { createDemoAudioBlob, DemoAudioKind } from './utils/demoAudio';
import { getDemoBooks } from './utils/demoBooks';
import { dbDelete, dbGetAll, dbPut, fmtTime } from './utils/db';
import { extractAudioMetadata, parseEpubFile, renderPdfCoverThumbnail } from './utils/parsers';
import { DeviceShell } from './components/DeviceShell';
import { HomeScreen } from './components/HomeScreen';
import { BooksLibrary } from './components/BooksLibrary';
import { BookReader } from './components/BookReader';
import { MusicPlayer } from './components/MusicPlayer';
import { AudiobooksLibrary } from './components/AudiobooksLibrary';
import { PlaylistsView } from './components/PlaylistsView';
import { SettingsView } from './components/SettingsView';

const DEFAULT_SETTINGS: SonoraSettings = {
  osTheme: 'navy',
  readerTheme: 'dark',
  readerFontSize: 17,
  pdfScale: 1.15,
  volume: 0.78,
  audioOutput: 'Speakers',
  autoSaveProgress: true,
  audiobookSpeed: 1.0,
  wifiConnected: true,
  lastBookId: null,
  lastAudioMode: null,
  lastAudioId: null,
};

type ModalSpec =
  | { type: 'import-summary'; entries: ImportedSummaryEntry[] }
  | { type: 'create-playlist'; preAddTrackId?: string }
  | { type: 'rename-playlist'; playlist: Playlist }
  | { type: 'delete-playlist'; playlist: Playlist }
  | { type: 'add-to-playlist'; trackId: string }
  | { type: 'add-songs-to-playlist'; playlistId: string }
  | { type: 'clear-imported'; count: number };

export default function App() {
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<ViewName>('home');
  const [standby, setStandby] = useState(false);

  const [books, setBooks] = useState<BookItem[]>([]);
  const [music, setMusic] = useState<MusicTrack[]>([]);
  const [audiobooks, setAudiobooks] = useState<AudiobookItem[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [settings, setSettings] = useState<SonoraSettings>(DEFAULT_SETTINGS);

  const [activeBookId, setActiveBookId] = useState<string | null>(null);

  // Audio runtime state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const lastAbSaveRef = useRef<number>(0);

  const [audioMode, setAudioMode] = useState<'music' | 'audiobook' | null>(null);
  const [audioId, setAudioId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [queue, setQueue] = useState<string[]>([]);

  // Sleep timer
  const [sleepMinutes, setSleepMinutes] = useState(0);
  const [sleepEndTime, setSleepEndTime] = useState<number | null>(null);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);

  // Feedback overlays
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [volumeHudVisible, setVolumeHudVisible] = useState(false);
  const volumeHudTimerRef = useRef<number | null>(null);

  // Modal state
  const [modalSpec, setModalSpec] = useState<ModalSpec | null>(null);
  const [modalInputValue, setModalInputValue] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2600);
  }, []);

  const updateSetting = useCallback(
    async <K extends keyof SonoraSettings>(key: K, value: SonoraSettings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
      if (key === 'osTheme') {
        document.body.dataset.osTheme = String(value);
      }
      if (key === 'volume' && audioRef.current) {
        audioRef.current.volume = Number(value);
      }
      await dbPut('settings', { key, value });
    },
    []
  );

  // Bootstrap IndexedDB & seed public-domain demos
  useEffect(() => {
    let mounted = true;
    (async () => {
      const storedSettings = await dbGetAll<{ key: keyof SonoraSettings; value: unknown }>('settings');
      const mergedSettings: SonoraSettings = { ...DEFAULT_SETTINGS };
      for (const s of storedSettings) {
        (mergedSettings as unknown as Record<string, unknown>)[s.key] = s.value;
      }
      document.body.dataset.osTheme = mergedSettings.osTheme;

      let loadedBooks = await dbGetAll<BookItem>('books');
      let loadedMusic = await dbGetAll<MusicTrack>('music');
      let loadedAb = await dbGetAll<AudiobookItem>('audiobooks');
      let loadedPlaylists = await dbGetAll<Playlist>('playlists');
      const loadedBookmarks = await dbGetAll<Bookmark>('bookmarks');

      if (!loadedBooks.some((b) => b.source === 'demo')) {
        const demoSeeds = getDemoBooks();
        for (let i = 0; i < demoSeeds.length; i++) {
          const seed = demoSeeds[i];
          const item: BookItem = {
            id: seed.id,
            title: seed.title,
            author: seed.author,
            source: 'demo',
            format: 'structured',
            coverDataUrl: seed.coverDataUrl,
            chapters: seed.chapters,
            currentPage: 0,
            currentBlockIndex: 0,
            progressPct: i === 0 ? 25 : 0,
            lastOpenedAt: i === 0 ? Date.now() - 3600000 : null,
            addedAt: Date.now() - (10000 - i * 100),
            sizeBytes: 0,
          };
          await dbPut('books', item);
        }
        loadedBooks = await dbGetAll<BookItem>('books');
        if (!mergedSettings.lastBookId) {
          mergedSettings.lastBookId = demoSeeds[0].id;
          await dbPut('settings', { key: 'lastBookId', value: demoSeeds[0].id });
        }
      }

      if (!loadedMusic.some((m) => m.source === 'demo')) {
        const demoTracks: {
          id: string;
          title: string;
          artist: string;
          album: string;
          kind: DemoAudioKind;
          duration: number;
          color: string;
          acc: string;
        }[] = [
          {
            id: 'demo-track-satie',
            title: 'Gymnopédie No. 1',
            artist: 'Erik Satie',
            album: 'Trois Gymnopédies (1888)',
            kind: 'satie',
            duration: 38,
            color: '#21293b',
            acc: '#8b7bc0',
          },
          {
            id: 'demo-track-bach',
            title: 'Prelude in C Major, BWV 846',
            artist: 'Johann Sebastian Bach',
            album: 'The Well-Tempered Clavier',
            kind: 'bach',
            duration: 33,
            color: '#1c2633',
            acc: '#6e94ad',
          },
          {
            id: 'demo-track-debussy',
            title: 'Clair de Lune (Study)',
            artist: 'Claude Debussy',
            album: 'Suite bergamasque',
            kind: 'debussy',
            duration: 37,
            color: '#1d2436',
            acc: '#9482bd',
          },
          {
            id: 'demo-track-chopin',
            title: 'Nocturne in E-flat Major',
            artist: 'Frédéric Chopin',
            album: 'Op. 9, No. 2 (Study)',
            kind: 'chopin',
            duration: 34,
            color: '#242133',
            acc: '#a084b5',
          },
        ];
        for (let i = 0; i < demoTracks.length; i++) {
          const t = demoTracks[i];
          const blob = createDemoAudioBlob(t.kind);
          await dbPut<MusicTrack>('music', {
            id: t.id,
            title: t.title,
            artist: t.artist,
            album: t.album,
            source: 'demo',
            duration: t.duration,
            coverDataUrl: makeCoverDataUrl(t.title, t.artist, t.color, t.acc, true),
            fileBlob: blob,
            addedAt: Date.now() - (8000 - i * 100),
            sizeBytes: blob.size,
          });
        }
        loadedMusic = await dbGetAll<MusicTrack>('music');
      }

      if (!loadedAb.some((a) => a.source === 'demo')) {
        const demoAb: {
          id: string;
          title: string;
          author: string;
          narrator: string;
          kind: DemoAudioKind;
          duration: number;
          color: string;
          acc: string;
        }[] = [
          {
            id: 'demo-ab-seneca',
            title: 'Letters from a Stoic (Ch. I)',
            author: 'Seneca',
            narrator: 'Ambient Tone Edition',
            kind: 'seneca',
            duration: 120,
            color: '#222633',
            acc: '#8b7bc0',
          },
          {
            id: 'demo-ab-tao',
            title: 'Tao Te Ching (Verses 1–10)',
            author: 'Laozi',
            narrator: 'Contemplative Edition',
            kind: 'tao',
            duration: 120,
            color: '#1c2827',
            acc: '#6ca388',
          },
        ];
        for (let i = 0; i < demoAb.length; i++) {
          const a = demoAb[i];
          const blob = createDemoAudioBlob(a.kind);
          await dbPut<AudiobookItem>('audiobooks', {
            id: a.id,
            title: a.title,
            author: a.author,
            narrator: a.narrator,
            source: 'demo',
            duration: a.duration,
            progressSeconds: i === 0 ? 18 : 0,
            coverDataUrl: makeCoverDataUrl(a.title, a.author, a.color, a.acc, true),
            fileBlob: blob,
            lastPlayedAt: i === 0 ? Date.now() - 7200000 : null,
            addedAt: Date.now() - (5000 - i * 100),
            sizeBytes: blob.size,
          });
        }
        loadedAb = await dbGetAll<AudiobookItem>('audiobooks');
      }

      if (loadedPlaylists.length === 0) {
        await dbPut<Playlist>('playlists', {
          id: 'demo-pl-evening',
          name: 'Evening Quiet',
          trackIds: ['demo-track-satie', 'demo-track-debussy'],
          createdAt: Date.now(),
        });
        loadedPlaylists = await dbGetAll<Playlist>('playlists');
      }

      if (!mounted) return;
      setSettings(mergedSettings);
      setBooks(loadedBooks);
      setMusic(loadedMusic);
      setAudiobooks(loadedAb);
      setPlaylists(loadedPlaylists);
      setBookmarks(loadedBookmarks);
      setQueue(loadedMusic.map((m) => m.id));
      setReady(true);
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // Cleanup object URL on unmount
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  const saveAudiobookProgress = useCallback(async (id: string, seconds: number) => {
    setAudiobooks((prev) => {
      const target = prev.find((a) => a.id === id);
      if (!target) return prev;
      const updated = {
        ...target,
        progressSeconds: Math.floor(seconds || 0),
        lastPlayedAt: Date.now(),
      };
      dbPut('audiobooks', updated).catch(() => {});
      return prev.map((a) => (a.id === id ? updated : a));
    });
  }, []);

  const loadAudioItem = useCallback(
    (mode: 'music' | 'audiobook', id: string, autoplay: boolean, explicitList?: { music?: MusicTrack[]; audiobooks?: AudiobookItem[] }) => {
      const musicSource = explicitList?.music ?? music;
      const abSource = explicitList?.audiobooks ?? audiobooks;
      const item =
        mode === 'audiobook'
          ? abSource.find((a) => a.id === id)
          : musicSource.find((m) => m.id === id);
      if (!item || !item.fileBlob || !audioRef.current) return;

      const audio = audioRef.current;

      if (audioMode === 'audiobook' && audioId) {
        saveAudiobookProgress(audioId, audio.currentTime);
      }

      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }

      const url = URL.createObjectURL(item.fileBlob);
      objectUrlRef.current = url;
      setAudioMode(mode);
      setAudioId(id);

      audio.src = url;
      audio.volume = settings.volume;
      audio.playbackRate = mode === 'audiobook' ? settings.audiobookSpeed : 1.0;

      updateSetting('lastAudioMode', mode);
      updateSetting('lastAudioId', id);

      audio.onloadedmetadata = () => {
        const dur = audio.duration || item.duration || 0;
        setDuration(dur);
        if (mode === 'audiobook') {
          const resumeAt = (item as AudiobookItem).progressSeconds || 0;
          if (resumeAt > 1 && resumeAt < dur - 2) {
            audio.currentTime = resumeAt;
            setCurrentTime(resumeAt);
          } else {
            setCurrentTime(0);
          }
        } else {
          setCurrentTime(0);
        }
        if (autoplay) {
          audio.play().catch(() => {});
        }
      };

      if ('mediaSession' in navigator) {
        try {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: item.title,
            artist: mode === 'audiobook' ? (item as AudiobookItem).author : (item as MusicTrack).artist,
            album: mode === 'audiobook' ? 'SONORA Audiobook' : (item as MusicTrack).album,
            artwork: item.coverDataUrl
              ? [{ src: item.coverDataUrl, sizes: '300x300', type: 'image/png' }]
              : [],
          });
        } catch {
          // ignore mediaSession errors
        }
      }
    },
    [audiobooks, audioId, audioMode, music, saveAudiobookProgress, settings.audiobookSpeed, settings.volume, updateSetting]
  );

  // Preload initial track once ready
  const initialPreloadedRef = useRef(false);
  useEffect(() => {
    if (!ready || initialPreloadedRef.current) return;
    initialPreloadedRef.current = true;
    if (
      settings.lastAudioMode === 'audiobook' &&
      settings.lastAudioId &&
      audiobooks.some((a) => a.id === settings.lastAudioId)
    ) {
      loadAudioItem('audiobook', settings.lastAudioId, false);
    } else if (music.length > 0) {
      const targetId =
        settings.lastAudioId && music.some((m) => m.id === settings.lastAudioId)
          ? settings.lastAudioId
          : music[0].id;
      loadAudioItem('music', targetId, false);
    }
  }, [audiobooks, loadAudioItem, music, ready, settings.lastAudioId, settings.lastAudioMode]);

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audioId) {
      if (music.length > 0) {
        setQueue(music.map((m) => m.id));
        loadAudioItem('music', music[0].id, true);
      }
      return;
    }
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
  }, [audioId, loadAudioItem, music]);

  const playMusicTrack = useCallback(
    (trackId: string, queueIds?: string[]) => {
      if (queueIds && queueIds.length > 0) setQueue(queueIds);
      else if (!queue.includes(trackId)) setQueue(music.map((m) => m.id));
      loadAudioItem('music', trackId, true);
    },
    [loadAudioItem, music, queue]
  );

  const playNextTrack = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audioMode === 'audiobook') {
      audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 30);
      return;
    }
    const q = queue.length > 0 ? queue : music.map((m) => m.id);
    if (q.length === 0) return;

    if (repeat === 'one') {
      audio.currentTime = 0;
      audio.play().catch(() => {});
      return;
    }
    if (shuffle && q.length > 1) {
      const others = q.filter((id) => id !== audioId);
      const pick = others[Math.floor(Math.random() * others.length)];
      loadAudioItem('music', pick, true);
      return;
    }
    const idx = audioId ? q.indexOf(audioId) : -1;
    if (idx >= 0 && idx + 1 < q.length) {
      loadAudioItem('music', q[idx + 1], true);
    } else if (repeat === 'all' || idx === -1) {
      loadAudioItem('music', q[0], true);
    } else {
      audio.pause();
      audio.currentTime = 0;
    }
  }, [audioId, audioMode, loadAudioItem, music, queue, repeat, shuffle]);

  const playPrevTrack = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audioMode === 'audiobook') {
      audio.currentTime = Math.max(0, audio.currentTime - 15);
      return;
    }
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    const q = queue.length > 0 ? queue : music.map((m) => m.id);
    if (q.length === 0) return;
    const idx = audioId ? q.indexOf(audioId) : 0;
    const prevIdx = idx > 0 ? idx - 1 : q.length - 1;
    loadAudioItem('music', q[prevIdx], true);
  }, [audioId, audioMode, loadAudioItem, music, queue]);

  // Wire Media Session handlers
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', () => audioRef.current?.play());
      navigator.mediaSession.setActionHandler('pause', () => audioRef.current?.pause());
      navigator.mediaSession.setActionHandler('previoustrack', playPrevTrack);
      navigator.mediaSession.setActionHandler('nexttrack', playNextTrack);
      navigator.mediaSession.setActionHandler('seekto', (d) => {
        if (audioRef.current && typeof d.seekTime === 'number') {
          audioRef.current.currentTime = d.seekTime;
        }
      });
    } catch {
      // ignore unsupported handlers
    }
  }, [playNextTrack, playPrevTrack]);

  // Wire audio element events
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onPlay = () => setIsPlaying(true);
    const onPause = () => {
      setIsPlaying(false);
      if (audioMode === 'audiobook' && audioId) {
        saveAudiobookProgress(audioId, audio.currentTime);
      }
    };
    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
      if (audioMode === 'audiobook' && audioId) {
        const now = Date.now();
        if (now - lastAbSaveRef.current > 2500) {
          lastAbSaveRef.current = now;
          saveAudiobookProgress(audioId, audio.currentTime);
        }
      }
    };
    const onEnded = () => {
      if (audioMode === 'audiobook' && audioId) {
        saveAudiobookProgress(audioId, 0);
        setIsPlaying(false);
      } else {
        playNextTrack();
      }
    };

    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
    };
  }, [audioId, audioMode, playNextTrack, saveAudiobookProgress]);

  // Sleep timer ticker
  useEffect(() => {
    if (!sleepEndTime) {
      setSleepRemainingSec(null);
      return;
    }
    const tick = () => {
      const remMs = sleepEndTime - Date.now();
      if (remMs <= 0) {
        setSleepEndTime(null);
        setSleepMinutes(0);
        setSleepRemainingSec(null);
        if (audioRef.current && !audioRef.current.paused) {
          audioRef.current.pause();
          showToast('Sleep timer paused playback');
        }
      } else {
        setSleepRemainingSec(Math.ceil(remMs / 1000));
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [showToast, sleepEndTime]);

  const handleSetSleepTimer = useCallback(
    (minutes: number) => {
      setSleepMinutes(minutes);
      if (minutes <= 0) {
        setSleepEndTime(null);
        showToast('Sleep timer turned off');
      } else {
        setSleepEndTime(Date.now() + minutes * 60000);
        showToast(`Sleep timer set for ${minutes} min`);
      }
    },
    [showToast]
  );

  const handleVolumeDelta = useCallback(
    (delta: number) => {
      const next = Math.max(0, Math.min(1, Number((settings.volume + delta).toFixed(2))));
      updateSetting('volume', next);
      setVolumeHudVisible(true);
      if (volumeHudTimerRef.current) window.clearTimeout(volumeHudTimerRef.current);
      volumeHudTimerRef.current = window.setTimeout(() => setVolumeHudVisible(false), 1400);
    },
    [settings.volume, updateSetting]
  );

  // Move audio between Music and Audiobooks
  const moveAudioCategory = useCallback(
    async (currentKind: 'music' | 'audiobook', id: string) => {
      if (currentKind === 'music') {
        const track = music.find((m) => m.id === id);
        if (!track) return;
        await dbDelete('music', id);
        setMusic((prev) => prev.filter((m) => m.id !== id));
        const ab: AudiobookItem = {
          id: track.id,
          title: track.title,
          author: track.artist,
          narrator: track.album,
          source: track.source,
          duration: track.duration,
          progressSeconds: 0,
          coverDataUrl: track.coverDataUrl,
          fileBlob: track.fileBlob,
          lastPlayedAt: null,
          addedAt: track.addedAt,
          sizeBytes: track.sizeBytes,
        };
        await dbPut('audiobooks', ab);
        setAudiobooks((prev) => [ab, ...prev]);
        showToast(`Moved "${ab.title}" to Audiobooks`);
      } else {
        const ab = audiobooks.find((a) => a.id === id);
        if (!ab) return;
        await dbDelete('audiobooks', id);
        setAudiobooks((prev) => prev.filter((a) => a.id !== id));
        const track: MusicTrack = {
          id: ab.id,
          title: ab.title,
          artist: ab.author,
          album: ab.narrator || 'Imported Audio',
          source: ab.source,
          duration: ab.duration,
          coverDataUrl: ab.coverDataUrl,
          fileBlob: ab.fileBlob,
          addedAt: ab.addedAt,
          sizeBytes: ab.sizeBytes,
        };
        await dbPut('music', track);
        setMusic((prev) => [track, ...prev]);
        showToast(`Moved "${track.title}" to Music`);
      }
    },
    [audiobooks, music, showToast]
  );

  // Real File Picker Import
  const triggerFileImport = useCallback(() => {
    if (!fileInputRef.current) return;
    fileInputRef.current.value = '';
    fileInputRef.current.click();
  }, []);

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    showToast(`Importing ${files.length} file${files.length > 1 ? 's' : ''}...`);
    const summary: ImportedSummaryEntry[] = [];

    for (const file of files) {
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      try {
        if (ext === 'epub') {
          const parsed = await parseEpubFile(file);
          const book: BookItem = {
            id: `imp-book-${crypto.randomUUID()}`,
            title: parsed.title,
            author: parsed.author,
            source: 'imported',
            format: 'epub',
            coverDataUrl: parsed.coverDataUrl,
            chapters: parsed.chapters,
            currentPage: 0,
            currentBlockIndex: 0,
            progressPct: 0,
            lastOpenedAt: null,
            addedAt: Date.now(),
            sizeBytes: file.size,
          };
          await dbPut('books', book);
          setBooks((prev) => [book, ...prev]);
          summary.push({ category: 'Books', title: book.title, id: book.id, kind: 'book' });
        } else if (ext === 'pdf') {
          const title = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
          const thumb = await renderPdfCoverThumbnail(file);
          const book: BookItem = {
            id: `imp-pdf-${crypto.randomUUID()}`,
            title,
            author: 'PDF Document',
            source: 'imported',
            format: 'pdf',
            fileBlob: file,
            coverDataUrl:
              thumb?.coverDataUrl || makeCoverDataUrl(title, 'PDF Document', '#1b2230', '#6d94a8'),
            totalPages: thumb?.numPages ?? null,
            currentPage: 1,
            currentBlockIndex: 0,
            progressPct: 0,
            lastOpenedAt: null,
            addedAt: Date.now(),
            sizeBytes: file.size,
          };
          await dbPut('books', book);
          setBooks((prev) => [book, ...prev]);
          summary.push({ category: 'Books', title: book.title, id: book.id, kind: 'book' });
        } else if (
          file.type.startsWith('audio/') ||
          ['mp3', 'wav', 'flac', 'ogg', 'm4a', 'aac', 'opus', 'webm'].includes(ext)
        ) {
          const meta = await extractAudioMetadata(file);
          const looksLikeAudiobook =
            /audiobook|chapter|narrat|unabridged|part\s*\d+/i.test(file.name) ||
            /audiobook/i.test(meta.album) ||
            meta.duration >= 900;

          if (looksLikeAudiobook) {
            const ab: AudiobookItem = {
              id: `imp-ab-${crypto.randomUUID()}`,
              title: meta.title,
              author: meta.artist !== 'Unknown Artist' ? meta.artist : 'Imported Audiobook',
              narrator: meta.album,
              source: 'imported',
              duration: meta.duration,
              progressSeconds: 0,
              coverDataUrl:
                meta.coverDataUrl || makeCoverDataUrl(meta.title, meta.artist, '#1e2432', '#6ca388', true),
              fileBlob: file,
              lastPlayedAt: null,
              addedAt: Date.now(),
              sizeBytes: file.size,
            };
            await dbPut('audiobooks', ab);
            setAudiobooks((prev) => [ab, ...prev]);
            summary.push({ category: 'Audiobooks', title: ab.title, id: ab.id, kind: 'audiobook' });
          } else {
            const track: MusicTrack = {
              id: `imp-mus-${crypto.randomUUID()}`,
              title: meta.title,
              artist: meta.artist,
              album: meta.album,
              source: 'imported',
              duration: meta.duration,
              coverDataUrl:
                meta.coverDataUrl || makeCoverDataUrl(meta.title, meta.artist, '#1e2230', '#8b7bc0', true),
              fileBlob: file,
              addedAt: Date.now(),
              sizeBytes: file.size,
            };
            await dbPut('music', track);
            setMusic((prev) => [track, ...prev]);
            summary.push({ category: 'Music', title: track.title, id: track.id, kind: 'music' });
          }
        } else {
          showToast(`Unsupported format: ${file.name}`);
        }
      } catch (err) {
        console.error(err);
        showToast(`Failed to import ${file.name}`);
      }
    }

    if (summary.length > 0) {
      setModalSpec({ type: 'import-summary', entries: summary });
    }
  };

  // Book actions
  const handleOpenBook = useCallback(
    async (id: string) => {
      const target = books.find((b) => b.id === id);
      if (!target) return;
      const updated: BookItem = { ...target, lastOpenedAt: Date.now() };
      setBooks((prev) => prev.map((b) => (b.id === id ? updated : b)));
      await dbPut('books', updated);
      await updateSetting('lastBookId', id);
      setActiveBookId(id);
      setView('reader');
    },
    [books, updateSetting]
  );

  const handleSaveBookProgress = useCallback(
    (bookId: string, currentPage: number, currentBlockIndex: number, progressPct: number, totalPages?: number) => {
      setBooks((prev) => {
        const target = prev.find((b) => b.id === bookId);
        if (!target) return prev;
        if (
          target.currentPage === currentPage &&
          target.currentBlockIndex === currentBlockIndex &&
          target.progressPct === progressPct &&
          (!totalPages || target.totalPages === totalPages)
        ) {
          return prev;
        }
        const updated: BookItem = {
          ...target,
          currentPage,
          currentBlockIndex,
          progressPct,
          totalPages: totalPages ?? target.totalPages,
        };
        dbPut('books', updated).catch(() => {});
        return prev.map((b) => (b.id === bookId ? updated : b));
      });
    },
    []
  );

  const handleToggleBookmark = useCallback(
    async (book: BookItem, pageIndex: number, blockIndex: number, excerpt: string) => {
      const existing = bookmarks.find((bm) => bm.bookId === book.id && bm.pageIndex === pageIndex);
      if (existing) {
        await dbDelete('bookmarks', existing.id);
        setBookmarks((prev) => prev.filter((b) => b.id !== existing.id));
        showToast('Bookmark removed');
      } else {
        const label = `Page ${book.format === 'pdf' ? pageIndex : pageIndex + 1}`;
        const bm: Bookmark = {
          id: `bm-${crypto.randomUUID()}`,
          bookId: book.id,
          label,
          pageIndex,
          blockIndex,
          excerpt,
          createdAt: Date.now(),
        };
        await dbPut('bookmarks', bm);
        setBookmarks((prev) => [bm, ...prev]);
        showToast(`Bookmarked ${label}`);
      }
    },
    [bookmarks, showToast]
  );

  const activeAudio = useMemo(() => {
    if (!audioMode || !audioId) return null;
    const item =
      audioMode === 'audiobook'
        ? audiobooks.find((a) => a.id === audioId)
        : music.find((m) => m.id === audioId);
    if (!item) return null;
    return { mode: audioMode, item };
  }, [audiobooks, audioId, audioMode, music]);

  const lastBook = useMemo(() => {
    return (
      books.find((b) => b.id === settings.lastBookId) ||
      [...books].sort((a, b) => (b.lastOpenedAt || 0) - (a.lastOpenedAt || 0))[0]
    );
  }, [books, settings.lastBookId]);

  const activeBook = useMemo(
    () => books.find((b) => b.id === activeBookId) || null,
    [activeBookId, books]
  );

  // Render active modal content
  const modalConfig = useMemo(() => {
    if (!modalSpec) return null;

    if (modalSpec.type === 'import-summary') {
      return {
        title: `Imported ${modalSpec.entries.length} File${modalSpec.entries.length > 1 ? 's' : ''}`,
        onClose: () => setModalSpec(null),
        content: (
          <>
            <div className="text-xs text-[var(--text-secondary)]">
              Files have been saved locally in device storage.
            </div>
            <div className="flex flex-col gap-2">
              {modalSpec.entries.map((entry, idx) => (
                <div
                  key={`${entry.id}-${idx}`}
                  className="p-2.5 rounded-lg bg-[var(--bg-os)] border border-[var(--border)] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                      {entry.title}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      Categorized in <strong className="text-[var(--text-primary)]">{entry.category}</strong>
                    </div>
                  </div>
                  {entry.kind !== 'book' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await moveAudioCategory(entry.kind as 'music' | 'audiobook', entry.id);
                        setModalSpec((prev) => {
                          if (!prev || prev.type !== 'import-summary') return prev;
                          const nextEntries = prev.entries.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  kind: (item.kind === 'music' ? 'audiobook' : 'music') as 'music' | 'audiobook',
                                  category: (item.kind === 'music' ? 'Audiobooks' : 'Music') as 'Music' | 'Audiobooks',
                                }
                              : item
                          );
                          return { type: 'import-summary', entries: nextEntries };
                        });
                      }}
                      className="px-2.5 py-1 rounded border border-[var(--border)] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-[11px] text-[var(--text-primary)] cursor-pointer shrink-0"
                    >
                      Move to {entry.kind === 'music' ? 'Audiobooks' : 'Music'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </>
        ),
        footer: (
          <button
            type="button"
            onClick={() => setModalSpec(null)}
            className="px-3.5 py-1.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] border border-[var(--accent-border)] text-white text-xs font-medium cursor-pointer"
          >
            Done
          </button>
        ),
      };
    }

    if (modalSpec.type === 'create-playlist') {
      return {
        title: 'New Playlist',
        onClose: () => setModalSpec(null),
        content: (
          <div className="flex flex-col gap-1.5">
            <label className="text-xs text-[var(--text-secondary)]">Playlist Name</label>
            <input
              type="text"
              autoFocus
              value={modalInputValue}
              onChange={(e) => setModalInputValue(e.target.value)}
              placeholder="e.g. Late Night Reading"
              className="bg-[var(--bg-os)] border border-[var(--border)] focus:border-[var(--accent-border)] text-[var(--text-primary)] rounded-md px-3 py-2 text-xs outline-none"
            />
          </div>
        ),
        footer: (
          <>
            <button
              type="button"
              onClick={() => setModalSpec(null)}
              className="px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--bg-surface-2)] text-xs text-[var(--text-primary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                const name = modalInputValue.trim();
                if (!name) return;
                const pl: Playlist = {
                  id: `pl-${crypto.randomUUID()}`,
                  name,
                  trackIds: modalSpec.preAddTrackId ? [modalSpec.preAddTrackId] : [],
                  createdAt: Date.now(),
                };
                await dbPut('playlists', pl);
                setPlaylists((prev) => [...prev, pl]);
                setModalSpec(null);
                showToast(`Created "${name}"`);
              }}
              className="px-3.5 py-1.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] border border-[var(--accent-border)] text-white text-xs font-medium cursor-pointer"
            >
              Create
            </button>
          </>
        ),
      };
    }

    if (modalSpec.type === 'rename-playlist') {
      return {
        title: 'Rename Playlist',
        onClose: () => setModalSpec(null),
        content: (
          <input
            type="text"
            autoFocus
            value={modalInputValue}
            onChange={(e) => setModalInputValue(e.target.value)}
            className="bg-[var(--bg-os)] border border-[var(--border)] focus:border-[var(--accent-border)] text-[var(--text-primary)] rounded-md px-3 py-2 text-xs outline-none"
          />
        ),
        footer: (
          <>
            <button
              type="button"
              onClick={() => setModalSpec(null)}
              className="px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--bg-surface-2)] text-xs text-[var(--text-primary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                const name = modalInputValue.trim();
                if (!name) return;
                const updated = { ...modalSpec.playlist, name };
                await dbPut('playlists', updated);
                setPlaylists((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
                setModalSpec(null);
                showToast('Playlist renamed');
              }}
              className="px-3.5 py-1.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] border border-[var(--accent-border)] text-white text-xs font-medium cursor-pointer"
            >
              Save
            </button>
          </>
        ),
      };
    }

    if (modalSpec.type === 'delete-playlist') {
      return {
        title: 'Delete Playlist',
        onClose: () => setModalSpec(null),
        content: (
          <p className="text-xs text-[var(--text-secondary)]">
            Delete &ldquo;{modalSpec.playlist.name}&rdquo;? Songs will remain in your Music library.
          </p>
        ),
        footer: (
          <>
            <button
              type="button"
              onClick={() => setModalSpec(null)}
              className="px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--bg-surface-2)] text-xs text-[var(--text-primary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                await dbDelete('playlists', modalSpec.playlist.id);
                setPlaylists((prev) => prev.filter((p) => p.id !== modalSpec.playlist.id));
                setModalSpec(null);
                showToast('Playlist deleted');
              }}
              className="px-3.5 py-1.5 rounded-md border border-rose-500/40 bg-rose-500/20 text-rose-200 text-xs font-medium cursor-pointer"
            >
              Delete
            </button>
          </>
        ),
      };
    }

    if (modalSpec.type === 'add-to-playlist') {
      const track = music.find((m) => m.id === modalSpec.trackId);
      return {
        title: `Add "${track?.title || 'Song'}" to Playlist`,
        onClose: () => setModalSpec(null),
        content: (
          <>
            {playlists.length === 0 ? (
              <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                No playlists yet.
              </div>
            ) : (
              playlists.map((pl) => {
                const already = pl.trackIds.includes(modalSpec.trackId);
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={async () => {
                      if (already) return;
                      const updated = { ...pl, trackIds: [...pl.trackIds, modalSpec.trackId] };
                      await dbPut('playlists', updated);
                      setPlaylists((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
                      setModalSpec(null);
                      showToast(`Added to "${pl.name}"`);
                    }}
                    className="w-full text-left p-2.5 rounded-lg bg-[var(--bg-os)] border border-[var(--border)] hover:border-[var(--accent-border)] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-medium text-[var(--text-primary)]">{pl.name}</div>
                      <div className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                        {pl.trackIds.length} songs
                      </div>
                    </div>
                    <span className="text-[11px] text-[var(--text-secondary)]">
                      {already ? 'Added' : '+ Add'}
                    </span>
                  </button>
                );
              })
            )}
          </>
        ),
        footer: (
          <>
            <button
              type="button"
              onClick={() => {
                setModalInputValue('');
                setModalSpec({ type: 'create-playlist', preAddTrackId: modalSpec.trackId });
              }}
              className="px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--bg-surface-2)] text-xs text-[var(--text-primary)] cursor-pointer"
            >
              + New Playlist
            </button>
            <button
              type="button"
              onClick={() => setModalSpec(null)}
              className="px-3.5 py-1.5 rounded-md bg-[var(--accent)] border border-[var(--accent-border)] text-white text-xs font-medium cursor-pointer"
            >
              Close
            </button>
          </>
        ),
      };
    }

    if (modalSpec.type === 'add-songs-to-playlist') {
      const pl = playlists.find((p) => p.id === modalSpec.playlistId);
      return {
        title: `Add Songs to "${pl?.name || ''}"`,
        onClose: () => setModalSpec(null),
        content: (
          <>
            {music.map((m) => {
              const added = pl?.trackIds.includes(m.id) || false;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={async () => {
                    if (!pl) return;
                    const nextIds = added
                      ? pl.trackIds.filter((id) => id !== m.id)
                      : [...pl.trackIds, m.id];
                    const updated = { ...pl, trackIds: nextIds };
                    await dbPut('playlists', updated);
                    setPlaylists((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
                  }}
                  className="w-full text-left p-2 rounded-lg bg-[var(--bg-os)] border border-[var(--border)] hover:border-[var(--accent-border)] flex items-center gap-2.5 cursor-pointer"
                >
                  <img
                    src={m.coverDataUrl}
                    alt={m.title}
                    className="w-8 h-8 rounded object-cover border border-[var(--border)] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                      {m.title}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] truncate">
                      {m.artist} · {fmtTime(m.duration)}
                    </div>
                  </div>
                  <span className="text-[11px] text-[#b7a7de] shrink-0">
                    {added ? 'In Playlist' : '+ Add'}
                  </span>
                </button>
              );
            })}
          </>
        ),
        footer: (
          <button
            type="button"
            onClick={() => setModalSpec(null)}
            className="px-3.5 py-1.5 rounded-md bg-[var(--accent)] border border-[var(--accent-border)] text-white text-xs font-medium cursor-pointer"
          >
            Done
          </button>
        ),
      };
    }

    if (modalSpec.type === 'clear-imported') {
      return {
        title: 'Remove All Imported Files',
        onClose: () => setModalSpec(null),
        content: (
          <p className="text-xs text-[var(--text-secondary)]">
            Remove all {modalSpec.count} imported books, songs, and audiobooks from local storage?
            Demo samples will remain available.
          </p>
        ),
        footer: (
          <>
            <button
              type="button"
              onClick={() => setModalSpec(null)}
              className="px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--bg-surface-2)] text-xs text-[var(--text-primary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                for (const b of books.filter((x) => x.source === 'imported')) await dbDelete('books', b.id);
                for (const m of music.filter((x) => x.source === 'imported')) await dbDelete('music', m.id);
                for (const a of audiobooks.filter((x) => x.source === 'imported')) {
                  await dbDelete('audiobooks', a.id);
                }
                setBooks((prev) => prev.filter((x) => x.source === 'demo'));
                setMusic((prev) => prev.filter((x) => x.source === 'demo'));
                setAudiobooks((prev) => prev.filter((x) => x.source === 'demo'));
                setModalSpec(null);
                showToast('Imported files removed');
              }}
              className="px-3.5 py-1.5 rounded-md border border-rose-500/40 bg-rose-500/20 text-rose-200 text-xs font-medium cursor-pointer"
            >
              Remove All
            </button>
          </>
        ),
      };
    }

    return null;
  }, [audiobooks, books, modalInputValue, modalSpec, moveAudioCategory, music, playlists, showToast]);

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".epub,.pdf,.mp3,.wav,.flac,.ogg,.m4a,.aac,.opus,.webm,audio/*,application/pdf,application/epub+zip"
        onChange={handleFilesSelected}
        className="hidden"
      />
      <audio ref={audioRef} preload="metadata" />

      <DeviceShell
        view={view}
        standby={standby}
        wifiConnected={settings.wifiConnected}
        audioOutput={settings.audioOutput}
        volume={settings.volume}
        volumeHudVisible={volumeHudVisible}
        toastMessage={toastMessage}
        sleepRemainingSec={sleepRemainingSec}
        activeAudio={activeAudio}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        onToggleStandby={() => setStandby((s) => !s)}
        onVolumeDelta={handleVolumeDelta}
        onNavigate={(v) => setView(v)}
        onCycleAudioOutput={() => {
          const modes: AudioOutputMode[] = ['Speakers', '3.5mm Jack', 'Bluetooth'];
          const next = modes[(modes.indexOf(settings.audioOutput) + 1) % modes.length];
          updateSetting('audioOutput', next);
          showToast(`Audio output: ${next}`);
        }}
        onToggleWifi={() => {
          const next = !settings.wifiConnected;
          updateSetting('wifiConnected', next);
          showToast(next ? 'Wi-Fi Connected' : 'Wi-Fi Turned Off');
        }}
        onTogglePlayPause={togglePlayPause}
        onPrevTrack={playPrevTrack}
        onNextTrack={playNextTrack}
        modal={modalConfig}
      >
        {!ready ? (
          <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
            Starting SONORA OS...
          </div>
        ) : view === 'home' ? (
          <HomeScreen
            booksCount={books.length}
            musicCount={music.length}
            audiobooksCount={audiobooks.length}
            playlistsCount={playlists.length}
            lastBook={lastBook}
            activeAudio={activeAudio}
            isPlaying={isPlaying}
            onNavigate={(v) => setView(v)}
            onImportFiles={triggerFileImport}
            onOpenBook={handleOpenBook}
            onTogglePlayPause={togglePlayPause}
            onPrevTrack={playPrevTrack}
            onNextTrack={playNextTrack}
          />
        ) : view === 'books' ? (
          <BooksLibrary
            books={books}
            onOpenBook={handleOpenBook}
            onDeleteBook={async (id) => {
              await dbDelete('books', id);
              setBooks((prev) => prev.filter((b) => b.id !== id));
              showToast('Removed book from library');
            }}
            onImportFiles={triggerFileImport}
          />
        ) : view === 'reader' && activeBook ? (
          <BookReader
            book={activeBook}
            readerTheme={settings.readerTheme}
            readerFontSize={settings.readerFontSize}
            pdfScale={settings.pdfScale}
            autoSaveProgress={settings.autoSaveProgress}
            bookmarks={bookmarks}
            onBack={() => setView('books')}
            onChangeTheme={(theme) => updateSetting('readerTheme', theme)}
            onChangeFontSize={(size) => updateSetting('readerFontSize', size)}
            onChangePdfScale={(scale) => updateSetting('pdfScale', scale)}
            onSaveProgress={handleSaveBookProgress}
            onToggleBookmark={handleToggleBookmark}
            onDeleteBookmark={async (id) => {
              await dbDelete('bookmarks', id);
              setBookmarks((prev) => prev.filter((b) => b.id !== id));
            }}
          />
        ) : view === 'music' ? (
          <MusicPlayer
            tracks={music}
            activeMode={audioMode}
            activeTrackId={audioId}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            shuffle={shuffle}
            repeat={repeat}
            queue={queue}
            volume={settings.volume}
            onPlayTrack={playMusicTrack}
            onTogglePlayPause={togglePlayPause}
            onPrev={playPrevTrack}
            onNext={playNextTrack}
            onSeek={(t) => {
              if (audioRef.current) audioRef.current.currentTime = t;
            }}
            onToggleShuffle={() => {
              setShuffle((s) => {
                showToast(`Shuffle ${!s ? 'On' : 'Off'}`);
                return !s;
              });
            }}
            onCycleRepeat={() => {
              const order: RepeatMode[] = ['off', 'all', 'one'];
              const next = order[(order.indexOf(repeat) + 1) % order.length];
              setRepeat(next);
              showToast(`Repeat: ${next}`);
            }}
            onVolumeChange={(val) => updateSetting('volume', val)}
            onAddToQueue={(id) => {
              setQueue((q) => [...q, id]);
              showToast('Added to queue');
            }}
            onMoveQueueUp={(idx) => {
              if (idx <= 0) return;
              setQueue((q) => {
                const next = [...q];
                [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                return next;
              });
            }}
            onRemoveFromQueue={(idx) => {
              setQueue((q) => q.filter((_, i) => i !== idx));
            }}
            onOpenAddToPlaylist={(trackId) => setModalSpec({ type: 'add-to-playlist', trackId })}
            onMoveToAudiobooks={(id) => moveAudioCategory('music', id)}
            onDeleteTrack={async (id) => {
              await dbDelete('music', id);
              setMusic((prev) => prev.filter((m) => m.id !== id));
              setQueue((prev) => prev.filter((qid) => qid !== id));
              if (audioId === id && audioRef.current) {
                audioRef.current.pause();
                setAudioId(null);
              }
              showToast('Removed track');
            }}
            onImportFiles={triggerFileImport}
          />
        ) : view === 'audiobooks' ? (
          <AudiobooksLibrary
            audiobooks={audiobooks}
            activeMode={audioMode}
            activeId={audioId}
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={duration}
            speed={settings.audiobookSpeed}
            sleepMinutes={sleepMinutes}
            onPlayAudiobook={(id) => loadAudioItem('audiobook', id, true)}
            onTogglePlayPause={togglePlayPause}
            onSeek={(t) => {
              if (audioRef.current) audioRef.current.currentTime = t;
            }}
            onSkip={(delta) => {
              if (!audioRef.current) return;
              audioRef.current.currentTime = Math.min(
                audioRef.current.duration || 0,
                Math.max(0, audioRef.current.currentTime + delta)
              );
            }}
            onChangeSpeed={(sp) => {
              updateSetting('audiobookSpeed', sp);
              if (audioRef.current && audioMode === 'audiobook') {
                audioRef.current.playbackRate = sp;
              }
              showToast(`Playback speed ${sp}x`);
            }}
            onChangeSleep={handleSetSleepTimer}
            onMoveToMusic={(id) => moveAudioCategory('audiobook', id)}
            onDeleteAudiobook={async (id) => {
              await dbDelete('audiobooks', id);
              setAudiobooks((prev) => prev.filter((a) => a.id !== id));
              if (audioId === id && audioRef.current) {
                audioRef.current.pause();
                setAudioId(null);
              }
              showToast('Removed audiobook');
            }}
            onImportFiles={triggerFileImport}
          />
        ) : view === 'playlists' ? (
          <PlaylistsView
            playlists={playlists}
            tracks={music}
            onCreatePlaylist={() => {
              setModalInputValue('');
              setModalSpec({ type: 'create-playlist' });
            }}
            onRenamePlaylist={(playlist) => {
              setModalInputValue(playlist.name);
              setModalSpec({ type: 'rename-playlist', playlist });
            }}
            onDeletePlaylist={(playlist) => setModalSpec({ type: 'delete-playlist', playlist })}
            onOpenAddSongs={(playlistId) =>
              setModalSpec({ type: 'add-songs-to-playlist', playlistId })
            }
            onRemoveSongFromPlaylist={async (playlistId, idx) => {
              const pl = playlists.find((p) => p.id === playlistId);
              if (!pl) return;
              const nextIds = pl.trackIds.filter((_, i) => i !== idx);
              const updated = { ...pl, trackIds: nextIds };
              await dbPut('playlists', updated);
              setPlaylists((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
            }}
            onPlayPlaylist={(trackIds, startIndex) => {
              if (trackIds.length === 0) return;
              playMusicTrack(trackIds[startIndex] || trackIds[0], trackIds);
              setView('music');
            }}
          />
        ) : (
          <SettingsView
            settings={settings}
            sleepMinutes={sleepMinutes}
            books={books}
            music={music}
            audiobooks={audiobooks}
            onUpdateSetting={updateSetting}
            onChangeSleep={handleSetSleepTimer}
            onImportFiles={triggerFileImport}
            onResetProgress={async () => {
              const resetBooks = books.map((b) => ({
                ...b,
                currentPage: 0,
                currentBlockIndex: 0,
                progressPct: 0,
              }));
              const resetAbs = audiobooks.map((a) => ({ ...a, progressSeconds: 0 }));
              for (const b of resetBooks) await dbPut('books', b);
              for (const a of resetAbs) await dbPut('audiobooks', a);
              setBooks(resetBooks);
              setAudiobooks(resetAbs);
              showToast('Reading and audiobook progress reset');
            }}
            onClearImported={() => {
              const count = [...books, ...music, ...audiobooks].filter(
                (i) => i.source === 'imported'
              ).length;
              setModalSpec({ type: 'clear-imported', count });
            }}
          />
        )}
      </DeviceShell>
    </>
  );
}
