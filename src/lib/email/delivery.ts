import { DEFAULT_SENDER } from './brand';
import { renderEmail, type RenderOptions } from './render';
import type { Audience, EmailTemplate, Recipient } from './types';

// Delivery is kept apart from editing, rendering, storage and recipients. Email Studio never
// sends anything: the only provider here reports that sending is not connected. When Amazon SES
// approves production access, an SES provider implements EmailDeliveryProvider (on the server,
// where the AWS credentials live) and the rest of Email Studio stays as it is.

export const SES_PLAN = {
  provider: 'Amazon SES',
  region: 'us-east-2',
  regionName: 'US East (Ohio)',
  sender: DEFAULT_SENDER,
  connected: false,
} as const;

export interface OutboundEmail {
  from: string;
  replyTo?: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  headers: Record<string, string>;
}

export interface DeliveryResult { status: 'sent' | 'not-connected' | 'failed'; messageId?: string; detail?: string }

export interface EmailDeliveryProvider {
  readonly id: string;
  readonly connected: boolean;
  send(message: OutboundEmail): Promise<DeliveryResult>;
}

export const notConnectedProvider: EmailDeliveryProvider = {
  id: 'not-connected',
  connected: false,
  send: async () => ({ status: 'not-connected', detail: 'Sending is switched off until Amazon SES approves production access.' }),
};

export function formatSender(name: string, email: string): string {
  const clean = name.trim().replace(/["\r\n]/g, '');
  return clean ? `${/[,;<>@()]/.test(clean) ? `"${clean}"` : clean} <${email.trim()}>` : email.trim();
}

type AssetOptions = Pick<RenderOptions, 'assetBase' | 'resolveAsset'>;

/** One finished message for one recipient, with the unsubscribe headers inbox providers look for. */
export function buildOutboundEmail(template: EmailTemplate, recipient: Recipient, options: AssetOptions = {}): OutboundEmail {
  const rendered = renderEmail(template, { ...options, audience: recipient.audience, tokens: 'merge', values: recipient.values, colorScheme: 'auto' });
  const unsubscribe = recipient.values.unsubscribe_link?.trim();
  return {
    from: formatSender(template.senderName, template.senderEmail),
    ...(template.replyTo.trim() ? { replyTo: template.replyTo.trim() } : {}),
    to: recipient.email,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    headers: unsubscribe ? { 'List-Unsubscribe': `<${unsubscribe}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : {},
  };
}

export const slug = (name: string) => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'email';

export interface SesTemplate { TemplateName: string; TemplateContent: { Subject: string; Html: string; Text: string } }

/**
 * The template in the shape Amazon SES stores (CreateEmailTemplate in the SES v2 API). Merge fields
 * become SES variables, and each fallback becomes an {{#if}} block so a missing value never stops a send.
 * With sesUnsubscribe, the unsubscribe link uses SES's own subscription management placeholder.
 */
export function buildSesTemplate(template: EmailTemplate, audience: Audience, options: AssetOptions & { sesUnsubscribe?: boolean } = {}): SesTemplate {
  const rendered = renderEmail(template, { ...options, audience, tokens: 'ses', colorScheme: 'auto' });
  return {
    TemplateName: `ignite-${slug(template.name)}-${audience}`,
    TemplateContent: { Subject: rendered.subject, Html: rendered.html, Text: rendered.text },
  };
}
