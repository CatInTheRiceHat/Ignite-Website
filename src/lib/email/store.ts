import { cloneBlock, newId, normalizeTemplate } from './blocks';
import { RETIRED_STARTER_IDS, STARTER_TEMPLATES } from './templates';
import type { EmailTemplate } from './types';

/**
 * Where templates are kept. Email Studio uses this browser's storage for now. A shared database
 * can take its place later by providing these same four methods; nothing else needs to change.
 */
export interface TemplateStore {
  list(): Promise<EmailTemplate[]>;
  /** Save a template and stamp the time it changed. */
  save(template: EmailTemplate): Promise<EmailTemplate>;
  remove(id: string): Promise<void>;
  /** Put back any starter template that has been deleted. Edited starters are left alone. */
  restoreStarters(): Promise<EmailTemplate[]>;
}

export const TEMPLATE_STORAGE_KEY = 'ignite:email-studio:templates:v1';

interface Saved { version: 1; templates: EmailTemplate[] }
type KeyValue = Pick<Storage, 'getItem' | 'setItem'>;

export function createLocalTemplateStore(storage: KeyValue, starters: EmailTemplate[] = STARTER_TEMPLATES, retired: readonly string[] = RETIRED_STARTER_IDS): TemplateStore {
  const read = (): EmailTemplate[] => {
    try {
      const saved = JSON.parse(storage.getItem(TEMPLATE_STORAGE_KEY) ?? 'null') as Saved | null;
      if (saved && Array.isArray(saved.templates)) return saved.templates.filter((template) => !retired.includes(template?.id)).map(normalizeTemplate);
    } catch {
      // Unreadable data is treated as a first visit. Nothing is overwritten until something is saved.
    }
    return structuredClone(starters);
  };
  const write = (templates: EmailTemplate[]) => {
    try {
      storage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify({ version: 1, templates } satisfies Saved));
    } catch {
      throw new Error('This browser’s storage is full or switched off, so the template could not be saved.');
    }
  };
  return {
    list: async () => read(),
    save: async (template) => {
      const saved = { ...normalizeTemplate(template), updatedAt: new Date().toISOString() };
      const templates = read();
      const index = templates.findIndex((existing) => existing.id === saved.id);
      if (index >= 0) templates[index] = saved;
      else templates.unshift(saved);
      write(templates);
      return saved;
    },
    remove: async (id) => write(read().filter((template) => template.id !== id)),
    restoreStarters: async () => {
      const templates = read();
      const missing = starters.filter((starter) => !templates.some((template) => template.id === starter.id));
      if (missing.length) write([...templates, ...structuredClone(missing)]);
      return read();
    },
  };
}

/** A copy with its own ids, named "… copy" and set back to draft. */
export function duplicateTemplate(template: EmailTemplate, existingNames: string[] = []): EmailTemplate {
  const now = new Date().toISOString();
  const base = `${template.name.replace(/ copy( \d+)?$/, '')} copy`;
  let name = base;
  for (let count = 2; existingNames.includes(name); count++) name = `${base} ${count}`;
  // A copy is a new template: it does not carry the saved version of the one it was made from.
  return { ...structuredClone(template), id: newId(), name, status: 'draft', blocks: template.blocks.map(cloneBlock), createdAt: now, updatedAt: now, revision: undefined };
}
