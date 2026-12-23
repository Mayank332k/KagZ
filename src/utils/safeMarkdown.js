import { Marked } from 'marked';

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// Only allow safe link/image protocols. Blocks javascript:, data:, vbscript:, etc.
const safeUrl = (value) => {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  if (/^(https?:|mailto:)/i.test(raw)) return raw;
  if (/^(\/(?!\/)|#)/.test(raw)) return raw;
  return null;
};

// Marked passes raw HTML through by default (XSS). This instance escapes raw HTML
// and drops unsafe URLs in links/images.
const safeMarked = new Marked({
  renderer: {
    html(token) {
      return escapeHtml(token.text);
    },
    link(token) {
      const href = safeUrl(token.href);
      const content = this.parser.parseInline(token.tokens);
      if (!href) return content;
      const title = token.title ? ` title="${escapeHtml(token.title)}"` : '';
      return `<a href="${escapeHtml(href)}"${title}>${content}</a>`;
    },
    image(token) {
      const src = safeUrl(token.href);
      const alt = escapeHtml(token.text);
      if (!src) return alt;
      const title = token.title ? ` title="${escapeHtml(token.title)}"` : '';
      return `<img src="${escapeHtml(src)}" alt="${alt}"${title}>`;
    },
  },
});

export const parseInlineSafe = (text) => {
  try {
    return safeMarked.parseInline(String(text ?? ''));
  } catch {
    return escapeHtml(text);
  }
};

export const parseMarkdownSafe = (text) => {
  try {
    return safeMarked.parse(String(text ?? ''));
  } catch {
    return escapeHtml(text);
  }
};
