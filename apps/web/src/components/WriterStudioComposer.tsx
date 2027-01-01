import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  CloudUpload,
  FileText,
  FileUp,
  Headphones,
  ImagePlus,
  Layers,
  Music2,
  Pause,
  PenLine,
  Play,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  BOOK_CATEGORIES,
  formatClock,
  type ChapterStyleMeta,
  type PublicationFormat,
} from '@shared/types';
import { apiFetch, compressCoverImage, uploadBinaryWithProgress } from '../lib/api.ts';
import { useAqili } from '../context/AqiliContext.tsx';
import { AqiliSelect } from './StyledPickers.tsx';
import { M3CircularProgress, M3LinearProgress, M3PageTransition } from './MaterialMotion.tsx';
import {
  RichManuscriptEditor,
  STUDIO_PAPER_MODES,
  type PaperModeId,
} from './RichManuscriptEditor.tsx';
import { countWords, plainTextToHtml, stripHtmlToText } from '../lib/richText.ts';

type StudioTab = 'write' | 'upload' | 'details';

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

function makeChapter(order: number): StudioChapter {
  return {
    id: `ch-${Date.now()}-${order}`,
    title: order === 1 ? 'Chapter 1' : `Chapter ${order}`,
    content: '',
    durationSec: 360,
    styleMeta: {
      fontFamily: 'serif',
      fontSize: 18,
      textColor: '#141416',
      align: 'left',
    },
  };
}

function fallbackPeaks(n: number): number[] {
  return Array.from({ length: n }, (_, i) => {
    const v = 0.25 + Math.abs(Math.sin(i * 0.45)) * 0.48 + Math.abs(Math.cos(i * 0.19)) * 0.18;
    return Number(Math.min(0.95, v).toFixed(2));
  });
}

