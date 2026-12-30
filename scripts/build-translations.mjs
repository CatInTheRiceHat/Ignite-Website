// Turns src/translate/<language>.json (English text -> translation) into the small files translate.js loads.
// Run: node scripts/build-translations.mjs   Add --report to list what each language is missing.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = fileURLToPath(new URL('..', import.meta.url));
const window = {};
// The page script itself files the text, so both sides always agree on the codes.
vm.runInNewContext(readFileSync(`${root}public/translate/translate.js`, 'utf8'), {
  window, document: { currentScript: null, readyState: 'loading', addEventListener() {} }, WeakMap, Set, Math, String,
});
const { key } = window.IgniteTranslate;
// Already in the script's own form: numbers and email addresses as {1}, {2}, and pieces of a sentence joined by "¦".
const strings = JSON.parse(readFileSync(`${root}src/translate/strings.json`, 'utf8'));
const codes = new Map();
for (const text of strings) {
  const code = key(text);
  if (codes.has(code)) throw new Error(`Two texts share a code: ${text}`);
  codes.set(code, text);
}

const marks = (text) => (text.match(/\{\w+\}/g) ?? []).sort().join();
let bad = 0;
for (const file of readdirSync(`${root}src/translate`).filter((name) => name !== 'strings.json' && name.endsWith('.json')).sort()) {
  const translated = JSON.parse(readFileSync(`${root}src/translate/${file}`, 'utf8'));
  const out = {};
  const missing = [];
  for (const english of strings) {
    const words = translated[english];
    if (!words) { missing.push(english); continue; }
    if (marks(words) !== marks(english) || words.split('¦').length !== english.split('¦').length) {
      bad += 1;
      console.error(`${file}: numbers or pieces do not match\n  ${english}\n  ${words}`);
      continue;
    }
    if (words === english) continue;
    // A sentence with a name in it, such as "Hi, {name}!", keeps its English so the page can find it.
    if (/\{[a-z]\w*\}/.test(english)) (out['*'] ??= []).push([english, words]);
    else out[key(english)] = words;
  }
  // The page takes the first sentence that fits, so the ones with the most words of their own go first.
  const own = ([english]) => english.replace(/\{\w+\}/g, '').length;
  out['*']?.sort((a, b) => own(b) - own(a));
  writeFileSync(`${root}public/translate/${file}`, JSON.stringify(out));
  console.log(`${file}: ${Object.keys(out).length} translated, ${missing.length} left in English`);
  if (process.argv.includes('--report')) missing.forEach((text) => console.log(`  ${text}`));
}
if (bad) process.exitCode = 1;
