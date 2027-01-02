// Turns src/translate/<language>.json (English text -> translation) into the small files translate.js loads.
// Run: node scripts/build-translations.mjs   Add --report to list what each language is missing.
// Add --courses <folder> to write the lesson files of the Learning Hub's courses there too, as <folder>/<course id>/<language>.json.
// They are only for the Hub, so they stay out of public/.
// Add --questions as well to put the Try It questions inside the lessons (moodle/local/ignite/questions/) in those files.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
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
    // A sentence with a name in it, such as "Hi, {name}!", keeps its English so the page can find it. It stays even when a
    // language words it the same, because the name itself may be translated.
    if (/\{[a-z]\w*\}/.test(english)) (out['*'] ??= []).push([english, words]);
    else if (words === english) continue;
    else out[key(english)] = words;
  }
  // The page takes the first sentence that fits, so the ones with the most words of their own go first.
  const own = ([english]) => english.replace(/\{\w+\}/g, '').length;
  out['*']?.sort((a, b) => own(b) - own(a));
  writeFileSync(`${root}public/translate/${file}`, JSON.stringify(out));
  console.log(`${file}: ${Object.keys(out).length} translated, ${missing.length} left in English`);
  if (process.argv.includes('--report')) missing.forEach((text) => console.log(`  ${text}`));
}

const folder = process.argv.includes('--courses') && process.argv[process.argv.indexOf('--courses') + 1];
if (folder) {
  const from = `${root}src/translate/courses/`;
  const { courses, unlinked } = JSON.parse(readFileSync(`${from}texts.json`, 'utf8'));
  // Moodle links the name of an activity only for students who can open it, so such a sentence is filed without its link as well.
  const plain = (text) => text.split('¦').reduce((all, piece) => all + (/^[\s.,:;!?)\]’”»…।۔؟،؛።፣፤፥]/.test(piece) || /[\s(\[‘“«]$/.test(all) ? '' : ' ') + piece);
  const withQuestions = process.argv.includes('--questions');
  // A question, its answers and what is said to each of them.
  const asked = (value, name) => typeof value === 'string' ? (/^(ask|text|why|hint)$/.test(name) ? [value] : [])
    : Object.entries(value ?? {}).flatMap(([key, inner]) => asked(inner, Array.isArray(value) ? name : key));
  for (const file of readdirSync(from).filter((name) => name !== 'texts.json' && name.endsWith('.json')).sort()) {
    const translated = JSON.parse(readFileSync(from + file, 'utf8'));
    const answers = withQuestions ? JSON.parse(readFileSync(`${root}src/translate/questions/${file}`, 'utf8')) : {};
    for (const [id, texts] of Object.entries(courses)) {
      const out = {};
      const filed = new Map();
      let missing = 0;
      const add = (english, words) => {
        const code = key(english);
        if (filed.has(code) && filed.get(code) !== english) throw new Error(`Two texts share a code: ${english}`);
        filed.set(code, english);
        if (words !== english) out[code] = words;
      };
      for (const english of texts) {
        const words = translated[english];
        if (!words) { missing += 1; continue; }
        if (words.split('¦').length !== english.split('¦').length) {
          bad += 1;
          console.error(`courses/${file}: pieces do not match\n  ${english}\n  ${words}`);
          continue;
        }
        add(english, words);
      }
      for (const [english, linked] of Object.entries(unlinked)) {
        // Chinese, Japanese and Thai write no spaces between words, so their pieces already hold the spaces they need.
        if (texts.includes(linked) && translated[linked]) add(english, /^(zh|ja|th)\.json$/.test(file) ? translated[linked].replaceAll('¦', '') : plain(translated[linked]));
      }
      const questions = `${root}moodle/local/ignite/questions/${id}.json`;
      if (withQuestions && existsSync(questions)) {
        for (const english of new Set(asked(JSON.parse(readFileSync(questions, 'utf8'))))) {
          if (translated[english] && texts.includes(english) || strings.includes(english)) continue;
          if (answers[english]) add(english, answers[english]); else missing += 1;
        }
      }
      mkdirSync(`${folder}/${id}`, { recursive: true });
      writeFileSync(`${folder}/${id}/${file}`, JSON.stringify(out));
      if (missing) console.log(`course ${id}, ${file}: ${missing} of ${texts.length} left in English`);
    }
  }
}
if (bad) process.exitCode = 1;
