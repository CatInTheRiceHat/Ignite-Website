// Step 2. Runs the real translate.js over each course's rendered texts and keeps every text it would look up, in page order.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const R = fileURLToPath(new URL('../../', import.meta.url));
const js = readFileSync(R + 'public/translate/translate.js', 'utf8')
  .replace("if (filled === null && !quiet) missing[n.key] = 1;", "if (filled === null && !quiet) (window.__order = window.__order || []).push(text.replace(/[\\s\\u00a0]+/g, ' ').trim());");
if (!js.includes('window.__order.push') && !js.includes('__order || []).push')) throw new Error('hook not placed');
const css = readFileSync('hub.css', 'utf8');
const items = readFileSync('content.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
const known = new Set(JSON.parse(readFileSync(R + 'src/translate/strings.json', 'utf8')));
const courses = [...new Set(items.map((i) => i.course))];
mkdirSync('strings', { recursive: true });
const browser = await chromium.launch();
async function one(id) {
  const page = await browser.newPage();
  await page.route('**/*', (r) => r.request().url().startsWith('https://x.test/') ? r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head></head><body id="page-course-view-topics" class="course-' + id + '"></body></html>' }) : r.abort());
  await page.goto('https://x.test/');
  await page.addStyleTag({ content: css });
  await page.addScriptTag({ content: js });
  const mine = items.filter((i) => i.course === id && i.visible !== 0 && !i.area.endsWith('typedanswer'));
  const out = await page.evaluate(async (list) => {
    const seen = new Set(), rows = [];
    const T = window.IgniteTranslate;
    const read = async (html, plain) => {
      document.body.innerHTML = '<div>' + html + '</div>';
      document.querySelectorAll('a.autolink').forEach((a) => a.removeAttribute('title'));
      if (plain) { document.querySelectorAll('a.autolink').forEach((a) => a.replaceWith(...a.childNodes)); document.body.normalize(); }
      window.__order = []; await T.use('en'); return window.__order;
    };
    for (const it of list) {
      const linked = await read(it.html, false);
      const plain = it.html.includes('"autolink"') ? await read(it.html, true) : null;
      if (plain && plain.length !== linked.length) throw new Error('order differs in ' + it.cmid);
      linked.forEach((text, i) => {
        if (seen.has(text)) return; seen.add(text);
        rows.push({ text, key: T.normal(text).key, area: it.area, cmid: it.cmid, ...(plain && plain[i] !== text ? { plain: plain[i] } : {}) });
      });
    }
    return rows;
  }, mine);
  await page.close();
  const all = out.length; for (let i = out.length - 1; i >= 0; i--) if (known.has(out[i].key)) out.splice(i, 1);
  writeFileSync(`strings/${id}.json`, JSON.stringify(out, null, 0));
  return [id, all, out.length, out.filter((r) => r.plain).length, out.reduce((n, r) => n + r.text.split(/\s+/).length, 0), Math.max(...out.map((r) => r.text.split('¦').length))];
}
const queue = [...courses], done = [];
await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) done.push(await one(queue.shift())); }));
await browser.close();
done.sort((a, b) => a[0] - b[0]).forEach((d) => console.log(d.join('\t')));
