import { normalizeTemplate } from './blocks';
import type { TemplateStore } from './store';
import { RETIRED_STARTER_IDS, STARTER_TEMPLATES } from './templates';
import type { EmailTemplate } from './types';
import type { AssetStore, UploadedAsset } from './uploads';

/**
 * Email Studio inside Moodle. Templates and uploaded pictures are kept by the local_ignite_emails
 * plugin, so everyone who may open Email Studio shares one library. Nothing here sends email.
 */
export interface MoodleConnection {
  /** Moodle's web service address for signed-in pages: <site>/lib/ajax/service.php */
  service: string;
  /** The signed-in person's session key, which Moodle checks on every call. */
  sesskey: string;
  /** Where to ask for a fresh session key after signing in again, so open work can still be saved. */
  renew?: string;
}

export const MOODLE_FUNCTION = 'local_ignite_emails_request';

/** One call to the plugin: an action name and its details in, the answer out. */
export type MoodleCall = <T>(action: string, payload?: unknown) => Promise<T>;

interface MoodleAnswer { error?: boolean | string; errorcode?: string; data?: string; exception?: { message?: string; errorcode?: string } }

const SIGNED_OUT = ['servicerequireslogin', 'requireloginerror', 'invalidsesskey', 'sessionerroruser'];

export function createMoodleCall(connection: MoodleConnection, fetcher: typeof fetch = (...args) => fetch(...args)): MoodleCall {
  let sesskey = connection.sesskey;
  const send = async (action: string, payload: unknown): Promise<MoodleAnswer | null> => {
    let response: Response;
    try {
      response = await fetcher(`${connection.service}?sesskey=${encodeURIComponent(sesskey)}&info=${MOODLE_FUNCTION}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([{ index: 0, methodname: MOODLE_FUNCTION, args: { action, payload: JSON.stringify(payload) } }]),
      });
    } catch {
      throw new Error('Moodle could not be reached. Check your connection and try again.');
    }
    let body: unknown;
    try { body = await response.json(); } catch { body = null; }
    return (Array.isArray(body) ? body[0] : body) as MoodleAnswer | null;
  };
  const code = (answer: MoodleAnswer | null) => answer?.exception?.errorcode ?? answer?.errorcode ?? '';
  // Signing in again gives a new session key. If the person has done that in another tab, pick it up
  // here, so the work on screen can be saved without reloading the page and losing it.
  const renewed = async (): Promise<boolean> => {
    if (!connection.renew) return false;
    try {
      const fresh = (await (await fetcher(connection.renew, { credentials: 'same-origin' })).json()) as { sesskey?: unknown };
      if (typeof fresh.sesskey !== 'string' || !fresh.sesskey) return false;
      sesskey = fresh.sesskey;
      return true;
    } catch {
      return false;
    }
  };
  return async <T,>(action: string, payload: unknown = {}): Promise<T> => {
    let answer = await send(action, payload);
    if (SIGNED_OUT.includes(code(answer)) && (await renewed())) answer = await send(action, payload);
    if (!answer || answer.error || typeof answer.data !== 'string') {
      if (SIGNED_OUT.includes(code(answer))) throw new Error('Your Moodle sign-in has ended. Sign in to Moodle again in another tab, then come back and try again.');
      const message = answer?.exception?.message ?? (typeof answer?.error === 'string' ? answer.error : '');
      throw new Error(message || 'Moodle could not do that. Reload the page and try again.');
    }
    return JSON.parse(answer.data) as T;
  };
}

/** The template travels as JSON text both ways, so Moodle stores exactly what the editor wrote. */
interface StoredTemplate { id: string; revision: number; modified: number; template: string }
interface StoredLibrary { templates: StoredTemplate[]; removed: string[] }

const stamp = (seconds: number) => new Date(seconds * 1000).toISOString();

/**
 * The shared template library. A starter nobody has saved yet comes from the code, so it never needs
 * installing; one that is deleted is remembered as removed until "Restore starter templates" is used.
 * Each template carries the saved version it was read from. A save names that version, and Moodle
 * refuses it if someone else saved in between, however recently this page last looked at the library.
 */
export function createMoodleTemplateStore(call: MoodleCall, starters: EmailTemplate[] = STARTER_TEMPLATES, retired: readonly string[] = RETIRED_STARTER_IDS): TemplateStore {
  const read = async (): Promise<EmailTemplate[]> => {
    const library = await call<StoredLibrary>('list');
    const saved: EmailTemplate[] = [];
    for (const row of library.templates) {
      if (retired.includes(row.id)) continue;
      let template: EmailTemplate;
      try { template = JSON.parse(row.template) as EmailTemplate; } catch { continue; }
      saved.push(normalizeTemplate({ ...template, id: row.id, updatedAt: stamp(row.modified), revision: row.revision }));
    }
    const untouched = starters.filter((starter) => !library.removed.includes(starter.id) && !saved.some((template) => template.id === starter.id));
    return [...saved, ...structuredClone(untouched)];
  };
  return {
    list: read,
    save: async (template) => {
      const { revision: base = 0, ...clean } = normalizeTemplate(template);
      const row = await call<{ revision: number; modified: number }>('save', { id: clean.id, base, template: JSON.stringify(clean) });
      return { ...clean, updatedAt: stamp(row.modified), revision: row.revision };
    },
    remove: async (id) => {
      await call('remove', { id, starter: starters.some((starter) => starter.id === id) });
    },
    restoreStarters: async () => {
      await call('restore', { ids: starters.map((starter) => starter.id) });
      return read();
    },
  };
}

interface StoredPicture { id: string; name: string; type: string; url: string; width: number; height: number; bytes: number; created: number }

const picture = (row: StoredPicture): UploadedAsset => ({
  id: row.id, name: row.name, type: row.type, url: row.url, dataUrl: '', width: row.width, height: row.height, bytes: row.bytes, createdAt: stamp(row.created),
});

/** Uploaded pictures, saved in Moodle and served from a web address that works in a sent email. */
export function createMoodleAssetStore(call: MoodleCall): AssetStore {
  return {
    list: async () => (await call<StoredPicture[]>('pictures')).map(picture),
    add: async (asset) => picture(await call<StoredPicture>('addpicture', { name: asset.name, content: asset.dataUrl.slice(asset.dataUrl.indexOf(',') + 1) })),
    remove: async (id) => { await call('removepicture', { id }); },
  };
}
