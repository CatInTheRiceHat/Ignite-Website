import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { DEFAULT_ASSET_BASE, ORGANIZATION } from '../../src/lib/email/brand';
import { buildOutboundEmail, type OutboundEmail } from '../../src/lib/email/delivery';
import type { Audience, EmailTemplate, MergeValues } from '../../src/lib/email/types';
import { decodeAddress, encodeAddress, unsubscribeLink, UNSUBSCRIBE_PATH } from '../../src/lib/unsubscribeLink';
import { contactPath, signRequest, type SesConfig } from '../unsubscribe/ses';

// Sends one email to a list of people through Amazon SES, one person at a time.
//
// Each person gets their own unsubscribe link. Its token is a random string saved on their SES
// contact, which is what /api/unsubscribe checks. Every send is written to a ledger before it
// goes out, so a run that stopped half way can be started again and nobody gets the email twice.

// Amazon SES counts opens and clicks only when an email names a configuration set that has been told
// to count them. Each email carries its campaign's name as a tag, and the counts are filed under it.
export const TRACKING_SET = 'ignite-campaigns';
export const TRACKING_TAG = 'campaign';

export type CampaignRecipient = { email: string; firstName?: string; audience: Audience };

/**
 * attempt: about to send. sent: Amazon SES took it. failed: SES said no, so nothing went out.
 * unknown: no clear answer, so it may have gone out. skipped: the person has unsubscribed.
 */
export type LedgerState = 'attempt' | 'sent' | 'failed' | 'unknown' | 'skipped';
export type LedgerEntry = { at: string; campaign: string; email: string; state: LedgerState; messageId?: string; detail?: string };
export interface Ledger { entries(): LedgerEntry[]; append(entry: LedgerEntry): void }

export function memoryLedger(initial: LedgerEntry[] = []): Ledger {
  const saved = [...initial];
  return { entries: () => [...saved], append: (entry) => { saved.push(entry); } };
}

/** One JSON line for each event. Lines are only ever added, never rewritten. */
export function fileLedger(path: string): Ledger {
  return {
    entries: () => (existsSync(path) ? readFileSync(path, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line) as LedgerEntry) : []),
    append: (entry) => { mkdirSync(dirname(path), { recursive: true }); appendFileSync(path, JSON.stringify(entry) + '\n'); },
  };
}

export type CampaignSummary = {
  listed: number; invalid: number; duplicates: number; alreadySent: number;
  /** An earlier try has no clear answer, so these wait for a person to check. */
  held: number;
  toSend: number; sent: number; unsubscribed: number; failed: number; unknown: number;
  stopped: string; lastMessageId: string;
};

export type CampaignOptions = {
  /** Names this send in the ledger. An address is never sent the same campaign twice. */
  campaign: string;
  template: EmailTemplate;
  recipients: CampaignRecipient[];
  ledger: Ledger;
  /** False plans the run and builds every email, without calling Amazon SES. */
  send: boolean;
  /** The AWS sign-in to use. Called with true after SES says the sign-in has run out. */
  credentials: (refresh?: boolean) => Promise<SesConfig>;
  /** Send to at most this many of the people still waiting. */
  limit?: number;
  perSecond?: number;
  /** Values every recipient shares, such as account_setup_link. */
  values?: MergeValues;
  /** ses: Amazon SES adds its own unsubscribe headers and refuses unsubscribed contacts. own: headers that point at /api/unsubscribe. */
  unsubscribeHeaders?: 'ses' | 'own';
  /** The SES configuration set that counts opens and clicks. Left out, nothing is counted. */
  tracking?: string;
  siteBase?: string;
  assetBase?: string;
  fetcher?: typeof fetch;
  wait?: (ms: number) => Promise<void>;
  now?: () => Date;
  makeToken?: () => string;
  onProgress?: (summary: CampaignSummary) => void;
};

type Reply = { status: number; data: Record<string, unknown>; error: string };
type Tools = { fetcher: typeof fetch; wait: (ms: number) => Promise<void>; makeToken: () => string };
type Outcome = { state: LedgerState; status: number; messageId?: string; detail?: string };