async function extractWaveformPeaks(file: File, barCount = 60): Promise<{ peaks: number[]; durationSec: number }> {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

function WaveformBars({
  peaks,
  progress = 0,
  onSeek,
}: {
  peaks: number[];
  progress?: number;
  onSeek?: (pct: number) => void;
}) {
  const bars = peaks.length > 0 ? peaks : fallbackPeaks(52);
  return (
    <div
      className="flex items-center gap-[2.5px] h-10 w-full cursor-pointer select-none"
      onClick={(e) => {
        if (!onSeek) return;
        const rect = e.currentTarget.getBoundingClientRect();
        onSeek(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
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
              active ? 'bg-[#C65D3B]' : 'bg-[#DDDBD5] dark:bg-white/20'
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
  const [activeTab, setActiveTab] = useState<StudioTab>('write');

  // Core metadata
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

  // Uploads
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverSizeKb, setCoverSizeKb] = useState<number | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [coverDragActive, setCoverDragActive] = useState(false);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfFileName, setPdfFileName] = useState<string | null>(null);
  const [pdfProgress, setPdfProgress] = useState(0);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [pdfDragActive, setPdfDragActive] = useState(false);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  // Document Editor
  const [paperMode, setPaperMode] = useState<PaperModeId>('white');
  const [previewMode, setPreviewMode] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [externalContentVersion, setExternalContentVersion] = useState(0);
  const [chapters, setChapters] = useState<StudioChapter[]>([makeChapter(1)]);
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);

  // Audio preview
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const [playingTrackIdx, setPlayingTrackIdx] = useState<number | null>(null);
  const [previewProgress, setPreviewProgress] = useState(0);
  const [submitting, setSubmitting] = useState<'draft' | 'pending_review' | null>(null);

  const activeChapter = chapters[activeChapterIdx] || chapters[0];
  const paper = STUDIO_PAPER_MODES.find((p) => p.id === paperMode) || STUDIO_PAPER_MODES[0];

  const totalWords = useMemo(
    () => chapters.reduce((sum, c) => sum + countWords(c.content), 0),
    [chapters]
  );
  const estReadMins = Math.max(1, Math.round(totalWords / 220));
  const totalAudioSec = chapters.reduce((sum, c) => sum + (c.audioUrl ? c.durationSec : 0), 0);
  const uploadedTracksCount = chapters.filter((c) => Boolean(c.audioUrl)).length;
  const hasAnyContent = totalWords > 0 || Boolean(pdfUrl) || uploadedTracksCount > 0;
  const writerNetUsd = isFree ? 0 : Math.max(0, (Number(priceUsd) || 0) * 0.85);

  const checklist = [
    { label: 'Book or audio title', done: title.trim().length >= 2 },
    { label: 'Cover page uploaded', done: Boolean(coverUrl) },
    {
      label: format === 'audiobook' ? 'At least 1 audio track' : 'Written chapter, PDF, or audio',
      done: format === 'audiobook' ? uploadedTracksCount > 0 : hasAnyContent,
    },
    { label: 'Human-authored attestation', done: humanAttested },
  ];
  const readyCount = checklist.filter((i) => i.done).length;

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
    const prevCoverUrl = coverUrl;
    const prevCoverSizeKb = coverSizeKb;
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
      toast('Cover art optimized & ready', 'success');
    } catch (err) {
      setCoverUrl(prevCoverUrl);
      setCoverSizeKb(prevCoverSizeKb);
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
    setPdfProgress(8);
    try {
      const res = await uploadBinaryWithProgress<{ fileUrl?: string; extractedText?: string }>(
        '/writer/uploads/manuscript',
        file,
        file.type || 'application/pdf',
        setPdfProgress
      );
      if (res.fileUrl) setPdfUrl(res.fileUrl);
      setPdfFileName(file.name);
      if (res.extractedText && !stripHtmlToText(activeChapter.content)) {
        updateChapter(activeChapterIdx, { content: plainTextToHtml(res.extractedText) });
        setExternalContentVersion((v) => v + 1);
      }
      toast(`Attached "${file.name}"`, 'success');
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
    updateChapter(index, { uploadingAudio: true, audioProgress: 8 });
    try {
      const [uploadRes, wave] = await Promise.all([
        uploadBinaryWithProgress<{ audioUrl: string }>(
          '/writer/uploads/audio',
          file,
          file.type || 'audio/mpeg',
          (pct) => updateChapter(index, { audioProgress: pct })
        ),
        extractWaveformPeaks(file, 56),
      ]);
      updateChapter(index, {
        audioUrl: uploadRes.audioUrl,
        audioFileName: file.name,
        waveformPeaks: wave.peaks,
        durationSec: wave.durationSec > 0 ? wave.durationSec : chapters[index]?.durationSec || 240,
        uploadingAudio: false,
        audioProgress: 100,
      });
      toast(`Track "${file.name}" ready`, 'success');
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
    el.play().catch(() => toast('Press play again to allow audio playback.', 'info'));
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

  const handleSubmit = async (status: 'draft' | 'pending_review') => {
    if (title.trim().length < 2) {
      toast('Please enter a book or audiobook title first.', 'error');
      return;
    }
    if (status === 'pending_review' && !coverUrl) {
      toast('Upload a cover page in the Upload tab before publishing.', 'error');
      setActiveTab('upload');
      return;
    }
    if (status === 'pending_review' && !humanAttested) {
      toast('Confirm the human-authored checkbox in Publish details.', 'error');
      setActiveTab('details');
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
            content:
              stripHtmlToText(c.content)
                ? c.content
                : pdfFileName
                  ? `<p>Full edition attached as ${pdfFileName}.</p>`
                  : c.audioFileName
                    ? `<p>Audio track: ${c.audioFileName}</p>`
                    : '<p>Draft chapter content.</p>',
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
          ? `Draft "${title.trim()}" saved`
          : `"${title.trim()}" submitted for review`,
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
      setActiveTab('write');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save publication', 'error');
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <div className="w-full space-y-4">
      {/* ===== STUDIO HEADER ===== */}
      <div className="relative overflow-hidden bg-white dark:bg-[#15161B] border border-[#E6E9F0] dark:border-white/10 rounded-[24px] px-4 sm:px-6 py-4 shadow-[0_6px_22px_-14px_rgba(15,20,30,0.12)]">
        {(submitting !== null || uploadingCover || uploadingPdf) && (
          <div className="absolute top-0 inset-x-0 z-10">
            <M3LinearProgress className="rounded-none h-[3px]" />
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Studio icon + inline editable title + live metadata */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="h-11 w-11 rounded-2xl bg-[#141416] dark:bg-[#C7DFF6] text-[#F4EFD8] dark:text-[#111317] flex items-center justify-center shrink-0">
              {format === 'audiobook' ? (
                <Headphones className="h-5 w-5" />
              ) : format === 'bundle' ? (
                <Layers className="h-5 w-5" />
              ) : (
                <BookOpen className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Untitled manuscript"
                aria-label="Manuscript title"
                className="w-full bg-transparent text-[19px] sm:text-[22px] font-bold tracking-tight text-[#141416] dark:text-white placeholder:text-[#9CA3AF] dark:placeholder:text-white/35 focus:outline-none border-b border-transparent focus:border-[#285D8E] pb-0.5 transition-colors"
              />
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] text-[#5F6572] dark:text-[#9DA2AD] mt-0.5">
                <span className="inline-flex items-center gap-1 font-medium text-[#246C3F] dark:text-[#6AD28B]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#246C3F] dark:bg-[#6AD28B]" />
                  {readyCount}/4 ready
                </span>
                <span>·</span>
                <span className="tabular-nums">{totalWords.toLocaleString()} words</span>
                <span>·</span>
                <span className="tabular-nums">~{estReadMins} min read</span>
                {format !== 'ebook' && uploadedTracksCount > 0 && (
                  <>
                    <span>·</span>
                    <span>
                      {uploadedTracksCount} track{uploadedTracksCount === 1 ? '' : 's'} ({formatClock(totalAudioSec)})
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right: Save Draft & Publish pills */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={submitting !== null}
              onClick={() => void handleSubmit('draft')}
              className="m3-press h-9 px-4 rounded-full bg-[#F4F6FA] hover:bg-[#E8ECF4] dark:bg-white/8 dark:hover:bg-white/14 text-[#141416] dark:text-white text-[12.5px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting === 'draft' ? 'Saving…' : 'Save draft'}
            </button>
            <button
              type="button"
              disabled={submitting !== null}
              onClick={() => void handleSubmit('pending_review')}
              className="m3-press h-9 px-5 rounded-full bg-[#141416] hover:bg-[#272930] dark:bg-[#C7DFF6] dark:hover:bg-[#B7D4F2] text-white dark:text-[#111317] text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting === 'pending_review' ? (
                <M3CircularProgress size={14} strokeWidth={2} className="brightness-0 invert dark:invert-0" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>{submitting === 'pending_review' ? 'Submitting…' : 'Publish'}</span>
            </button>
          </div>
        </div>

        {/* Clean Tabs + Format Selector */}
        <div className="mt-3.5 pt-3 border-t border-[#ECEFF4] dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1" role="tablist" aria-label="Studio workspace views">
            {([
              { id: 'write', label: 'Write Studio', icon: PenLine },
              { id: 'upload', label: 'Media & Audio', icon: CloudUpload },
              { id: 'details', label: 'Publish Details', icon: Sparkles },
            ] as const).map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative h-9 px-3.5 rounded-full inline-flex items-center gap-1.5 text-[12.5px] transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#E8F3FC] text-[#1D4E7B] dark:bg-[#16293B] dark:text-[#9ECBFA] font-semibold'
                      : 'text-[#5F6572] hover:bg-[#F4F6FA] dark:text-[#9DA2AD] dark:hover:bg-white/[0.06] font-medium'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                  {tab.id === 'upload' && (coverUrl || pdfUrl || uploadedTracksCount > 0) && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#246C3F] dark:bg-[#6AD28B]" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center rounded-full bg-[#F4F6FA] dark:bg-white/8 p-0.5">
            {([
              { id: 'ebook', label: 'Ebook' },
              { id: 'audiobook', label: 'Audio' },
              { id: 'bundle', label: 'Bundle' },
            ] as const).map((f) => {
              const active = format === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFormat(f.id)}
                  className={`h-7 px-3 rounded-full text-[11.5px] font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#23262F] text-[#141416] dark:text-white shadow-xs'
                      : 'text-[#5F6572] dark:text-[#9DA2AD] hover:text-[#141416] dark:hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ===== TAB CONTENT WITH MATERIAL 3 SHARED-AXIS TRANSITION ===== */}
      <M3PageTransition motionKey={activeTab}>
      {/* ===== TAB 1: CREATIVE TIPTAP MANUSCRIPT STUDIO ===== */}
      {activeTab === 'write' && (
        <div className="grid grid-cols-1 lg:grid-cols-[248px_1fr] gap-4 items-start">
          {/* Chapter Outline Rail */}
          <aside className="bg-white dark:bg-[#15161B] border border-[#E6E9F0] dark:border-white/10 rounded-[22px] p-3.5 space-y-2 lg:sticky lg:top-4">
            <div className="flex items-center justify-between px-1.5 py-0.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5F6572] dark:text-[#9DA2AD]">
                Chapters ({chapters.length})
              </span>
              <button
                type="button"
                onClick={handleAddChapter}
                aria-label="Add chapter"
                title="Add chapter"
                className="h-7 w-7 rounded-full bg-[#E8F3FC] hover:bg-[#D7E9F8] dark:bg-[#16293B] dark:hover:bg-[#1D354E] text-[#285D8E] dark:text-[#9ECBFA] flex items-center justify-center cursor-pointer transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-1 max-h-[460px] overflow-y-auto pr-0.5">
              {chapters.map((ch, idx) => {
                const active = idx === activeChapterIdx;
                const words = countWords(ch.content);
                return (
                  <div
                    key={ch.id}
                    onClick={() => setActiveChapterIdx(idx)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setActiveChapterIdx(idx);
                    }}
                    className={`group rounded-2xl px-3 py-2.5 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E8F3FC] dark:bg-[#16293B] text-[#141416] dark:text-white'
                        : 'hover:bg-[#F4F6FA] dark:hover:bg-white/[0.06] text-[#3C4048] dark:text-[#D5D8E0]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[12.5px] font-semibold truncate">
                        {ch.title.trim() || `Chapter ${idx + 1}`}
                      </span>
                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                        <button
                          type="button"
                          aria-label="Move chapter up"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveChapter(idx, -1);
                          }}
                          className="h-5 w-5 rounded hover:bg-black/10 dark:hover:bg-white/15 flex items-center justify-center cursor-pointer"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label="Move chapter down"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMoveChapter(idx, 1);
                          }}
                          className="h-5 w-5 rounded hover:bg-black/10 dark:hover:bg-white/15 flex items-center justify-center cursor-pointer"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        {chapters.length > 1 && (
                          <button
                            type="button"
                            aria-label="Delete chapter"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveChapter(idx);
                            }}
                            className="h-5 w-5 rounded hover:bg-[#FDEEEE] text-[#B53434] dark:text-[#F87171] flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-[10.5px] opacity-75 mt-0.5 tabular-nums">
                      <span>{words.toLocaleString()} words</span>
                      {ch.audioUrl && (
                        <span className="inline-flex items-center gap-0.5 text-[#246C3F] dark:text-[#6AD28B] font-medium">
                          <Music2 className="h-2.5 w-2.5" /> Audio
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleAddChapter}
              className="w-full h-9 rounded-full border border-dashed border-[#D3D8E3] dark:border-white/20 text-[12px] font-semibold text-[#555B66] dark:text-[#A3A8B3] hover:border-[#285D8E] hover:text-[#285D8E] dark:hover:border-[#9ECBFA] dark:hover:text-[#9ECBFA] transition-colors inline-flex items-center justify-center gap-1 cursor-pointer mt-1"
            >
              <Plus className="h-3.5 w-3.5" /> New chapter
            </button>

            <div className="pt-2.5 mt-2 border-t border-[#ECEFF4] dark:border-white/10 rounded-xl bg-[#FBF3DC]/70 dark:bg-[#241E0F] p-3 text-[11px] leading-relaxed text-[#5C4918] dark:text-[#E8C66B]">
              <span className="font-semibold block mb-0.5">Rich Studio Tip</span>
              Use <strong>Insert</strong> for epigraphs, key moment washes, pull quotes, and scene breaks—readers see your exact formatting.
            </div>
          </aside>

          {/* Tiptap Creative Manuscript Canvas */}
          <RichManuscriptEditor
            chapterId={activeChapter.id}
            chapterTitle={activeChapter.title}
            onTitleChange={(nextTitle) => updateChapter(activeChapterIdx, { title: nextTitle })}
            content={activeChapter.content}
            onContentChange={(html) => updateChapter(activeChapterIdx, { content: html })}
            styleMeta={activeChapter.styleMeta}
            onStyleChange={(patch) => updateChapterStyle(activeChapterIdx, patch)}
            paperMode={paperMode}
            onPaperModeChange={setPaperMode}
            previewMode={previewMode}
            onPreviewModeChange={setPreviewMode}
            focusMode={focusMode}
            onFocusModeChange={setFocusMode}
            externalVersion={externalContentVersion}
          />
        </div>
      )}

      {/* ===== TAB 2: GOOGLE DRIVE / YOUTUBE STUDIO MEDIA & AUDIO UPLOAD ===== */}
      {activeTab === 'upload' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Cover Art Uploader (Google Drive card style) */}
            <div className="lg:col-span-5 bg-white dark:bg-[#0B0B0C] border border-[#E5E3DE] dark:border-white/12 rounded-[24px] p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[16px] font-semibold text-[#1F1F1F] dark:text-white">Cover Page</h2>
                  <p className="text-[12.5px] text-[#5F6368] dark:text-[#A3A3A3] mt-0.5">
                    Auto-compressed to crisp WebP for instant storefront loading.
                  </p>
                </div>
                {coverUrl && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF3] dark:bg-[#16A34A]/15 text-[#15803D] dark:text-[#4ADE80] px-2.5 py-0.5 text-[11px] font-semibold shrink-0">
                    <CheckCircle2 className="h-3 w-3" /> {coverSizeKb ? `${coverSizeKb} KB` : 'Ready'}
                  </span>
                )}
              </div>

              <input
                ref={coverInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  e.target.value = '';
                  void handleCoverFile(file);
                }}
              />

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setCoverDragActive(true);
                }}
                onDragLeave={() => setCoverDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setCoverDragActive(false);
                  void handleCoverFile(e.dataTransfer.files?.[0] || null);
                }}
                onClick={() => coverInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') coverInputRef.current?.click();
                }}
                className={`relative aspect-[3/4] max-w-[260px] mx-auto rounded-[20px] overflow-hidden border-2 border-dashed flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                  coverDragActive
                    ? 'border-[#C65D3B] bg-[#F9EAE4]/60 dark:bg-[#C65D3B]/15 scale-[1.01]'
                    : coverUrl
                      ? 'border-transparent shadow-md'
                      : 'border-[#DAD8D2] dark:border-white/20 bg-[#FAF9F7] dark:bg-white/[0.03] hover:border-[#C65D3B]'
                }`}
              >
                {coverUrl ? (
                  <>
                    <img src={coverUrl} alt="Book cover preview" className="h-full w-full object-cover" />
                    <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/75 via-black/30 to-transparent flex items-center justify-between gap-2">
                      <span className="text-[11.5px] font-semibold text-white">Replace cover</span>
                      <button
                        type="button"
                        aria-label="Remove cover"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCoverUrl(null);
                          setCoverSizeKb(null);
                        }}
                        className="h-7 w-7 rounded-full bg-white/90 text-[#B91C1C] flex items-center justify-center cursor-pointer hover:bg-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="p-6 space-y-2.5">
                    <div className="h-12 w-12 rounded-2xl bg-[#F9EAE4] dark:bg-[#C65D3B]/20 text-[#C65D3B] flex items-center justify-center mx-auto">
                      {uploadingCover ? (
                        <M3CircularProgress size={22} strokeWidth={2.4} />
                      ) : (
                        <ImagePlus className="h-6 w-6" />
                      )}
                    </div>
                    <div className="text-[13.5px] font-semibold text-[#1F1F1F] dark:text-white">
                      {uploadingCover ? 'Optimizing cover…' : 'Drop cover art or browse'}
                    </div>
                    <div className="text-[11.5px] text-[#5F6368] dark:text-[#A3A3A3]">
                      JPG, PNG, or WebP · 3:4 recommended
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Full Book PDF Uploader (Google Drive upload style) */}
            <div className="lg:col-span-7 bg-white dark:bg-[#0B0B0C] border border-[#E5E3DE] dark:border-white/12 rounded-[24px] p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div>
                <h2 className="text-[16px] font-semibold text-[#1F1F1F] dark:text-white">Full Book File (PDF)</h2>
                <p className="text-[12.5px] text-[#5F6368] dark:text-[#A3A3A3] mt-0.5">
                  Optional if you write inside the studio. Attach a complete PDF edition for direct reader download.
                </p>

                <input
                  ref={pdfInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0] || null;
                    e.target.value = '';
                    void handleFullPdfUpload(file);
                  }}
                />

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setPdfDragActive(true);
                  }}
                  onDragLeave={() => setPdfDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setPdfDragActive(false);
                    void handleFullPdfUpload(e.dataTransfer.files?.[0] || null);
                  }}
                  onClick={() => pdfInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') pdfInputRef.current?.click();
                  }}
                  className={`mt-4 rounded-[20px] border-2 border-dashed p-8 text-center cursor-pointer transition-all ${
                    pdfDragActive
                      ? 'border-[#C65D3B] bg-[#F9EAE4]/60 dark:bg-[#C65D3B]/15'
                      : 'border-[#DAD8D2] dark:border-white/20 bg-[#FAF9F7] dark:bg-white/[0.03] hover:border-[#C65D3B]'
                  }`}
                >
                  <div className="h-12 w-12 rounded-2xl bg-[#F3F2EF] dark:bg-white/10 text-[#1F1F1F] dark:text-white flex items-center justify-center mx-auto mb-3">
                    {uploadingPdf ? <M3CircularProgress size={22} strokeWidth={2.4} /> : <FileUp className="h-6 w-6" />}
                  </div>
                  <div className="text-[14px] font-semibold text-[#1F1F1F] dark:text-white">
                    {uploadingPdf ? `Uploading PDF… ${pdfProgress}%` : 'Drag & drop your PDF here'}
                  </div>
                  <p className="text-[12px] text-[#5F6368] dark:text-[#A3A3A3] mt-1">
                    Or click to select from device · Up to 15 MB
                  </p>

                  {uploadingPdf && (
                    <div className="mt-4 max-w-xs mx-auto">
                      <M3LinearProgress value={pdfProgress} className="h-1.5" />
                    </div>
                  )}
                </div>

                {pdfFileName && (
                  <div className="mt-4 rounded-2xl border border-[#86EFAC] bg-[#ECFDF3]/70 dark:border-[#4ADE80]/35 dark:bg-[#16A34A]/10 px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="h-5 w-5 text-[#15803D] dark:text-[#4ADE80] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[#111111] dark:text-white truncate">
                          {pdfFileName}
                        </div>
                        <div className="text-[11px] text-[#15803D] dark:text-[#4ADE80] font-medium">
                          Attached and ready for readers
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPdfUrl(null);
                        setPdfFileName(null);
                        setPdfProgress(0);
                      }}
                      className="h-8 w-8 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center text-[#5F6368] cursor-pointer"
                      aria-label="Remove PDF"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-[#ECEAE5] dark:border-white/10 flex items-center justify-between gap-3">
                <span className="text-[12px] text-[#5F6368] dark:text-[#A3A3A3]">
                  Prefer composing live? Write and format chapters directly in the Write tab.
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('write')}
                  className="text-[12px] font-semibold text-[#C65D3B] hover:underline shrink-0 cursor-pointer"
                >
                  Open Editor
                </button>
              </div>
            </div>
          </div>

          {/* Audio Track Upload Studio (Clean Material 3 + Real Waveforms) */}
          <div className="bg-white dark:bg-[#0B0B0C] border border-[#E5E3DE] dark:border-white/12 rounded-[24px] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[16px] font-semibold text-[#1F1F1F] dark:text-white">
                  Audiobook Tracks
                </h2>
                <p className="text-[12.5px] text-[#5F6368] dark:text-[#A3A3A3] mt-0.5">
                  Upload MP3, M4A, WAV, or OGG tracks per chapter with instant waveform previews.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (format === 'ebook') setFormat('bundle');
                  handleAddChapter();
                }}
                className="h-9 px-4 rounded-full bg-[#F3F2EF] hover:bg-[#E7E5E0] dark:bg-white/10 dark:hover:bg-white/15 text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add track
              </button>
            </div>

            <div className="space-y-3">
              {chapters.map((ch, idx) => {
                const isPlaying = playingTrackIdx === idx;
                return (
                  <div
                    key={`audio-${ch.id}`}
                    className="rounded-2xl border border-[#ECEAE5] dark:border-white/10 bg-[#FAF9F7] dark:bg-white/[0.03] p-4 flex flex-col md:flex-row md:items-center gap-4"
                  >
                    {/* Track Thumb + Title */}
                    <div className="flex items-center gap-3 md:w-[260px] shrink-0">
                      <button
                        type="button"
                        disabled={!ch.audioUrl}
                        onClick={() => handleTogglePreviewTrack(idx)}
                        aria-label={isPlaying ? 'Pause track preview' : 'Play track preview'}
                        className={`h-11 w-11 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          isPlaying
                            ? 'bg-[#C65D3B] text-white'
                            : 'bg-[#111111] text-white dark:bg-white dark:text-[#111111] hover:bg-[#C65D3B] dark:hover:bg-[#C65D3B] dark:hover:text-white'
                        }`}
                      >
                        {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <input
                          type="text"
                          value={ch.title}
                          onChange={(e) => updateChapter(idx, { title: e.target.value })}
                          className="w-full bg-transparent text-[13.5px] font-semibold text-[#111111] dark:text-white focus:outline-none truncate"
                        />
                        <div className="text-[11px] text-[#5F6368] dark:text-[#A3A3A3] truncate">
                          {ch.audioFileName || `Track ${idx + 1} · No audio uploaded`}
                        </div>
                      </div>
                    </div>

                    {/* Waveform or Upload Progress */}
                    <div className="flex-1 min-w-0">
                      {ch.uploadingAudio ? (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11.5px] font-medium">
                            <span>Uploading &amp; generating waveform…</span>
                            <span className="font-mono-num">{ch.audioProgress || 0}%</span>
                          </div>
                          <M3LinearProgress value={ch.audioProgress || 0} className="h-1.5" />
                        </div>
                      ) : ch.audioUrl ? (
                        <WaveformBars
                          peaks={ch.waveformPeaks || []}
                          progress={isPlaying ? previewProgress : 0}
                          onSeek={(pct) => handleSeekPreview(idx, pct)}
                        />
                      ) : (
                        <div className="h-10 rounded-xl border border-dashed border-[#DAD8D2] dark:border-white/15 flex items-center justify-center text-[12px] text-[#7B7A74] dark:text-[#8E8E8E]">
                          Waveform appears automatically after upload
                        </div>
                      )}
                    </div>

                    {/* Right: Duration + Upload button */}
                    <div className="flex items-center gap-2.5 shrink-0 justify-end">
                      {ch.audioUrl && (
                        <span className="text-[12px] font-mono-num text-[#5F6368] dark:text-[#A3A3A3]">
                          {formatClock(ch.durationSec)}
                        </span>
                      )}
                      <label className="h-9 px-3.5 rounded-full bg-[#C65D3B] hover:bg-[#A84A2C] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                        <Music2 className="h-3.5 w-3.5" />
                        <span>{ch.audioUrl ? 'Replace' : 'Upload audio'}</span>
                        <input
                          type="file"
                          accept="audio/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0] || null;
                            e.target.value = '';
                            if (file && format === 'ebook') setFormat('bundle');
                            void handleAudioTrackUpload(idx, file);
                          }}
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===== TAB 3: YOUTUBE STUDIO STYLE DETAILS & RELEASE CHECKLIST ===== */}
      {activeTab === 'details' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Form Card */}
          <div className="lg:col-span-8 bg-white dark:bg-[#0B0B0C] border border-[#E5E3DE] dark:border-white/12 rounded-[24px] p-5 sm:p-7 space-y-5">
            <div>
              <h2 className="text-[17px] font-semibold text-[#1F1F1F] dark:text-white">Release Details</h2>
              <p className="text-[12.5px] text-[#5F6368] dark:text-[#A3A3A3] mt-0.5">
                How readers discover and purchase your work on AQILI.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-[12px] font-semibold text-[#3C4043] dark:text-[#D4D4D4] mb-1.5">
                  Subtitle / Hook
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="A compelling one-line summary for your cover card"
                  className="w-full h-11 px-4 rounded-xl bg-[#FAF9F7] dark:bg-white/[0.04] border border-[#E5E3DE] dark:border-white/15 text-[13.5px] focus:outline-none focus:border-[#C65D3B]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#3C4043] dark:text-[#D4D4D4] mb-1.5">
                  Synopsis
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  placeholder="Tell readers what your book or audiobook explores…"
                  className="w-full p-4 rounded-xl bg-[#FAF9F7] dark:bg-white/[0.04] border border-[#E5E3DE] dark:border-white/15 text-[13.5px] focus:outline-none focus:border-[#C65D3B] resize-y"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[12px] font-semibold text-[#3C4043] dark:text-[#D4D4D4] mb-1.5">
                    Category
                  </label>
                  <AqiliSelect
                    value={category}
                    onChange={setCategory}
                    options={BOOK_CATEGORIES.map((c) => ({ value: c, label: c }))}
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#3C4043] dark:text-[#D4D4D4] mb-1.5">
                    Language
                  </label>
                  <input
                    type="text"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full h-11 px-4 rounded-xl bg-[#FAF9F7] dark:bg-white/[0.04] border border-[#E5E3DE] dark:border-white/15 text-[13.5px] focus:outline-none focus:border-[#C65D3B]"
                  />
                </div>
              </div>

              {format !== 'ebook' && (
                <div>
                  <label className="block text-[12px] font-semibold text-[#3C4043] dark:text-[#D4D4D4] mb-1.5">
                    Narrator Name
                  </label>
                  <input
                    type="text"
                    value={narratorName}
                    onChange={(e) => setNarratorName(e.target.value)}
                    placeholder={authorName}
                    className="w-full h-11 px-4 rounded-xl bg-[#FAF9F7] dark:bg-white/[0.04] border border-[#E5E3DE] dark:border-white/15 text-[13.5px] focus:outline-none focus:border-[#C65D3B]"
                  />
                </div>
              )}

              {/* Pricing Control */}
              <div className="pt-2">
                <label className="block text-[12px] font-semibold text-[#3C4043] dark:text-[#D4D4D4] mb-2">
                  Pricing
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="inline-flex rounded-full bg-[#F3F2EF] dark:bg-white/10 p-1">
                    <button
                      type="button"
                      onClick={() => setIsFree(true)}
                      className={`h-8 px-4 rounded-full text-[12.5px] font-semibold transition-all cursor-pointer ${
                        isFree ? 'bg-white dark:bg-[#1C1C1E] text-[#111111] dark:text-white shadow-xs' : 'text-[#5F6368] dark:text-[#A3A3A3]'
                      }`}
                    >
                      Free release
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsFree(false)}
                      className={`h-8 px-4 rounded-full text-[12.5px] font-semibold transition-all cursor-pointer ${
                        !isFree ? 'bg-white dark:bg-[#1C1C1E] text-[#111111] dark:text-white shadow-xs' : 'text-[#5F6368] dark:text-[#A3A3A3]'
                      }`}
                    >
                      Paid edition
                    </button>
                  </div>

                  {!isFree && (
                    <div className="flex items-center gap-2.5">
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] font-semibold text-[#5F6368]">
                          $
                        </span>
                        <input
                          type="number"
                          min="0.5"
                          step="0.5"
                          value={priceUsd}
                          onChange={(e) => setPriceUsd(e.target.value)}
                          aria-label="Price in USD"
                          className="h-10 w-28 pl-7 pr-3 rounded-xl bg-[#FAF9F7] dark:bg-white/[0.04] border border-[#E5E3DE] dark:border-white/15 text-[13.5px] font-mono-num font-semibold focus:outline-none focus:border-[#C65D3B]"
                        />
                      </div>
                      <span className="text-[12px] text-[#15803D] dark:text-[#4ADE80] font-semibold">
                        You keep ${writerNetUsd.toFixed(2)} (85%)
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Human-Authored Attestation */}
              <label className="mt-2 flex items-start gap-3 rounded-2xl border border-[#E5E3DE] dark:border-white/15 bg-[#FAF9F7] dark:bg-white/[0.03] p-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={humanAttested}
                  onChange={(e) => setHumanAttested(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#C65D3B] cursor-pointer"
                />
                <span className="text-[12.5px] leading-relaxed text-[#3C4043] dark:text-[#D4D4D4]">
                  I attest this work is human-authored and I hold full publishing and audio rights.
                </span>
              </label>
            </div>
          </div>

          {/* Right Live Preview & Readiness Checklist */}
          <div className="lg:col-span-4 space-y-4">
            {/* Storefront Card Preview */}
            <div className="bg-white dark:bg-[#0B0B0C] border border-[#E5E3DE] dark:border-white/12 rounded-[24px] p-5 space-y-3">
              <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5F6368] dark:text-[#A3A3A3]">
                Storefront Preview
              </div>
              <div className="flex gap-3.5 items-center">
                <div className="h-24 w-[72px] rounded-xl overflow-hidden bg-[#F3F2EF] dark:bg-white/10 shrink-0 flex items-center justify-center">
                  {coverUrl ? (
                    <img src={coverUrl} alt="Preview" className="h-full w-full object-cover" />
                  ) : (
                    <BookOpen className="h-6 w-6 text-[#9CA3AF]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[14.5px] font-bold truncate text-[#111111] dark:text-white">
                    {title.trim() || 'Untitled manuscript'}
                  </div>
                  <div className="text-[12px] text-[#5F6368] dark:text-[#A3A3A3] truncate mt-0.5">
                    {authorName}
                  </div>
                  <div className="mt-2 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#C65D3B]">
                    <span>{isFree ? 'Free' : `$${(Number(priceUsd) || 0).toFixed(2)}`}</span>
                    <span>·</span>
                    <span className="capitalize">{format}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Readiness Checklist */}
            <div className="bg-white dark:bg-[#0B0B0C] border border-[#E5E3DE] dark:border-white/12 rounded-[24px] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[#111111] dark:text-white">
                  Publish Checklist
                </span>
                <span className="text-[11.5px] font-semibold font-mono-num text-[#15803D] dark:text-[#4ADE80]">
                  {readyCount}/{checklist.length}
                </span>
              </div>
              <div className="space-y-2.5">
                {checklist.map((item) => (
                  <div key={item.label} className="flex items-center gap-2.5 text-[12.5px]">
                    {item.done ? (
                      <span className="h-5 w-5 rounded-full bg-[#ECFDF3] dark:bg-[#16A34A]/20 text-[#15803D] dark:text-[#4ADE80] flex items-center justify-center shrink-0">
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                    ) : (
                      <Circle className="h-5 w-5 text-[#C5C3BC] dark:text-white/25 shrink-0" />
                    )}
                    <span
                      className={
                        item.done
                          ? 'text-[#111111] dark:text-white font-medium'
                          : 'text-[#5F6368] dark:text-[#A3A3A3]'
                      }
                    >
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={submitting !== null}
                onClick={() => void handleSubmit('pending_review')}
                className="m3-press mt-2 w-full h-11 rounded-full bg-[#C65D3B] hover:bg-[#A84A2C] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting === 'pending_review' ? (
                  <M3CircularProgress size={16} strokeWidth={2.2} className="brightness-0 invert" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>Submit for Review</span>
              </button>
            </div>
          </div>
        </div>
      )}
      </M3PageTransition>
    </div>
  );
}
