import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  List,
  Lock,
  Minus,
  Plus,
  StickyNote,
  X,
} from 'lucide-react';
import type { Chapter } from '@shared/types';
import { useAqili } from '../context/AqiliContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { sanitizeChapterHtml, stripHtmlToText } from '../lib/richText.ts';

interface ContentChapter extends Chapter {
  locked?: boolean;
}

export function EbookReader() {
  const { activeReaderPub, closeReader, user, hasEntitlement, navigate, toast } = useAqili();
  const [chapters, setChapters] = useState<ContentChapter[]>([]);
  const [hasFull, setHasFull] = useState(false);
  const [chapterIdx, setChapterIdx] = useState(0);
  const [fontSize, setFontSize] = useState(18);
  const [paperTheme, setPaperTheme] = useState<'light' | 'sepia' | 'dark'>('sepia');
  const [tocOpen, setTocOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState('');

  useEffect(() => {
    if (!activeReaderPub) return;
    setChapterIdx(0);
    setChapters(activeReaderPub.chapters);
    apiFetch<{ hasFullAccess: boolean; chapters: ContentChapter[] }>(
      `/publications/${activeReaderPub.slug}/content`
    )
      .then((res) => {
        setHasFull(res.hasFullAccess);
        setChapters(res.chapters);
      })
      .catch(() => {
        setHasFull(activeReaderPub.isFree);
      });
  }, [activeReaderPub]);

  useEffect(() => {
    if (!activeReaderPub || !user || !hasEntitlement(activeReaderPub.id) || chapters.length === 0) return;
    const progress = Math.round(((chapterIdx + 1) / chapters.length) * 100);
    void apiFetch('/reading/progress', {
      method: 'POST',
      body: JSON.stringify({
        publicationId: activeReaderPub.id,
        chapterIndex: chapterIdx,
        progress,
      }),
    }).catch(() => undefined);
  }, [activeReaderPub, chapterIdx, chapters.length, user, hasEntitlement]);

  if (!activeReaderPub) return null;

  const ch = chapters[chapterIdx] || activeReaderPub.chapters[0];
  const progressPct = chapters.length > 0 ? Math.round(((chapterIdx + 1) / chapters.length) * 100) : 0;

  const themeClasses = {
    light: 'bg-[#FFFFFF] text-[#1A1A1A] border-[#E6E6EA]',
    sepia: 'bg-[#F8F1E5] text-[#2A2218] border-[#E5D8C3]',
    dark: 'bg-[#121214] text-[#E6E2DC] border-[#26262A]',
  }[paperTheme];

  const handleBookmark = async () => {
    if (!user) {
      toast('Sign in to save bookmarks', 'info');
      return;
    }
    try {
      await apiFetch('/bookmarks', {
        method: 'POST',
        body: JSON.stringify({
          publicationId: activeReaderPub.id,
          chapterIndex: chapterIdx,
          positionLabel: ch?.title || `Chapter ${chapterIdx + 1}`,
          type: 'ebook',
        }),
      });
      toast('Bookmark saved to your library', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save bookmark', 'error');
    }
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !noteText.trim()) return;
    try {
      await apiFetch('/notes', {
        method: 'POST',
        body: JSON.stringify({
          publicationId: activeReaderPub.id,
          chapterIndex: chapterIdx,
          excerpt: stripHtmlToText(ch?.content || '').slice(0, 120),
          note: noteText,
          color: 'peach',
        }),
      });
      setNoteText('');
      setNoteOpen(false);
      toast('Reading note saved', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to save reading note', 'error');
    }
  };

  return (
    <div className={`fixed inset-0 z-50 flex flex-col ${themeClasses}`} role="dialog" aria-modal="true" aria-label="AQILI Ebook Reader">
      {/* Top Toolbar */}
      <div className="flex items-center justify-between gap-4 px-5 md:px-8 h-14 border-b border-current/10 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={closeReader}
            className="h-9 w-9 flex items-center justify-center hover:bg-current/8 cursor-pointer"
            aria-label="Close reader"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="text-[13px] font-bold truncate">{activeReaderPub.title}</div>
            <div className="text-[11px] opacity-60 truncate tabular-nums">
              {ch?.title} · {progressPct}%
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Paper themes */}
          <div className="hidden sm:flex items-center gap-1 mr-2">
            {(['light', 'sepia', 'dark'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setPaperTheme(t)}
                aria-label={`${t} theme`}
                className={`h-6 w-6 rounded-full border cursor-pointer ${
                  t === 'light' ? 'bg-white' : t === 'sepia' ? 'bg-[#F3E7D3]' : 'bg-[#171719]'
                } ${paperTheme === t ? 'ring-2 ring-[#C65D3B] border-transparent' : 'border-black/20'}`}
              />
            ))}
          </div>

          <button type="button" onClick={() => setFontSize((s) => Math.max(14, s - 2))} className="h-8 w-8 flex items-center justify-center hover:bg-current/8 cursor-pointer" aria-label="Decrease font size">
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => setFontSize((s) => Math.min(26, s + 2))} className="h-8 w-8 flex items-center justify-center hover:bg-current/8 cursor-pointer" aria-label="Increase font size">
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => void handleBookmark()} className="h-8 w-8 flex items-center justify-center hover:bg-current/8 cursor-pointer" aria-label="Bookmark page">
            <Bookmark className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => setNoteOpen(!noteOpen)} className="h-8 w-8 flex items-center justify-center hover:bg-current/8 cursor-pointer" aria-label="Add reading note">
            <StickyNote className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => setTocOpen(!tocOpen)} className="h-8 w-8 flex items-center justify-center hover:bg-current/8 cursor-pointer" aria-label="Table of contents">
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Reading progress hairline */}
      <div className="h-[2px] w-full bg-current/8 shrink-0">
        <div className="h-full bg-[#C65D3B] dark:bg-[#C65D3B] transition-all duration-300" style={{ width: `${progressPct}%` }} />
      </div>

      {/* Body */}
      <div className="relative flex-1 overflow-y-auto">
        {tocOpen && (
          <div className="fixed right-0 top-14 bottom-14 w-72 border-l border-current/12 bg-inherit z-20 p-5 overflow-y-auto shadow-xl">
            <h3 className="text-[12px] font-bold uppercase tracking-[0.1em] opacity-60 mb-4">Contents</h3>
            <div className="space-y-1">
              {chapters.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setChapterIdx(idx);
                    setTocOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-[13px] transition-colors flex items-center justify-between cursor-pointer ${
                    idx === chapterIdx ? 'bg-[#C65D3B]/15 font-semibold' : 'hover:bg-current/5'
                  }`}
                >
                  <span className="truncate">{item.title}</span>
                  {item.locked && <Lock className="h-3 w-3 opacity-50 shrink-0" />}
                </button>
              ))}
            </div>
          </div>
        )}

        {noteOpen && (
          <form onSubmit={handleSaveNote} className="fixed right-4 top-18 w-80 bg-[#FAF8F6] text-[#141414] border border-[#D8D8DE] shadow-2xl p-4 z-30 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-bold">Add Reading Note</span>
              <button type="button" onClick={() => setNoteOpen(false)} className="cursor-pointer"><X className="h-3.5 w-3.5" /></button>
            </div>
            <textarea
              rows={3}
              required
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Write a reflection or highlight note..."
              className="w-full p-2.5 border border-[#DCDCE2] bg-white text-[13px]"
            />
            <button type="submit" className="h-9 w-full bg-[#141414] text-white text-[12px] font-semibold cursor-pointer">
              Save Note
            </button>
          </form>
        )}

        <article
          className="mx-auto max-w-[68ch] px-6 md:px-10 py-14"
          style={{
            fontFamily: (() => {
              const fam = ch?.styleMeta?.fontFamily || activeReaderPub.bookTypography?.fontFamily || 'serif';
              if (fam === 'sans') return "'Plus Jakarta Sans', system-ui, sans-serif";
              if (fam === 'georgia') return 'Georgia, Cambria, serif';
              if (fam === 'playfair') return "'Playfair Display', Georgia, serif";
              if (fam === 'mono') return "'JetBrains Mono', ui-monospace, monospace";
              return "'Source Serif 4', Georgia, serif";
            })(),
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
            <p className="text-[12px] font-sans uppercase tracking-[0.12em] opacity-55">
              {activeReaderPub.authorName}
            </p>
            {activeReaderPub.pdfUrl && hasFull && (
              <a
                href={activeReaderPub.pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-sans text-[11.5px] font-semibold underline opacity-80 hover:opacity-100"
              >
                Open Full PDF {activeReaderPub.pdfFileName ? `(${activeReaderPub.pdfFileName})` : ''}
              </a>
            )}
          </div>
          <h2 className="text-[28px] md:text-[34px] font-semibold leading-tight mb-8">
            {ch?.title}
          </h2>

          {ch?.locked && !hasFull ? (
            <div className="py-12 px-6 border border-current/15 text-center font-sans space-y-4">
              <Lock className="h-6 w-6 mx-auto opacity-60" />
              <p className="text-[15px] font-semibold">This chapter requires a full edition license.</p>
              <p className="text-[13px] opacity-70">Purchase this edition to unlock all chapters and cross-device reading notes.</p>
              <button
                type="button"
                onClick={() => {
                  closeReader();
                  navigate(`/books/${activeReaderPub.slug}`);
                }}
                className="h-10 px-6 bg-[#111111] text-white dark:bg-[#C65D3B] dark:text-white text-[13px] font-semibold rounded-full cursor-pointer"
              >
                Unlock full edition
              </button>
            </div>
          ) : (
            <div
              className="aqili-prose"
              style={{
                fontSize: `${fontSize}px`,
                lineHeight: 1.78,
                textAlign: ch?.styleMeta?.align || 'left',
                color:
                  paperTheme === 'dark'
                    ? undefined
                    : ch?.styleMeta?.textColor || activeReaderPub.bookTypography?.textColor || undefined,
              }}
              dangerouslySetInnerHTML={{
                __html: sanitizeChapterHtml(ch?.content || ''),
              }}
            />
          )}
        </article>
      </div>

      {/* Bottom Chapter Nav */}
      <div className="h-14 border-t border-current/10 px-6 flex items-center justify-between shrink-0 text-[13px] font-medium">
        <button
          type="button"
          disabled={chapterIdx === 0}
          onClick={() => setChapterIdx((i) => Math.max(0, i - 1))}
          className="inline-flex items-center gap-2 disabled:opacity-30 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Previous</span>
        </button>
        <span className="tabular-nums text-[12px] opacity-65">
          Chapter {chapterIdx + 1} of {chapters.length}
        </span>
        <button
          type="button"
          disabled={chapterIdx >= chapters.length - 1}
          onClick={() => setChapterIdx((i) => Math.min(chapters.length - 1, i + 1))}
          className="inline-flex items-center gap-2 disabled:opacity-30 cursor-pointer"
        >
          <span>Next</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