class Refused extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

const TOKEN = /^[A-Za-z0-9_-]{16,128}$/;
const SEND_PATH = '/v2/email/outbound-emails';
const reason = (error: unknown) => (error instanceof Error ? error.message : String(error)).slice(0, 300);

async function call(config: SesConfig, tools: Tools, method: string, path: string, payload?: unknown): Promise<Reply> {
  const body = payload === undefined ? '' : JSON.stringify(payload);
  for (let tries = 0; ; tries += 1) {
    const { url, headers } = signRequest(config, method, path, body);
    const response = await tools.fetcher(url, { method, headers, body: body || undefined, signal: AbortSignal.timeout(20000) });
    // Too many requests: SES took nothing, so it is safe to ask again a little later.
    if (response.status === 429 && tries < 4) { await tools.wait(1000 * 2 ** tries); continue; }
    let data: Record<string, unknown> = {};
    try {
      const parsed: unknown = JSON.parse(await response.text());
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) data = parsed as Record<string, unknown>;
    } catch { /* an empty reply, or one that is not JSON */ }
    const type = (response.headers.get('x-amzn-errortype') ?? '').split(':')[0];
    const said = typeof data.message === 'string' ? data.message : typeof data.Message === 'string' ? data.Message : '';
    return { status: response.status, data, error: [type, said].filter(Boolean).join(': ').slice(0, 300) };
  }
}

/** The person's unsubscribe token, made and saved first when they have none. Null when they have unsubscribed. */
async function ensureContact(config: SesConfig, email: string, tools: Tools, again = true): Promise<string | null> {
  const path = contactPath(config, email);
  const found = await call(config, tools, 'GET', path);
  if (found.status === 404) {
    const token = tools.makeToken();
    const made = await call(config, tools, 'POST', path.slice(0, path.lastIndexOf('/')), {
      EmailAddress: email, UnsubscribeAll: false, AttributesData: JSON.stringify({ unsub: token }),
    });
    if (made.status === 200) return token;
    // Someone added them in the same moment: read what is there now.
    if (again && (made.status === 409 || made.error.startsWith('AlreadyExists'))) return ensureContact(config, email, tools, false);
    throw new Refused(made.status, 'CreateContact ' + made.status + ' ' + made.error);
  }
  if (found.status !== 200) throw new Refused(found.status, 'GetContact ' + found.status + ' ' + found.error);
  if (found.data.UnsubscribeAll === true) return null;
  let attributes: Record<string, unknown> = {};
  if (typeof found.data.AttributesData === 'string' && found.data.AttributesData) {
    let parsed: unknown = null;
    try { parsed = JSON.parse(found.data.AttributesData); } catch { /* handled below */ }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Refused(0, 'The contact has saved details this tool cannot read.');
    attributes = parsed as Record<string, unknown>;
  }
  if (typeof attributes.unsub === 'string' && TOKEN.test(attributes.unsub)) return attributes.unsub;
  const token = tools.makeToken();
  // SES drops whatever an update leaves out, so everything else goes back as it was.
  const kept = await call(config, tools, 'PUT', path, {
    UnsubscribeAll: false,
    TopicPreferences: Array.isArray(found.data.TopicPreferences) ? found.data.TopicPreferences : [],
    AttributesData: JSON.stringify({ ...attributes, unsub: token }),
  });
  if (kept.status !== 200) throw new Refused(kept.status, 'UpdateContact ' + kept.status + ' ' + kept.error);
  return token;
}

