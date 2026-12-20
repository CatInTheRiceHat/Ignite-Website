import { escapeHtml, fillHtml, fillText, type TokenContext } from './mergeFields';

// Rich text is stored as a small, safe subset of HTML: paragraphs, line breaks, bold, italic,
// underline, links and lists. Everything else is removed, here and again when an email is rendered.
const PARTS = /<!--[\s\S]*?-->|<\/?[A-Za-z][^>]*>|[^<]+|</g;
const KEPT = new Set(['p', 'br', 'strong', 'em', 'u', 'a', 'ul', 'ol', 'li']);
const RENAMED: Record<string, string> = { b: 'strong', i: 'em', div: 'p', h1: 'p', h2: 'p', h3: 'p', h4: 'p', h5: 'p', h6: 'p', blockquote: 'p' };
const REMOVED_WITH_CONTENTS = new Set(['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'head', 'title', 'template', 'noscript', 'textarea', 'select']);
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export const decodeEntities = (text: string) => text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (whole, entity: string) => {
  if (entity[0] !== '#') return ENTITIES[entity.toLowerCase()] ?? whole;
  const code = /^#x/i.test(entity) ? Number.parseInt(entity.slice(2), 16) : Number.parseInt(entity.slice(1), 10);
  return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
});

/** Links may point to the web, an email address, a phone number, or a merge field such as {{dashboard_link}}. */
export function safeHref(value: string): string {
  // Browsers ignore control characters inside a link's scheme, so they are removed before it is checked.
  // eslint-disable-next-line no-control-regex
  const href = value.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (!href) return '';
  if (/^(https?:\/\/|mailto:|tel:|#)/i.test(href) || /^\{\{\s*\w+[^{}]*\}\}/.test(href)) return href;
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return '';
  if (/^[^\s@/]+@[^\s@/]+\.[a-z]{2,}$/i.test(href)) return `mailto:${href}`;
  return /^[\w-]+(\.[\w-]+)+([/?#].*)?$/.test(href) ? `https://${href}` : '';
}

function hrefOf(tag: string): string {
  const match = /\shref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag);
  return match ? safeHref(decodeEntities(match[1] ?? match[2] ?? match[3] ?? '')) : '';
}

export function sanitizeRichText(input: string): string {
  let output = '';
  let skipping: string | null = null;
  for (const [part] of input.matchAll(PARTS)) {
    if (part.startsWith('<!--')) continue;
    const tag = /^<(\/)?([A-Za-z][\w-]*)/.exec(part);
    if (!tag) {
      if (!skipping) output += part === '<' ? '&lt;' : part;
      continue;
    }
    const closing = Boolean(tag[1]);
    let name = tag[2].toLowerCase();
    if (skipping) {
      if (closing && name === skipping) skipping = null;
      continue;
    }
    if (REMOVED_WITH_CONTENTS.has(name)) {
      if (!closing && !part.endsWith('/>')) skipping = name;
      continue;
    }
    name = RENAMED[name] ?? name;
    if (!KEPT.has(name)) continue;
    if (name === 'br') output += '<br>';
    else if (closing) output += `</${name}>`;
    else if (name === 'a') {
      const href = hrefOf(part);
      output += href ? `<a href="${escapeHtml(href)}">` : '<a>';
    } else output += `<${name}>`;
  }
  return output.replace(/<p>\s*<\/p>/g, '').trim();
}

/** Wrap plain lines as paragraphs. Each line may already contain the allowed inline tags. */
export const paragraphs = (...lines: string[]) => lines.map((line) => `<p>${line}</p>`).join('');

export interface RichTextStyle { linkColor: string; linkClass?: string; gap?: number }

/** Email-ready HTML: every tag carries its own inline styles, and merge fields are filled in. */
export function richTextToEmail(html: string, style: RichTextStyle, context: TokenContext): string {
  const gap = `margin:0 0 ${style.gap ?? 14}px 0;`;
  let output = '';
  for (const [part] of sanitizeRichText(html).matchAll(PARTS)) {
    const tag = /^<(\/)?([a-z]+)/.exec(part);
    if (!tag) output += fillHtml(part, context);
    else if (tag[1]) output += part;
    else if (tag[2] === 'p') output += `<p style="${gap}">`;
    else if (tag[2] === 'ul' || tag[2] === 'ol') output += `<${tag[2]} style="${gap}padding:0 0 0 24px;">`;
    else if (tag[2] === 'li') output += '<li style="margin:0 0 6px 0;padding:0;">';
    else if (tag[2] === 'a') {
      const href = safeHref(fillText(hrefOf(part), context));
      const className = style.linkClass ? ` class="${style.linkClass}"` : '';
      output += `<a href="${escapeHtml(href || '#')}" target="_blank"${className} style="color:${style.linkColor};font-weight:700;text-decoration:underline;">`;
    } else output += part;
  }
  // The last paragraph or list sits flush with the block's own bottom padding.
  const last = output.lastIndexOf(gap);
  return last < 0 ? output : `${output.slice(0, last)}margin:0;${output.slice(last + gap.length)}`;
}

/** The same content as readable plain text, for the text part of an email. */
export function richTextToPlain(html: string, context: TokenContext): string {
  let output = '';
  const lists: { ordered: boolean; count: number }[] = [];
  let link: { href: string; start: number } | null = null;
  for (const [part] of sanitizeRichText(html).matchAll(PARTS)) {
    const tag = /^<(\/)?([a-z]+)/.exec(part);
    if (!tag) {
      output += decodeEntities(part).replace(/\s+/g, ' ');
      continue;
    }
    const [, closing, name] = tag;
    if (name === 'br') output += '\n';
    else if (name === 'p' && closing) output += '\n\n';
    else if (name === 'ul' || name === 'ol') {
      if (closing) { lists.pop(); output += '\n'; } else lists.push({ ordered: name === 'ol', count: 0 });
    } else if (name === 'li') {
      const list = lists.at(-1);
      if (closing) output += '\n';
      else output += list?.ordered ? `${++list.count}. ` : '- ';
    } else if (name === 'a') {
      if (!closing) link = { href: hrefOf(part), start: output.length };
      else if (link) {
        const label = output.slice(link.start).trim();
        const address = link.href.replace(/^mailto:/i, '');
        if (link.href && address !== label && link.href !== label) output += ` (${address})`;
        link = null;
      }
    }
  }
  return fillText(output, context).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
