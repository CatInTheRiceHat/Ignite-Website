import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { campaignEmail, fileLedger, memoryLedger, runCampaign, type CampaignOptions, type CampaignRecipient, type LedgerEntry } from '../../server/email/campaign';
import { STARTER_TEMPLATES } from '../../src/lib/email/templates';
import { readUnsubscribeLink } from '../../src/lib/unsubscribeLink';

// Every address here is made up, and Amazon SES is a stand-in: these tests send nothing.
const template = STARTER_TEMPLATES.find((item) => item.id === 'holiday-launch')!;
const config = { accessKeyId: 'AKIDEXAMPLE', secretAccessKey: 'test-secret-never-real', region: 'us-west-1', contactList: 'IgniteEducation' };
const TOKEN = '0123456789abcdef0123456789abcdef';
const OLD_TOKEN = 'z'.repeat(32);
const person = (name: string): CampaignRecipient => ({ email: name.toLowerCase() + '@example.com', firstName: name, audience: 'student' });
const AVA = person('Ava');
const BEN = person('Ben');
const CAL = person('Cal');
const SEND = '/v2/email/outbound-emails';
const LINK = /https:\/\/ignitefindyourfire\.org\/unsubscribe\?e=[\w-]+&t=[\w-]+/;

type Saved = { UnsubscribeAll: boolean; AttributesData?: string; TopicPreferences?: unknown[] };
type Mail = {
  Destination: { ToAddresses: string[] };
  ListManagementOptions?: { ContactListName: string };
  ConfigurationSetName?: string;
  EmailTags?: { Name: string; Value: string }[];
  Content: { Simple: { Body: { Html: { Data: string }; Text: { Data: string } }; Headers?: { Name: string; Value: string }[] } };
};

/**
 * A stand-in for Amazon SES: a contact list, and a send call that answers with the given statuses
 * in turn (0 is a dropped connection). busyFirst makes the first calls answer "too many requests".
 * sets names the configuration sets that exist, each with the events it counts.
 */
function ses(start: Record<string, Saved> = {}, sendStatuses: number[] = [], busyFirst = 0, sets: Record<string, string[]> = {}) {
  const contacts = new Map(Object.entries(start));
  const seen: { method: string; path: string; body: unknown }[] = [];
  const statuses = [...sendStatuses];
  let busy = busyFirst;
  let count = 0;
  const fetcher = vi.fn(async (address: string | URL | Request, init?: RequestInit) => {
    const path = new URL(String(address)).pathname;
    const method = init?.method ?? 'GET';
    const body: unknown = init?.body ? JSON.parse(String(init.body)) : undefined;
    seen.push({ method, path, body });
    if (busy > 0) { busy -= 1; return new Response('{}', { status: 429 }); }
    if (path === SEND) {
      const status = statuses.shift() ?? 200;
      if (status === 0) throw new Error('connection dropped');
      count += 1;
      return status === 200
        ? Response.json({ MessageId: 'message-' + count })
        : new Response('{"message":"no"}', { status, headers: { 'x-amzn-errortype': 'BadRequestException' } });
    }
    const set = /^\/v2\/email\/configuration-sets\/([^/]+)\/event-destinations$/.exec(path);
    if (set) {
      const events = sets[decodeURIComponent(set[1])];
      return events
        ? Response.json({ EventDestinations: [{ Name: 'counts', Enabled: true, MatchingEventTypes: events }] })
        : new Response('{"message":"Configuration set does not exist."}', { status: 404, headers: { 'x-amzn-errortype': 'NotFoundException' } });
    }
    const email = decodeURIComponent(path.split('/contacts/')[1] ?? '');
    if (method === 'GET') {
      const found = contacts.get(email);
      return found ? Response.json(found) : new Response('{}', { status: 404 });
    }
    const written = body as Saved & { EmailAddress?: string };
    contacts.set(written.EmailAddress ?? email, { UnsubscribeAll: written.UnsubscribeAll, AttributesData: written.AttributesData, TopicPreferences: written.TopicPreferences });
    return Response.json({});
  }) as unknown as typeof fetch;
  return { fetcher, contacts, seen, mails: () => seen.filter((call) => call.path === SEND).map((call) => call.body as Mail) };
}

