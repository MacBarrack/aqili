import React, { useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Eye,
  FileText,
  FileUp,
  Headphones,
  ImagePlus,
  Loader2,
  Music2,
  Pause,
  PenTool,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BOOK_CATEGORIES,
  formatClock,
  type BookTypography,
  type ChapterStyleMeta,
  type PublicationFormat,
} from '@shared/types';
import { apiFetch, compressCoverImage, uploadBinaryWithProgress } from '../lib/api.ts';
import { useAqili } from '../context/AqiliContext.tsx';
import { AqiliSelect } from './StyledPickers.tsx';

interface StudioChapter {
  id: string;
  title: string;
  content: string;
  durationSec: number;
  styleMeta: ChapterStyleMeta;
  audioUrl?: string;
  audioFileName?: string;
  waveformPeaks?: number[];
  uploadingAudio?: boolean;
  audioProgress?: number;
}

const FONT_OPTIONS: Array<{ id: NonNullable<BookTypography['fontFamily']>; label: string; css: string }> = [
  { id: 'serif', label: 'Editorial Serif', css: "'Source Serif 4', Georgia, serif" },
  { id: 'georgia', label: 'Classic Georgia', css: 'Georgia, Cambria, serif' },
  { id: 'playfair', label: 'Display Serif', css: "'Playfair Display', Georgia, serif" },
  { id: 'sans', label: 'Modern Sans', css: "'Plus Jakarta Sans', system-ui, sans-serif" },
  { id: 'mono', label: 'Typewriter Mono', css: "'JetBrains Mono', ui-monospace, monospace" },
];

const TEXT_COLORS = [
  { label: 'Ink Black', hex: '#111111' },
  { label: 'Charcoal', hex: '#3F3F46' },
  { label: 'Deep Espresso', hex: '#4A2C2A' },
  { label: 'Peach Umber', hex: '#8C4A32' },
  { label: 'Forest Green', hex: '#15803D' },
  { label: 'Crimson', hex: '#B91C1C' },
  { label: 'Paper White', hex: '#F5F4F0' },
];

const PAPER_MODES = [
  { id: 'white', label: 'White', bg: '#FFFFFF', fallbackInk: '#111111' },
  { id: 'warm', label: 'Warm Paper', bg: '#FAF4EE', fallbackInk: '#261D18' },
  { id: 'dark', label: 'Midnight', bg: '#111111', fallbackInk: '#F5F4F0' },
] as const;

function getFontCss(family?: string): string {
  return FONT_OPTIONS.find((f) => f.id === family)?.css || FONT_OPTIONS[0].css;
}

function makeChapter(order: number): StudioChapter {
  return {
    id: `ch-${Date.now()}-${order}`,
    title: order === 1 ? 'Chapter 1: Opening' : `Chapter ${order}`,
    content: '',
    durationSec: 360,
    styleMeta: {
      fontFamily: 'serif',
      fontSize: 18,
      textColor: '#111111',
      align: 'left',
    },
  };
}

/**
 * Generates real normalized waveform peaks from an audio File using Web Audio API.
 */
async function extractWaveformPeaks(file: File, barCount = 56): Promise<{ peaks: number[]; durationSec: number }> {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return { peaks: fallbackPeaks(barCount), durationSec: 0 };
    const ctx = new AudioCtx();
    const arrayBuffer = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const channelData = decoded.getChannelData(0);
    const blockSize = Math.max(1, Math.floor(channelData.length / barCount));
    const rawPeaks: number[] = [];
    let maxPeak = 0.01;
    for (let i = 0; i < barCount; i += 1) {
      const start = i * blockSize;
      let sum = 0;
      const step = Math.max(1, Math.floor(blockSize / 120));
      let n = 0;
      for (let j = 0; j < blockSize && start + j < channelData.length; j += step) {
        sum += Math.abs(channelData[start + j]);
        n += 1;
      }
      const avg = n > 0 ? sum / n : 0;
      rawPeaks.push(avg);
      if (avg > maxPeak) maxPeak = avg;
    }
    void ctx.close().catch(() => undefined);
    return {
      peaks: rawPeaks.map((v) => Math.max(0.08, Math.min(1, Number((v / maxPeak).toFixed(2))))),
      durationSec: Math.round(decoded.duration || 0),
    };
  } catch {
    return { peaks: fallbackPeaks(barCount), durationSec: 0 };
  }
}

function fallbackPeaks(n: number): number[] {
  return Array.from({ length: n }, (_, i) => {
    const v = 0.28 + Math.abs(Math.sin(i * 0.48)) * 0.46 + Math.abs(Math.cos(i * 0.19)) * 0.18;
    return Number(Math.min(0.96, v).toFixed(2));
  });
}

