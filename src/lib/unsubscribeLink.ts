// The Unsubscribe link in an Ignite email opens /unsubscribe?e=<address>&t=<token>.
// e is the recipient's address in base64url. t is the token saved on that person's contact in
// Amazon SES, so only someone who holds the email can unsubscribe the address.
export const UNSUBSCRIBE_PATH = '/unsubscribe';

export type UnsubscribeLink = { email: string; token: string };

const TOKEN = /^[A-Za-z0-9_-]{16,128}$/;

export function encodeAddress(email: string): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(email)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeAddress(value: string): string | null {
  if (!/^[A-Za-z0-9_-]{4,400}$/.test(value)) return null;
  try {
    const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
    const email = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
    return email.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) ? email : null;
  } catch {
    return null;
  }
}

/** The address and token in a link's query string, or null when either is missing or malformed. */
export function readUnsubscribeLink(search: string): UnsubscribeLink | null {
  const params = new URLSearchParams(search);
  const email = decodeAddress(params.get('e') ?? '');
  const token = params.get('t') ?? '';
  return email && TOKEN.test(token) ? { email, token } : null;
}

/** One person's unsubscribe link. base is the website address, such as https://ignitefindyourfire.org. */
export function unsubscribeLink(base: string, email: string, token: string): string {
  return `${base.replace(/\/+$/, '')}${UNSUBSCRIBE_PATH}?e=${encodeAddress(email)}&t=${token}`;
}
