import { BRAND, DEFAULT_ASSET_BASE, FONTS, SOCIAL_PLATFORMS } from './brand';
import { escapeHtml, fillHtml, fillText, type TokenContext, type TokenMode } from './mergeFields';
import { richTextToEmail, richTextToPlain, safeHref } from './richText';
import type {
  Audience, ButtonBlock, CalloutBlock, ChecklistBlock, CourseBlock, EmailBlock, EmailTemplate, EmailTheme,
  FontKey, FooterBlock, MergeValues, SocialBlock,
} from './types';

// Turns a template into the HTML and plain text an email service sends. It is a pure function:
// no browser, no network, no provider. The editor preview and a future Amazon SES sender both call it.

export interface RenderOptions {
  audience: Audience;
  tokens: TokenMode;
  /** One recipient's values, used when tokens is 'merge'. */
  values?: MergeValues;
  /** auto: follow the reader's device (use this for real emails). light and dark force one look for previews. */
  colorScheme?: 'auto' | 'light' | 'dark';
  /** false leaves out the web-font link, to preview what Gmail and Outlook show. */
  webFonts?: boolean;
  /** Mark each block with data-block so the editor can find it. Never set for exports. */
  annotate?: boolean;
  /** Site-relative image paths are joined to this address. */
  assetBase?: string;
  /** Lets the editor swap in images that only exist in this browser. */
  resolveAsset?: (src: string) => string | undefined;
  sesUnsubscribe?: boolean;
  now?: Date;
}

export interface RenderedEmail { html: string; text: string; subject: string; preheader: string; bytes: number }

const DARK = {
  bg: { '#fff8f0': '#15151f', '#ffffff': '#1f1f2e', '#fff1e4': '#33261c', '#effae3': '#1f2b16' } as Record<string, string>,
  text: { '#1a1a2e': '#f7f1ea', '#4a4a5e': '#cfccd8' } as Record<string, string>,
  border: { '#f4e2d0': '#34344a' } as Record<string, string>,
};

function normalizeHex(color: string): string | null {
  const match = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(color.trim());
  if (!match) return null;
  const hex = match[1].length === 3 ? [...match[1]].map((digit) => digit + digit).join('') : match[1];
  return `#${hex.toLowerCase()}`;
}

function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  if (max === min) return [0, 0, lightness];
  const delta = max - min;
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  const hue = max === r ? (g - b) / delta + (g < b ? 6 : 0) : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return [hue / 6, saturation, lightness];
}