const run = (fake: ReturnType<typeof ses>, more: Partial<CampaignOptions> = {}) => runCampaign({
  campaign: 'holiday-launch', template, recipients: [AVA], ledger: memoryLedger(), send: true,
  credentials: async () => config, fetcher: fake.fetcher, wait: async () => {}, makeToken: () => TOKEN, ...more,
});
const states = (entries: LedgerEntry[], email: string) => entries.filter((entry) => entry.email === email).map((entry) => entry.state);
const sentTo = (fake: ReturnType<typeof ses>) => fake.mails().map((mail) => mail.Destination.ToAddresses[0]);

describe('sending a campaign', () => {
  it('plans a dry run without calling Amazon SES or writing to the ledger', async () => {
    const fake = ses();
    const ledger = memoryLedger();
    const summary = await run(fake, {
      send: false, ledger,
      recipients: [AVA, { ...AVA, email: ' AVA@Example.com ' }, { email: 'not an address', audience: 'parent' }, BEN],
    });
    expect(summary).toMatchObject({ listed: 4, duplicates: 1, invalid: 1, toSend: 2, sent: 0 });
    expect(fake.seen).toEqual([]);
    expect(ledger.entries()).toEqual([]);
  });

  it('adds a new person to the list with their own token, then sends them their own link', async () => {
    const fake = ses();
    const ledger = memoryLedger();
    const summary = await run(fake, { ledger });
    expect(summary).toMatchObject({ sent: 1, failed: 0, unknown: 0, lastMessageId: 'message-1' });
    expect(fake.contacts.get(AVA.email)).toMatchObject({ UnsubscribeAll: false, AttributesData: JSON.stringify({ unsub: TOKEN }) });
    const [mail] = fake.mails();
    expect(mail.Destination.ToAddresses).toEqual([AVA.email]);
    expect(mail.ListManagementOptions).toEqual({ ContactListName: 'IgniteEducation' });
    expect(mail.Content.Simple.Headers).toBeUndefined();
    expect(mail.Content.Simple.Body.Text.Data).toContain('Hi Ava,');
    const link = LINK.exec(mail.Content.Simple.Body.Text.Data)?.[0] ?? '';
    expect(readUnsubscribeLink(new URL(link).search)).toEqual({ email: AVA.email, token: TOKEN });
    expect(mail.Content.Simple.Body.Html.Data).toContain('t=' + TOKEN);
    expect(states(ledger.entries(), AVA.email)).toEqual(['attempt', 'sent']);
  });

  it('keeps the token a person already has', async () => {
    const fake = ses({ [AVA.email]: { UnsubscribeAll: false, AttributesData: JSON.stringify({ unsub: OLD_TOKEN }) } });
    await run(fake);
    expect(fake.seen.map((call) => call.method)).toEqual(['GET', 'POST']);
    expect(fake.mails()[0].Content.Simple.Body.Text.Data).toContain('&t=' + OLD_TOKEN);
  });

  it('gives a token to someone on the list without one, and keeps what was saved for them', async () => {
    const topics = [{ TopicName: 'news', SubscriptionStatus: 'OPT_IN' }];
    const fake = ses({ [AVA.email]: { UnsubscribeAll: false, AttributesData: '{"note":"kept"}', TopicPreferences: topics } });
    const summary = await run(fake);
    expect(summary.sent).toBe(1);
    expect(fake.seen.find((call) => call.method === 'PUT')?.body).toEqual({
      UnsubscribeAll: false, TopicPreferences: topics, AttributesData: JSON.stringify({ note: 'kept', unsub: TOKEN }),
    });
  });

  it('never emails someone who has unsubscribed', async () => {
    const fake = ses({ [AVA.email]: { UnsubscribeAll: true, AttributesData: JSON.stringify({ unsub: OLD_TOKEN }) } });
    const ledger = memoryLedger();
    const summary = await run(fake, { ledger });
    expect(summary).toMatchObject({ sent: 0, unsubscribed: 1 });
    expect(fake.seen.map((call) => call.method)).toEqual(['GET']);
    expect(states(ledger.entries(), AVA.email)).toEqual(['skipped']);
  });

  it('does not send again to an address that was sent, or one whose send has no clear answer', async () => {
    const at = '2026-12-21T00:00:00.000Z';
    const ledger = memoryLedger([
      { at, campaign: 'holiday-launch', email: AVA.email, state: 'attempt' },
      { at, campaign: 'holiday-launch', email: AVA.email, state: 'sent', messageId: 'earlier' },
      { at, campaign: 'holiday-launch', email: BEN.email, state: 'attempt' },
      { at, campaign: 'another-email', email: CAL.email, state: 'sent' },
    ]);
    const fake = ses();
    const summary = await run(fake, { ledger, recipients: [AVA, BEN, CAL] });
    expect(summary).toMatchObject({ alreadySent: 1, held: 1, toSend: 1, sent: 1 });
    expect(sentTo(fake)).toEqual([CAL.email]);
  });

  it('marks a refusal as failed and an unclear answer as unknown, and only tries the refusal again', async () => {
    const ledger = memoryLedger();
    const first = await run(ses({}, [400, 500, 0]), { ledger, recipients: [AVA, BEN, CAL] });
    expect(first).toMatchObject({ sent: 0, failed: 1, unknown: 2 });
    expect(states(ledger.entries(), AVA.email)).toEqual(['attempt', 'failed']);
    expect(states(ledger.entries(), BEN.email)).toEqual(['attempt', 'unknown']);
    expect(states(ledger.entries(), CAL.email)).toEqual(['attempt', 'unknown']);
    const again = ses();
    const second = await run(again, { ledger, recipients: [AVA, BEN, CAL] });
    expect(second).toMatchObject({ held: 2, toSend: 1, sent: 1 });
    expect(sentTo(again)).toEqual([AVA.email]);
  });

  it('stops after five problems in a row', async () => {
    const fake = ses({}, [400, 400, 400, 400, 400, 400, 400]);
    const summary = await run(fake, { recipients: ['Ava', 'Ben', 'Cal', 'Dee', 'Eli', 'Fay', 'Gus'].map(person) });
    expect(summary).toMatchObject({ failed: 5, sent: 0 });
    expect(summary.stopped).not.toBe('');
    expect(fake.mails()).toHaveLength(5);
  });

  it('signs in again once when Amazon SES says the sign-in has run out', async () => {
    const fake = ses({}, [403]);
    const credentials = vi.fn(async (refresh?: boolean) => { void refresh; return config; });
    const summary = await run(fake, { credentials });
    expect(summary).toMatchObject({ sent: 1, failed: 0 });
    expect(credentials).toHaveBeenCalledWith(true);
  });

  it('waits and asks again when Amazon SES says it is busy', async () => {
    const waits: number[] = [];
    const fake = ses({}, [], 2);
    const summary = await run(fake, { wait: async (ms) => { waits.push(ms); } });
    expect(summary.sent).toBe(1);
    expect(waits).toEqual([1000, 2000]);
  });

  it('can point the inbox Unsubscribe button at the website instead of at Amazon SES', async () => {
    const fake = ses();
    await run(fake, { unsubscribeHeaders: 'own' });
    const [mail] = fake.mails();
    expect(mail.ListManagementOptions).toBeUndefined();
    const headers = Object.fromEntries((mail.Content.Simple.Headers ?? []).map((header) => [header.Name, header.Value]));
    expect(headers['List-Unsubscribe']).toMatch(/^<https:\/\/ignitefindyourfire\.org\/api\/unsubscribe\?e=[\w-]+&t=0123456789abcdef0123456789abcdef>$/);
    expect(headers['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click');
  });

  it('names the tracking set, tags the email with its campaign and keeps the unsubscribe link out of click counting', async () => {
    const fake = ses({}, [], 0, { 'ignite-campaigns': ['SEND', 'DELIVERY', 'OPEN', 'CLICK', 'BOUNCE', 'COMPLAINT'] });
    const summary = await run(fake, { campaign: 'holiday launch 2', tracking: 'ignite-campaigns' });
    expect(summary.sent).toBe(1);
    const [mail] = fake.mails();
    expect(mail.ConfigurationSetName).toBe('ignite-campaigns');
    expect(mail.EmailTags).toEqual([{ Name: 'campaign', Value: 'holiday-launch-2' }]);
    const links = mail.Content.Simple.Body.Html.Data.match(/<a\b[^>]*>/g) ?? [];
    const untracked = links.filter((tag) => tag.includes('ses:no-track'));
    expect(untracked).toHaveLength(1);
    expect(untracked[0]).toContain('/unsubscribe?');
    expect(links.some((tag) => tag.includes('/login/signup.php') && !tag.includes('ses:no-track'))).toBe(true);
  });

  it('counts nothing unless a tracking set is named', async () => {
    const fake = ses();
    await run(fake);
    const [mail] = fake.mails();
    expect(mail.ConfigurationSetName).toBeUndefined();
    expect(mail.EmailTags).toBeUndefined();
    expect(mail.Content.Simple.Body.Html.Data).not.toContain('ses:no-track');
  });

  it('sends nothing when the tracking set is missing or does not count opens and clicks', async () => {
    const ledger = memoryLedger();
    const missing = ses();
    await expect(run(missing, { ledger, tracking: 'ignite-campaigns' })).rejects.toThrow(/no tracking set/);
    const partial = ses({}, [], 0, { 'ignite-campaigns': ['SEND', 'BOUNCE'] });
    await expect(run(partial, { ledger, tracking: 'ignite-campaigns' })).rejects.toThrow(/does not count opens and clicks/);
    expect(missing.mails()).toEqual([]);
    expect(partial.mails()).toEqual([]);
    expect(ledger.entries()).toEqual([]);
  });

  it('sends to no more people than the limit', async () => {
    const fake = ses();
    const summary = await run(fake, { recipients: [AVA, BEN, CAL], limit: 2 });
    expect(summary).toMatchObject({ toSend: 2, sent: 2 });
    expect(sentTo(fake)).toEqual([AVA.email, BEN.email]);
  });

  it('refuses to build an email that has no unsubscribe link', () => {
    const bare = { ...template, blocks: template.blocks.filter((block) => block.type !== 'footer') };
    expect(() => campaignEmail(bare, AVA, TOKEN)).toThrow(/unsubscribe link/);
    expect(campaignEmail(template, AVA, TOKEN).message.to).toBe(AVA.email);
  });

  it('keeps the ledger in a file that a later run reads back', () => {
    const folder = mkdtempSync(join(tmpdir(), 'ignite-ledger-'));
    try {
      const path = join(folder, 'deep', 'holiday-launch.ledger.jsonl');
      const entry: LedgerEntry = { at: '2026-12-21T00:00:00.000Z', campaign: 'holiday-launch', email: AVA.email, state: 'sent', messageId: 'message-1' };
      expect(fileLedger(path).entries()).toEqual([]);
      fileLedger(path).append({ at: entry.at, campaign: entry.campaign, email: entry.email, state: 'attempt' });
      fileLedger(path).append(entry);
      expect(fileLedger(path).entries()).toEqual([{ at: entry.at, campaign: entry.campaign, email: entry.email, state: 'attempt' }, entry]);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
