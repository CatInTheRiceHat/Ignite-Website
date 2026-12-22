import type { EmailTheme, FontKey, SocialPlatform } from './types';

// The website palette from IGNITE_STYLE_GUIDE.md. Dark orange is for button depth only.
export const BRAND = {
  cream: '#FFF8F0',
  orange: '#F07B2A',
  orangeDark: '#D46A20',
  charcoal: '#1A1A2E',
  textLight: '#4A4A5E',
  white: '#FFFFFF',
  green: '#58CC02',
  orangeTint: '#FFF1E4',
  greenTint: '#EFFAE3',
  warmBorder: '#F4E2D0',
} as const;

export const BRAND_SWATCHES: { name: string; value: string }[] = [
  { name: 'Primary orange', value: BRAND.orange },
  { name: 'Text charcoal', value: BRAND.charcoal },
  { name: 'Text light', value: BRAND.textLight },
  { name: 'Cream', value: BRAND.cream },
  { name: 'Card white', value: BRAND.white },
  { name: 'Orange tint', value: BRAND.orangeTint },
  { name: 'Success green', value: BRAND.green },
];

// Web fonts load in Apple Mail and a few other apps. Gmail never loads them and shows the first installed
// fallback: Avenir Next on Apple devices, Segoe UI on Windows, Roboto on Android. Outlook on Windows uses Arial.
// oneWeight: the web font has a single weight, so the heavy weight asked for is only for its fallbacks.
export const FONTS: Record<FontKey, { label: string; stack: string; google?: string; weight: number; oneWeight?: boolean }> = {
  rammetto: { label: 'Rammetto One (display)', stack: "'Rammetto One', 'Avenir Next', 'Segoe UI', Roboto, 'Arial Black', Arial, sans-serif", google: 'Rammetto+One', weight: 900, oneWeight: true },
  poppins: { label: 'Poppins (headings)', stack: "'Poppins', 'Avenir Next', 'Segoe UI', Roboto, 'Helvetica Neue', Helvetica, Arial, sans-serif", google: 'Poppins:wght@600;700', weight: 700 },
  nunito: { label: 'Nunito (body)', stack: "'Nunito', 'Avenir Next', 'Segoe UI', Roboto, 'Helvetica Neue', Helvetica, Arial, sans-serif", google: 'Nunito:wght@400;700;800', weight: 700 },
  arial: { label: 'Arial', stack: 'Arial, Helvetica, sans-serif', weight: 700 },
  verdana: { label: 'Verdana', stack: 'Verdana, Geneva, sans-serif', weight: 700 },
  georgia: { label: 'Georgia', stack: "Georgia, 'Times New Roman', serif", weight: 700 },
};

export const DEFAULT_THEME: EmailTheme = {
  pageBackground: BRAND.cream,
  cardBackground: BRAND.cream,
  cardBorder: BRAND.warmBorder,
  text: BRAND.textLight,
  heading: BRAND.charcoal,
  accent: BRAND.orange,
  link: BRAND.orange,
  width: 600,
  radius: 28,
  displayFont: 'rammetto',
  headingFont: 'poppins',
  bodyFont: 'nunito',
  baseSize: 17,
};

export const ORGANIZATION = {
  name: 'Ignite Education',
  shortName: 'Ignite',
  website: 'https://ignitefindyourfire.org',
  learningHub: 'https://learn.ignitefindyourfire.org',
  // Where someone new makes their Learning Hub account. The Hub's own log-in page links here.
  learningHubSignUp: 'https://learn.ignitefindyourfire.org/login/signup.php',
  preEnrollmentForm: 'https://forms.ignitefindyourfire.org/t/oqB8WMKbJ6us',
  // The one address for help and replies: the footer, the reply-to and the links in the starter emails' own text all use it.
  contactEmail: 'contact@ignitefindyourfire.org',
  // The postal address every email's footer shows. Anti-spam law asks for one on bulk email.
  mailingAddress: '1401 21st St, Ste R, Sacramento, CA 95811',
  tagline: 'Find your fire.',
} as const;

// Proposed sender for Amazon SES. Nothing is sent from Email Studio yet.
export const DEFAULT_SENDER = { name: 'Ignite Education', email: 'mail@ignitefindyourfire.org' } as const;

/** Where exported emails load their images from. Site-relative paths such as /email/logo-full.png are joined to it. */
export const DEFAULT_ASSET_BASE = ORGANIZATION.website;

export const SOCIAL_PLATFORMS: Record<SocialPlatform, { label: string; placeholder: string }> = {
  website: { label: 'Website', placeholder: 'https://ignitefindyourfire.org' },
  email: { label: 'Email', placeholder: `mailto:${ORGANIZATION.contactEmail}` },
  instagram: { label: 'Instagram', placeholder: 'https://instagram.com/…' },
  tiktok: { label: 'TikTok', placeholder: 'https://tiktok.com/@…' },
  youtube: { label: 'YouTube', placeholder: 'https://youtube.com/@…' },
  linkedin: { label: 'LinkedIn', placeholder: 'https://linkedin.com/company/…' },
  facebook: { label: 'Facebook', placeholder: 'https://facebook.com/…' },
  x: { label: 'X', placeholder: 'https://x.com/…' },
  discord: { label: 'Discord', placeholder: 'https://discord.gg/…' },
};