function fromHsl(hue: number, saturation: number, lightness: number): string {
  const channel = (offset: number) => {
    const k = (offset + hue * 12) % 12;
    const a = saturation * Math.min(lightness, 1 - lightness);
    return Math.round(255 * (lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/** The dark-mode partner of a colour. Mid-tones such as brand orange stay as they are. */
export function toDark(color: string, role: 'bg' | 'text' | 'border'): string {
  const hex = normalizeHex(color);
  if (!hex) return color;
  const known = DARK[role][hex];
  if (known) return known;
  const [hue, saturation, lightness] = toHsl(hex);
  if (role === 'bg') return lightness < 0.72 ? hex : fromHsl(hue, Math.min(saturation, 0.3), 0.11 + (1 - lightness) * 0.3);
  if (role === 'text') return lightness > 0.45 ? hex : fromHsl(hue, Math.min(saturation, 0.25), 0.94 - lightness * 0.25);
  return lightness < 0.72 ? hex : fromHsl(hue, Math.min(saturation, 0.2), 0.26);
}

/** A darker edge for solid buttons. Brand orange gets the style guide's button-depth colour. */
function depthColor(color: string): string {
  const hex = normalizeHex(color);
  if (!hex) return color;
  if (hex === BRAND.orange.toLowerCase()) return BRAND.orangeDark;
  const [hue, saturation, lightness] = toHsl(hex);
  return fromHsl(hue, saturation, Math.max(0, lightness - 0.1));
}

export const visibleBlocks = (template: EmailTemplate, audience: Audience) =>
  template.blocks.filter((block) => !block.audience || block.audience === audience);

export function subjectFor(template: EmailTemplate, audience: Audience) {
  const parent = audience === 'parent';
  return {
    subject: (parent && template.parentSubject.trim()) || template.subject,
    preheader: (parent && template.parentPreheader.trim()) || template.preheader,
  };
}

const TABLE = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';

class Renderer {
  private readonly darkRules = new Map<string, string>();
  private readonly theme: EmailTheme;
  private readonly context: TokenContext;
  private readonly blocks: EmailBlock[];
  private readonly template: EmailTemplate;
  private readonly options: RenderOptions;

  constructor(template: EmailTemplate, options: RenderOptions) {
    this.template = template;
    this.options = options;
    this.theme = template.theme;
    this.context = { mode: options.tokens, values: options.values, sesUnsubscribe: options.sesUnsubscribe, now: options.now };
    this.blocks = visibleBlocks(template, options.audience);
  }

  // ---- small helpers -------------------------------------------------------------------------

  private text(value: string) { return fillHtml(escapeHtml(value), this.context).replace(/\n/g, '<br>'); }
  private attribute(value: string) { return escapeHtml(fillText(value, this.context)); }
  private link(value: string) { return escapeHtml(safeHref(fillText(value, this.context)) || '#'); }
  private font(key: FontKey) { return FONTS[key].stack; }
  /** The font's weight. Where a one-weight web font loads, font-synthesis stops the app from thickening it. */
  private weight(key: FontKey) { return `font-weight:${FONTS[key].weight};${FONTS[key].oneWeight ? 'font-synthesis:none;' : ''}`; }
  private px(size: number, ratio: number) { return `${Math.round(size * ratio)}px`; }

  private darkClass(color: string, role: 'bg' | 'text' | 'border'): string {
    const hex = normalizeHex(color);
    if (!hex) return '';
    const dark = toDark(hex, role);
    if (dark === hex) return '';
    const name = `em-${role[0]}-${hex.slice(1)}`;
    const property = role === 'bg' ? 'background-color' : role === 'text' ? 'color' : 'border-color';
    this.darkRules.set(name, `${property}:${dark} !important;`);
    return name;
  }

  private classes(...names: (string | false | undefined)[]) {
    const list = names.filter(Boolean).join(' ');
    return list ? ` class="${list}"` : '';
  }

  private asset(src: string): string {
    if (!src) return '';
    const local = this.options.resolveAsset?.(src);
    if (local) return local;
    // A picture that only exists in the editor's browser is left out. It is never sent as a broken link.
    if (src.startsWith('upload:')) return '';
    if (!src.startsWith('/')) return src;
    const base = (this.options.assetBase ?? DEFAULT_ASSET_BASE).replace(/\/+$/, '');
    try { return base + encodeURI(decodeURI(src)); } catch { return base + src; }
  }

  private image(src: string, alt: string, width: number, extra: { style?: string; href?: string; fluid?: boolean } = {}): string {
    const url = this.asset(src);
    if (!url) return '';
    const tag = `<img src="${escapeHtml(url)}" alt="${this.attribute(alt)}" width="${Math.round(width)}"${this.classes(extra.fluid && 'em-fluid')} style="display:block;width:${extra.fluid ? '100%' : `${Math.round(width)}px`};max-width:100%;height:auto;border:0;outline:none;text-decoration:none;${extra.style ?? ''}">`;
    return extra.href?.trim() ? `<a href="${this.link(extra.href)}" target="_blank" style="text-decoration:none;">${tag}</a>` : tag;
  }

  /** A one-cell table that hugs its content, so it can be aligned in every email app. */
  private aligned(align: string, content: string) {
    const margin = align === 'center' ? '0 auto' : align === 'right' ? '0 0 0 auto' : '0';
    return `<table ${TABLE} align="${align}" style="margin:${margin};"><tr><td>${content}</td></tr></table>`;
  }

  private bodyStyle(size = this.theme.baseSize, color = this.theme.text) {
    return `font-family:${this.font(this.theme.bodyFont)};font-size:${size}px;line-height:${this.px(size, 1.6)};color:${color};`;
  }

  private headingStyle(size: number, color = this.theme.heading) {
    return `font-family:${this.font(this.theme.headingFont)};font-size:${size}px;line-height:${this.px(size, 1.3)};font-weight:700;color:${color};`;
  }

  private rich(html: string, linkColor = this.theme.link, gap?: number) {
    return richTextToEmail(html, { linkColor, linkClass: this.darkClass(linkColor, 'text'), gap }, this.context);
  }

  private arrow(color: string) {
    const hex = normalizeHex(color);
    const style = hex === '#ffffff' ? 'white' : hex === BRAND.orange.toLowerCase() ? 'orange' : '';
    if (!style) return '';
    return `<img src="${escapeHtml(this.asset(`/email/arrow-${style}.png`))}" alt="" width="20" height="20" style="display:inline-block;width:20px;height:20px;border:0;vertical-align:middle;margin:-3px 0 0 8px;">`;
  }

  // ---- blocks --------------------------------------------------------------------------------

  private innerWidth(block: EmailBlock) { return Math.max(120, this.theme.width - block.paddingX * 2); }

  private button(block: ButtonBlock) {
    const solid = block.variant === 'solid';
    const textColor = solid ? block.textColor : block.color;
    const cell = solid
      ? `background-color:${block.color};border-bottom:4px solid ${depthColor(block.color)};`
      : `border:2px solid ${block.color};`;
    const vertical = Math.round(block.size * 0.75);
    const horizontal = Math.round(block.size * 1.7);
    const link = `<a href="${this.link(block.href)}" target="_blank" style="display:${block.fullWidth ? 'block' : 'inline-block'};padding:${vertical}px ${horizontal}px;font-family:${this.font(this.theme.bodyFont)};font-size:${block.size}px;line-height:${this.px(block.size, 1.4)};font-weight:800;color:${textColor};text-decoration:none;text-align:center;border-radius:${block.radius}px;">${this.text(block.label)}${block.arrow ? this.arrow(textColor) : ''}</a>`;
    const margin = block.align === 'center' ? '0 auto' : block.align === 'right' ? '0 0 0 auto' : '0';
    return `<table ${TABLE} align="${block.align}"${block.fullWidth ? ' width="100%"' : ''} style="margin:${margin};"><tr><td align="center"${solid ? ` bgcolor="${block.color}"` : ''} style="${cell}border-radius:${block.radius}px;mso-padding-alt:${vertical}px ${horizontal}px;">${link}</td></tr></table>`;
  }

  private checklist(block: ChecklistBlock) {
    const rows = block.items.map((item, index) => {
      const gap = index === block.items.length - 1 ? 0 : 18;
      const marker = block.marker === 'number' ? String(index + 1) : '&#10003;';
      const title = item.title.trim() ? `<p style="margin:0;${this.headingStyle(this.theme.baseSize)}"${this.classes(this.darkClass(this.theme.heading, 'text'))}>${this.text(item.title)}</p>` : '';
      const text = item.text.trim() ? `<p style="margin:${title ? 2 : 0}px 0 0 0;${this.bodyStyle(this.theme.baseSize - 1)}"${this.classes(this.darkClass(this.theme.text, 'text'))}>${this.text(item.text)}</p>` : '';
      return `<tr><td width="50" valign="top" style="width:50px;padding:0 0 ${gap}px 0;"><table ${TABLE}><tr><td width="34" height="34" align="center" valign="middle" bgcolor="${block.accent}" style="width:34px;height:34px;background-color:${block.accent};border-radius:17px;font-family:${this.font(this.theme.headingFont)};font-size:15px;line-height:34px;font-weight:700;color:#FFFFFF;">${marker}</td></tr></table></td><td valign="top" style="padding:4px 0 ${gap}px 0;">${title}${text}</td></tr>`;
    });
    return `<table ${TABLE} width="100%">${rows.join('')}</table>`;
  }

  private callout(block: CalloutBlock) {
    const label = block.label.trim() ? `<p style="margin:0 0 4px 0;font-family:${this.font(this.theme.headingFont)};font-size:13px;line-height:18px;font-weight:700;color:${block.accent};">${this.text(block.label)}</p>` : '';
    const title = block.title.trim() ? `<p style="margin:0 0 6px 0;${this.headingStyle(19)}"${this.classes(this.darkClass(this.theme.heading, 'text'))}>${this.text(block.title)}</p>` : '';
    const body = block.html.trim() ? `<div style="${this.bodyStyle(this.theme.baseSize - 1)}"${this.classes(this.darkClass(this.theme.text, 'text'))}>${this.rich(block.html, this.theme.link, 10)}</div>` : '';
    const content = `${label}${title}${body}`;
    const picture = block.imageSrc ? this.image(block.imageSrc, block.imageAlt, 64) : '';
    const inner = picture
      ? `<table ${TABLE} width="100%"><tr><td width="80" valign="middle" style="width:80px;">${picture}</td><td valign="middle">${content}</td></tr></table>`
      : content;
    return `<table ${TABLE} width="100%"><tr><td bgcolor="${block.fill}"${this.classes(this.darkClass(block.fill, 'bg'))} style="background-color:${block.fill};border-left:6px solid ${block.accent};border-radius:18px;padding:22px 24px;">${inner}</td></tr></table>`;
  }

  private course(block: CourseBlock) {
    const { theme } = this;
    const width = this.innerWidth(block) - 2;
    const picture = block.imageSrc ? `<tr><td style="font-size:0;line-height:0;">${this.image(block.imageSrc, block.imageAlt, width, { fluid: true, style: 'border-radius:21px 21px 0 0;', href: block.href })}</td></tr>` : '';
    const meta = block.meta.trim() ? `<p style="margin:0 0 10px 0;"><span${this.classes(this.darkClass(BRAND.orangeTint, 'bg'))} style="display:inline-block;background-color:${BRAND.orangeTint};border-radius:999px;padding:3px 12px;font-family:${this.font(theme.bodyFont)};font-size:13px;line-height:20px;font-weight:800;color:${theme.accent};">${this.text(block.meta)}</span></p>` : '';
    const title = `<p style="margin:0 0 6px 0;${this.headingStyle(block.layout === 'side' ? 18 : 20)}"${this.classes(this.darkClass(theme.heading, 'text'))}>${this.text(block.title)}</p>`;
    const description = block.description.trim() ? `<p style="margin:0;${this.bodyStyle(theme.baseSize - 1)}"${this.classes(this.darkClass(theme.text, 'text'))}>${this.text(block.description)}</p>` : '';
    const action = block.buttonLabel.trim() && block.href.trim()
      ? `<p style="margin:14px 0 0 0;font-family:${this.font(theme.bodyFont)};font-size:${theme.baseSize}px;line-height:${this.px(theme.baseSize, 1.4)};font-weight:800;"><a href="${this.link(block.href)}" target="_blank" style="color:${theme.accent};text-decoration:none;">${this.text(block.buttonLabel)}${this.arrow(theme.accent)}</a></p>` : '';
    const side = block.layout === 'side' && block.imageSrc
      ? `<tr><td class="em-thumb" width="150" valign="top" style="width:150px;padding:16px 0 16px 16px;font-size:0;line-height:0;">${this.image(block.imageSrc, block.imageAlt, 150, { fluid: true, style: 'border-radius:14px;', href: block.href })}</td><td valign="top" style="padding:14px 20px 16px 16px;">${meta}${title}${description}${action}</td></tr>`
      : `${picture}<tr><td style="padding:20px 22px 22px 22px;">${meta}${title}${description}${action}</td></tr>`;
    return `<table ${TABLE} width="100%"><tr><td bgcolor="${theme.cardBackground}"${this.classes(this.darkClass(theme.cardBackground, 'bg'), this.darkClass(theme.cardBorder, 'border'))} style="background-color:${theme.cardBackground};border:1px solid ${theme.cardBorder};border-radius:22px;"><table ${TABLE} width="100%">${side}</table></td></tr></table>`;
  }

  private social(block: SocialBlock) {
    const links = block.links.filter((link) => safeHref(fillText(link.url, this.context)));
    if (!links.length) return '';
    const cells = links.map((link, index) => `<td style="padding:0 ${index === links.length - 1 ? 0 : 10}px 0 0;"><a href="${this.link(link.url)}" target="_blank" style="text-decoration:none;"><img src="${escapeHtml(this.asset(`/email/social/${link.platform}-${block.iconStyle}.png`))}" alt="${SOCIAL_PLATFORMS[link.platform].label}" width="${block.size}" height="${block.size}" style="display:block;width:${block.size}px;height:${block.size}px;border:0;"></a></td>`);
    const margin = block.align === 'center' ? '0 auto' : block.align === 'right' ? '0 0 0 auto' : '0';
    return `<table ${TABLE} align="${block.align}" style="margin:${margin};"><tr>${cells.join('')}</tr></table>`;
  }

  private footer(block: FooterBlock) {
    const { theme } = this;
    const panel = block.variant === 'orange' ? theme.accent : block.variant === 'charcoal' ? BRAND.charcoal : '';
    const color = panel ? '#FFFFFF' : theme.text;
    const linkColor = panel ? '#FFFFFF' : theme.link;
    const dark = panel ? '' : this.darkClass(color, 'text');
    const small = `font-family:${this.font(theme.bodyFont)};font-size:14px;line-height:22px;color:${color};`;
    const parts: string[] = [];
    if (block.showLogo) {
      const wordmark = `<td style="padding:0 0 0 10px;font-family:${this.font(theme.displayFont)};font-size:24px;line-height:30px;${this.weight(theme.displayFont)}color:${panel ? '#FFFFFF' : theme.accent};">Ignite</td>`;
      parts.push(`<table ${TABLE} align="center" style="margin:0 auto;"><tr><td>${this.image('/email/logo-mark.png', '', 38)}</td>${wordmark}</tr></table>`);
    }
    // The tagline is always bold Poppins, whatever fonts the email's theme uses.
    if (block.tagline.trim()) parts.push(`<p${this.classes(dark)} style="margin:${parts.length ? 12 : 0}px 0 0 0;font-family:${this.font('poppins')};font-size:15px;line-height:22px;font-weight:${FONTS.poppins.weight};color:${color};">${this.text(block.tagline)}</p>`);
    if (block.html.trim()) parts.push(`<div${this.classes(dark)} style="margin:${parts.length ? 12 : 0}px 0 0 0;${small}font-weight:400;">${richTextToEmail(block.html, { linkColor, linkClass: panel ? '' : this.darkClass(linkColor, 'text'), gap: 8 }, this.context)}</div>`);
    // Gmail and Apple Mail turn a postal address into a blue map link. The address sits in a link of its own that goes
    // nowhere, which they leave alone, and the .em-address rule in styles() covers a link they add all the same.
    if (block.address.trim()) parts.push(`<p${this.classes('em-address', dark)} style="margin:8px 0 0 0;${small}font-weight:${panel ? 700 : 400};"><a style="color:inherit;text-decoration:none;">${this.text(block.address)}</a></p>`);
    const links: string[] = [];
    const linkStyle = `color:${linkColor};font-weight:800;text-decoration:underline;`;
    if (block.showUnsubscribe) links.push(`<a href="${this.link('{{unsubscribe_link}}')}" target="_blank" style="${linkStyle}">${this.text(block.unsubscribeLabel || 'Unsubscribe')}</a>`);
    if (block.contactEmail.trim()) links.push(`<a href="${this.link(`mailto:${block.contactEmail.trim()}`)}" style="${linkStyle}">${this.text(block.contactEmail.trim())}</a>`);
    // Unsubscribe and a long address do not fit side by side on a phone, so there they stack and the divider is hidden.
    if (links.length) parts.push(`<p${this.classes('em-links', dark)} style="margin:14px 0 0 0;${small}">${links.join(' <span class="em-sep" style="padding:0 6px;">|</span> ')}</p>`);
    if (block.copyright.trim()) parts.push(`<p${this.classes(dark)} style="margin:10px 0 0 0;${small}font-size:13px;line-height:20px;font-weight:${panel ? 700 : 400};">${this.text(block.copyright)}</p>`);
    const padding = panel ? 'padding:30px 28px;' : 'padding:0;';
    return `<table ${TABLE} width="100%"><tr><td align="center"${panel ? ` bgcolor="${panel}" class="em-px"` : ''} style="${panel ? `background-color:${panel};border-radius:${theme.radius}px;` : ''}${padding}text-align:center;">${parts.join('')}</td></tr></table>`;
  }

  private blockBody(block: EmailBlock, position: { first: boolean; last: boolean }): string {
    const { theme } = this;
    switch (block.type) {
      case 'logo':
        return this.aligned(block.align, this.image(block.src, block.alt, block.width, { href: block.href }));
      case 'banner': {
        const width = block.fullBleed ? theme.width : this.innerWidth(block);
        // A full-width banner at the top or bottom of the card follows the card's rounded corners.
        const inner = Math.max(0, theme.radius - 1);
        const radius = block.fullBleed && block.surface === 'card'
          ? `border-radius:${position.first ? inner : 0}px ${position.first ? inner : 0}px ${position.last ? inner : 0}px ${position.last ? inner : 0}px;`
          : `border-radius:${block.radius}px;`;
        return this.image(block.src, block.alt, width, { fluid: true, style: radius, href: block.href });
      }
      case 'heading': {
        const key = block.font === 'display' ? theme.displayFont : block.font === 'heading' ? theme.headingFont : theme.bodyFont;
        const tag = `h${block.level}`;
        return `<${tag}${this.classes(block.size >= 30 && 'em-display', this.darkClass(block.color, 'text'))} style="margin:0;font-family:${this.font(key)};font-size:${block.size}px;line-height:${this.px(block.size, 1.25)};${this.weight(key)}color:${block.color};text-align:${block.align};">${this.text(block.text)}</${tag}>`;
      }
      case 'text':
        return `<div${this.classes(this.darkClass(block.color, 'text'))} style="${this.bodyStyle(block.size, block.color)}text-align:${block.align};">${this.rich(block.html)}</div>`;
      case 'button':
        return this.button(block);
      case 'image': {
        const width = Math.min(block.width, this.innerWidth(block));
        const picture = this.aligned(block.align, this.image(block.src, block.alt, width, { style: `border-radius:${block.radius}px;`, href: block.href }));
        const caption = block.caption.trim() ? `<p${this.classes(this.darkClass(theme.text, 'text'))} style="margin:10px 0 0 0;${this.bodyStyle(14)}text-align:${block.align};">${this.text(block.caption)}</p>` : '';
        return picture + caption;
      }
      case 'checklist':
        return this.checklist(block);
      case 'callout':
        return this.callout(block);
      case 'course':
        return this.course(block);
      case 'divider':
        return `<table ${TABLE} width="${block.widthPercent}%" align="center" style="margin:0 auto;"><tr><td${this.classes(this.darkClass(block.color, 'border'))} style="border-top:${block.thickness}px ${block.line} ${block.color};font-size:0;line-height:0;">&nbsp;</td></tr></table>`;
      case 'spacer':
        return `<div style="height:${block.height}px;line-height:${block.height}px;font-size:1px;">&nbsp;</div>`;
      case 'social':
        return this.social(block);
      case 'footer':
        return this.footer(block);
    }
  }

  private row(block: EmailBlock, position: { first: boolean; last: boolean }): string {
    const body = this.blockBody(block, position);
    if (!body && !this.options.annotate) return '';
    const bleed = block.type === 'banner' && block.fullBleed;
    const sides = bleed ? 0 : block.paddingX;
    const top = bleed && position.first ? 0 : block.paddingTop;
    const bottom = bleed && position.last ? 0 : block.paddingBottom;
    const background = normalizeHex(block.background);
    const marker = this.options.annotate ? ` data-block="${escapeHtml(block.id)}" data-type="${block.type}"` : '';
    // A coloured block at the top or bottom of the card follows the card's rounded corners.
    const inner = Math.max(0, this.theme.radius - 1);
    const corners = background && block.surface === 'card' && (position.first || position.last)
      ? `border-radius:${position.first ? `${inner}px ${inner}px` : '0 0'} ${position.last ? `${inner}px ${inner}px` : '0 0'};` : '';
    return `<tr><td${marker}${background ? ` bgcolor="${background}"` : ''}${this.classes(sides > 22 && 'em-px', background ? this.darkClass(background, 'bg') : '')} style="padding:${top}px ${sides}px ${bottom}px ${sides}px;${background ? `background-color:${background};` : ''}${corners}${bleed ? 'font-size:0;line-height:0;' : ''}">${body || '&nbsp;'}</td></tr>`;
  }

  // ---- document ------------------------------------------------------------------------------

  private groups() {
    const groups: { card: boolean; blocks: EmailBlock[] }[] = [];
    for (const block of this.blocks) {
      const card = block.surface === 'card';
      const last = groups.at(-1);
      if (last && last.card === card) last.blocks.push(block);
      else groups.push({ card, blocks: [block] });
    }
    return groups;
  }

  private body(): string {
    const { theme } = this;
    return this.groups().map((group) => {
      const rows = group.blocks.map((block, index) => this.row(block, { first: index === 0, last: index === group.blocks.length - 1 })).join('');
      if (!group.card) return `<tr><td><table ${TABLE} width="100%">${rows}</table></td></tr>`;
      return `<tr><td bgcolor="${theme.cardBackground}"${this.classes('em-card', this.darkClass(theme.cardBackground, 'bg'), this.darkClass(theme.cardBorder, 'border'))} style="background-color:${theme.cardBackground};border:1px solid ${theme.cardBorder};border-radius:${theme.radius}px;"><table ${TABLE} width="100%">${rows}</table></td></tr>`;
    }).join('');
  }

  private fontLink(): string {
    if (this.options.webFonts === false) return '';
    const { theme } = this;
    const used = new Set<FontKey>([theme.bodyFont, theme.headingFont]);
    if (this.blocks.some((block) => (block.type === 'heading' && block.font === 'display') || (block.type === 'footer' && block.showLogo))) used.add(theme.displayFont);
    if (this.blocks.some((block) => block.type === 'footer' && block.tagline.trim())) used.add('poppins');
    const families = [...used].map((key) => FONTS[key].google).filter(Boolean);
    if (!families.length) return '';
    return `<!--[if !mso]><!--><link href="https://fonts.googleapis.com/css2?${families.map((family) => `family=${family}`).join('&amp;')}&amp;display=swap" rel="stylesheet"><!--<![endif]-->`;
  }

  private styles(): string {
    const scheme = this.options.colorScheme ?? 'auto';
    const rules = [...this.darkRules].map(([name, rule]) => `.${name}{${rule}}`).join('');
    // Real emails let the reader's device choose. Previews force one look so both can be checked.
    const dark = !rules || scheme === 'light' ? '' : scheme === 'dark' ? rules
      : `@media (prefers-color-scheme:dark){${rules}}${[...this.darkRules].map(([name, rule]) => `[data-ogsc] .${name},[data-ogsb] .${name}{${rule}}`).join('')}`;
    return [
      scheme === 'auto' ? ':root{color-scheme:light dark;supported-color-schemes:light dark;}' : '',
      'body{margin:0;padding:0;width:100% !important;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;}',
      'table{border-collapse:separate;border-spacing:0;mso-table-lspace:0pt;mso-table-rspace:0pt;}',
      'img{-ms-interpolation-mode:bicubic;}',
      // A word or address longer than the screen breaks instead of pushing the email sideways.
      'h1,h2,h3,p,li,td{word-break:break-word;overflow-wrap:anywhere;}',
      'a[x-apple-data-detectors]{color:inherit !important;text-decoration:none !important;}',
      '.em-address a{color:inherit !important;text-decoration:none !important;}',
      `@media only screen and (max-width:${this.theme.width + 20}px){.em-wrap{padding:14px 10px !important;}.em-px{padding-left:22px !important;padding-right:22px !important;}.em-display{font-size:28px !important;line-height:35px !important;}.em-fluid{width:100% !important;height:auto !important;}.em-thumb{width:104px !important;padding:14px 0 14px 14px !important;}.em-links a{display:block !important;padding:3px 0 !important;}.em-sep{display:none !important;}}`,
      // Small phones: display titles and side padding step down once more so long words still fit on a line.
      '@media only screen and (max-width:400px){.em-px{padding-left:18px !important;padding-right:18px !important;}.em-display{font-size:24px !important;line-height:31px !important;}}',
      dark,
    ].join('');
  }

  html(): string {
    const { theme, options } = this;
    const { subject, preheader } = subjectFor(this.template, options.audience);
    const scheme = options.colorScheme ?? 'auto';
    const body = this.body();
    const pageDark = this.darkClass(theme.pageBackground, 'bg');
    // Filler after the preheader keeps the first lines of the email out of the inbox preview.
    const hidden = preheader.trim()
      ? `<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${this.text(preheader)}${'&#847;&zwnj;&nbsp;'.repeat(60)}</div>`
      : '';
    return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no, url=no">
<meta name="color-scheme" content="${scheme === 'auto' ? 'light dark' : scheme}">
<meta name="supported-color-schemes" content="${scheme === 'auto' ? 'light dark' : scheme}">
<title>${this.attribute(subject)}</title>
<!--[if mso]><xml><o:OfficeDocumentSettings><o:AllowPNG/><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><style>table,td,p,a,li,h1,h2,h3,span,div{font-family:Arial,Helvetica,sans-serif !important;}</style><![endif]-->
${this.fontLink()}
<style id="em-styles">${this.styles()}</style>
</head>
<body${this.classes(pageDark)} style="margin:0;padding:0;background-color:${theme.pageBackground};">
${hidden}
<table ${TABLE} width="100%" bgcolor="${theme.pageBackground}"${this.classes(pageDark)} style="background-color:${theme.pageBackground};">
<tr><td align="center" class="em-wrap" style="padding:32px 16px;">
<!--[if mso]><table ${TABLE} align="center" width="${theme.width}"><tr><td><![endif]-->
<table ${TABLE} width="100%" style="width:100%;max-width:${theme.width}px;margin:0 auto;">
${body}
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;
  }

  // ---- plain text ----------------------------------------------------------------------------

  private plain(value: string) { return fillText(value, this.context).trim(); }

  private blockText(block: EmailBlock): string {
    switch (block.type) {
      case 'heading': {
        const text = this.plain(block.text);
        return block.level === 1 ? `${text}\n${'='.repeat(Math.min(60, Math.max(3, text.length)))}` : text;
      }
      case 'text':
        return richTextToPlain(block.html, this.context);
      case 'button':
        return `${this.plain(block.label)}: ${this.plain(block.href)}`;
      case 'image':
        return this.plain(block.caption);
      case 'checklist':
        return block.items.map((item, index) => [`${block.marker === 'number' ? `${index + 1}.` : '-'} ${this.plain(item.title)}`, item.text.trim() ? `   ${this.plain(item.text)}` : ''].filter(Boolean).join('\n')).join('\n');
      case 'callout':
        return [this.plain(block.label), this.plain(block.title), richTextToPlain(block.html, this.context)].filter(Boolean).join('\n');
      case 'course':
        return [this.plain(block.title), this.plain(block.meta), this.plain(block.description), block.href.trim() ? `${this.plain(block.buttonLabel) || 'View course'}: ${this.plain(block.href)}` : ''].filter(Boolean).join('\n');
      case 'divider':
        return '-'.repeat(40);
      case 'social':
        return block.links.filter((link) => link.url.trim()).map((link) => `${SOCIAL_PLATFORMS[link.platform].label}: ${this.plain(link.url).replace(/^mailto:/i, '')}`).join('\n');
      case 'footer':
        return [
          block.showLogo || block.tagline.trim() ? ['Ignite', this.plain(block.tagline)].filter(Boolean).join('\n') : '',
          richTextToPlain(block.html, this.context),
          this.plain(block.address),
          block.showUnsubscribe ? `${this.plain(block.unsubscribeLabel) || 'Unsubscribe'}: ${this.plain('{{unsubscribe_link}}')}` : '',
          block.contactEmail.trim() ? `Contact: ${block.contactEmail.trim()}` : '',
          this.plain(block.copyright),
        ].filter(Boolean).join('\n');
      default:
        return '';
    }
  }

  textPart(): string {
    return this.blocks.map((block) => this.blockText(block)).filter(Boolean).join('\n\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  subjectLine() {
    const { subject, preheader } = subjectFor(this.template, this.options.audience);
    const context: TokenContext = { ...this.context, mode: this.context.mode === 'chips' ? 'raw' : this.context.mode };
    return { subject: fillText(subject, context), preheader: fillText(preheader, context) };
  }
}

export function renderEmail(template: EmailTemplate, options: RenderOptions): RenderedEmail {
  const renderer = new Renderer(template, options);
  // The body is built first so its dark-mode classes are known when the head is written.
  const html = renderer.html();
  return { html, text: renderer.textPart(), ...renderer.subjectLine(), bytes: new TextEncoder().encode(html).length };
}
