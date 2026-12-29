/** Every $1 gives 10 Embers. A donation gives exactly this many, and nothing for the tiers below it. */
export const EMBERS_PER_DOLLAR = 10;
/** The amounts of the five tiers, in the order of the thermometer. */
export const DONATION_AMOUNTS = [5, 10, 25, 50, 100] as const;
export const MAX_DONATION = 999_999;

// Empty until online payments are connected. While it is unset, the donation window says that donations are not
// open yet and its payment button stays off.
export const DONATION_CHECKOUT_URL = import.meta.env.VITE_DONATION_CHECKOUT_URL?.trim() ?? '';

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
 * Asks our server for a checkout page and gives back its address. The server must check the amount and work out the
 * Embers itself, and may only make a gift code once the payment service has confirmed the payment to it.
 */
export async function requestCheckout(dollars: number, giftCode: boolean, endpoint = DONATION_CHECKOUT_URL, fetcher: typeof fetch = fetch): Promise<string> {
  const response = await fetcher(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dollars, giftCode }),
  });
  if (!response.ok) throw new Error(`Checkout failed (${response.status}).`);
  const { url } = await response.json() as { url?: unknown };
  if (typeof url !== 'string' || new URL(url).protocol !== 'https:') throw new Error('Checkout gave no secure address.');
  return url;
}
