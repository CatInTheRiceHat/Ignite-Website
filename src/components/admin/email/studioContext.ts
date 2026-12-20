import { createContext, useContext } from 'react';
import type { Audience, EmailTemplate, TemplateAudience, TemplateStatus } from '../../../lib/email/types';
import type { UploadedAsset } from '../../../lib/email/uploads';

export { EMAIL_STUDIO_PATH } from '../../../config/emailStudio';

export const STATUS_LABEL: Record<TemplateStatus, string> = { draft: 'Draft', review: 'Ready for review' };
export const AUDIENCE_LABEL: Record<TemplateAudience, string> = { both: 'Students and parents', student: 'Students', parent: 'Parents' };

/** The audience a template is shown as wherever only one version fits, such as a thumbnail. */
export const firstAudience = (template: EmailTemplate): Audience => (template.audience === 'parent' ? 'parent' : 'student');

/** Where Email Studio is running. The website keeps work in the browser; Moodle keeps it for the whole team. */
export interface StudioEnvironment {
  /** Where templates and uploads are kept, for the wording on screen. */
  storage: 'browser' | 'moodle';
  /** The site Ignite's own artwork is loaded from. Empty means the site Email Studio is on. */
  assetBase: string;
  /** A way back to the page that opened Email Studio. */
  exit?: { href: string; label: string };
}

export const BROWSER_ENVIRONMENT: StudioEnvironment = { storage: 'browser', assetBase: '' };

export interface Studio {
  /** False until templates and uploads have been read from where they are kept. */
  ready: boolean;
  /** Set when templates could not be read, with what to do about it. */
  problem: string | null;
  environment: StudioEnvironment;
  /** The site to load Ignite's artwork from when drawing an email on screen. */
  artworkBase: string;
  templates: EmailTemplate[];
  uploads: UploadedAsset[];
  save(template: EmailTemplate): Promise<EmailTemplate>;
  createBlank(): Promise<EmailTemplate>;
  duplicate(template: EmailTemplate): Promise<EmailTemplate>;
  remove(id: string): Promise<void>;
  restoreStarters(): Promise<number>;
  addUpload(file: File): Promise<UploadedAsset>;
  removeUpload(id: string): Promise<void>;
  /** Turns upload:<id> into something a browser can show. Other paths return undefined. */
  resolveAsset(src: string): string | undefined;
  /** A full address for any picture, for thumbnails in the editor's own controls. */
  assetUrl(src: string): string;
  notify(message: string, tone?: 'ok' | 'error'): void;
}

export const StudioContext = createContext<Studio | null>(null);

export function useStudio(): Studio {
  const studio = useContext(StudioContext);
  if (!studio) throw new Error('useStudio must be used inside StudioProvider.');
  return studio;
}

/** The words to show for something that went wrong. Saving to a server can fail in ways saving to the browser cannot. */
export const explain = (error: unknown, fallback = 'That didn’t work. Try again.') => (error instanceof Error && error.message ? error.message : fallback);

export function relativeTime(iso: string, now = Date.now()): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return '';
  const minutes = Math.round((now - then) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
