import DOMPurify from 'dompurify';

const HTML_TAG_REGEX =
  /<\/?(p|h[1-6]|div|blockquote|ul|ol|li|strong|b|em|i|u|s|del|hr|mark|span|br|sub|sup)\b/i;

const ALLOWED_TAGS = [
  'p',
  'br',
  'h1',
  'h2',
  'h3',
  'h4',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'del',
  'blockquote',
  'ul',
  'ol',
  'li',
  'hr',
  'mark',
  'span',
  'sub',
  'sup',
];

const ALLOWED_ATTR = ['style', 'class', 'data-color'];

export function isRichHtml(raw: string): boolean {
  if (!raw) return false;
  return HTML_TAG_REGEX.test(raw);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function plainTextToHtml(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (isRichHtml(trimmed)) return trimmed;
  return trimmed
    .split(/\n{2,}/)
    .map((para) => {
      const lines = para
        .split('\n')
        .map((line) => escapeHtml(line))
        .join('<br />');
      return `<p>${lines}</p>`;
    })
    .join('');
}

export function stripHtmlToText(raw: string): string {
  if (!raw) return '';
  if (!isRichHtml(raw)) return raw.trim();
  return raw
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|h[1-6]|blockquote|li)>/gi, ' ')
    .replace(/<hr\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function countWords(raw: string): number {
  const plain = stripHtmlToText(raw);
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}

export function estimateReadMinutes(wordCount: number): number {
  if (wordCount <= 0) return 0;
  return Math.max(1, Math.round(wordCount / 220));
}

export function sanitizeChapterHtml(raw: string): string {
  if (!raw || !raw.trim()) return '';
  const html = isRichHtml(raw) ? raw : plainTextToHtml(raw);
  if (typeof window === 'undefined') {
    return html;
  }
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
  });
}
