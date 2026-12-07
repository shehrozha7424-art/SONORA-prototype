import React, { useEffect, useState } from 'react';
import {
  Battery,
  BatteryCharging,
  Bluetooth,
  Headphones,
  Home,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { AudioOutputMode, AudiobookItem, MusicTrack, ViewName } from '../types/sonora';

interface DeviceShellProps {
  view: ViewName;
  standby: boolean;
  wifiConnected: boolean;
  audioOutput: AudioOutputMode;
  volume: number;
  volumeHudVisible: boolean;
  toastMessage: string | null;
  sleepRemainingSec: number | null;
  activeAudio: { mode: 'music' | 'audiobook'; item: MusicTrack | AudiobookItem } | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  onToggleStandby: () => void;
  onVolumeDelta: (delta: number) => void;
  onNavigate: (view: ViewName) => void;
  onCycleAudioOutput: () => void;
  onToggleWifi: () => void;
  onTogglePlayPause: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  modal: {
    title: string;
    content: React.ReactNode;
    footer?: React.ReactNode;
    onClose: () => void;
  } | null;
  children: React.ReactNode;
}

const VIEW_TITLES: Record<ViewName, string> = {
  home: 'Home',
  books: 'Books Library',
  reader: 'Reader',
  music: 'Music',
  audiobooks: 'Audiobooks',
  playlists: 'Playlists',
  settings: 'Settings',
};

export const DeviceShell: React.FC<DeviceShellProps> = ({
  view,
  standby,
  wifiConnected,
  audioOutput,
  volume,
  volumeHudVisible,
  toastMessage,
  sleepRemainingSec,
  activeAudio,
  isPlaying,
  currentTime,
  duration,
  onToggleStandby,
  onVolumeDelta,
  onNavigate,
  onCycleAudioOutput,
  onToggleWifi,
  onTogglePlayPause,
  onPrevTrack,
  onNextTrack,
  modal,
  children,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [batteryPct, setBatteryPct] = useState<number>(86);
  const [batteryCharging, setBatteryCharging] = useState<boolean>(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener: (ev: string, fn: () => void) => void;
        removeEventListener: (ev: string, fn: () => void) => void;
      }>;
    };
    if (!nav.getBattery) return;
    let mounted = true;
    nav
      .getBattery()
      .then((bat) => {
        if (!mounted) return;
        const sync = () => {
          setBatteryPct(Math.round(bat.level * 100));
          setBatteryCharging(bat.charging);
        };
        sync();
        bat.addEventListener('levelchange', sync);
        bat.addEventListener('chargingchange', sync);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateStr = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  const standbyDateStr = now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const formatSleep = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const renderOutputIcon = () => {
    if (audioOutput === 'Bluetooth') return <Bluetooth className="w-3.5 h-3.5" />;
    if (audioOutput === '3.5mm Jack') return <Headphones className="w-3.5 h-3.5" />;
    return <Volume2 className="w-3.5 h-3.5" />;
  };

  return (
    <div className="h-full w-full flex items-center justify-center p-0 md:p-4 bg-[var(--bg-outer)]">
      {/* Handheld Device Chassis */}
      <div className="relative w-full h-full md:max-w-[1060px] md:h-[min(630px,calc(100vh-32px))] bg-[var(--bg-chassis)] md:border md:border-[#262c38] md:rounded-[24px] p-0 md:px-5 md:pt-4 md:pb-4 flex flex-col">
        {/* Physical Top Hardware Buttons (Desktop / Tablet Frame) */}
        <div className="hidden md:flex absolute -top-[6px] left-10 right-10 h-[6px] justify-between pointer-events-none">
          <div className="flex gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={onToggleStandby}
              title="Power / Standby"
              aria-label="Power or Standby"
              className="w-11 h-[6px] bg-[#2b3240] hover:bg-[#3b4456] active:translate-y-[1px] border border-b-0 border-[#3a4254] rounded-t-[3px] cursor-pointer transition-colors"
            />
          </div>
          <div className="flex gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={() => onVolumeDelta(-0.1)}
              title="Volume Down"
              aria-label="Volume Down"
              className="w-9 h-[6px] bg-[#2b3240] hover:bg-[#3b4456] active:translate-y-[1px] border border-b-0 border-[#3a4254] rounded-t-[3px] cursor-pointer transition-colors"
            />
            <button
              type="button"
              onClick={() => onVolumeDelta(0.1)}
              title="Volume Up"
              aria-label="Volume Up"
              className="w-9 h-[6px] bg-[#2b3240] hover:bg-[#3b4456] active:translate-y-[1px] border border-b-0 border-[#3a4254] rounded-t-[3px] cursor-pointer transition-colors"
            />
          </div>
        </div>

        {/* Hardware Top Bezel Markings */}
        <div className="hidden md:flex justify-between items-center px-2 pb-2 text-[10px] tracking-[0.12em] text-[#5c667a]">
          <span>POWER</span>
          <span>SONORA · 6-INCH LANDSCAPE DISPLAY</span>
          <span>VOL − / +</span>
        </div>

        {/* 6-inch IPS LCD Touchscreen */}
        <div className="relative flex-1 min-h-0 bg-[var(--bg-os)] md:border md:border-[#232a36] md:rounded-[12px] flex flex-col overflow-hidden">
          {/* OS Status Bar */}
          <header className="h-10 shrink-0 bg-[var(--bg-surface)] border-b border-[var(--border)] px-3 flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => onNavigate('home')}
                title="Home"
                aria-label="Go to Home"
                className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-md hover:bg-[var(--bg-surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="flex items-center gap-1.5 text-[var(--text-primary)] font-semibold tracking-[0.08em] text-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8d7db8" strokeWidth="2">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M9 9.5a3.5 3.5 0 0 1 6 0v5a3.5 3.5 0 0 1-6 0" />
                </svg>
                <span>SONORA</span>
              </button>
              <button
                type="button"
                onClick={onCycleAudioOutput}
                title="Switch Audio Output"
                className="hidden sm:inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-[var(--bg-surface-2)] border border-[var(--border)] hover:border-[var(--border-strong)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {renderOutputIcon()}
                <span>{audioOutput}</span>
              </button>
            </div>

            <div className="font-medium text-[var(--text-primary)] truncate text-xs">
              {VIEW_TITLES[view]}
            </div>

            <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
              {sleepRemainingSec !== null && (
                <span className="text-[11px] text-[#b9abdc] font-mono-num">
                  Sleep {formatSleep(sleepRemainingSec)}
                </span>
              )}
              <button
                type="button"
                onClick={onToggleWifi}
                title={wifiConnected ? 'Wi-Fi Connected (Tap to toggle)' : 'Wi-Fi Off (Tap to enable)'}
                aria-label="Toggle Wi-Fi"
                className="min-h-[30px] min-w-[30px] flex items-center justify-center rounded-md hover:bg-[var(--bg-surface-2)] transition-colors cursor-pointer"
              >
                {wifiConnected ? (
                  <Wifi className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                ) : (
                  <WifiOff className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                )}
              </button>
              <span className="inline-flex items-center gap-1 text-[11px]" title={`Battery ${batteryPct}%`}>
                {batteryCharging ? (
                  <BatteryCharging className="w-4 h-4 text-[var(--text-secondary)]" />
                ) : (
                  <Battery className="w-4 h-4 text-[var(--text-secondary)]" />
                )}
                <span>{batteryPct}%</span>
              </span>
              <span className="hidden sm:inline text-[11.5px] text-[var(--text-secondary)]">
                {dateStr} · {timeStr}
              </span>
              <span className="sm:hidden text-[11.5px] text-[var(--text-secondary)]">{timeStr}</span>
            </div>
          </header>

          {/* Main OS Screen Content */}
          <main
            className={`flex-1 min-h-0 ${
              view === 'reader' ? 'overflow-hidden flex flex-col p-0' : 'overflow-y-auto sonora-scroll p-4 md:p-5'
            }`}
          >
            {children}
          </main>

          {/* Persistent Mini-Player (Visible across all screens except full Reader) */}
          {activeAudio && view !== 'reader' && (
            <div className="relative h-14 shrink-0 bg-[var(--bg-surface)] border-t border-[var(--border)] px-3.5 flex items-center justify-between gap-3">
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-[var(--border)]">
                <div
                  className="h-full bg-[var(--accent)] transition-[width] duration-150 ease-linear"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <button
                type="button"
                onClick={() => onNavigate(activeAudio.mode === 'audiobook' ? 'audiobooks' : 'music')}
                className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
              >
                <img
                  src={activeAudio.item.coverDataUrl}
                  alt={activeAudio.item.title}
                  className="w-9 h-9 rounded-md object-cover border border-[var(--border)] bg-[var(--bg-surface-2)] shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                    {activeAudio.item.title}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] truncate">
                    {activeAudio.mode === 'audiobook'
                      ? `Audiobook · ${(activeAudio.item as AudiobookItem).author}`
                      : (activeAudio.item as MusicTrack).artist}
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onPrevTrack}
                  title={activeAudio.mode === 'audiobook' ? 'Back 15s' : 'Previous Track'}
                  aria-label="Previous"
                  className="w-9 h-9 rounded-md border border-[var(--border)] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer transition-colors"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onTogglePlayPause}
                  title={isPlaying ? 'Pause' : 'Play'}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="w-9 h-9 rounded-md border border-[var(--accent-border)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] flex items-center justify-center text-white cursor-pointer transition-colors"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                </button>
                <button
                  type="button"
                  onClick={onNextTrack}
                  title={activeAudio.mode === 'audiobook' ? 'Forward 30s' : 'Next Track'}
                  aria-label="Next"
                  className="w-9 h-9 rounded-md border border-[var(--border)] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer transition-colors"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Hardware Volume HUD */}
          <div
            className={`absolute top-12 right-4 bg-[var(--bg-surface-2)] border border-[var(--border-strong)] rounded-lg px-3.5 py-2 flex items-center gap-2.5 text-xs text-[var(--text-primary)] pointer-events-none transition-opacity duration-150 z-40 ${
              volumeHudVisible ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <Volume2 className="w-4 h-4 text-[#b7a7de]" />
            <span className="tabular-nums">Volume {Math.round(volume * 100)}%</span>
          </div>

          {/* Toast Bar */}
          <div
            className={`absolute bottom-16 left-1/2 -translate-x-1/2 bg-[var(--bg-surface-2)] border border-[var(--border-strong)] text-[var(--text-primary)] px-3.5 py-2 rounded-lg text-xs pointer-events-none transition-opacity duration-150 z-40 max-w-[90%] text-center ${
              toastMessage ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {toastMessage || ''}
          </div>

          {/* Modal Host */}
          {modal && (
            <div className="absolute inset-0 bg-[#080a0f]/80 z-50 flex items-center justify-center p-4">
              <div className="w-full max-w-[440px] max-h-[90%] bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-xl flex flex-col overflow-hidden">
                <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-[var(--text-primary)] truncate">
                    {modal.title}
                  </span>
                  <button
                    type="button"
                    onClick={modal.onClose}
                    aria-label="Close modal"
                    className="w-7 h-7 rounded-md border border-[var(--border)] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-hover)] flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="p-4 overflow-y-auto sonora-scroll flex flex-col gap-2.5">
                  {modal.content}
                </div>
                {modal.footer && (
                  <div className="px-4 py-2.5 border-t border-[var(--border)] flex justify-end gap-2">
                    {modal.footer}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Standby Lock Screen */}
          {standby && (
            <button
              type="button"
              onClick={onToggleStandby}
              className="absolute inset-0 bg-[#090c11] z-50 flex flex-col items-center justify-center gap-2.5 text-center p-6 cursor-pointer"
            >
              <span className="text-[11px] tracking-[0.18em] text-[var(--text-muted)]">
                SONORA · Standby
              </span>
              <span className="text-5xl font-light tracking-wider text-[var(--text-primary)] tabular-nums">
                {timeStr}
              </span>
              <span className="text-sm text-[var(--text-secondary)]">{standbyDateStr}</span>
              {activeAudio && isPlaying && (
                <span className="mt-3 text-xs text-[#b7a7de]">
                  Playing: {activeAudio.item.title}
                </span>
              )}
              <span className="mt-6 text-xs text-[var(--text-muted)]">
                Tap screen or press Power button to wake
              </span>
            </button>
          )}
        </div>

        {/* Hardware Bottom Port Labels */}
        <div className="hidden md:flex justify-between items-center px-2 pt-2 text-[10px] tracking-[0.1em] text-[#556075]">
          <span>MODEL SN-06 · 32 GB INTERNAL</span>
          <div className="flex gap-4">
            <span>USB-C</span>
            <span>3.5MM JACK</span>
            <span>MICROSD</span>
            <span>BT 5.2</span>
          </div>
        </div>
      </div>
    </div>
  );
};