/** One person's finished email and their unsubscribe link. Throws when the email would go out without that link. */
export function campaignEmail(
  template: EmailTemplate, person: CampaignRecipient, token: string,
  options: Pick<CampaignOptions, 'values' | 'siteBase' | 'assetBase' | 'tracking'> = {},
): { link: string; message: OutboundEmail } {
  const link = unsubscribeLink(options.siteBase ?? ORGANIZATION.website, person.email, token);
  const message = buildOutboundEmail(template, {
    id: person.email, label: '', note: '', audience: person.audience, email: person.email,
    values: { ...options.values, ...(person.firstName ? { first_name: person.firstName } : {}), unsubscribe_link: link },
  }, { assetBase: options.assetBase ?? DEFAULT_ASSET_BASE });
  const inHtml = message.html.includes(link.replace(/&/g, '&amp;')) || message.html.includes(link);
  if (!inHtml || !message.text.includes(link)) throw new Error('The email has no unsubscribe link.');
  if (/\{\{[^{}]*\}\}/.test(message.subject + message.html + message.text)) throw new Error('The email still has a {{field}} that was not filled in.');
  if (!options.tracking) return { link, message };
  // Click counting sends every link through Amazon's own address. The unsubscribe link is left as it is.
  const escaped = link.replace(/&/g, '&amp;');
  const html = message.html.replace(/<a\b[^>]*>/g, (tag) => (tag.includes(link) || tag.includes(escaped) ? tag.replace(/^<a\b/, '<a ses:no-track') : tag));
  if (html === message.html) throw new Error('The unsubscribe link could not be kept out of click counting.');
  return { link, message: { ...message, html } };
}

function sesPayload(config: SesConfig, message: OutboundEmail, link: string, headers: 'ses' | 'own', tracking?: { set: string; campaign: string }) {
  const utf8 = (Data: string) => ({ Data, Charset: 'UTF-8' });
  return {
    FromEmailAddress: message.from,
    Destination: { ToAddresses: [message.to] },
    ...(message.replyTo ? { ReplyToAddresses: [message.replyTo] } : {}),
    ...(headers === 'ses' ? { ListManagementOptions: { ContactListName: config.contactList } } : {}),
    // A tag may hold letters, digits, underscores and dashes only.
    ...(tracking ? { ConfigurationSetName: tracking.set, EmailTags: [{ Name: TRACKING_TAG, Value: tracking.campaign.replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 256) }] } : {}),
    Content: { Simple: {
      Subject: utf8(message.subject),
      Body: { Html: utf8(message.html), Text: utf8(message.text) },
      // The inbox's own Unsubscribe button posts to the website's unsubscribe API.
      ...(headers === 'own' ? { Headers: [
        { Name: 'List-Unsubscribe', Value: '<' + link.replace(UNSUBSCRIBE_PATH + '?', '/api' + UNSUBSCRIBE_PATH + '?') + '>' },
        { Name: 'List-Unsubscribe-Post', Value: 'List-Unsubscribe=One-Click' },
      ] } : {}),
    } },
  };
}

/** Throws unless the tracking set is there and counts both opens and clicks, so an email never goes out uncounted by mistake. */
async function checkTracking(credentials: CampaignOptions['credentials'], tools: Tools, set: string) {
  const path = '/v2/email/configuration-sets/' + encodeURIComponent(set) + '/event-destinations';
  let found = await call(await credentials(), tools, 'GET', path);
  if (found.status === 403) found = await call(await credentials(true), tools, 'GET', path);
  if (found.status !== 200) throw new Error('Amazon SES has no tracking set "' + set + '" (' + (found.status + ' ' + found.error).trim() + '). Nothing was sent.');
  const counted = new Set<unknown>();
  for (const destination of Array.isArray(found.data.EventDestinations) ? found.data.EventDestinations as Record<string, unknown>[] : []) {
    if (destination?.Enabled === true && Array.isArray(destination.MatchingEventTypes)) destination.MatchingEventTypes.forEach((type) => counted.add(type));
  }
  if (!counted.has('OPEN') || !counted.has('CLICK')) throw new Error('The tracking set "' + set + '" does not count opens and clicks. Nothing was sent.');
}

