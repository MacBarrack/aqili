import React, { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Color, FontFamily, FontSize, TextStyle } from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import { CharacterCount, Placeholder } from '@tiptap/extensions';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  ChevronDown,
  Eraser,
  Eye,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  Pilcrow,
  Plus,
  Quote,
  Redo2,
  SeparatorHorizontal,
  Sparkles,
  Strikethrough,
  Type,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react';
import type { BookTypography, ChapterStyleMeta } from '@shared/types';
import {
  countWords,
  estimateReadMinutes,
  plainTextToHtml,
  sanitizeChapterHtml,
} from '../lib/richText.ts';

export const STUDIO_FONT_OPTIONS: Array<{
  id: NonNullable<BookTypography['fontFamily']>;
  label: string;
  shortLabel: string;
  css: string;
}> = [
  { id: 'serif', label: 'Editorial Serif', shortLabel: 'Lora Serif', css: "'Lora', Georgia, serif" },
  { id: 'georgia', label: 'Classic Georgia', shortLabel: 'Georgia', css: 'Georgia, Cambria, serif' },
  {
    id: 'playfair',
    label: 'Display Serif',
    shortLabel: 'Playfair',
    css: "'Playfair Display', Georgia, serif",
  },
  {
    id: 'sans',
    label: 'Modern Sans',
    shortLabel: 'Jakarta Sans',
    css: "'Plus Jakarta Sans', system-ui, sans-serif",
  },
  {
    id: 'mono',
    label: 'Typewriter Mono',
    shortLabel: 'JetBrains Mono',
    css: "'JetBrains Mono', ui-monospace, monospace",
  },
];

const TEXT_COLOR_SWATCHES = [
  { label: 'Obsidian Ink', hex: '#141416' },
  { label: 'Slate', hex: '#4B505C' },
  { label: 'Espresso', hex: '#4A2C2A' },
  { label: 'Studio Sky', hex: '#285D8E' },
  { label: 'Terracotta', hex: '#A84A2C' },
  { label: 'Forest Green', hex: '#246C3F' },
  { label: 'Crimson', hex: '#B53434' },
  { label: 'Paper White', hex: '#F5F4F0' },
];

const HIGHLIGHT_SWATCHES = [
  { label: 'Sky', hex: '#E8F3FC' },
  { label: 'Lavender', hex: '#E9E3F5' },
  { label: 'Mint', hex: '#E3F3E7' },
  { label: 'Cream', hex: '#FBF3DC' },
];

export const STUDIO_PAPER_MODES = [
  { id: 'white', label: 'Pure White', bg: '#FFFFFF', ring: '#DCE0E8', fallbackInk: '#141416' },
  { id: 'warm', label: 'Warm Parchment', bg: '#FBF6EE', ring: '#E6D6C1', fallbackInk: '#261D18' },
  { id: 'dark', label: 'Obsidian Night', bg: '#111215', ring: '#2B2D35', fallbackInk: '#F4F5F8' },
] as const;

export type PaperModeId = (typeof STUDIO_PAPER_MODES)[number]['id'];

export function getStudioFontCss(family?: string): string {
  return STUDIO_FONT_OPTIONS.find((f) => f.id === family)?.css || STUDIO_FONT_OPTIONS[0].css;
}

interface RichManuscriptEditorProps {
  chapterId: string;
  chapterTitle: string;
  onTitleChange: (title: string) => void;
  content: string;
  onContentChange: (html: string) => void;
  styleMeta: ChapterStyleMeta;
  onStyleChange: (patch: Partial<ChapterStyleMeta>) => void;
  paperMode: PaperModeId;
  onPaperModeChange: (mode: PaperModeId) => void;
  previewMode: boolean;
  onPreviewModeChange: (next: boolean) => void;
  focusMode: boolean;
  onFocusModeChange: (next: boolean) => void;
  externalVersion?: number;
}

