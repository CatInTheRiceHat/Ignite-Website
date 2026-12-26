// Every Enroll Now button leads here. The page explains Ignite, then hands over to LEARNING_HUB_SIGNUP_URL.
// It was /enroll until December 2026. Google Ads and old links still use that address, so vercel.json forwards it here.
export const ENROLL_PATH = '/overview';
export const LEARNING_HUB_URL = 'https://learn.ignitefindyourfire.org';
// Where someone new makes their Learning Hub account.
export const LEARNING_HUB_SIGNUP_URL = `${LEARNING_HUB_URL}/login/signup.php`;
// Empty until the family referral portal is ready for real families: the referral section on
// /confirmation and its footer link stay hidden while this is unset.
export const REFERRAL_PORTAL_URL = import.meta.env.VITE_REFERRAL_PORTAL_URL?.trim() ?? '';
// The referral program is not open yet. Set to true to bring back the footer link, the gift card section
// and the referral button together.
export const REFERRALS_OPEN: boolean = false;
export const REFERRAL_PAGE_PATH = '/confirmation#refer';
export const PARTNERSHIP_MEETING_URL = 'https://cal.com/ignitefindyourfire/partnership-meeting';
export const LINKEDIN_URL = 'https://www.linkedin.com/company/ignitefindyourfire';
export const INTERN_FORM_URL = import.meta.env.VITE_INTERN_FORM_URL ?? 'https://forms.gle/wV8e5edRNVNpUJvt7';
// Use the supplied direct link: Google's embedded version requires cookie/sign-in access.
export const PARTNERSHIP_FORM_URL = import.meta.env.VITE_PARTNERSHIP_FORM_URL?.trim()
  ?? 'https://forms.gle/6Zte2NF4fbWj2Y7W9';

export function getGoogleFormLinks(value: string): { url: string; embedUrl: string | null } | null {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;

    // Short links can be opened directly, but cannot reliably be embedded.
    if (url.hostname === 'forms.gle' && /^\/[\w-]+\/?$/.test(url.pathname)) {
      return { url: url.href, embedUrl: null };
    }
    if (url.hostname !== 'docs.google.com' || !/^\/forms\/(?:u\/\d+\/)?d\/(?:e\/)?[\w-]+\/viewform\/?$/.test(url.pathname)) return null;

    url.searchParams.delete('embedded');
    const embed = new URL(url.href);
    embed.searchParams.set('embedded', 'true');
    return { url: url.href, embedUrl: embed.href };
  } catch {
    return null;
  }
}
