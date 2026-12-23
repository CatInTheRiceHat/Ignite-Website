// What the "Try Sol" panel on the website may send. The languages match the ones in the courses.
export const TRY_MODES = ['ask', 'explain', 'simpler', 'example', 'translate', 'stuck', 'draft'] as const;
export type TryMode = typeof TRY_MODES[number];

export const TRY_LIMITS = { message: 1000, selection: 1000, draft: 3000 } as const;

export const SOL_LANGUAGES: Record<string, string> = {
  English: 'English', Urdu: 'اردو', Hindi: 'हिन्दी', Bangla: 'বাংলা', Arabic: 'العربية', Amharic: 'አማርኛ', Nepali: 'नेपाली',
  French: 'Français', Swahili: 'Kiswahili', Hausa: 'Hausa', Persian: 'فارسی', Uzbek: 'Oʻzbekcha', Telugu: 'తెలుగు',
};

export interface TryRequest { course: string; mode: TryMode; message?: string; selection?: string; draft?: string; hintLevel?: 1 | 2 | 3; language?: string }
export interface TryReply {
  status: 'ok' | 'refused';
  answer: string;
  feedback: { strength: string; improve: string; question: string } | null;
  concern: 'none' | 'support' | 'urgent';
}
