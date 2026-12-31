import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  Headphones,
  ListMusic,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatClock } from '@shared/types';
import { useAqili } from '../context/AqiliContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { AqiliWrappedModal } from './AqiliWrappedModal.tsx';
import { AudioEqualizer } from './AudioEqualizer.tsx';
import { BookCover } from './BookCover.tsx';

const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];
const SLEEP_OPTIONS = [
  { label: 'Off', value: null },
  { label: '15m', value: 15 },
  { label: '30m', value: 30 },
  { label: '45m', value: 45 },
  { label: '60m', value: 60 },
  { label: 'End of chapter', value: -1 },
];

type DockSize = 'compact' | 'standard';

export function AudiobookPlayer() {
  const {
    audio,
    toggleAudioPlay,
    seekAudio,
    skipAudio,
    selectAudioChapter,
    setAudioSpeed,
    setAudioVolume,
    toggleAudioMute,
    toggleAudioShuffle,
    cycleAudioRepeat,
    setAudioSleep,
    setAudioExpanded,
    closeAudioPlayer,
    user,
    toast,
  } = useAqili();

  const [chaptersOpen, setChaptersOpen] = useState(false);
  const [dockSize, setDockSize] = useState<DockSize>('standard');
  const [wrappedOpen, setWrappedOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('aqili_audio_dock_size');
      if (saved === 'compact') setDockSize('compact');
    } catch {
      /* ignore storage restrictions */
    }
  }, []);

  const updateDockSize = (next: DockSize) => {
    setDockSize(next);
    try {
      window.localStorage.setItem('aqili_audio_dock_size', next);
    } catch {
      /* ignore storage restrictions */
    }
  };

  if (!audio.publication) return null;

  const pub = audio.publication;
  const chapter = pub.chapters[audio.chapterIndex] || pub.chapters[0];
  const duration = Math.max(1, audio.durationSec || chapter?.durationSec || 600);
  const pct = Math.min(100, (audio.elapsedSec / duration) * 100);
  const RepeatIcon = audio.repeatMode === 'one' ? Repeat1 : Repeat;

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(audio.speed);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    setAudioSpeed(next);
  };

  const handlePrevChapter = () => {
    if (audio.elapsedSec > 5) {
      seekAudio(0);
      return;
    }
    selectAudioChapter(Math.max(0, audio.chapterIndex - 1));
  };

  const handleNextChapter = () => {
    const total = pub.chapters.length;
    if (total <= 1) {
      seekAudio(0);
      return;
    }
    if (audio.shuffle) {
      const candidates = Array.from({ length: total }, (_, i) => i).filter((i) => i !== audio.chapterIndex);
      selectAudioChapter(candidates[Math.floor(Math.random() * candidates.length)]);
      return;
    }
    if (audio.chapterIndex + 1 < total) {
      selectAudioChapter(audio.chapterIndex + 1);
    } else if (audio.repeatMode === 'all') {
      selectAudioChapter(0);
    }
  };

  const handleBookmark = async () => {
    if (!user) {
      toast('Sign in to save audio bookmarks', 'info');
      return;
    }
    try {
      await apiFetch('/bookmarks', {
        method: 'POST',
        body: JSON.stringify({
          publicationId: pub.id,
          chapterIndex: audio.chapterIndex,
          positionLabel: `${chapter?.title || 'Track'} · ${formatClock(audio.elapsedSec)}`,
          type: 'audio',
          audioSec: audio.elapsedSec,
        }),
      });
      toast(`Bookmark saved at ${formatClock(audio.elapsedSec)}`, 'success');
    } catch {
      toast('Could not save bookmark', 'error');
    }
  };

  const handleScrubBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    seekAudio(ratio * duration);
  };

  return (
    <>
      {/* Compressed Floating Pill Mode */}
      {!audio.expanded && dockSize === 'compact' && (
        <div className="fixed bottom-4 left-4 z-40 max-w-[calc(100%-32px)] bg-[#101013]/95 backdrop-blur-xl text-[#FFFFFF] rounded-full border border-[#F4B49C]/70 shadow-2xl px-2.5 py-1.5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={toggleAudioPlay}
            className="h-8 w-8 rounded-full bg-[#F4B49C] text-[#000000] flex items-center justify-center shrink-0 cursor-pointer"
            aria-label={audio.isPlaying ? 'Pause audiobook' : 'Play audiobook'}
          >
            {audio.isPlaying ? (
              <Pause className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => updateDockSize('standard')}
            className="flex items-center gap-2 min-w-0 text-left cursor-pointer pr-1"
            title="Expand player bar"
          >
            <AudioEqualizer active={audio.isPlaying} bars={3} size="xs" colorClass="bg-[#F4B49C]" />
            <div className="min-w-0">
              <div className="text-[12px] font-bold truncate max-w-[140px]">{pub.title}</div>
              <div className="text-[10px] font-mono-num text-[#F4B49C]">
                {formatClock(audio.elapsedSec)} / {formatClock(duration)}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => updateDockSize('standard')}
            className="h-7 w-7 rounded-full flex items-center justify-center text-[#FFFFFF] hover:bg-white/10 cursor-pointer"
            aria-label="Restore player bar"
            title="Restore bar"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={closeAudioPlayer}
            className="h-7 w-7 rounded-full flex items-center justify-center text-[#B5B5B5] hover:text-[#FFFFFF] hover:bg-white/10 cursor-pointer"
            aria-label="Close player"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Spotify-like Floating Bottom Dock */}
      {!audio.expanded && dockSize === 'standard' && (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-20px)] max-w-[1040px] bg-[#101014]/95 backdrop-blur-2xl text-[#FFFFFF] rounded-2xl border border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.45)] overflow-hidden">
          {/* Interactive top progress bar */}
          <div
            className="h-[4px] w-full bg-white/10 cursor-pointer group relative"
            onClick={handleScrubBarClick}
            role="slider"
            aria-label="Seek audiobook position"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(audio.elapsedSec)}
            tabIndex={0}
          >
            <div
              className="h-full bg-[#F4B49C] transition-all duration-150 relative"
              style={{ width: `${pct}%` }}
            >
              <span className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-2.5 h-2.5 rounded-full bg-white opacity-0 group-hover:opacity-100 transition-opacity shadow" />
            </div>
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1.2fr)_auto_minmax(0,1fr)] items-center gap-3 px-3.5 py-2.5">
            {/* Left: artwork & metadata */}
            <button
              type="button"
              onClick={() => setAudioExpanded(true)}
              className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
            >
              <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-white/10 shadow-md">
                <BookCover pub={pub} aspect="square" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <AudioEqualizer active={audio.isPlaying} bars={4} size="xs" colorClass="bg-[#F4B49C]" />
                  <span className="text-[13.5px] font-bold truncate group-hover:text-[#F4B49C] transition-colors">
                    {pub.title}
                  </span>
                </div>
                <div className="text-[11px] text-[#B5B5C0] truncate tabular-nums">
                  {chapter?.title} · {formatClock(audio.elapsedSec)} / {formatClock(duration)}
                </div>
              </div>
            </button>

            {/* Center: Spotify-style transport */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleAudioShuffle}
                className={`hidden md:flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
                  audio.shuffle ? 'text-[#F4B49C] bg-white/10' : 'text-[#9F9FAE] hover:text-white'
                }`}
                aria-label="Toggle shuffle"
                title={audio.shuffle ? 'Shuffle on' : 'Shuffle off'}
              >
                <Shuffle className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handlePrevChapter}
                className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full text-white/85 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Previous chapter"
              >
                <SkipBack className="h-4 w-4 fill-current" />
              </button>
              <button
                type="button"
                onClick={() => skipAudio(-15)}
                className="hidden lg:flex h-8 w-8 items-center justify-center rounded-full text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Rewind 15 seconds"
                title="Back 15s"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={toggleAudioPlay}
                className="h-10 w-10 rounded-full bg-[#F4B49C] text-[#0C0C0F] flex items-center justify-center hover:scale-105 transition-transform shadow-md cursor-pointer"
                aria-label={audio.isPlaying ? 'Pause audiobook' : 'Play audiobook'}
              >
                {audio.isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" />
                ) : (
                  <Play className="h-4 w-4 fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => skipAudio(30)}
                className="hidden lg:flex h-8 w-8 items-center justify-center rounded-full text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Forward 30 seconds"
                title="Forward 30s"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleNextChapter}
                className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full text-white/85 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Next chapter"
              >
                <SkipForward className="h-4 w-4 fill-current" />
              </button>
              <button
                type="button"
                onClick={cycleAudioRepeat}
                className={`hidden md:flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
                  audio.repeatMode !== 'off' ? 'text-[#F4B49C] bg-white/10' : 'text-[#9F9FAE] hover:text-white'
                }`}
                aria-label="Cycle repeat mode"
                title={`Repeat: ${audio.repeatMode}`}
              >
                <RepeatIcon className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Right: speed, volume, queue, expand, close */}
            <div className="hidden md:flex items-center justify-end gap-1.5 min-w-0">
              <button
                type="button"
                onClick={cycleSpeed}
                className="h-7 px-2 rounded-lg text-[11px] font-mono-num font-bold text-[#F4B49C] border border-white/15 hover:border-[#F4B49C] cursor-pointer"
                title="Change playback speed"
              >
                {audio.speed}x
              </button>
              <div className="hidden xl:flex items-center gap-1.5 px-1">
                <button
                  type="button"
                  onClick={toggleAudioMute}
                  className="text-white/75 hover:text-white cursor-pointer"
                  aria-label={audio.muted ? 'Unmute' : 'Mute'}
                >
                  {audio.muted || audio.volume === 0 ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={audio.muted ? 0 : audio.volume}
                  onChange={(e) => setAudioVolume(Number(e.target.value))}
                  aria-label="Volume"
                  className="w-20 accent-[#F4B49C] cursor-pointer"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setChaptersOpen(true);
                  setAudioExpanded(true);
                }}
                className="h-8 w-8 flex items-center justify-center rounded-full text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Open chapter queue"
                title="Chapters"
              >
                <ListMusic className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setWrappedOpen(true)}
                className="h-8 w-8 flex items-center justify-center rounded-full text-[#F4B49C] hover:bg-white/10 cursor-pointer"
                aria-label="Open AQILI Wrapped"
                title="AQILI Wrapped"
              >
                <Sparkles className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => updateDockSize('compact')}
                className="h-8 w-8 flex items-center justify-center rounded-full text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Compress player"
                title="Compact pill"
              >
                <Minimize2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setAudioExpanded(true)}
                className="h-8 w-8 flex items-center justify-center rounded-full text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Expand full player"
                title="Now Playing"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={closeAudioPlayer}
                className="h-8 w-8 flex items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close player"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Spotify-style Now Playing Sheet */}
      {audio.expanded && (
        <div
          className="animate-sheet-up fixed inset-0 z-50 flex flex-col bg-[#0B0B0E] text-[#FFFFFF] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Now Playing"
        >
          {/* Ambient blurred cover glow */}
          <div
            className="pointer-events-none fixed inset-0 opacity-25 blur-3xl scale-110"
            style={{
              background:
                'radial-gradient(circle at 50% 25%, #F4B49C 0%, rgba(207,67,46,0.35) 35%, rgba(11,11,14,0) 70%)',
            }}
          />

          {/* Top Bar */}
          <div className="relative z-10 flex items-center justify-between px-6 md:px-10 py-5 border-b border-white/10">
            <button
              type="button"
              onClick={() => setAudioExpanded(false)}
              className="h-10 w-10 rounded-full bg-white/10 border border-white/10 flex items-center justify-center hover:border-[#F4B49C] transition-colors cursor-pointer"
              aria-label="Collapse player"
            >
              <ChevronDown className="h-5 w-5" />
            </button>
            <div className="text-center">
              <div className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#F4B49C] inline-flex items-center gap-1.5">
                <Headphones className="h-3.5 w-3.5" />
                <span>{audio.hasRealAudio ? 'Now Playing · Audio File' : 'Now Playing · Preview'}</span>
              </div>
              <div className="text-[12px] text-[#B8B8C2]">{pub.category}</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWrappedOpen(true)}
                className="h-10 px-3 rounded-full bg-[#F4B49C]/15 border border-[#F4B49C]/40 text-[#F4B49C] text-[11.5px] font-bold inline-flex items-center gap-1.5 hover:bg-[#F4B49C]/25 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Wrapped</span>
              </button>
              <button
                type="button"
                onClick={() => setChaptersOpen(!chaptersOpen)}
                className={`h-10 w-10 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
                  chaptersOpen
                    ? 'bg-[#F4B49C] text-[#0B0B0E] border-[#F4B49C]'
                    : 'bg-white/10 border-white/10 hover:border-[#F4B49C]'
                }`}
                aria-label="Toggle chapters"
              >
                <ListMusic className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 py-6 max-w-[500px] w-full mx-auto">
            {!chaptersOpen ? (
              <>
                <div className="w-full max-w-[300px] aspect-square rounded-[26px] overflow-hidden border border-white/15 shadow-[0_24px_80px_rgba(0,0,0,0.65)] mb-7">
                  <BookCover pub={pub} aspect="square" />
                </div>

                <div className="w-full flex items-start justify-between gap-4 mb-5">
                  <div className="min-w-0">
                    <h2 className="text-[23px] font-extrabold tracking-tight truncate">{pub.title}</h2>
                    <p className="text-[14px] text-[#C2C2CC] truncate">
                      {pub.authorName} {pub.narratorName ? `· Narr. ${pub.narratorName}` : ''}
                    </p>
                    <p className="text-[12.5px] font-semibold text-[#F4B49C] mt-1 truncate">
                      {chapter?.title}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleBookmark()}
                    className="h-10 w-10 rounded-full bg-white/10 border border-white/10 flex items-center justify-center hover:border-[#F4B49C] shrink-0 cursor-pointer"
                    aria-label="Bookmark timestamp"
                    title="Bookmark timestamp"
                  >
                    <Bookmark className="h-4 w-4" />
                  </button>
                </div>

                {/* Progress Scrubber */}
                <div className="w-full mb-6">
                  <input
                    type="range"
                    min={0}
                    max={duration}
                    value={Math.min(duration, audio.elapsedSec)}
                    onChange={(e) => seekAudio(Number(e.target.value))}
                    className="aqili-range w-full"
                    style={{
                      background: `linear-gradient(to right, #F4B49C ${pct}%, rgba(255,255,255,0.18) ${pct}%)`,
                    }}
                    aria-label="Audio progress"
                  />
                  <div className="mt-2 flex justify-between text-[11px] font-mono-num text-[#B8B8C2]">
                    <span>{formatClock(audio.elapsedSec)}</span>
                    <span>-{formatClock(Math.max(0, duration - audio.elapsedSec))}</span>
                  </div>
                </div>

                {/* Primary Controls */}
                <div className="w-full flex items-center justify-between px-1 mb-7">
                  <button
                    type="button"
                    onClick={toggleAudioShuffle}
                    className={`h-10 w-10 flex items-center justify-center rounded-full cursor-pointer ${
                      audio.shuffle ? 'text-[#F4B49C] bg-white/10' : 'text-white/70 hover:text-white'
                    }`}
                    aria-label="Toggle shuffle"
                  >
                    <Shuffle className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handlePrevChapter}
                    className="h-10 w-10 flex items-center justify-center text-white hover:text-[#F4B49C] cursor-pointer"
                    aria-label="Previous chapter"
                  >
                    <SkipBack className="h-6 w-6 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={() => skipAudio(-15)}
                    className="h-10 w-10 flex items-center justify-center text-white/85 hover:text-[#F4B49C] cursor-pointer"
                    aria-label="Rewind 15 seconds"
                  >
                    <RotateCcw className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={toggleAudioPlay}
                    className="h-16 w-16 rounded-full bg-[#F4B49C] text-[#0B0B0E] flex items-center justify-center hover:scale-105 transition-transform shadow-xl cursor-pointer"
                    aria-label={audio.isPlaying ? 'Pause' : 'Play'}
                  >
                    {audio.isPlaying ? (
                      <Pause className="h-7 w-7 fill-current" />
                    ) : (
                      <Play className="h-7 w-7 fill-current ml-1" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => skipAudio(30)}
                    className="h-10 w-10 flex items-center justify-center text-white/85 hover:text-[#F4B49C] cursor-pointer"
                    aria-label="Forward 30 seconds"
                  >
                    <RotateCw className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextChapter}
                    className="h-10 w-10 flex items-center justify-center text-white hover:text-[#F4B49C] cursor-pointer"
                    aria-label="Next chapter"
                  >
                    <SkipForward className="h-6 w-6 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={cycleAudioRepeat}
                    className={`h-10 w-10 flex items-center justify-center rounded-full cursor-pointer ${
                      audio.repeatMode !== 'off' ? 'text-[#F4B49C] bg-white/10' : 'text-white/70 hover:text-white'
                    }`}
                    aria-label="Cycle repeat mode"
                  >
                    <RepeatIcon className="h-4 w-4" />
                  </button>
                </div>

                {/* Speed, Volume & Sleep Timer */}
                <div className="w-full space-y-3 bg-white/[0.06] backdrop-blur-md rounded-2xl p-4 border border-white/10">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#B8B8C2]">
                      Speed
                    </span>
                    <div className="flex flex-wrap gap-1 justify-end">
                      {SPEEDS.map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => setAudioSpeed(sp)}
                          className={`px-2 py-1 text-[11px] font-mono-num rounded-md transition-colors cursor-pointer ${
                            audio.speed === sp
                              ? 'bg-[#F4B49C] text-[#0B0B0E] font-bold'
                              : 'text-white bg-white/10 hover:bg-white/20'
                          }`}
                        >
                          {sp}x
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/10">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#B8B8C2]">
                      Volume
                    </span>
                    <div className="flex items-center gap-2 flex-1 max-w-[200px]">
                      <button
                        type="button"
                        onClick={toggleAudioMute}
                        className="text-white/80 hover:text-white cursor-pointer"
                        aria-label={audio.muted ? 'Unmute' : 'Mute'}
                      >
                        {audio.muted || audio.volume === 0 ? (
                          <VolumeX className="h-4 w-4" />
                        ) : (
                          <Volume2 className="h-4 w-4" />
                        )}
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={audio.muted ? 0 : audio.volume}
                        onChange={(e) => setAudioVolume(Number(e.target.value))}
                        aria-label="Playback volume"
                        className="w-full accent-[#F4B49C] cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/10">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#B8B8C2]">
                      <Moon className="h-3 w-3" /> Sleep
                    </span>
                    <div className="flex flex-wrap gap-1 justify-end">
                      {SLEEP_OPTIONS.map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => setAudioSleep(opt.value)}
                          className={`px-2 py-1 text-[11px] rounded-md transition-colors cursor-pointer ${
                            audio.sleepMinutes === opt.value
                              ? 'bg-[#F4B49C] text-[#0B0B0E] font-bold'
                              : 'text-white bg-white/10 hover:bg-white/20'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="w-full space-y-3">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-[18px] font-bold">Chapter Queue ({pub.chapters.length})</h3>
                  <button
                    type="button"
                    onClick={() => setChaptersOpen(false)}
                    className="text-[12px] font-semibold text-[#F4B49C] cursor-pointer"
                  >
                    Back to cover
                  </button>
                </div>
                <div className="divide-y divide-white/10 rounded-2xl bg-white/[0.06] border border-white/10 overflow-hidden">
                  {pub.chapters.map((ch, idx) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        selectAudioChapter(idx);
                        setChaptersOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-4 py-3.5 text-left transition-colors cursor-pointer ${
                        idx === audio.chapterIndex
                          ? 'bg-[#F4B49C] text-[#0B0B0E] font-bold'
                          : 'hover:bg-white/10'
                      }`}
                    >
                      <div className="min-w-0 pr-3 flex items-center gap-2.5">
                        <span className="text-[11px] font-mono-num opacity-70 w-5 shrink-0">{idx + 1}</span>
                        <div className="min-w-0">
                          <div className="text-[14px] truncate">{ch.title}</div>
                          {ch.audioUrl && (
                            <div
                              className={`text-[10.5px] font-semibold uppercase tracking-[0.06em] ${
                                idx === audio.chapterIndex ? 'text-[#0B0B0E]/75' : 'text-[#F4B49C]'
                              }`}
                            >
                              Uploaded Audio
                            </div>
                          )}
                        </div>
                      </div>
                      <span
                        className={`text-[12px] font-mono-num shrink-0 ${
                          idx === audio.chapterIndex ? 'text-[#0B0B0E]' : 'text-[#B8B8C2]'
                        }`}
                      >
                        {formatClock(ch.durationSec)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <AqiliWrappedModal open={wrappedOpen} onClose={() => setWrappedOpen(false)} mode="reader" />
    </>
  );
}