export async function runCampaign(options: CampaignOptions): Promise<CampaignSummary> {
  const { campaign, template, ledger } = options;
  const tools: Tools = {
    fetcher: options.fetcher ?? fetch,
    wait: options.wait ?? ((ms) => new Promise<void>((done) => { setTimeout(done, ms); })),
    makeToken: options.makeToken ?? (() => randomBytes(24).toString('base64url')),
  };
  const now = options.now ?? (() => new Date());
  const summary: CampaignSummary = {
    listed: 0, invalid: 0, duplicates: 0, alreadySent: 0, held: 0, toSend: 0,
    sent: 0, unsubscribed: 0, failed: 0, unknown: 0, stopped: '', lastMessageId: '',
  };

  // Who is left: each address once, minus the ones this campaign already went to.
  const latest = new Map<string, LedgerState>();
  for (const entry of ledger.entries()) if (entry.campaign === campaign) latest.set(entry.email, entry.state);
  const seen = new Set<string>();
  const waiting: CampaignRecipient[] = [];
  for (const listed of options.recipients) {
    summary.listed += 1;
    const email = listed.email.trim().toLowerCase();
    // The unsubscribe page has to be able to read the address back out of the link.
    if (decodeAddress(encodeAddress(email)) !== email) { summary.invalid += 1; continue; }
    if (seen.has(email)) { summary.duplicates += 1; continue; }
    seen.add(email);
    const state = latest.get(email);
    if (state === 'sent') { summary.alreadySent += 1; continue; }
    if (state === 'attempt' || state === 'unknown') { summary.held += 1; continue; }
    waiting.push({ ...listed, email, firstName: listed.firstName?.trim() || undefined });
  }
  const todo = options.limit === undefined ? waiting : waiting.slice(0, Math.max(0, options.limit));
  summary.toSend = todo.length;

  if (!options.send) {
    // Build every email once, so a problem shows up before anything is sent.
    for (const person of todo) campaignEmail(template, person, 'a'.repeat(32), options);
    return summary;
  }
  if (options.tracking && todo.length > 0) await checkTracking(options.credentials, tools, options.tracking);

  const record = (email: string, outcome: Pick<Outcome, 'state' | 'messageId' | 'detail'>) =>
    ledger.append({ at: now().toISOString(), campaign, email, state: outcome.state, messageId: outcome.messageId, detail: outcome.detail });

  const deliver = async (person: CampaignRecipient): Promise<Outcome> => {
    const config = await options.credentials();
    let token: string | null;
    try { token = await ensureContact(config, person.email, tools); }
    catch (error) { return { state: 'failed', status: error instanceof Refused ? error.status : 0, detail: reason(error) }; }
    if (!token) return { state: 'skipped', status: 200, detail: 'unsubscribed' };
    const { link, message } = campaignEmail(template, person, token, options);
    record(person.email, { state: 'attempt' });
    let reply: Reply;
    try { reply = await call(config, tools, 'POST', SEND_PATH, sesPayload(config, message, link, options.unsubscribeHeaders ?? 'ses', options.tracking ? { set: options.tracking, campaign } : undefined)); }
    catch (error) { return { state: 'unknown', status: 0, detail: reason(error) }; }
    if (reply.status === 200 && typeof reply.data.MessageId === 'string') return { state: 'sent', status: 200, messageId: reply.data.MessageId };
    const detail = (reply.status + ' ' + reply.error).trim();
    return reply.status >= 400 && reply.status < 500 ? { state: 'failed', status: reply.status, detail } : { state: 'unknown', status: reply.status, detail };
  };

  let problems = 0;
  const pause = 1000 / Math.min(10, Math.max(0.1, options.perSecond ?? 1));
  for (const [index, person] of todo.entries()) {
    let outcome = await deliver(person);
    if (outcome.status === 403) {
      // The sign-in ran out. SES took nothing, so sign in again and try this person once more.
      record(person.email, outcome);
      await options.credentials(true);
      outcome = await deliver(person);
    }
    record(person.email, outcome);
    if (outcome.state === 'sent') { summary.sent += 1; summary.lastMessageId = outcome.messageId ?? ''; }
    else if (outcome.state === 'skipped') summary.unsubscribed += 1;
    else if (outcome.state === 'failed') summary.failed += 1;
    else summary.unknown += 1;
    problems = outcome.state === 'failed' || outcome.state === 'unknown' ? problems + 1 : 0;
    options.onProgress?.({ ...summary });
    if (problems >= 5) { summary.stopped = 'Stopped after 5 problems in a row.'; break; }
    if (index < todo.length - 1) await tools.wait(pause);
  }
  return summary;
}
