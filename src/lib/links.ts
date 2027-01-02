// Every Enroll Now button leads here. The page explains Ignite, then hands over to LEARNING_HUB_SIGNUP_URL.
// It was /enroll until December 2026. Google Ads and old links still use that address, so vercel.json forwards it here.
export const ENROLL_PATH = '/overview';
export const LEARNING_HUB_URL = 'https://learn.ignitefindyourfire.org';
// Where someone new makes their Learning Hub account.
export const LEARNING_HUB_SIGNUP_URL = `${LEARNING_HUB_URL}/login/signup.php`;
// The Hub's page with the last sign-up questions. Once they are answered it goes on to what the person had pressed.
export const LEARNING_HUB_CONTINUE_URL = `${LEARNING_HUB_URL}/local/ignite_signup/details.php`;
// Second Life, the daily game. The first round is open to everyone, the rest needs a sign-in: this page of the Hub asks for one,
// then comes back to the game with the pass that opens it. While developing there is no Hub, so scripts/dev-sol.ts stands in for it.
export const SECOND_LIFE_PATH = '/second-life';
export const SECOND_LIFE_SIGN_IN_URL = import.meta.env.VITE_SECOND_LIFE_SIGN_IN_URL?.trim()
  || (import.meta.env.DEV ? '/api/second-life/sign-in' : `${LEARNING_HUB_URL}/local/ignite/play.php`);
// Someone new is sent to make an account first. They end up in the Hub, where Home shows the game's card on top.
export const SECOND_LIFE_SIGN_UP_URL = import.meta.env.VITE_SECOND_LIFE_SIGN_UP_URL?.trim()
  || (import.meta.env.DEV ? '/api/second-life/sign-in' : LEARNING_HUB_SIGNUP_URL);
// Empty until the family referral portal is ready for real families: the referral section on
// /confirmation and its footer link stay hidden while this is unset.
export const REFERRAL_PORTAL_URL = import.meta.env.VITE_REFERRAL_PORTAL_URL?.trim() ?? '';
// The referral program is not open yet. Set to true to bring back the footer link, the gift card section
// and the referral button together.
export const REFERRALS_OPEN: boolean = false;
export const REFERRAL_PAGE_PATH = '/confirmation#refer';
// The Referrals page under Get Involved. A parent asks there for the private link to their family's page on the Learning Hub.
// Set to false to take the page and its menu link off the website, for example while the Hub's page is switched off.
export const REFERRALS_PAGE_OPEN: boolean = true;
export const FAMILY_PAGE_URL = import.meta.env.VITE_FAMILY_PAGE_URL?.trim() || `${LEARNING_HUB_URL}/local/ignite/family.php`;
// An invite link of a family. With ?ref= and their six-digit code it leads to the sign-up page.
export const INVITE_URL = FAMILY_PAGE_URL.replace(/family\.php$/, 'refer.php');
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
