import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { fileLedger, runCampaign, TRACKING_SET, type CampaignOptions, type CampaignRecipient } from '../server/email/campaign';
import { readSesConfig, type SesConfig } from '../server/unsubscribe/ses';
import { STARTER_TEMPLATES } from '../src/lib/email/templates';
import type { MergeValues } from '../src/lib/email/types';

// Sends one of the Email Studio starter emails through Amazon SES.
//
//   tsx scripts/send-campaign.ts --template holiday-launch --recipients <file>
//   tsx scripts/send-campaign.ts --template holiday-launch --to someone@example.com --first-name Sam --send
//
// Without --send it only checks the list and builds every email: nothing leaves this computer.
// With --send it sends for real, and more than one email also needs --confirm <how many>.
//
// The recipients file has one JSON object on each line:
//   {"email": "someone@example.com", "first_name": "Sam", "audience": "student"}   (or "parent")
// It and the ledger hold real addresses, so both have to live outside this repository.
//
// Other options: --campaign <name>, --ledger <file>, --limit <how many>, --rate <emails a second>,
// --set name=value (a value every email shares, such as account_setup_link), --headers own.
// Amazon SES counts opens and clicks under the campaign's name; --tracking off sends without counting.
// AWS access is the AWS CLI's current sign-in, or SES_ACCESS_KEY_ID and SES_SECRET_ACCESS_KEY when set.

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const insideRepository = (path: string) => !relative(ROOT, resolve(path)).startsWith('..');
const run = promisify(execFile);

function awsSignIn(env: Record<string, string | undefined>) {
  let kept: { config: SesConfig; until: number } | null = null;
  return async (refresh = false): Promise<SesConfig> => {
    const fixed = readSesConfig(env);
    if (fixed) return fixed;
    if (kept && !refresh && kept.until - Date.now() > 5 * 60_000) return kept.config;
    const { stdout } = await run('aws', ['configure', 'export-credentials', '--format', 'process']);
    const got = JSON.parse(stdout) as { AccessKeyId?: string; SecretAccessKey?: string; SessionToken?: string; Expiration?: string };
    const config = readSesConfig({
      SES_ACCESS_KEY_ID: got.AccessKeyId, SES_SECRET_ACCESS_KEY: got.SecretAccessKey, SES_SESSION_TOKEN: got.SessionToken,
      SES_REGION: env.SES_REGION, SES_CONTACT_LIST: env.SES_CONTACT_LIST,
    });
    if (!config) throw new Error('The AWS CLI has no sign-in to use. Run "aws login" first.');
    kept = { config, until: got.Expiration ? Date.parse(got.Expiration) : Date.now() + 10 * 60_000 };
    return config;
  };
}

function readRecipients(path: string): CampaignRecipient[] {
  return readFileSync(path, 'utf8').split('\n').filter((line) => line.trim()).map((line, index) => {
    const row = JSON.parse(line) as { email?: unknown; first_name?: unknown; audience?: unknown };
    if (typeof row.email !== 'string') throw new Error('Line ' + (index + 1) + ' of the recipients file has no email.');
    return { email: row.email, firstName: typeof row.first_name === 'string' ? row.first_name : undefined, audience: row.audience === 'parent' ? 'parent' : 'student' };
  });
}

function amount(name: string, value: string | undefined, whole: boolean) {
  if (value === undefined) return undefined;
  const number = Number(value);
  if (!(number > 0) || (whole && !Number.isInteger(number))) throw new Error('--' + name + ' takes a ' + (whole ? 'whole ' : '') + 'number above zero.');
  return number;
}

