import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildHubEmail, buildHubReminder, HUB_FAMILY, HUB_REMINDER, HUB_WELCOME, hubEmailFile } from '../server/email/hubWelcome';

// Draws the emails the Learning Hub sends by itself. Run it after changing the "Student onboarding", "Parent onboarding",
// "Course completion congratulations" or "Gift code for a donor" starter, one of the "Family referrals" starters, or
// server/email/finish-account.json (the reminder to finish signing up): npm run build:welcome-emails. It sends nothing.

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
for (const { starter, audience, file } of [...HUB_WELCOME, ...HUB_FAMILY]) {
  const path = join(ROOT, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, hubEmailFile(buildHubEmail(starter, audience)));
  console.log(`${starter} -> ${file}`);
}
writeFileSync(join(ROOT, HUB_REMINDER.file), hubEmailFile(buildHubReminder()));
console.log(`finish-account -> ${HUB_REMINDER.file}`);
