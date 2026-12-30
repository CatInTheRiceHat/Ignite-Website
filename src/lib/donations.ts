import { tierLooks } from '../components/thermometer/tiers';
import { LEARNING_HUB_URL } from './links';

/** Every $1 gives 10 Embers. A donation gives exactly this many, and nothing for the tiers below it. */
export const EMBERS_PER_DOLLAR = 10;
/** The amounts of the five tiers, in the order of the thermometer. The Givebutter campaign lists the same five. */
export const DONATION_AMOUNTS = [5, 10, 25, 50, 100] as const;
export const MAX_DONATION = 999_999;
/** The campaign's public page. The payment happens there, never on our site. */
export const GIVEBUTTER_CAMPAIGN_URL = 'https://givebutter.com/support-ignite-education';

export const embersFor = (dollars: number) => dollars * EMBERS_PER_DOLLAR;
export const formatDollars = (dollars: number) => `$${dollars.toLocaleString('en-US')}`;
export const formatEmbers = (dollars: number) => `${embersFor(dollars).toLocaleString('en-US')} Embers`;

/** The amount somebody typed, in whole dollars, or null when it is not an amount we can take. */
export function parseDonation(text: string): number | null {
  const typed = text.trim().replace(/^\$\s*/, '');
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.0{0,2})?$/.test(typed)) return null;
  const dollars = Number(typed.replaceAll(',', ''));
  return dollars >= 1 && dollars <= MAX_DONATION ? dollars : null;
}

/**
 * Givebutter's page with the amount filled in. The reference is a random label for this one checkout. Givebutter keeps it with
 * the donation and passes it on to /donate/thank-you, so that page can ask the Learning Hub about this donation and no other.
 */
export const donationUrl = (dollars: number, reference: string) =>
  `${GIVEBUTTER_CAMPAIGN_URL}?${new URLSearchParams({ amount: String(dollars), utm_source: 'ignite-website', utm_content: reference })}`;

const REFERENCE_KEY = 'ignite:donation';
const isReference = (value: string | null): value is string => /^[0-9a-f]{32}$/.test(value ?? '');

export const newDonationReference = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');

export function rememberDonation(reference: string) {
  try {
    localStorage.setItem(REFERENCE_KEY, reference);
  } catch {
    // Without browser storage, the address Givebutter sends the donor back to still carries the reference.
  }
}

/** The checkout this browser came back from: the one in the address, or else the last one that was opened here. */
export function recallDonation(search: string): string | null {
  const given = new URLSearchParams(search).get('utm_content');
  if (isReference(given)) return given;
  try {
    const kept = localStorage.getItem(REFERENCE_KEY);
    return isReference(kept) ? kept : null;
  } catch {
    return null;
  }
}

/** What the Learning Hub knows about a checkout. Embers is null when staff still have to read the donor's answer. */
export type DonationStatus = { state: 'unknown' | 'waiting' } | { state: 'confirmed'; embers: boolean | null };

/** Only the Learning Hub, after it has looked the payment up at Givebutter, can say that a donation is confirmed. */
export async function askAboutDonation(reference: string, signal: AbortSignal): Promise<DonationStatus> {
  const response = await fetch(`${LEARNING_HUB_URL}/local/ignite/donation.php?ref=${reference}`, { signal });
  if (!response.ok) return { state: 'waiting' };
  const answer = await response.json() as { state?: unknown; embers?: unknown };
  if (answer.state === 'confirmed') return { state: 'confirmed', embers: typeof answer.embers === 'boolean' ? answer.embers : null };
  return { state: answer.state === 'unknown' ? 'unknown' : 'waiting' };
}

/** The names on the Wall of Supporters: a list for each tier from Ember to Nova, newest first. Staff can take one down in the Learning Hub. */
export async function fetchSupporters(signal: AbortSignal): Promise<string[][]> {
  const response = await fetch(`${LEARNING_HUB_URL}/local/ignite/supporters.php`, { signal });
  if (!response.ok) throw new Error(`The Learning Hub answered ${response.status}`);
  const { tiers } = await response.json() as { tiers?: Record<string, unknown> };
  return tierLooks.map(({ name }) => {
    const names = tiers?.[name];
    return Array.isArray(names) ? names.filter((person) => typeof person === 'string') : [];
  });
}