async function main() {
  const { values } = parseArgs({ options: {
    template: { type: 'string' }, recipients: { type: 'string' }, to: { type: 'string' }, 'first-name': { type: 'string' },
    audience: { type: 'string' }, campaign: { type: 'string' }, ledger: { type: 'string' }, send: { type: 'boolean' },
    confirm: { type: 'string' }, limit: { type: 'string' }, rate: { type: 'string' }, headers: { type: 'string' },
    set: { type: 'string', multiple: true }, tracking: { type: 'string' },
  } });
  const template = STARTER_TEMPLATES.find((item) => item.id === values.template);
  if (!template) throw new Error('Pick an email with --template. The choices: ' + STARTER_TEMPLATES.map((item) => item.id).join(', '));
  if (Boolean(values.to) === Boolean(values.recipients)) throw new Error('Give either --recipients <file> or --to <address>.');

  // A test to one address gets a campaign name of its own, so it never counts as the real send.
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}Z$/g, '');
  const campaign = values.campaign ?? (values.to ? template.id + '-test-' + stamp : template.id);
  const ledgerPath = resolve(values.ledger ?? join(values.recipients ? dirname(resolve(values.recipients)) : join(homedir(), '.ignite-email'), campaign + '.ledger.jsonl'));
  for (const path of [values.recipients, ledgerPath]) {
    if (path && insideRepository(path)) throw new Error('Keep ' + path + ' outside this repository: it holds real addresses.');
  }
  const recipients: CampaignRecipient[] = values.to
    ? [{ email: values.to, firstName: values['first-name'], audience: values.audience === 'parent' ? 'parent' : 'student' }]
    : readRecipients(resolve(values.recipients ?? ''));
  const shared: MergeValues = {};
  for (const pair of values.set ?? []) {
    const at = pair.indexOf('=');
    if (at < 1) throw new Error('Write --set as name=value.');
    shared[pair.slice(0, at)] = pair.slice(at + 1);
  }
  const base: Omit<CampaignOptions, 'send'> = {
    campaign, template, recipients, ledger: fileLedger(ledgerPath), credentials: awsSignIn(process.env), values: shared,
    unsubscribeHeaders: values.headers === 'own' ? 'own' : 'ses',
    tracking: values.tracking === 'off' ? undefined : values.tracking ?? TRACKING_SET,
    limit: amount('limit', values.limit, true), perSecond: amount('rate', values.rate, false),
  };

  const plan = await runCampaign({ ...base, send: false });
  console.log('Email: ' + template.name + ' (' + campaign + ')');
  console.log('Listed: ' + plan.listed + '. Bad addresses: ' + plan.invalid + '. Repeats: ' + plan.duplicates + '.');
  console.log('Already sent: ' + plan.alreadySent + '. Held back for a person to check: ' + plan.held + '.');
  console.log('To send now: ' + plan.toSend + '.');
  console.log(base.tracking ? 'Opens and clicks: counted by Amazon SES (' + base.tracking + ').' : 'Opens and clicks: not counted.');
  if (!values.send) { console.log('Dry run: nothing was sent. Add --send to send.'); return; }
  if (plan.toSend === 0) { console.log('Nothing to send.'); return; }
  if (plan.toSend > 1 && values.confirm !== String(plan.toSend)) {
    throw new Error('This would send ' + plan.toSend + ' emails. Nothing was sent. To go ahead, add --confirm ' + plan.toSend + '.');
  }

  const done = await runCampaign({ ...base, send: true, onProgress: (so) => {
    const handled = so.sent + so.unsubscribed + so.failed + so.unknown;
    if (handled % 50 === 0) console.log(handled + ' of ' + plan.toSend + ' handled, ' + so.sent + ' sent.');
  } });
  console.log('Sent: ' + done.sent + '. Unsubscribed, so skipped: ' + done.unsubscribed + '. Failed: ' + done.failed + '. No clear answer: ' + done.unknown + '.');
  if (plan.toSend === 1 && done.sent === 1) console.log('SES message ID: ' + done.lastMessageId);
  if (done.stopped) console.log(done.stopped);
  console.log('Ledger: ' + ledgerPath);
  if (done.stopped || done.failed || done.unknown) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
