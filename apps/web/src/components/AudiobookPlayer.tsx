import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ListMusic,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { formatClock } from '@shared/types';
import { useAqili } from '../context/AqiliContext.tsx';
import { apiFetch } from '../lib/api.ts';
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
    setAudioSleep,
    setAudioExpanded,
    closeAudioPlayer,
    user,
    toast,
  } = useAqili();

  const [chaptersOpen, setChaptersOpen] = useState(false);
  const [dockSize, setDockSize] = useState<DockSize>('standard');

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
  const duration = chapter?.durationSec || 600;
  const pct = Math.min(100, (audio.elapsedSec / duration) * 100);

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(audio.speed);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    setAudioSpeed(next);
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

  return (
    <>
      {/* Compressed Floating Pill Mode */}
      {!audio.expanded && dockSize === 'compact' && (
        <div className="fixed bottom-4 left-4 z-40 max-w-[calc(100%-32px)] bg-[#000000] text-[#FFFFFF] rounded-full border border-[#F4B49C] shadow-2xl px-2.5 py-1.5 flex items-center gap-2.5">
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
            className="h-7 w-7 rounded-full flex items-center justify-center text-[#FFFFFF] hover:bg-[#1A1A1A] cursor-pointer"
            aria-label="Restore player bar"
            title="Restore bar"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={closeAudioPlayer}
            className="h-7 w-7 rounded-full flex items-center justify-center text-[#B5B5B5] hover:text-[#FFFFFF] hover:bg-[#1A1A1A] cursor-pointer"
            aria-label="Close player"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Standard Solid Floating Dock Mode */}
      {!audio.expanded && dockSize === 'standard' && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-[820px] bg-[#000000] text-[#FFFFFF] rounded-2xl border border-[#262626] shadow-2xl overflow-hidden">
          <div className="h-[3px] w-full bg-[#1F1F1F]">
            <div
              className="h-full bg-[#F4B49C] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex items-center gap-3 px-3.5 py-2.5">
            <button
              type="button"
              onClick={() => setAudioExpanded(true)}
              className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
            >
              <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 border border-[#262626]">
                <BookCover pub={pub} aspect="square" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <AudioEqualizer active={audio.isPlaying} bars={4} size="xs" colorClass="bg-[#F4B49C]" />
                  <span className="text-[13px] font-bold truncate">{pub.title}</span>
                </div>
                <div className="text-[11px] text-[#B5B5B5] truncate tabular-nums">
                  {chapter?.title} · {formatClock(audio.elapsedSec)} / {formatClock(duration)}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={cycleSpeed}
                className="hidden md:inline-flex h-8 px-2 rounded-lg items-center justify-center text-[11px] font-mono-num font-bold text-[#F4B49C] border border-[#262626] hover:border-[#F4B49C] cursor-pointer"
                title="Change playback speed"
              >
                {audio.speed}x
              </button>
              <button
                type="button"
                onClick={() => skipAudio(-15)}
                className="hidden sm:flex h-9 w-9 items-center justify-center rounded-full text-[#FFFFFF] hover:bg-[#1A1A1A] transition-colors cursor-pointer"
                aria-label="Rewind 15 seconds"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={toggleAudioPlay}
                className="h-10 w-10 rounded-full bg-[#F4B49C] text-[#000000] flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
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
                className="hidden sm:flex h-9 w-9 items-center justify-center rounded-full text-[#FFFFFF] hover:bg-[#1A1A1A] transition-colors cursor-pointer"
                aria-label="Forward 30 seconds"
              >
                <RotateCw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => updateDockSize('compact')}
                className="h-9 w-9 flex items-center justify-center rounded-full text-[#B5B5B5] hover:text-[#F4B49C] hover:bg-[#1A1A1A] cursor-pointer"
                aria-label="Compress player"
                title="Compress to pill"
              >
                <Minimize2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setAudioExpanded(true)}
                className="hidden sm:flex h-9 w-9 items-center justify-center rounded-full text-[#B5B5B5] hover:text-[#FFFFFF] hover:bg-[#1A1A1A] cursor-pointer"
                aria-label="Expand full player"
                title="Full player"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={closeAudioPlayer}
                className="h-9 w-9 flex items-center justify-center rounded-full text-[#B5B5B5] hover:text-[#FFFFFF] hover:bg-[#1A1A1A] cursor-pointer"
                aria-label="Close player"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Solid Pure-Black Now Playing Sheet */}
      {audio.expanded && (
        <div
          className="animate-sheet-up fixed inset-0 z-50 flex flex-col bg-[#000000] text-[#FFFFFF] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Now Playing"
        >
          {/* Solid Top Bar */}
          <div className="flex items-center justify-between px-6 md:px-10 py-5 border-b border-[#262626]">
            <button
              type="button"
              onClick={() => setAudioExpanded(false)}
              className="h-10 w-10 rounded-full bg-[#141414] border border-[#262626] flex items-center justify-center hover:border-[#F4B49C] transition-colors cursor-pointer"
              aria-label="Collapse player"
            >
              <ChevronDown className="h-5 w-5" />
            </button>
            <div className="text-center">
              <div className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#F4B49C]">
                Now Playing
              </div>
              <div className="text-[12px] text-[#B5B5B5]">{pub.category}</div>
            </div>
            <button
              type="button"
              onClick={() => setChaptersOpen(!chaptersOpen)}
              className="h-10 w-10 rounded-full bg-[#141414] border border-[#262626] flex items-center justify-center hover:border-[#F4B49C] transition-colors cursor-pointer"
              aria-label="Toggle chapters"
            >
              <ListMusic className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center px-6 py-6 max-w-[460px] w-full mx-auto">
            {!chaptersOpen ? (
              <>
                <div className="w-full max-w-[300px] aspect-square rounded-[24px] overflow-hidden border border-[#262626] shadow-2xl mb-8">
                  <BookCover pub={pub} aspect="square" />
                </div>

                <div className="w-full flex items-start justify-between gap-4 mb-6">
                  <div className="min-w-0">
                    <h2 className="text-[22px] font-bold tracking-tight truncate">{pub.title}</h2>
                    <p className="text-[14px] text-[#B5B5B5] truncate">
                      {pub.authorName} {pub.narratorName ? `· Narr. ${pub.narratorName}` : ''}
                    </p>
                    <p className="text-[12px] font-semibold text-[#F4B49C] mt-1 truncate">
                      {chapter?.title}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleBookmark()}
                    className="h-10 w-10 rounded-full bg-[#141414] border border-[#262626] flex items-center justify-center hover:border-[#F4B49C] shrink-0 cursor-pointer"
                    aria-label="Bookmark timestamp"
                  >
                    <Bookmark className="h-4 w-4" />
                  </button>
                </div>

                {/* Progress Scrubber */}
                <div className="w-full mb-7">
                  <input
                    type="range"
                    min={0}
                    max={duration}
                    value={Math.min(duration, audio.elapsedSec)}
                    onChange={(e) => seekAudio(Number(e.target.value))}
                    className="aqili-range w-full"
                    style={{
                      background: `linear-gradient(to right, #F4B49C ${pct}%, #262626 ${pct}%)`,
                    }}
                    aria-label="Audio progress"
                  />
                  <div className="mt-2 flex justify-between text-[11px] font-mono-num text-[#B5B5B5]">
                    <span>{formatClock(audio.elapsedSec)}</span>
                    <span>-{formatClock(Math.max(0, duration - audio.elapsedSec))}</span>
                  </div>
                </div>

                {/* Primary Controls */}
                <div className="w-full flex items-center justify-between px-2 mb-8">
                  <button
                    type="button"
                    onClick={() => selectAudioChapter(Math.max(0, audio.chapterIndex - 1))}
                    className="h-11 w-11 flex items-center justify-center text-[#FFFFFF] hover:text-[#F4B49C] cursor-pointer"
                    aria-label="Previous chapter"
                  >
                    <SkipBack className="h-6 w-6 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={() => skipAudio(-15)}
                    className="h-11 w-11 flex items-center justify-center text-[#FFFFFF] hover:text-[#F4B49C] cursor-pointer"
                    aria-label="Rewind 15 seconds"
                  >
                    <RotateCcw className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={toggleAudioPlay}
                    className="h-16 w-16 rounded-full bg-[#F4B49C] text-[#000000] flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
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
                    className="h-11 w-11 flex items-center justify-center text-[#FFFFFF] hover:text-[#F4B49C] cursor-pointer"
                    aria-label="Forward 30 seconds"
                  >
                    <RotateCw className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      selectAudioChapter(Math.min(pub.chapters.length - 1, audio.chapterIndex + 1))
                    }
                    className="h-11 w-11 flex items-center justify-center text-[#FFFFFF] hover:text-[#F4B49C] cursor-pointer"
                    aria-label="Next chapter"
                  >
                    <SkipForward className="h-6 w-6 fill-current" />
                  </button>
                </div>

                {/* Speed & Sleep Timer Solid Card */}
                <div className="w-full space-y-3 bg-[#0A0A0A] rounded-2xl p-4 border border-[#262626]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#B5B5B5]">
                      Speed
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {SPEEDS.map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => setAudioSpeed(sp)}
                          className={`px-2 py-1 text-[11px] font-mono-num rounded-md transition-colors cursor-pointer ${
                            audio.speed === sp
                              ? 'bg-[#F4B49C] text-[#000000] font-bold'
                              : 'text-[#FFFFFF] bg-[#141414] hover:border-[#F4B49C]'
                          }`}
                        >
                          {sp}x
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#262626]">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#B5B5B5]">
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
                              ? 'bg-[#F4B49C] text-[#000000] font-bold'
                              : 'text-[#FFFFFF] bg-[#141414] hover:border-[#F4B49C]'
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
                  <h3 className="text-[18px] font-bold">Chapters ({pub.chapters.length})</h3>
                  <button
                    type="button"
                    onClick={() => setChaptersOpen(false)}
                    className="text-[12px] font-semibold text-[#F4B49C] cursor-pointer"
                  >
                    Back to cover
                  </button>
                </div>
                <div className="divide-y divide-[#262626] rounded-2xl bg-[#0A0A0A] border border-[#262626] overflow-hidden">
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
                          ? 'bg-[#F4B49C] text-[#000000] font-bold'
                          : 'hover:bg-[#141414]'
                      }`}
                    >
                      <span className="text-[14px] truncate pr-3">{ch.title}</span>
                      <span
                        className={`text-[12px] font-mono-num shrink-0 ${
                          idx === audio.chapterIndex ? 'text-[#000000]' : 'text-[#B5B5B5]'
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
    </>
  );
}