export function RichManuscriptEditor({
  chapterId,
  chapterTitle,
  onTitleChange,
  content,
  onContentChange,
  styleMeta,
  onStyleChange,
  paperMode,
  onPaperModeChange,
  previewMode,
  onPreviewModeChange,
  focusMode,
  onFocusModeChange,
  externalVersion = 0,
}: RichManuscriptEditorProps) {
  const [blockMenuOpen, setBlockMenuOpen] = useState(false);
  const [colorMenuOpen, setColorMenuOpen] = useState(false);
  const [highlightMenuOpen, setHighlightMenuOpen] = useState(false);
  const [insertMenuOpen, setInsertMenuOpen] = useState(false);
  const lastEmittedRef = useRef<string>(content);
  const lastChapterIdRef = useRef<string>(chapterId);
  const lastExternalVersionRef = useRef<number>(externalVersion);
  const toolbarRef = useRef<HTMLDivElement | null>(null);

  const paper = STUDIO_PAPER_MODES.find((p) => p.id === paperMode) || STUDIO_PAPER_MODES[0];
  const activeFontCss = getStudioFontCss(styleMeta.fontFamily);
  const activeFontSize = styleMeta.fontSize || 18;
  const activeTextColor =
    paperMode === 'dark' && (!styleMeta.textColor || styleMeta.textColor === '#111111' || styleMeta.textColor === '#141416')
      ? '#F4F5F8'
      : styleMeta.textColor || paper.fallbackInk;

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      TextStyle,
      Color,
      FontFamily,
      FontSize,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Placeholder.configure({
        placeholder:
          'Begin your chapter… Select any line to format headings, pull quotes, highlights, fonts, or scene breaks.',
      }),
      CharacterCount,
    ],
    content: plainTextToHtml(content),
    editorProps: {
      attributes: {
        class: 'aqili-prose focus:outline-none min-h-[380px] w-full',
        spellcheck: 'true',
      },
    },
    onUpdate: ({ editor: ed }) => {
      const html = ed.isEmpty ? '' : ed.getHTML();
      lastEmittedRef.current = html;
      onContentChange(html);
    },
  });

  // Sync content when switching chapters or when external PDF text is inserted
  useEffect(() => {
    if (!editor) return;
    const chapterChanged = lastChapterIdRef.current !== chapterId;
    const externalUpdated = lastExternalVersionRef.current !== externalVersion;
    if (chapterChanged || externalUpdated) {
      lastChapterIdRef.current = chapterId;
      lastExternalVersionRef.current = externalVersion;
      const nextHtml = plainTextToHtml(content);
      lastEmittedRef.current = content;
      editor.commands.setContent(nextHtml, { emitUpdate: false });
    }
  }, [editor, chapterId, content, externalVersion]);

  // Close popovers on outside click or Escape key
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (!toolbarRef.current?.contains(e.target as Node)) {
        setBlockMenuOpen(false);
        setColorMenuOpen(false);
        setHighlightMenuOpen(false);
        setInsertMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setBlockMenuOpen(false);
        setColorMenuOpen(false);
        setHighlightMenuOpen(false);
        setInsertMenuOpen(false);
        if (focusMode) onFocusModeChange(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [focusMode, onFocusModeChange]);

  const closeAllMenus = () => {
    setBlockMenuOpen(false);
    setColorMenuOpen(false);
    setHighlightMenuOpen(false);
    setInsertMenuOpen(false);
  };

  const chapterWords = countWords(content);
  const readMins = estimateReadMinutes(chapterWords);
  const characterCount = editor?.storage.characterCount?.characters?.() ?? content.replace(/<[^>]+>/g, '').length;

  const activeBlockLabel = editor?.isActive('heading', { level: 1 })
    ? 'Title'
    : editor?.isActive('heading', { level: 2 })
      ? 'Heading'
      : editor?.isActive('heading', { level: 3 })
        ? 'Subhead'
        : 'Body';

  const applyFont = (familyId: NonNullable<BookTypography['fontFamily']>) => {
    onStyleChange({ fontFamily: familyId });
    const css = getStudioFontCss(familyId);
    if (editor && !editor.state.selection.empty) {
      editor.chain().focus().setFontFamily(css).run();
    }
  };

  const applyFontSize = (nextSize: number) => {
    const clamped = Math.max(14, Math.min(28, nextSize));
    onStyleChange({ fontSize: clamped });
    if (editor && !editor.state.selection.empty) {
      editor.chain().focus().setFontSize(`${clamped}px`).run();
    }
  };

  const applyTextColor = (hex: string) => {
    if (editor && !editor.state.selection.empty) {
      editor.chain().focus().setColor(hex).run();
    } else {
      onStyleChange({ textColor: hex });
      editor?.chain().focus().setColor(hex).run();
    }
    setColorMenuOpen(false);
  };

  const applyAlign = (align: 'left' | 'center' | 'right' | 'justify') => {
    if (align !== 'right') {
      onStyleChange({ align });
    }
    editor?.chain().focus().setTextAlign(align).run();
  };

  const insertCreativeBlock = (kind: 'epigraph' | 'callout' | 'scene' | 'quote' | 'opening') => {
    if (!editor) return;
    const chain = editor.chain().focus();
    if (kind === 'quote') {
      chain.toggleBlockquote().run();
    } else if (kind === 'scene') {
      chain.setHorizontalRule().run();
    } else if (kind === 'epigraph') {
      chain
        .insertContent(
          '<blockquote><p><em>“Write the sentence that opens a door your reader did not know was there.”</em></p><p>— Author’s Note</p></blockquote><p></p>'
        )
        .run();
    } else if (kind === 'callout') {
      chain
        .insertContent(
          '<p><mark data-color="#E8F3FC" style="background-color: #E8F3FC;"><strong>Key Moment:</strong> Capture a turning point, memory, or takeaway here.</mark></p><p></p>'
        )
        .run();
    } else if (kind === 'opening') {
      chain
        .insertContent(
          '<h2>Part I</h2><p>The morning arrived softly across the ridge, carrying the promise of a new chapter.</p>'
        )
        .run();
    }
    setInsertMenuOpen(false);
  };

  const toolbarContent = (
    <div
      ref={toolbarRef}
      className="relative z-20 rounded-[20px] bg-[#F4F6FA] dark:bg-[#17181E] border border-[#E4E7EE] dark:border-white/10 px-2.5 py-2 flex flex-wrap items-center gap-1"
    >
      {/* Undo / Redo */}
      <div className="flex items-center gap-0.5 pr-1.5 mr-0.5 border-r border-[#DCE0E8] dark:border-white/12">
        <button
          type="button"
          onClick={() => editor?.chain().focus().undo().run()}
          disabled={!editor?.can().undo()}
          title="Undo"
          aria-label="Undo"
          className="h-8 w-8 rounded-full flex items-center justify-center text-[#3C4048] dark:text-[#D5D8E0] hover:bg-white dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer transition-colors"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor?.chain().focus().redo().run()}
          disabled={!editor?.can().redo()}
          title="Redo"
          aria-label="Redo"
          className="h-8 w-8 rounded-full flex items-center justify-center text-[#3C4048] dark:text-[#D5D8E0] hover:bg-white dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer transition-colors"
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Block Style Dropdown */}
      <div className="relative pr-1.5 mr-0.5 border-r border-[#DCE0E8] dark:border-white/12">
        <button
          type="button"
          onClick={() => {
            const next = !blockMenuOpen;
            closeAllMenus();
            setBlockMenuOpen(next);
          }}
          className="h-8 px-2.5 rounded-full bg-white dark:bg-[#22242C] border border-[#E4E7EE] dark:border-white/10 text-[12px] font-semibold text-[#141416] dark:text-white inline-flex items-center gap-1 cursor-pointer hover:border-[#C7DFF6] transition-colors"
        >
          <span>{activeBlockLabel}</span>
          <ChevronDown className="h-3 w-3 opacity-60" />
        </button>
        {blockMenuOpen && (
          <div className="animate-dialog-in absolute left-0 top-10 z-40 w-44 rounded-2xl bg-white dark:bg-[#191B22] border border-[#E4E7EE] dark:border-white/14 p-1.5 shadow-xl space-y-0.5">
            {([
              { id: 'paragraph', label: 'Body text', icon: Pilcrow, active: !editor?.isActive('heading') },
              { id: 'h1', label: 'Chapter title', icon: Heading1, active: Boolean(editor?.isActive('heading', { level: 1 })) },
              { id: 'h2', label: 'Section heading', icon: Heading2, active: Boolean(editor?.isActive('heading', { level: 2 })) },
              { id: 'h3', label: 'Subheading', icon: Heading3, active: Boolean(editor?.isActive('heading', { level: 3 })) },
            ] as const).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (!editor) return;
                    const chain = editor.chain().focus();
                    if (item.id === 'paragraph') chain.setParagraph().run();
                    else if (item.id === 'h1') chain.toggleHeading({ level: 1 }).run();
                    else if (item.id === 'h2') chain.toggleHeading({ level: 2 }).run();
                    else chain.toggleHeading({ level: 3 }).run();
                    setBlockMenuOpen(false);
                  }}
                  className={`w-full px-2.5 py-2 rounded-xl text-[12.5px] font-medium flex items-center justify-between cursor-pointer transition-colors ${
                    item.active
                      ? 'bg-[#E8F3FC] dark:bg-[#1B3146] text-[#141416] dark:text-white'
                      : 'text-[#3C4048] dark:text-[#D5D8E0] hover:bg-[#F4F6FA] dark:hover:bg-white/8'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </span>
                  {item.active && <Check className="h-3.5 w-3.5 text-[#285D8E] dark:text-[#8DC3F5]" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Font Family */}
      <div className="flex items-center gap-1 pr-1.5 mr-0.5 border-r border-[#DCE0E8] dark:border-white/12">
        <Type className="h-3.5 w-3.5 text-[#666C78] dark:text-[#9DA2AD] hidden sm:block ml-0.5" />
        <select
          value={styleMeta.fontFamily || 'serif'}
          onChange={(e) => applyFont(e.target.value as NonNullable<BookTypography['fontFamily']>)}
          aria-label="Manuscript font family"
          className="h-8 bg-transparent text-[12px] font-semibold text-[#141416] dark:text-white focus:outline-none cursor-pointer pr-1"
        >
          {STUDIO_FONT_OPTIONS.map((f) => (
            <option key={f.id} value={f.id} className="bg-white dark:bg-[#141416] text-[#141416] dark:text-white">
              {f.shortLabel}
            </option>
          ))}
        </select>
      </div>

      {/* Font Size Stepper */}
      <div className="flex items-center gap-0.5 pr-1.5 mr-0.5 border-r border-[#DCE0E8] dark:border-white/12">
        <button
          type="button"
          onClick={() => applyFontSize(activeFontSize - 1)}
          aria-label="Decrease font size"
          className="h-7 w-7 rounded-full hover:bg-white dark:hover:bg-white/10 flex items-center justify-center text-[#3C4048] dark:text-[#D5D8E0] cursor-pointer"
        >
          <Minus className="h-3 w-3" />
        </button>
        <span className="min-w-[24px] text-center text-[12px] font-semibold font-mono-num text-[#141416] dark:text-white">
          {activeFontSize}
        </span>
        <button
          type="button"
          onClick={() => applyFontSize(activeFontSize + 1)}
          aria-label="Increase font size"
          className="h-7 w-7 rounded-full hover:bg-white dark:hover:bg-white/10 flex items-center justify-center text-[#3C4048] dark:text-[#D5D8E0] cursor-pointer"
        >
          <Plus className="h-3 w-3" />
        </button>
      </div>

      {/* Inline Formatting */}
      <div className="flex items-center gap-0.5 pr-1.5 mr-0.5 border-r border-[#DCE0E8] dark:border-white/12">
        {([
          { id: 'bold', label: 'Bold (Ctrl+B)', icon: Bold, active: Boolean(editor?.isActive('bold')), run: () => editor?.chain().focus().toggleBold().run() },
          { id: 'italic', label: 'Italic (Ctrl+I)', icon: Italic, active: Boolean(editor?.isActive('italic')), run: () => editor?.chain().focus().toggleItalic().run() },
          { id: 'underline', label: 'Underline (Ctrl+U)', icon: UnderlineIcon, active: Boolean(editor?.isActive('underline')), run: () => editor?.chain().focus().toggleUnderline().run() },
          { id: 'strike', label: 'Strikethrough', icon: Strikethrough, active: Boolean(editor?.isActive('strike')), run: () => editor?.chain().focus().toggleStrike().run() },
        ] as const).map((btn) => {
          const Icon = btn.icon;
          return (
            <button
              key={btn.id}
              type="button"
              onClick={btn.run}
              title={btn.label}
              aria-label={btn.label}
              className={`h-8 w-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                btn.active
                  ? 'bg-[#141416] text-white dark:bg-[#C7DFF6] dark:text-[#111317]'
                  : 'text-[#3C4048] dark:text-[#D5D8E0] hover:bg-white dark:hover:bg-white/10'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          );
        })}
      </div>

      {/* Text Color & Highlight Popovers */}
      <div className="flex items-center gap-0.5 pr-1.5 mr-0.5 border-r border-[#DCE0E8] dark:border-white/12">
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !colorMenuOpen;
              closeAllMenus();
              setColorMenuOpen(next);
            }}
            title="Text color"
            aria-label="Text color"
            className="h-8 px-2 rounded-full hover:bg-white dark:hover:bg-white/10 inline-flex items-center gap-1 text-[12px] font-bold text-[#141416] dark:text-white cursor-pointer"
          >
            <span className="leading-none">A</span>
            <span
              className="h-2 w-3.5 rounded-full border border-black/15 dark:border-white/25"
              style={{
                backgroundColor:
                  (editor?.getAttributes('textStyle')?.color as string | undefined) ||
                  styleMeta.textColor ||
                  '#141416',
              }}
            />
          </button>
          {colorMenuOpen && (
            <div className="animate-dialog-in absolute left-0 top-10 z-40 rounded-2xl bg-white dark:bg-[#191B22] border border-[#E4E7EE] dark:border-white/14 p-2.5 shadow-xl space-y-2 min-w-[200px]">
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#666C78] dark:text-[#9DA2AD] px-0.5">
                Ink Color
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {TEXT_COLOR_SWATCHES.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.label}
                    aria-label={c.label}
                    onClick={() => applyTextColor(c.hex)}
                    className={`h-7 w-full rounded-lg border cursor-pointer transition-transform hover:scale-105 ${
                      styleMeta.textColor === c.hex
                        ? 'ring-2 ring-[#285D8E] ring-offset-1 dark:ring-offset-[#191B22]'
                        : 'border-black/15 dark:border-white/20'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  editor?.chain().focus().unsetColor().run();
                  onStyleChange({ textColor: paperMode === 'dark' ? '#F4F5F8' : '#141416' });
                  setColorMenuOpen(false);
                }}
                className="w-full h-7 rounded-lg text-[11.5px] font-medium text-[#4B505C] dark:text-[#C5CAD3] hover:bg-[#F4F6FA] dark:hover:bg-white/8 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Eraser className="h-3 w-3" /> Reset ink
              </button>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !highlightMenuOpen;
              closeAllMenus();
              setHighlightMenuOpen(next);
            }}
            title="Highlight marker"
            aria-label="Highlight marker"
            className={`h-8 w-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
              editor?.isActive('highlight')
                ? 'bg-[#FBF3DC] text-[#7D6218]'
                : 'text-[#3C4048] dark:text-[#D5D8E0] hover:bg-white dark:hover:bg-white/10'
            }`}
          >
            <Highlighter className="h-3.5 w-3.5" />
          </button>
          {highlightMenuOpen && (
            <div className="animate-dialog-in absolute left-0 top-10 z-40 rounded-2xl bg-white dark:bg-[#191B22] border border-[#E4E7EE] dark:border-white/14 p-2.5 shadow-xl space-y-2 min-w-[190px]">
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#666C78] dark:text-[#9DA2AD] px-0.5">
                Highlight Wash
              </div>
              <div className="flex items-center gap-1.5">
                {HIGHLIGHT_SWATCHES.map((sw) => (
                  <button
                    key={sw.hex}
                    type="button"
                    title={sw.label}
                    aria-label={`Highlight ${sw.label}`}
                    onClick={() => {
                      editor?.chain().focus().toggleHighlight({ color: sw.hex }).run();
                      setHighlightMenuOpen(false);
                    }}
                    className="h-7 flex-1 rounded-lg border border-black/10 cursor-pointer hover:scale-105 transition-transform"
                    style={{ backgroundColor: sw.hex }}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  editor?.chain().focus().unsetHighlight().run();
                  setHighlightMenuOpen(false);
                }}
                className="w-full h-7 rounded-lg text-[11.5px] font-medium text-[#4B505C] dark:text-[#C5CAD3] hover:bg-[#F4F6FA] dark:hover:bg-white/8 cursor-pointer"
              >
                Clear highlight
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Alignment */}
      <div className="hidden sm:flex items-center gap-0.5 pr-1.5 mr-0.5 border-r border-[#DCE0E8] dark:border-white/12">
        {([
          { id: 'left', icon: AlignLeft, label: 'Align left' },
          { id: 'center', icon: AlignCenter, label: 'Align center' },
          { id: 'right', icon: AlignRight, label: 'Align right' },
          { id: 'justify', icon: AlignJustify, label: 'Justify' },
        ] as const).map((a) => {
          const Icon = a.icon;
          const hasExplicitAlign =
            Boolean(editor?.isActive({ textAlign: 'left' })) ||
            Boolean(editor?.isActive({ textAlign: 'center' })) ||
            Boolean(editor?.isActive({ textAlign: 'right' })) ||
            Boolean(editor?.isActive({ textAlign: 'justify' }));
          const active = hasExplicitAlign
            ? Boolean(editor?.isActive({ textAlign: a.id }))
            : (styleMeta.align || 'left') === a.id;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => applyAlign(a.id)}
              title={a.label}
              aria-label={a.label}
              className={`h-8 w-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                active
                  ? 'bg-white dark:bg-[#252832] text-[#141416] dark:text-white shadow-2xs'
                  : 'text-[#555B66] dark:text-[#A3A8B3] hover:bg-white/70 dark:hover:bg-white/10'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          );
        })}
      </div>

      {/* Lists + Quote + Scene Break */}
      <div className="flex items-center gap-0.5 pr-1.5 mr-0.5 border-r border-[#DCE0E8] dark:border-white/12">
        <button
          type="button"
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
          title="Bullet list"
          aria-label="Bullet list"
          className={`h-8 w-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
            editor?.isActive('bulletList')
              ? 'bg-[#E8F3FC] text-[#285D8E] dark:bg-[#1B3146] dark:text-[#9ECBFA]'
              : 'text-[#3C4048] dark:text-[#D5D8E0] hover:bg-white dark:hover:bg-white/10'
          }`}
        >
          <List className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          title="Numbered list"
          aria-label="Numbered list"
          className={`h-8 w-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
            editor?.isActive('orderedList')
              ? 'bg-[#E8F3FC] text-[#285D8E] dark:bg-[#1B3146] dark:text-[#9ECBFA]'
              : 'text-[#3C4048] dark:text-[#D5D8E0] hover:bg-white dark:hover:bg-white/10'
          }`}
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
          title="Pull quote"
          aria-label="Pull quote"
          className={`h-8 w-8 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
            editor?.isActive('blockquote')
              ? 'bg-[#E9E3F5] text-[#473672] dark:bg-[#2E2544] dark:text-[#C7B6F2]'
              : 'text-[#3C4048] dark:text-[#D5D8E0] hover:bg-white dark:hover:bg-white/10'
          }`}
        >
          <Quote className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => editor?.chain().focus().setHorizontalRule().run()}
          title="Scene break"
          aria-label="Scene break"
          className="h-8 w-8 rounded-full flex items-center justify-center text-[#3C4048] dark:text-[#D5D8E0] hover:bg-white dark:hover:bg-white/10 cursor-pointer transition-colors"
        >
          <SeparatorHorizontal className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Creative Story Blocks Popover */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            const next = !insertMenuOpen;
            closeAllMenus();
            setInsertMenuOpen(next);
          }}
          className="h-8 px-3 rounded-full bg-[#E8F3FC] hover:bg-[#D7E9F8] dark:bg-[#15283B] dark:hover:bg-[#1D354E] text-[#1D4E7B] dark:text-[#9ECBFA] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Insert</span>
          <ChevronDown className="h-3 w-3 opacity-70" />
        </button>
        {insertMenuOpen && (
          <div className="animate-dialog-in absolute left-0 top-10 z-40 w-56 rounded-2xl bg-white dark:bg-[#191B22] border border-[#E4E7EE] dark:border-white/14 p-1.5 shadow-xl space-y-0.5">
            {([
              { id: 'opening', title: 'Part / Act Heading', desc: 'Bold section opener + paragraph' },
              { id: 'epigraph', title: 'Epigraph Block', desc: 'Framed quote with attribution' },
              { id: 'callout', title: 'Key Moment Wash', desc: 'Sky-highlighted narrative beat' },
              { id: 'quote', title: 'Pull Quote', desc: 'Editorial indented blockquote' },
              { id: 'scene', title: 'Scene Break', desc: 'Centered ornamental divider' },
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => insertCreativeBlock(item.id)}
                className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#F4F6FA] dark:hover:bg-white/8 transition-colors cursor-pointer"
              >
                <div className="text-[12.5px] font-semibold text-[#141416] dark:text-white">{item.title}</div>
                <div className="text-[11px] text-[#666C78] dark:text-[#9DA2AD]">{item.desc}</div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right controls: Paper dots, Focus Mode, Preview */}
      <div className="flex items-center gap-1.5 ml-auto">
        <div className="hidden sm:flex items-center gap-1 pr-1" title="Paper surface">
          {STUDIO_PAPER_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-label={`${m.label} paper`}
              title={m.label}
              onClick={() => onPaperModeChange(m.id)}
              className={`h-5 w-5 rounded-full border cursor-pointer transition-transform ${
                paperMode === m.id ? 'ring-2 ring-[#141416] dark:ring-[#C7DFF6] scale-105' : 'opacity-75 hover:opacity-100'
              }`}
              style={{ backgroundColor: m.bg, borderColor: m.ring }}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => onFocusModeChange(!focusMode)}
          title={focusMode ? 'Exit focus mode (Esc)' : 'Distraction-free focus mode'}
          aria-label={focusMode ? 'Exit focus mode' : 'Enter focus mode'}
          className="h-8 w-8 rounded-full bg-white dark:bg-[#22242C] border border-[#E4E7EE] dark:border-white/10 text-[#3C4048] dark:text-[#D5D8E0] hover:border-[#C7DFF6] flex items-center justify-center cursor-pointer transition-colors"
        >
          {focusMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
        </button>

        <button
          type="button"
          onClick={() => onPreviewModeChange(!previewMode)}
          className={`h-8 px-3 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
            previewMode
              ? 'bg-[#141416] text-white dark:bg-[#C7DFF6] dark:text-[#111317]'
              : 'bg-white dark:bg-[#22242C] border border-[#E4E7EE] dark:border-white/10 text-[#141416] dark:text-white hover:border-[#C7DFF6]'
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          <span>{previewMode ? 'Edit' : 'Preview'}</span>
        </button>
      </div>
    </div>
  );

  const paperSheet = (
    <div
      className={`w-full rounded-[24px] border border-[#E6E9F0] dark:border-white/10 shadow-[0_12px_36px_-18px_rgba(15,20,30,0.16)] flex flex-col justify-between transition-colors ${
        focusMode ? 'max-w-[860px] min-h-[calc(100vh-140px)] mx-auto' : 'max-w-[840px] min-h-[580px] mx-auto'
      }`}
      style={{ backgroundColor: paper.bg, color: activeTextColor }}
    >
      <div className="p-6 sm:p-10 md:p-14 flex-1">
        <div className="flex items-center justify-between gap-3 mb-3 opacity-55">
          <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.14em]">
            Manuscript Draft
          </span>
          {focusMode && (
            <span className="text-[11px] font-sans">Press Esc to exit focus mode</span>
          )}
        </div>

        <input
          type="text"
          value={chapterTitle}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder="Chapter title"
          aria-label="Chapter title"
          className="w-full bg-transparent text-[28px] sm:text-[36px] font-bold tracking-[-0.02em] leading-tight mb-7 pb-4 border-b border-current/10 focus:outline-none focus:border-[#285D8E] placeholder:opacity-30"
          style={{
            fontFamily: activeFontCss,
            color: activeTextColor,
            textAlign: styleMeta.align || 'left',
          }}
        />

        {previewMode ? (
          <div
            className="aqili-prose min-h-[380px]"
            style={{
              fontFamily: activeFontCss,
              fontSize: `${activeFontSize}px`,
              color: activeTextColor,
              textAlign: styleMeta.align || 'left',
            }}
            dangerouslySetInnerHTML={{
              __html:
                sanitizeChapterHtml(content) ||
                '<p style="opacity:0.45;font-style:italic;">Your formatted reader preview appears here as you write…</p>',
            }}
          />
        ) : (
          <div
            style={{
              fontFamily: activeFontCss,
              fontSize: `${activeFontSize}px`,
              color: activeTextColor,
              textAlign: styleMeta.align || 'left',
            }}
          >
            <EditorContent editor={editor} />
          </div>
        )}
      </div>

      {/* Subtle Manuscript Status Footer */}
      <div className="px-6 sm:px-10 md:px-14 py-3.5 border-t border-current/8 flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-sans opacity-70">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 tabular-nums">
          <span className="font-semibold">{chapterWords.toLocaleString()} words</span>
          <span>·</span>
          <span>{characterCount.toLocaleString()} chars</span>
          <span>·</span>
          <span>{readMins > 0 ? `~${readMins} min read` : 'Ready to write'}</span>
        </div>
        <div className="flex items-center gap-1.5 font-medium">
          <span className="h-1.5 w-1.5 rounded-full bg-[#246C3F] dark:bg-[#6AD28B]" />
          <span>Synced in chapter</span>
        </div>
      </div>
    </div>
  );

  if (focusMode) {
    return (
      <div className="fixed inset-0 z-[70] bg-[#EEF2F7] dark:bg-[#09090B] overflow-y-auto p-4 sm:p-6">
        <div className="max-w-[920px] mx-auto space-y-4">
          {toolbarContent}
          {paperSheet}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {toolbarContent}
      {paperSheet}
    </div>
  );
}
