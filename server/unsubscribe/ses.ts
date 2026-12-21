import { createHash, createHmac } from 'node:crypto';

// The two Amazon SES calls the unsubscribe page needs: read one contact, and mark it unsubscribed.
// They are signed here (AWS Signature Version 4) so the website does not carry the AWS SDK for two requests.
export type SesConfig = { accessKeyId: string; secretAccessKey: string; sessionToken?: string; region: string; contactList: string };
export type Contact = { unsubscribed: boolean; attributes: string; topicPreferences: unknown[] };

export function readSesConfig(env: Record<string, string | undefined>): SesConfig | null {
  const accessKeyId = env.SES_ACCESS_KEY_ID?.trim();
  const secretAccessKey = env.SES_SECRET_ACCESS_KEY?.trim();
  if (!accessKeyId || !secretAccessKey) return null;
  return {
    accessKeyId, secretAccessKey, sessionToken: env.SES_SESSION_TOKEN?.trim() || undefined,
    region: env.SES_REGION?.trim() || 'us-west-1', contactList: env.SES_CONTACT_LIST?.trim() || 'IgniteEducation',
  };
}

const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const hmac = (key: string | Buffer, value: string) => createHmac('sha256', key).update(value).digest();
// RFC 3986 percent-encoding, which is stricter than encodeURIComponent.
const encode = (value: string) => encodeURIComponent(value).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);

export function contactPath(config: SesConfig, email: string) {
  return `/v2/email/contact-lists/${encode(config.contactList)}/contacts/${encode(email)}`;
}

/** The address and headers of one signed request. path is already percent-encoded. */
export function signRequest(config: SesConfig, method: string, path: string, body: string, now: Date = new Date()) {
  const host = `email.${config.region}.amazonaws.com`;
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const day = stamp.slice(0, 8);
  const scope = `${day}/${config.region}/ses/aws4_request`;
  const signed: Record<string, string> = { host, 'x-amz-date': stamp };
  if (body) signed['content-type'] = 'application/json';
  if (config.sessionToken) signed['x-amz-security-token'] = config.sessionToken;
  const names = Object.keys(signed).sort();
  // The signed path is the request path percent-encoded once more.
  const canonical = [
    method, path.split('/').map(encode).join('/'), '',
    names.map((name) => `${name}:${signed[name]}\n`).join(''), names.join(';'), hash(body),
  ].join('\n');
  const key = [day, config.region, 'ses', 'aws4_request'].reduce<string | Buffer>((secret, part) => hmac(secret, part), `AWS4${config.secretAccessKey}`);
  const signature = createHmac('sha256', key).update(`AWS4-HMAC-SHA256\n${stamp}\n${scope}\n${hash(canonical)}`).digest('hex');
  const headers: Record<string, string> = {
    Authorization: `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${scope}, SignedHeaders=${names.join(';')}, Signature=${signature}`,
  };
  // fetch sets Host itself from the address.
  for (const name of names) if (name !== 'host') headers[name] = signed[name];
  return { url: `https://${host}${path}`, headers };
}

function call(config: SesConfig, method: string, email: string, body: string, fetcher: typeof fetch) {
  const { url, headers } = signRequest(config, method, contactPath(config, email), body);
  return fetcher(url, { method, headers, body: body || undefined, signal: AbortSignal.timeout(4000) });
}

/** The contact, or null when the address is not on the list. */
export async function getContact(config: SesConfig, email: string, fetcher: typeof fetch = fetch): Promise<Contact | null> {
  const response = await call(config, 'GET', email, '', fetcher);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`SES GetContact failed (${response.status}).`);
  const data = await response.json() as { UnsubscribeAll?: unknown; AttributesData?: unknown; TopicPreferences?: unknown };
  return {
    unsubscribed: data.UnsubscribeAll === true,
    attributes: typeof data.AttributesData === 'string' ? data.AttributesData : '',
    topicPreferences: Array.isArray(data.TopicPreferences) ? data.TopicPreferences : [],
  };
}

/** Unsubscribes the contact from every email. SES drops whatever an update leaves out, so the rest goes back as it was. */
export async function unsubscribeContact(config: SesConfig, email: string, contact: Contact, fetcher: typeof fetch = fetch) {
  const body = JSON.stringify({
    UnsubscribeAll: true, TopicPreferences: contact.topicPreferences,
    ...(contact.attributes ? { AttributesData: contact.attributes } : {}),
  });
  const response = await call(config, 'PUT', email, body, fetcher);
  if (!response.ok) throw new Error(`SES UpdateContact failed (${response.status}).`);
}
