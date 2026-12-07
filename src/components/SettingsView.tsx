import React, { useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import {
  AudioOutputMode,
  AudiobookItem,
  BookItem,
  MusicTrack,
  OsTheme,
  ReaderTheme,
  SonoraSettings,
} from '../types/sonora';
import { fmtBytes } from '../utils/db';

interface SettingsViewProps {
  settings: SonoraSettings;
  sleepMinutes: number;
  books: BookItem[];
  music: MusicTrack[];
  audiobooks: AudiobookItem[];
  onUpdateSetting: <K extends keyof SonoraSettings>(key: K, value: SonoraSettings[K]) => void;
  onChangeSleep: (minutes: number) => void;
  onImportFiles: () => void;
  onResetProgress: () => void;
  onClearImported: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  sleepMinutes,
  books,
  music,
  audiobooks,
  onUpdateSetting,
  onChangeSleep,
  onImportFiles,
  onResetProgress,
  onClearImported,
}) => {
  const [browserQuota, setBrowserQuota] = useState<{ usage: number; quota: number } | null>(null);

  useEffect(() => {
    if (navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((est) => {
          if (est.usage !== undefined && est.quota !== undefined) {
            setBrowserQuota({ usage: est.usage, quota: est.quota });
          }
        })
        .catch(() => {});
    }
  }, [books.length, music.length, audiobooks.length]);

  const booksBytes = books.reduce((s, b) => s + (b.sizeBytes || 0), 0);
  const musicBytes = music.reduce((s, m) => s + (m.sizeBytes || 0), 0);
  const abBytes = audiobooks.reduce((s, a) => s + (a.sizeBytes || 0), 0);
  const totalUserBytes = booksBytes + musicBytes + abBytes;
  const importedCount = [...books, ...music, ...audiobooks].filter(
    (item) => item.source === 'imported'
  ).length;

  const totalDeviceBytes = 32 * 1024 * 1024 * 1024;
  const sysDemoBytes = 1.42 * 1024 * 1024 * 1024;
  const pctSys = Math.min(40, (sysDemoBytes / totalDeviceBytes) * 100);
  const pctBooks = Math.max(booksBytes ? 1.5 : 0, (booksBytes / totalDeviceBytes) * 100);
  const pctMusic = Math.max(musicBytes ? 1.5 : 0, (musicBytes / totalDeviceBytes) * 100);
  const pctAb = Math.max(abBytes ? 1.5 : 0, (abBytes / totalDeviceBytes) * 100);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {/* Appearance & Reading */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl p-4 flex flex-col gap-3">
        <h3 className="text-[13px] font-semibold text-[var(--text-primary)] border-b border-[var(--border)] pb-2">
          Appearance &amp; Reading
        </h3>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-[var(--text-primary)]">Device OS Theme</div>
            <div className="text-[11px] text-[var(--text-muted)]">Calm low-glare palette</div>
          </div>
          <select
            value={settings.osTheme}
            onChange={(e) => onUpdateSetting('osTheme', e.target.value as OsTheme)}
            className="bg-[var(--bg-os)] border border-[var(--border)] text-[var(--text-primary)] rounded-md px-2.5 py-1.5 text-xs outline-none"
          >
            <option value="navy">Dark Navy</option>
            <option value="charcoal">Charcoal</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-[var(--text-primary)]">Default Reader Mode</div>
            <div className="text-[11px] text-[var(--text-muted)]">Light, Dark, or Warm</div>
          </div>
          <select
            value={settings.readerTheme}
            onChange={(e) => onUpdateSetting('readerTheme', e.target.value as ReaderTheme)}
            className="bg-[var(--bg-os)] border border-[var(--border)] text-[var(--text-primary)] rounded-md px-2.5 py-1.5 text-xs outline-none"
          >
            <option value="dark">Dark</option>
            <option value="warm">Warm</option>
            <option value="light">Light</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="text-xs text-[var(--text-primary)] tabular-nums">
            Reader Font Size ({settings.readerFontSize}px)
          </div>
          <input
            type="range"
            min={13}
            max={24}
            value={settings.readerFontSize}
            onChange={(e) => onUpdateSetting('readerFontSize', Number(e.target.value))}
            aria-label="Reader font size"
            className="sonora-range w-32"
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-[var(--text-primary)]">Auto-Save Reading Progress</div>
            <div className="text-[11px] text-[var(--text-muted)]">Remember exact page on exit</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.autoSaveProgress}
            onClick={() => onUpdateSetting('autoSaveProgress', !settings.autoSaveProgress)}
            className={`w-10 h-5 rounded-full border relative flex items-center cursor-pointer transition-colors ${
              settings.autoSaveProgress
                ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                : 'bg-[var(--bg-os)] border-[var(--border-strong)]'
            }`}
          >
            <span
              className={`block w-3.5 h-3.5 rounded-full transition-transform ${
                settings.autoSaveProgress
                  ? 'translate-x-5 bg-[#cfc2ee]'
                  : 'translate-x-0.5 bg-[var(--text-secondary)]'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Audio & Connectivity */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl p-4 flex flex-col gap-3">
        <h3 className="text-[13px] font-semibold text-[var(--text-primary)] border-b border-[var(--border)] pb-2">
          Audio &amp; Connectivity
        </h3>

        <div className="flex items-center justify-between gap-3">
          <div className="text-xs text-[var(--text-primary)] tabular-nums">
            Audio Volume ({Math.round(settings.volume * 100)}%)
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(settings.volume * 100)}
            onChange={(e) => onUpdateSetting('volume', Number(e.target.value) / 100)}
            aria-label="Master audio volume"
            className="sonora-range w-32"
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-[var(--text-primary)]">Audio Output</div>
            <div className="text-[11px] text-[var(--text-muted)]">
              Speakers, 3.5mm jack, Bluetooth
            </div>
          </div>
          <select
            value={settings.audioOutput}
            onChange={(e) => onUpdateSetting('audioOutput', e.target.value as AudioOutputMode)}
            className="bg-[var(--bg-os)] border border-[var(--border)] text-[var(--text-primary)] rounded-md px-2.5 py-1.5 text-xs outline-none"
          >
            <option value="Speakers">Speakers</option>
            <option value="3.5mm Jack">3.5mm Jack</option>
            <option value="Bluetooth">Bluetooth</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-[var(--text-primary)]">Sleep Timer</div>
            <div className="text-[11px] text-[var(--text-muted)]">Pause audio automatically</div>
          </div>
          <select
            value={sleepMinutes}
            onChange={(e) => onChangeSleep(Number(e.target.value))}
            className="bg-[var(--bg-os)] border border-[var(--border)] text-[var(--text-primary)] rounded-md px-2.5 py-1.5 text-xs outline-none"
          >
            {[0, 5, 15, 30, 45, 60].map((m) => (
              <option key={m} value={m}>
                {m === 0 ? 'Off' : `${m} min`}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-[var(--text-primary)]">Wi-Fi Radio</div>
            <div className="text-[11px] text-[var(--text-muted)]">
              {settings.wifiConnected ? 'Connected' : 'Disabled'}
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.wifiConnected}
            onClick={() => onUpdateSetting('wifiConnected', !settings.wifiConnected)}
            className={`w-10 h-5 rounded-full border relative flex items-center cursor-pointer transition-colors ${
              settings.wifiConnected
                ? 'bg-[var(--accent-soft)] border-[var(--accent-border)]'
                : 'bg-[var(--bg-os)] border-[var(--border-strong)]'
            }`}
          >
            <span
              className={`block w-3.5 h-3.5 rounded-full transition-transform ${
                settings.wifiConnected
                  ? 'translate-x-5 bg-[#cfc2ee]'
                  : 'translate-x-0.5 bg-[var(--text-secondary)]'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Library & Storage */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl p-4 flex flex-col gap-3">
        <h3 className="text-[13px] font-semibold text-[var(--text-primary)] border-b border-[var(--border)] pb-2">
          Library Management &amp; Storage
        </h3>

        <div>
          <div className="flex justify-between text-xs mb-1.5 tabular-nums">
            <span className="text-[var(--text-primary)]">32 GB Internal + microSD Ready</span>
            <span className="text-[var(--text-secondary)]">Media: {fmtBytes(totalUserBytes)}</span>
          </div>
          <div className="h-2.5 w-full bg-[var(--bg-os)] border border-[var(--border)] rounded-full overflow-hidden flex">
            <div style={{ width: `${pctSys}%` }} className="bg-[#4a5568]" title="System OS" />
            <div style={{ width: `${pctBooks}%` }} className="bg-[#7e6ea8]" title="Books" />
            <div style={{ width: `${pctMusic}%` }} className="bg-[#5a829c]" title="Music" />
            <div style={{ width: `${pctAb}%` }} className="bg-[#64997d]" title="Audiobooks" />
          </div>
          <div className="flex flex-wrap gap-3 text-[11px] text-[var(--text-muted)] mt-2 tabular-nums">
            <span>Books: {fmtBytes(booksBytes)}</span>
            <span>Music: {fmtBytes(musicBytes)}</span>
            <span>Audiobooks: {fmtBytes(abBytes)}</span>
          </div>
          {browserQuota && (
            <div className="text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">
              Browser local storage used: {fmtBytes(browserQuota.usage)} of{' '}
              {fmtBytes(browserQuota.quota)}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2 mt-1">
          <button
            type="button"
            onClick={onImportFiles}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] border border-[var(--accent-border)] text-white text-xs font-medium cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import Files</span>
          </button>
          <button
            type="button"
            onClick={onResetProgress}
            className="px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] text-xs text-[var(--text-primary)] cursor-pointer"
          >
            Reset Progress
          </button>
          <button
            type="button"
            disabled={importedCount === 0}
            onClick={onClearImported}
            className="px-3 py-1.5 rounded-md border border-rose-500/35 bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 text-xs text-rose-200 cursor-pointer"
          >
            Clear Imported ({importedCount})
          </button>
        </div>
      </div>

      {/* About SONORA */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl p-4 flex flex-col gap-3">
        <h3 className="text-[13px] font-semibold text-[var(--text-primary)] border-b border-[var(--border)] pb-2">
          About SONORA
        </h3>
        <div className="flex flex-col gap-1.5 text-xs text-[var(--text-secondary)]">
          <div className="flex justify-between">
            <span>Device</span>
            <strong className="text-[var(--text-primary)] font-medium">SONORA SN-06</strong>
          </div>
          <div className="flex justify-between">
            <span>Display</span>
            <span>6.0&quot; IPS LCD Landscape</span>
          </div>
          <div className="flex justify-between">
            <span>Storage</span>
            <span>32 GB Internal + microSD Expansion</span>
          </div>
          <div className="flex justify-between">
            <span>Audio Hardware</span>
            <span>3.5mm Jack · Bluetooth · Stereo Speakers</span>
          </div>
          <div className="flex justify-between">
            <span>Charging &amp; Data</span>
            <span>USB-C</span>
          </div>
          <div className="flex justify-between">
            <span>Connectivity</span>
            <span>Wi-Fi</span>
          </div>
          <div className="flex justify-between">
            <span>System Software</span>
            <span>SONORA OS 1.4</span>
          </div>
        </div>
      </div>
    </div>
  );
};
