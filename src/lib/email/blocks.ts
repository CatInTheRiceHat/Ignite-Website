import { BRAND, DEFAULT_SENDER, DEFAULT_THEME, ORGANIZATION } from './brand';
import { decodeEntities, paragraphs, sanitizeRichText } from './richText';
import type { BlockType, CalloutBlock, EmailBlock, EmailTemplate, HeadingBlock, TemplateCategory } from './types';

export const newId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`).replace(/-/g, '').slice(0, 12);

export const BLOCK_INFO: Record<BlockType, { label: string; hint: string }> = {
  logo: { label: 'Ignite logo', hint: 'The Ignite logo, usually at the very top.' },
  banner: { label: 'Banner artwork', hint: 'A painted scene across the full width.' },
  heading: { label: 'Heading', hint: 'A display title, heading or subheading.' },
  text: { label: 'Text', hint: 'Paragraphs with bold, links and lists.' },
  button: { label: 'Button', hint: 'One clear action to take.' },
  image: { label: 'Image or GIF', hint: 'Sol, a photo or an animated GIF.' },
  checklist: { label: 'Checklist', hint: 'Numbered steps or a ticked list.' },
  callout: { label: 'Announcement box', hint: 'News or details that need to stand out.' },
  course: { label: 'Course card', hint: 'A course from the Ignite catalog.' },
  divider: { label: 'Divider', hint: 'A line between sections.' },
  spacer: { label: 'Spacing', hint: 'Adjustable empty space.' },
  social: { label: 'Social links', hint: 'Round icons linking to Ignite’s pages.' },
  footer: { label: 'Footer', hint: 'Why they got this email, and how to unsubscribe.' },
};

const base = { surface: 'card' as const, paddingTop: 10, paddingBottom: 10, paddingX: 40, background: '' };

export const HEADING_PRESETS: Record<'display' | 'heading' | 'subheading', Pick<HeadingBlock, 'level' | 'font' | 'size' | 'color'>> = {
  display: { level: 1, font: 'display', size: 32, color: BRAND.orange },
  heading: { level: 2, font: 'heading', size: 23, color: BRAND.charcoal },
  subheading: { level: 3, font: 'heading', size: 18, color: BRAND.textLight },
};

export const CALLOUT_TONES: Record<CalloutBlock['tone'], { label: string; fill: string; accent: string }> = {
  announcement: { label: 'Announcement', fill: BRAND.orangeTint, accent: BRAND.orange },
  highlight: { label: 'Highlight', fill: BRAND.cream, accent: BRAND.charcoal },
  success: { label: 'Good news', fill: BRAND.greenTint, accent: BRAND.green },
};

/** A new block with Ignite's default look. */
export function createBlock(type: BlockType): EmailBlock {
  const id = newId();
  switch (type) {
    case 'logo':
      return { ...base, id, type, surface: 'page', paddingTop: 4, paddingBottom: 22, paddingX: 16, src: '/email/logo-full.png', alt: 'Ignite', width: 150, align: 'center', href: ORGANIZATION.website };
    case 'banner':
      return { ...base, id, type, paddingTop: 0, paddingBottom: 0, src: '/email/scenes/together.jpg', alt: 'Two of Ignite’s flame mascots walking through rolling green hills.', href: '', radius: 18, fullBleed: true };
    case 'heading':
      return { ...base, id, type, paddingTop: 26, paddingBottom: 6, text: 'A warm hello from Ignite', align: 'left', ...HEADING_PRESETS.display };
    case 'text':
      return { ...base, id, type, html: paragraphs('Hi {{first_name}},', 'Write your message here.'), size: DEFAULT_THEME.baseSize, color: BRAND.textLight, align: 'left' };
    case 'button':
      return { ...base, id, type, paddingTop: 14, paddingBottom: 14, label: 'Open my dashboard', href: '{{dashboard_link}}', variant: 'solid', color: BRAND.orange, textColor: BRAND.white, radius: 999, size: 18, align: 'left', fullWidth: false, arrow: true };
    case 'image':
      return { ...base, id, type, paddingTop: 20, src: '/email/sol/celebrate.png', alt: 'Sol, Ignite’s flame mascot, waving and winking.', width: 170, align: 'center', href: '', radius: 0, caption: '' };
    case 'checklist':
      return {
        ...base, id, type, paddingTop: 14, paddingBottom: 14, marker: 'number', accent: BRAND.orange,
        items: [
          { id: newId(), title: 'First step', text: 'Say what to do in a sentence.' },
          { id: newId(), title: 'Second step', text: 'Keep each step short.' },
        ],
      };
    case 'callout':
      return { ...base, id, type, paddingTop: 14, paddingBottom: 14, tone: 'announcement', label: '', title: 'Something worth knowing', html: paragraphs('Add the details here.'), fill: CALLOUT_TONES.announcement.fill, accent: CALLOUT_TONES.announcement.accent, imageSrc: '', imageAlt: '' };
    case 'course':
      return { ...base, id, type, paddingTop: 14, paddingBottom: 14, title: '{{course_name}}', description: '', meta: '', imageSrc: '', imageAlt: '', href: '{{dashboard_link}}', buttonLabel: 'View course', layout: 'stacked' };
    case 'divider':
      return { ...base, id, type, paddingTop: 18, paddingBottom: 18, color: BRAND.warmBorder, thickness: 2, widthPercent: 100, line: 'solid' };
    case 'spacer':
      return { ...base, id, type, paddingTop: 0, paddingBottom: 0, height: 24 };
    case 'social':
      return {
        ...base, id, type, surface: 'page', paddingTop: 22, paddingBottom: 0, paddingX: 16, iconStyle: 'orange', align: 'center', size: 32,
        links: [
          { id: newId(), platform: 'website', url: ORGANIZATION.website },
          { id: newId(), platform: 'email', url: `mailto:${ORGANIZATION.contactEmail}` },
        ],
      };
    case 'footer':
      return {
        ...base, id, type, surface: 'page', paddingTop: 22, paddingBottom: 8, paddingX: 0, variant: 'orange', showLogo: true, tagline: ORGANIZATION.tagline,
        html: paragraphs('You’re receiving this email because you pre-enrolled with Ignite Education.'), address: ORGANIZATION.mailingAddress,
        showUnsubscribe: true, unsubscribeLabel: 'Unsubscribe', contactEmail: ORGANIZATION.contactEmail, copyright: '© {{current_year}} Ignite. All rights reserved.',
      };
  }
}

const strip = (html: string) => decodeEntities(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const fileName = (src: string) => (src.startsWith('upload:') ? 'Uploaded image' : decodeURIComponent(src.split('/').pop() ?? '') || 'No image yet');

/** A few words of a block's content, for the outline. */
export function describeBlock(block: EmailBlock): string {
  switch (block.type) {
    case 'logo': case 'banner': case 'image': return block.alt || fileName(block.src);
    case 'heading': return block.text;
    case 'text': return strip(block.html);
    case 'button': return block.label;
    case 'checklist': return block.items.map((item) => item.title).filter(Boolean).join(', ');
    case 'callout': return block.title || strip(block.html);
    case 'course': return block.title;
    case 'divider': return `${block.thickness}px ${block.line} line`;
    case 'spacer': return `${block.height}px`;
    case 'social': return block.links.filter((link) => link.url.trim()).map((link) => link.platform).join(', ') || 'No links yet';
    case 'footer': return block.showUnsubscribe ? 'With an unsubscribe link' : 'No unsubscribe link';
  }
}

export function cloneBlock(block: EmailBlock): EmailBlock {
  const copy = structuredClone(block);
  copy.id = newId();
  if (copy.type === 'checklist') copy.items = copy.items.map((item) => ({ ...item, id: newId() }));
  if (copy.type === 'social') copy.links = copy.links.map((link) => ({ ...link, id: newId() }));
  return copy;
}

export function createTemplate(name = 'Untitled email', category: TemplateCategory = 'Announcements'): EmailTemplate {
  const now = new Date().toISOString();
  return {
    id: newId(), name, description: '', category, audience: 'both', status: 'draft',
    senderName: DEFAULT_SENDER.name, senderEmail: DEFAULT_SENDER.email, replyTo: '',
    subject: '', preheader: '', parentSubject: '', parentPreheader: '',
    theme: { ...DEFAULT_THEME },
    blocks: (['logo', 'heading', 'text', 'button', 'spacer', 'footer'] as const).map(createBlock),
    createdAt: now, updatedAt: now,
  };
}

/**
 * The footer tagline and the contact address every email had until 21 December 2026. A saved template
 * that still has either takes today's instead: the address in its footer, its reply-to and its own text.
 */
const FORMER = { tagline: 'Student-led. Mentor-powered. Free for every student.', contactEmail: 'ignitefindyourfire@gmail.com' } as const;
const currentAddress = <T,>(value: T): T => (typeof value === 'string' ? (value.split(FORMER.contactEmail).join(ORGANIZATION.contactEmail) as T) : value);

/** Fill in anything a stored template is missing, so older saves keep opening as the model grows. */
export function normalizeTemplate(input: EmailTemplate): EmailTemplate {
  const blank = createTemplate();
  const blocks = (Array.isArray(input.blocks) ? input.blocks : [])
    .filter((block) => block && BLOCK_INFO[block.type])
    .map((block) => {
      const full = { ...createBlock(block.type), ...block } as EmailBlock;
      if (full.type === 'footer') {
        if (full.tagline === FORMER.tagline) full.tagline = ORGANIZATION.tagline;
        full.contactEmail = currentAddress(full.contactEmail);
      }
      // Rich text is cleaned on the way in, so a template saved somewhere shared cannot carry a script.
      return 'html' in full ? { ...full, html: sanitizeRichText(currentAddress(String(full.html ?? ''))) } : full;
    });
  const template = { ...blank, ...input, theme: { ...DEFAULT_THEME, ...input.theme }, blocks };
  return { ...template, replyTo: currentAddress(template.replyTo) };
}