function WaveformBars({
  peaks,
  progress = 0,
  onSeek,
}: {
  peaks: number[];
  progress?: number;
  onSeek?: (pct: number) => void;
}) {
  const bars = peaks.length > 0 ? peaks : fallbackPeaks(48);
  return (
    <div
      className="flex items-center gap-[2px] h-10 w-full cursor-pointer select-none"
      onClick={(e) => {
        if (!onSeek) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        onSeek(pct);
      }}
      role="slider"
      aria-label="Audio track waveform"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
      tabIndex={0}
    >
      {bars.map((peak, i) => {
        const active = i / bars.length <= progress;
        return (
          <span
            key={i}
            className={`flex-1 rounded-full transition-colors ${
              active ? 'bg-[#D88B6D] dark:bg-[#F4B49C]' : 'bg-[#D8D5CF] dark:bg-white/20'
            }`}
            style={{ height: `${Math.max(16, Math.round(peak * 100))}%` }}
          />
        );
      })}
    </div>
  );
}

export function WriterStudioComposer({
  onPublished,
  authorName,
}: {
  onPublished: () => Promise<void>;
  authorName: string;
}) {
  const { toast, refreshBootstrap } = useAqili();
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>(BOOK_CATEGORIES[0]);
  const [format, setFormat] = useState<PublicationFormat>('ebook');
  const [language, setLanguage] = useState('English');
  const [narratorName, setNarratorName] = useState(authorName);
  const [isFree, setIsFree] = useState(false);
  const [priceUsd, setPriceUsd] = useState('9.99');
  const [humanAttested, setHumanAttested] = useState(false);

  // Zero-lag cover art state
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverSizeKb, setCoverSizeKb] = useState<number | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  // Full book PDF upload state
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfFileName, setPdfFileName] = useState<string | null>(null);
  const [pdfProgress, setPdfProgress] = useState<number>(0);
  const [uploadingPdf, setUploadingPdf] = useState(false);

  // Book-wide typography & chapter composer
  const [paperMode, setPaperMode] = useState<'white' | 'warm' | 'dark'>('white');
  const [previewMode, setPreviewMode] = useState(false);
  const [chapters, setChapters] = useState<StudioChapter[]>([makeChapter(1)]);
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);

  // Inline Spotify-for-Artists preview playback
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const [playingTrackIdx, setPlayingTrackIdx] = useState<number | null>(null);
  const [previewProgress, setPreviewProgress] = useState(0);
  const [submitting, setSubmitting] = useState<'draft' | 'pending_review' | null>(null);

  const activeChapter = chapters[activeChapterIdx] || chapters[0];
  const paper = PAPER_MODES.find((p) => p.id === paperMode) || PAPER_MODES[0];
  const totalWords = chapters.reduce(
    (sum, c) => sum + c.content.trim().split(/\s+/).filter(Boolean).length,
    0
  );
  const estReadMins = Math.max(1, Math.round(totalWords / 220));
  const totalAudioSec = chapters.reduce((sum, c) => sum + (c.audioUrl ? c.durationSec : 0), 0);

  const updateChapter = (index: number, patch: Partial<StudioChapter>) => {
    setChapters((prev) => prev.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  };

  const updateChapterStyle = (index: number, patch: Partial<ChapterStyleMeta>) => {
    setChapters((prev) =>
      prev.map((c, i) => (i === index ? { ...c, styleMeta: { ...c.styleMeta, ...patch } } : c))
    );
  };

  const handleCoverFile = async (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast('Please select a JPG, PNG, or WebP cover image.', 'error');
      return;
    }
    setUploadingCover(true);
    try {
      const optimizedDataUrl = await compressCoverImage(file, 840, 0.82);
      const approxBytes = Math.round((optimizedDataUrl.length * 3) / 4);
      setCoverUrl(optimizedDataUrl);
      setCoverSizeKb(Math.max(1, Math.round(approxBytes / 1024)));
      const res = await apiFetch<{ coverUrl: string; sizeBytes?: number }>('/writer/uploads/cover', {
        method: 'POST',
        body: JSON.stringify({ dataUrl: optimizedDataUrl }),
      });
      setCoverUrl(res.coverUrl);
      toast('Submitted — Cover art optimized & ready for instant display', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Cover upload failed', 'error');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleFullPdfUpload = async (file: File | null) => {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      toast('PDF file must be 15 MB or smaller.', 'error');
      return;
    }
    setUploadingPdf(true);
    setPdfProgress(5);
    try {
      const contentType = file.type || 'application/pdf';
      const res = await uploadBinaryWithProgress<{ fileUrl?: string; extractedText?: string }>(
        '/writer/uploads/manuscript',
        file,
        contentType,
        setPdfProgress
      );
      if (res.fileUrl) setPdfUrl(res.fileUrl);
      setPdfFileName(file.name);
      if (res.extractedText && !activeChapter.content.trim()) {
        updateChapter(activeChapterIdx, { content: res.extractedText });
      }
      toast(`Submitted — Book file "${file.name}" attached`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'PDF upload failed', 'error');
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleAudioTrackUpload = async (index: number, file: File | null) => {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) {
      toast('Audio track must be 25 MB or smaller.', 'error');
      return;
    }
    updateChapter(index, { uploadingAudio: true, audioProgress: 6 });
    try {
      const [uploadRes, wave] = await Promise.all([
        uploadBinaryWithProgress<{ audioUrl: string }>(
          '/writer/uploads/audio',
          file,
          file.type || 'audio/mpeg',
          (pct) => updateChapter(index, { audioProgress: pct })
        ),
        extractWaveformPeaks(file, 54),
      ]);
      updateChapter(index, {
        audioUrl: uploadRes.audioUrl,
        audioFileName: file.name,
        waveformPeaks: wave.peaks,
        durationSec: wave.durationSec > 0 ? wave.durationSec : chapters[index]?.durationSec || 240,
        uploadingAudio: false,
        audioProgress: 100,
      });
      toast(`Submitted — Track "${file.name}" ready to stream`, 'success');
    } catch (err) {
      updateChapter(index, { uploadingAudio: false, audioProgress: 0 });
      toast(err instanceof Error ? err.message : 'Audio upload failed', 'error');
    }
  };

  const handleTogglePreviewTrack = (idx: number) => {
    const ch = chapters[idx];
    if (!ch?.audioUrl) return;
    if (!previewAudioRef.current) {
      previewAudioRef.current = new Audio();
      previewAudioRef.current.addEventListener('timeupdate', () => {
        const el = previewAudioRef.current;
        if (el && el.duration > 0) setPreviewProgress(el.currentTime / el.duration);
      });
      previewAudioRef.current.addEventListener('ended', () => {
        setPlayingTrackIdx(null);
        setPreviewProgress(0);
      });
    }
    const el = previewAudioRef.current;
    if (playingTrackIdx === idx) {
      el.pause();
      setPlayingTrackIdx(null);
      return;
    }
    el.src = ch.audioUrl;
    setPlayingTrackIdx(idx);
    setPreviewProgress(0);
    el.play().catch(() => toast('Press play again to allow browser audio playback.', 'info'));
  };

  const handleSeekPreview = (idx: number, pct: number) => {
    if (playingTrackIdx !== idx || !previewAudioRef.current || !previewAudioRef.current.duration) return;
    previewAudioRef.current.currentTime = pct * previewAudioRef.current.duration;
    setPreviewProgress(pct);
  };

  const handleAddChapter = () => {
    const next = makeChapter(chapters.length + 1);
    next.styleMeta = { ...activeChapter.styleMeta };
    setChapters((prev) => [...prev, next]);
    setActiveChapterIdx(chapters.length);
  };

  const handleMoveChapter = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= chapters.length) return;
    setChapters((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
    setActiveChapterIdx(target);
  };

  const handleRemoveChapter = (idx: number) => {
    if (chapters.length <= 1) return;
    setChapters((prev) => prev.filter((_, i) => i !== idx));
    setActiveChapterIdx((prev) => Math.max(0, Math.min(prev, chapters.length - 2)));
  };

  const insertSnippet = (snippet: string) => {
    const current = activeChapter.content;
    const sep = current && !current.endsWith('\n') ? '\n\n' : '';
    updateChapter(activeChapterIdx, { content: `${current}${sep}${snippet}` });
  };

  const handleSubmit = async (status: 'draft' | 'pending_review') => {
    if (title.trim().length < 2) {
      toast('Please enter a book or audiobook title first.', 'error');
      return;
    }
    if (status === 'pending_review' && !coverUrl) {
      toast('Please upload a cover page before submitting for review.', 'error');
      return;
    }
    if (status === 'pending_review' && !humanAttested) {
      toast('Please confirm the human-authored attestation checkbox.', 'error');
      return;
    }
    setSubmitting(status);
    try {
      await apiFetch('/publications', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          subtitle: subtitle.trim(),
          description: description.trim(),
          category,
          format,
          language,
          narratorName: format === 'ebook' ? undefined : narratorName.trim() || authorName,
          isFree,
          priceUsd: isFree ? 0 : Math.max(0.5, Number(priceUsd) || 9.99),
          status,
          humanAuthoredAttestation: humanAttested,
          coverUrl: coverUrl || undefined,
          pdfUrl: pdfUrl || undefined,
          pdfFileName: pdfFileName || undefined,
          bookTypography: {
            fontFamily: activeChapter.styleMeta.fontFamily || 'serif',
            fontSize: activeChapter.styleMeta.fontSize || 18,
            textColor: activeChapter.styleMeta.textColor || '#111111',
            bgColor: paper.bg,
          },
          chapters: chapters.map((c) => ({
            title: c.title.trim() || 'Untitled Chapter',
            content: c.content || (pdfFileName ? `Full edition attached as ${pdfFileName}.` : c.audioFileName ? `Audio track: ${c.audioFileName}` : 'Draft chapter content.'),
            durationSec: Math.max(15, c.durationSec || 300),
            styleMeta: c.styleMeta,
            audioUrl: c.audioUrl,
            audioFileName: c.audioFileName,
            waveformPeaks: c.waveformPeaks,
          })),
        }),
      });
      await Promise.all([onPublished(), refreshBootstrap()]);
      toast(
        status === 'draft'
          ? `Submitted — Draft "${title.trim()}" saved to Writer Studio`
          : `Submitted — "${title.trim()}" sent for editorial review`,
        'success',
        '/writer/books'
      );
      setTitle('');
      setSubtitle('');
      setDescription('');
      setCoverUrl(null);
      setCoverSizeKb(null);
      setPdfUrl(null);
      setPdfFileName(null);
      setChapters([makeChapter(1)]);
      setActiveChapterIdx(0);
      setHumanAttested(false);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save publication', 'error');
    } finally {
      setSubmitting(null);
    }
  };

  const activeFontCss = getFontCss(activeChapter.styleMeta.fontFamily);
  const activeFontSize = activeChapter.styleMeta.fontSize || 18;
  const activeTextColor =
    paperMode === 'dark' && activeChapter.styleMeta.textColor === '#111111'
      ? '#F5F4F0'
      : activeChapter.styleMeta.textColor || paper.fallbackInk;

  return (
    <div className="space-y-6">
      {/* Studio Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-semibold text-[#D88B6D] dark:text-[#F4B49C]">
            Modern Publishing Desk
          </p>
          <h1 className="text-[26px] sm:text-[32px] font-extrabold tracking-tight leading-tight mt-0.5">
            Writer Studio
          </h1>
          <p className="text-[13px] text-[#6E6C66] dark:text-[#A3A3A3] mt-1">
            Upload optimized cover art, compose full styled books, attach PDFs, or release audio tracks like Spotify for Artists.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            disabled={submitting !== null}
            onClick={() => void handleSubmit('draft')}
            className="h-10 px-5 rounded-full border border-[#D8D6CF] dark:border-white/20 text-[12.5px] font-semibold inline-flex items-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer disabled:opacity-50"
          >
            {submitting === 'draft' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save Draft
          </button>
          <button
            type="button"
            disabled={submitting !== null}
            onClick={() => void handleSubmit('pending_review')}
            className="h-10 px-5 rounded-full bg-[#111111] text-white dark:bg-[#F4B49C] dark:text-black text-[12.5px] font-bold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer disabled:opacity-50"
          >
            {submitting === 'pending_review' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Submit for Review
          </button>
        </div>
      </div>

      {/* Format Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { id: 'ebook' as const, label: 'Ebook Studio', desc: 'Write chapters or upload PDF', icon: BookOpen },
          { id: 'audiobook' as const, label: 'Audio Studio', desc: 'Upload tracks & waveforms', icon: Headphones },
          { id: 'bundle' as const, label: 'Book + Audio Bundle', desc: 'Full reading & listening release', icon: Music2 },
        ].map((item) => {
          const Icon = item.icon;
          const active = format === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setFormat(item.id)}
              className={`rounded-[22px] p-4 border text-left flex items-center gap-3.5 transition-all cursor-pointer ${
                active
                  ? 'bg-[#FDF1EB] border-[#F4B49C] text-[#111111] dark:bg-[#F4B49C]/15 dark:border-[#F4B49C] dark:text-white'
                  : 'console-card hover:border-[#D88B6D]/50'
              }`}
            >
              <span className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                active ? 'bg-[#111111] text-white dark:bg-[#F4B49C] dark:text-black' : 'bg-[#F4F2EE] dark:bg-white/10'
              }`}>
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-[13.5px] font-bold">{item.label}</span>
                <span className="block text-[11.5px] text-[#6E6C66] dark:text-[#A3A3A3] truncate">{item.desc}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Split: Cover + Metadata | Full Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Zero-Lag Cover Art Dropzone */}
        <div className="lg:col-span-4 console-card rounded-[26px] p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[14.5px] font-bold">Cover Art {format === 'audiobook' ? '(1:1)' : '(3:4)'}</h2>
            {coverSizeKb && (
              <span className="text-[11px] font-semibold text-[#15803D] dark:text-[#4ADE80]">
                {coverSizeKb} KB · WebP
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => coverInputRef.current?.click()}
            className={`group relative w-full overflow-hidden rounded-[20px] border-2 border-dashed transition-colors cursor-pointer flex flex-col items-center justify-center text-center ${
              format === 'audiobook' ? 'aspect-square' : 'aspect-[3/4]'
            } ${
              coverUrl
                ? 'border-transparent'
                : 'border-[#DFDDD7] dark:border-white/20 bg-[#FAF9F7] dark:bg-white/[0.03] hover:border-[#F4B49C]'
            }`}
          >
            {coverUrl ? (
              <>
                <img
                  src={coverUrl}
                  alt={title || 'Book cover preview'}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1.5 text-white p-4">
                  <ImagePlus className="h-6 w-6" />
                  <span className="text-[12.5px] font-semibold">Replace Cover Art</span>
                </div>
              </>
            ) : (
              <div className="p-6 space-y-2.5">
                {uploadingCover ? (
                  <Loader2 className="h-8 w-8 mx-auto animate-spin text-[#D88B6D]" />
                ) : (
                  <div className="h-12 w-12 mx-auto rounded-2xl bg-[#FDF1EB] dark:bg-[#F4B49C]/15 flex items-center justify-center">
                    <ImagePlus className="h-6 w-6 text-[#D88B6D] dark:text-[#F4B49C]" />
                  </div>
                )}
                <div className="text-[13.5px] font-bold">
                  {uploadingCover ? 'Optimizing cover…' : 'Upload cover page'}
                </div>
                <p className="text-[11.5px] text-[#6E6C66] dark:text-[#A3A3A3]">
                  Auto-compressed to crisp WebP so it loads instantly on public catalogs.
                </p>
              </div>
            )}
          </button>

          <input
            ref={coverInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              void handleCoverFile(e.target.files?.[0] || null);
              e.target.value = '';
            }}
          />

          {coverUrl && (
            <button
              type="button"
              onClick={() => {
                setCoverUrl(null);
                setCoverSizeKb(null);
              }}
              className="text-[12px] font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline self-start cursor-pointer"
            >
              Remove cover
            </button>
          )}
        </div>

        {/* Metadata & Pricing */}
        <div className="lg:col-span-8 console-card rounded-[26px] p-5 sm:p-6 space-y-4">
          <h2 className="text-[15.5px] font-bold">Release Details</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-[12px] font-semibold mb-1.5">Title *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={format === 'audiobook' ? 'e.g. Echoes of Savannah (Audio Edition)' : 'e.g. Letters from the Quiet Coast'}
                className="w-full h-11 px-4 rounded-xl bg-white dark:bg-white/[0.06] border border-[#D8D6CF] dark:border-white/16 text-[14px] font-medium focus:outline-none focus:border-[#D88B6D] dark:focus:border-[#F4B49C]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[12px] font-semibold mb-1.5">Subtitle</label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="A compelling one-line hook for readers & listeners"
                className="w-full h-10 px-4 rounded-xl bg-white dark:bg-white/[0.06] border border-[#D8D6CF] dark:border-white/16 text-[13px] focus:outline-none focus:border-[#D88B6D] dark:focus:border-[#F4B49C]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1.5">Category</label>
              <AqiliSelect
                value={category}
                onChange={setCategory}
                options={BOOK_CATEGORIES.map((c) => ({ value: c, label: c }))}
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold mb-1.5">Language</label>
              <input
                type="text"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-white/[0.06] border border-[#D8D6CF] dark:border-white/16 text-[13px] focus:outline-none focus:border-[#D88B6D] dark:focus:border-[#F4B49C]"
              />
            </div>

            {format !== 'ebook' && (
              <div>
                <label className="block text-[12px] font-semibold mb-1.5">Narrator / Voice Artist</label>
                <input
                  type="text"
                  value={narratorName}
                  onChange={(e) => setNarratorName(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-white/[0.06] border border-[#D8D6CF] dark:border-white/16 text-[13px] focus:outline-none focus:border-[#D88B6D] dark:focus:border-[#F4B49C]"
                />
              </div>
            )}

            <div className="flex items-end gap-3">
              <label className="flex items-center gap-2 h-10 px-3.5 rounded-xl border border-[#D8D6CF] dark:border-white/16 cursor-pointer text-[12.5px] font-semibold shrink-0">
                <input
                  type="checkbox"
                  checked={isFree}
                  onChange={(e) => setIsFree(e.target.checked)}
                  className="accent-[#111111]"
                />
                Free release
              </label>
              {!isFree && (
                <div className="flex-1">
                  <label className="block text-[12px] font-semibold mb-1.5">Price (USD)</label>
                  <input
                    type="number"
                    min="0.50"
                    step="0.50"
                    value={priceUsd}
                    onChange={(e) => setPriceUsd(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-white/[0.06] border border-[#D8D6CF] dark:border-white/16 text-[13px] font-mono-num focus:outline-none focus:border-[#D88B6D]"
                  />
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[12px] font-semibold mb-1.5">Synopsis / Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell readers what makes this book or audiobook unforgettable…"
                className="w-full p-3.5 rounded-xl bg-white dark:bg-white/[0.06] border border-[#D8D6CF] dark:border-white/16 text-[13px] focus:outline-none focus:border-[#D88B6D] dark:focus:border-[#F4B49C]"
              />
            </div>
          </div>

          {/* Full Book PDF Upload Bar */}
          {format !== 'audiobook' && (
            <div className="pt-2 border-t border-[#ECEAE4] dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="h-9 w-9 rounded-xl bg-[#FDF1EB] dark:bg-[#F4B49C]/15 flex items-center justify-center shrink-0">
                  <FileText className="h-4.5 w-4.5 text-[#D88B6D] dark:text-[#F4B49C]" />
                </span>
                <div className="min-w-0">
                  <div className="text-[12.5px] font-bold truncate">
                    {pdfFileName ? `Attached: ${pdfFileName}` : 'Upload entire book PDF / EPUB (optional)'}
                  </div>
                  <div className="text-[11px] text-[#6E6C66] dark:text-[#A3A3A3]">
                    {uploadingPdf ? `Uploading… ${pdfProgress}%` : 'Max 15 MB · Readers keep instant access after purchase'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {pdfFileName && (
                  <button
                    type="button"
                    onClick={() => { setPdfUrl(null); setPdfFileName(null); }}
                    className="h-9 w-9 rounded-full border border-[#D8D6CF] dark:border-white/20 flex items-center justify-center text-[#B91C1C] cursor-pointer"
                    aria-label="Remove PDF"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                <label className="h-9 px-4 rounded-full border border-[#D8D6CF] dark:border-white/20 hover:bg-black/5 dark:hover:bg-white/10 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  {uploadingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
                  <span>{pdfFileName ? 'Replace PDF' : 'Upload PDF'}</span>
                  <input
                    type="file"
                    accept=".pdf,.epub,.txt,.md,application/pdf"
                    className="hidden"
                    disabled={uploadingPdf}
                    onChange={(e) => {
                      void handleFullPdfUpload(e.target.files?.[0] || null);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>
          )}

          {/* Human Authorship Attestation */}
          <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#FAF9F7] dark:bg-white/[0.04] border border-[#E6E4DF] dark:border-white/12 cursor-pointer">
            <input
              type="checkbox"
              checked={humanAttested}
              onChange={(e) => setHumanAttested(e.target.checked)}
              className="mt-0.5 accent-[#15803D]"
            />
            <span className="text-[12px] text-[#4A4844] dark:text-[#D4D4D4] leading-relaxed">
              <strong>Human-Authored Attestation:</strong> I confirm this entire work (prose, cover art, and audio narration) is original and human-created, with full rights to publish on AQILI.
            </span>
          </label>
        </div>
      </div>

      {/* Creative Full-Book Writer OR Spotify-for-Artists Audio Desk */}
      <div className="console-card rounded-[26px] overflow-hidden">
        {/* Chapter / Track Strip + Stats */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-[#ECEAE4] dark:border-white/10 p-4 space-y-3 bg-[#FAF9F7] dark:bg-white/[0.02]">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold uppercase tracking-wider text-[#6E6C66] dark:text-[#A3A3A3]">
                {format === 'audiobook' ? 'Tracks' : 'Chapters'} ({chapters.length})
              </span>
              <button
                type="button"
                onClick={handleAddChapter}
                className="h-7 px-2.5 rounded-full bg-[#111111] text-white dark:bg-[#F4B49C] dark:text-black text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-3 w-3" /> Add
              </button>
            </div>

            <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-0.5">
              {chapters.map((ch, idx) => {
                const isActive = idx === activeChapterIdx;
                const wc = ch.content.trim().split(/\s+/).filter(Boolean).length;
                return (
                  <div
                    key={ch.id}
                    onClick={() => setActiveChapterIdx(idx)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setActiveChapterIdx(idx); }}
                    className={`rounded-2xl p-3 cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-[#FDF1EB] border border-[#F4B49C] text-[#111111] dark:bg-[#F4B49C]/15 dark:border-[#F4B49C] dark:text-white'
                        : 'hover:bg-black/[0.04] dark:hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-bold truncate">
                        {String(idx + 1).padStart(2, '0')}. {ch.title || 'Untitled'}
                      </span>
                      {ch.audioUrl && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80] shrink-0" />
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-1.5 text-[11px] text-[#6E6C66] dark:text-[#A3A3A3] font-mono-num">
                      <span>{format === 'audiobook' ? formatClock(ch.durationSec) : `${wc} words`}</span>
                      <span className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                        <button type="button" onClick={() => handleMoveChapter(idx, -1)} disabled={idx === 0} className="p-0.5 hover:text-[#111111] disabled:opacity-30 cursor-pointer" aria-label="Move up"><ArrowUp className="h-3 w-3" /></button>
                        <button type="button" onClick={() => handleMoveChapter(idx, 1)} disabled={idx === chapters.length - 1} className="p-0.5 hover:text-[#111111] disabled:opacity-30 cursor-pointer" aria-label="Move down"><ArrowDown className="h-3 w-3" /></button>
                        {chapters.length > 1 && (
                          <button type="button" onClick={() => handleRemoveChapter(idx)} className="p-0.5 text-[#B91C1C] cursor-pointer" aria-label="Delete chapter"><Trash2 className="h-3 w-3" /></button>
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-[#ECEAE4] dark:border-white/10 text-[11.5px] text-[#6E6C66] dark:text-[#A3A3A3] space-y-1 font-mono-num">
              {format !== 'audiobook' && <div>Total: {totalWords.toLocaleString()} words · ~{estReadMins} min read</div>}
              {format !== 'ebook' && <div>Audio length: {formatClock(totalAudioSec)}</div>}
            </div>
          </div>

          {/* Right Workspace: Styled Book Editor + Spotify Audio Track Deck */}
          <div className="lg:col-span-9 p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <input
                type="text"
                value={activeChapter.title}
                onChange={(e) => updateChapter(activeChapterIdx, { title: e.target.value })}
                placeholder={format === 'audiobook' ? 'Track Title' : 'Chapter Title'}
                className="flex-1 text-[20px] font-extrabold tracking-tight bg-transparent border-b border-transparent focus:border-[#F4B49C] focus:outline-none pb-1"
              />
              {format !== 'audiobook' && (
                <button
                  type="button"
                  onClick={() => setPreviewMode((v) => !v)}
                  className={`h-8 px-3.5 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 ${
                    previewMode
                      ? 'bg-[#111111] text-white dark:bg-[#F4B49C] dark:text-black'
                      : 'border border-[#D8D6CF] dark:border-white/20'
                  }`}
                >
                  {previewMode ? <PenTool className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {previewMode ? 'Edit Prose' : 'Reader Preview'}
                </button>
              )}
            </div>

            {/* Spotify-for-Artists Audio Upload & Waveform Deck */}
            {format !== 'ebook' && (
              <div className="rounded-[22px] p-4 sm:p-5 bg-[#FAF9F7] dark:bg-white/[0.04] border border-[#E6E4DF] dark:border-white/12 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-12 w-12 rounded-xl overflow-hidden bg-[#111111] flex items-center justify-center shrink-0">
                      {coverUrl ? (
                        <img src={coverUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Headphones className="h-5 w-5 text-[#F4B49C]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold truncate">
                        {activeChapter.audioFileName || 'Drop or upload studio audio track'}
                      </div>
                      <div className="text-[11.5px] text-[#6E6C66] dark:text-[#A3A3A3]">
                        {activeChapter.uploadingAudio
                          ? `Uploading track… ${activeChapter.audioProgress || 0}%`
                          : activeChapter.audioUrl
                            ? `Ready to stream · ${formatClock(activeChapter.durationSec)}`
                            : 'MP3, M4A, WAV, OGG or AAC · Max 25 MB per track'}
                      </div>
                    </div>
                  </div>

                  <label className="h-9 px-4 rounded-full bg-[#111111] text-white dark:bg-[#F4B49C] dark:text-black text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 hover:opacity-90">
                    {activeChapter.uploadingAudio ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    <span>{activeChapter.audioUrl ? 'Replace Audio' : 'Upload Track'}</span>
                    <input
                      type="file"
                      accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac"
                      className="hidden"
                      disabled={activeChapter.uploadingAudio}
                      onChange={(e) => {
                        void handleAudioTrackUpload(activeChapterIdx, e.target.files?.[0] || null);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                {activeChapter.uploadingAudio && (
                  <div className="h-2 rounded-full bg-[#ECEAE4] dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#16A34A] transition-all duration-200"
                      style={{ width: `${activeChapter.audioProgress || 0}%` }}
                    />
                  </div>
                )}

                {activeChapter.audioUrl && (
                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => handleTogglePreviewTrack(activeChapterIdx)}
                      className="h-10 w-10 rounded-full bg-[#111111] text-white dark:bg-[#F4B49C] dark:text-black flex items-center justify-center shrink-0 cursor-pointer hover:scale-105 transition-transform"
                      aria-label={playingTrackIdx === activeChapterIdx ? 'Pause preview' : 'Play preview'}
                    >
                      {playingTrackIdx === activeChapterIdx ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <WaveformBars
                        peaks={activeChapter.waveformPeaks || []}
                        progress={playingTrackIdx === activeChapterIdx ? previewProgress : 0}
                        onSeek={(pct) => handleSeekPreview(activeChapterIdx, pct)}
                      />
                    </div>
                    <span className="text-[11.5px] font-mono-num text-[#6E6C66] dark:text-[#A3A3A3] shrink-0">
                      {formatClock(activeChapter.durationSec)}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Book Typography Studio Toolbar */}
            {format !== 'audiobook' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-[#ECEAE4] dark:border-white/10">
                  <select
                    aria-label="Font family"
                    value={activeChapter.styleMeta.fontFamily || 'serif'}
                    onChange={(e) => updateChapterStyle(activeChapterIdx, { fontFamily: e.target.value as BookTypography['fontFamily'] })}
                    className="h-8 px-2.5 rounded-lg border border-[#D8D6CF] dark:border-white/18 bg-white dark:bg-[#161616] text-[12px] font-semibold cursor-pointer"
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id}>{f.label}</option>
                    ))}
                  </select>

                  <div className="inline-flex items-center rounded-lg border border-[#D8D6CF] dark:border-white/18 bg-white dark:bg-[#161616] h-8 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => updateChapterStyle(activeChapterIdx, { fontSize: Math.max(14, activeFontSize - 1) })}
                      className="px-2 h-full hover:bg-black/5 dark:hover:bg-white/10 text-[12px] font-bold cursor-pointer"
                    >
                      A-
                    </button>
                    <span className="px-2 text-[11.5px] font-mono-num">{activeFontSize}px</span>
                    <button
                      type="button"
                      onClick={() => updateChapterStyle(activeChapterIdx, { fontSize: Math.min(28, activeFontSize + 1) })}
                      className="px-2 h-full hover:bg-black/5 dark:hover:bg-white/10 text-[12px] font-bold cursor-pointer"
                    >
                      A+
                    </button>
                  </div>

                  {/* Ink Color Swatches */}
                  <div className="inline-flex items-center gap-1 px-2 h-8 rounded-lg border border-[#D8D6CF] dark:border-white/18 bg-white dark:bg-[#161616]">
                    {TEXT_COLORS.map((c) => {
                      const active = activeChapter.styleMeta.textColor === c.hex;
                      return (
                        <button
                          key={c.hex}
                          type="button"
                          title={c.label}
                          aria-label={`Text color ${c.label}`}
                          onClick={() => updateChapterStyle(activeChapterIdx, { textColor: c.hex })}
                          className={`h-4.5 w-4.5 rounded-full border cursor-pointer transition-transform ${
                            active ? 'scale-125 ring-2 ring-[#F4B49C]' : 'border-black/15'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      );
                    })}
                  </div>

                  {/* Alignment */}
                  <div className="inline-flex items-center rounded-lg border border-[#D8D6CF] dark:border-white/18 bg-white dark:bg-[#161616] h-8 p-0.5">
                    {([
                      { id: 'left', Icon: AlignLeft },
                      { id: 'center', Icon: AlignCenter },
                      { id: 'justify', Icon: AlignJustify },
                    ] as const).map(({ id, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        aria-label={`Align ${id}`}
                        onClick={() => updateChapterStyle(activeChapterIdx, { align: id })}
                        className={`h-6.5 w-7 rounded-md flex items-center justify-center cursor-pointer ${
                          activeChapter.styleMeta.align === id ? 'bg-[#FDF1EB] text-[#111111]' : 'opacity-65 hover:opacity-100'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </button>
                    ))}
                  </div>

                  {/* Paper Surface */}
                  <div className="inline-flex items-center gap-1 ml-auto">
                    {PAPER_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaperMode(m.id)}
                        className={`h-7 px-2.5 rounded-full text-[11px] font-semibold border cursor-pointer ${
                          paperMode === m.id
                            ? 'border-[#111111] dark:border-[#F4B49C]'
                            : 'border-transparent opacity-70 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: m.bg, color: m.fallbackInk }}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quick Formatting Snippets */}
                {!previewMode && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="text-[#7A7770] mr-1">Insert:</span>
                    {[
                      { label: 'Section Heading', text: '## Section Title\n' },
                      { label: 'Quote', text: '> "Write a memorable line or epigraph here."' },
                      { label: 'Scene Break', text: '✦  ✦  ✦' },
                    ].map((s) => (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => insertSnippet(s.text)}
                        className="h-6 px-2.5 rounded-full border border-[#E6E4DF] dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/10 font-medium cursor-pointer"
                      >
                        + {s.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Writing Canvas / Reader Preview */}
                <div
                  className="rounded-[20px] border border-[#E6E4DF] dark:border-white/12 p-5 sm:p-8 min-h-[340px] transition-colors"
                  style={{ backgroundColor: paper.bg }}
                >
                  {previewMode ? (
                    <article
                      className="max-w-2xl mx-auto whitespace-pre-wrap leading-[1.75]"
                      style={{
                        fontFamily: activeFontCss,
                        fontSize: `${activeFontSize}px`,
                        color: activeTextColor,
                        textAlign: activeChapter.styleMeta.align || 'left',
                      }}
                    >
                      <h3 className="text-[1.45em] font-bold mb-5">{activeChapter.title}</h3>
                      {activeChapter.content || 'Start writing prose in Edit mode to preview your chapter here.'}
                    </article>
                  ) : (
                    <textarea
                      value={activeChapter.content}
                      onChange={(e) => updateChapter(activeChapterIdx, { content: e.target.value })}
                      placeholder="Write your entire book chapter by chapter right here. Choose your font style, size, ink color, and paper surface above…"
                      className="w-full min-h-[310px] resize-y bg-transparent focus:outline-none leading-[1.75]"
                      style={{
                        fontFamily: activeFontCss,
                        fontSize: `${activeFontSize}px`,
                        color: activeTextColor,
                        textAlign: activeChapter.styleMeta.align || 'left',
                      }}
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
