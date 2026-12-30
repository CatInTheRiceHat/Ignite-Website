export const SUGGESTION_LIMITS = { idea: 120, details: 1000 } as const;

export type Suggestion = { idea: string; details: string };

/** The idea and the optional details, tidied up, or null when the idea is missing or either one is too long. */
export function readSuggestion(value: unknown): Suggestion | null {
  const { idea, details = '' } = (value && typeof value === 'object' ? value : {}) as { idea?: unknown; details?: unknown };
  if (typeof idea !== 'string' || typeof details !== 'string') return null;
  const clean = { idea: idea.replace(/\s+/g, ' ').trim(), details: details.trim() };
  return clean.idea && clean.idea.length <= SUGGESTION_LIMITS.idea && clean.details.length <= SUGGESTION_LIMITS.details ? clean : null;
}
