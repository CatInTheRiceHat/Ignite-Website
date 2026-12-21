// Data model for Email Studio. Nothing here depends on React, the browser or a mail provider,
// so the same templates can be rendered in the editor today and by a sending service later.

export type Audience = 'student' | 'parent';
export type TemplateAudience = Audience | 'both';
export type TemplateStatus = 'draft' | 'review';
export type Align = 'left' | 'center' | 'right';
export type Surface = 'card' | 'page';
export type FontKey = 'rammetto' | 'poppins' | 'nunito' | 'arial' | 'georgia' | 'verdana';

export const TEMPLATE_CATEGORIES = ['Announcements', 'Onboarding', 'Applications', 'Courses', 'Progress', 'Account'] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

export const BLOCK_TYPES = [
  'logo', 'banner', 'heading', 'text', 'button', 'image', 'checklist',
  'callout', 'course', 'divider', 'spacer', 'social', 'footer',
] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

interface BlockBase {
  id: string;
  /** Only this audience sees the block. Left out: everyone does. */
  audience?: Audience;
  /** 'card' sits inside the rounded, outlined card; 'page' sits directly on the page background. */
  surface: Surface;
  paddingTop: number;
  paddingBottom: number;
  paddingX: number;
  /** Background behind the block. Empty: the card or page shows through. */
  background: string;
}

export interface LogoBlock extends BlockBase { type: 'logo'; src: string; alt: string; width: number; align: Align; href: string }
export interface BannerBlock extends BlockBase { type: 'banner'; src: string; alt: string; href: string; radius: number; fullBleed: boolean }
export interface HeadingBlock extends BlockBase { type: 'heading'; text: string; level: 1 | 2 | 3; font: 'display' | 'heading' | 'body'; size: number; color: string; align: Align }
export interface TextBlock extends BlockBase { type: 'text'; html: string; size: number; color: string; align: Align }
export interface ButtonBlock extends BlockBase {
  type: 'button'; label: string; href: string; variant: 'solid' | 'outline'; color: string; textColor: string;
  radius: number; size: number; align: Align; fullWidth: boolean; arrow: boolean;
}
export interface ImageBlock extends BlockBase { type: 'image'; src: string; alt: string; width: number; align: Align; href: string; radius: number; caption: string }
export interface ChecklistItem { id: string; title: string; text: string }
export interface ChecklistBlock extends BlockBase { type: 'checklist'; marker: 'number' | 'check'; accent: string; items: ChecklistItem[] }
export interface CalloutBlock extends BlockBase {
  type: 'callout'; tone: 'announcement' | 'highlight' | 'success'; label: string; title: string; html: string;
  fill: string; accent: string; imageSrc: string; imageAlt: string;
}
export interface CourseBlock extends BlockBase {
  type: 'course'; title: string; description: string; meta: string; imageSrc: string; imageAlt: string;
  href: string; buttonLabel: string;
  /** stacked: picture across the top. side: a small picture beside the words, for listing several courses. */
  layout: 'stacked' | 'side';
}
export interface DividerBlock extends BlockBase { type: 'divider'; color: string; thickness: number; widthPercent: number; line: 'solid' | 'dashed' | 'dotted' }
export interface SpacerBlock extends BlockBase { type: 'spacer'; height: number }
export type SocialPlatform = 'website' | 'email' | 'instagram' | 'tiktok' | 'youtube' | 'linkedin' | 'facebook' | 'x' | 'discord';
export interface SocialLink { id: string; platform: SocialPlatform; url: string }
export interface SocialBlock extends BlockBase { type: 'social'; links: SocialLink[]; iconStyle: 'orange' | 'white'; align: Align; size: number }
export interface FooterBlock extends BlockBase {
  type: 'footer'; variant: 'orange' | 'charcoal' | 'plain'; showLogo: boolean; tagline: string; html: string; address: string;
  showUnsubscribe: boolean; unsubscribeLabel: string; contactEmail: string; copyright: string;
}

export type EmailBlock =
  | LogoBlock | BannerBlock | HeadingBlock | TextBlock | ButtonBlock | ImageBlock | ChecklistBlock
  | CalloutBlock | CourseBlock | DividerBlock | SpacerBlock | SocialBlock | FooterBlock;

export interface EmailTheme {
  pageBackground: string;
  cardBackground: string;
  cardBorder: string;
  text: string;
  heading: string;
  accent: string;
  link: string;
  width: number;
  radius: number;
  displayFont: FontKey;
  headingFont: FontKey;
  bodyFont: FontKey;
  baseSize: number;
}

export interface EmailTemplate {
  id: string;
  name: string;
  description: string;
  category: TemplateCategory;
  audience: TemplateAudience;
  status: TemplateStatus;
  senderName: string;
  senderEmail: string;
  replyTo: string;
  subject: string;
  preheader: string;
  /** Used when previewing or sending to parents. Empty: the student wording is used. */
  parentSubject: string;
  parentPreheader: string;
  theme: EmailTheme;
  blocks: EmailBlock[];
  /** Set on the templates Email Studio ships with, and kept on their copies. */
  starterId?: string;
  createdAt: string;
  updatedAt: string;
  /**
   * Shared storage only: the saved version this copy was read from. A save names it, and is refused if
   * someone else has saved since, so two people cannot overwrite each other. Never stored in the template.
   */
  revision?: number;
}

/** Values for one recipient, keyed by merge field. A missing or empty value uses the field's fallback. */
export type MergeValues = Partial<Record<string, string>>;

export interface Recipient {
  id: string;
  label: string;
  note: string;
  audience: Audience;
  email: string;
  values: MergeValues;
}
