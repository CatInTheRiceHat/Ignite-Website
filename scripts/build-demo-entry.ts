import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pageMetadata } from '../src/config/pageMetadata';

// Canonical pages get their own metadata before JavaScript executes.
// Reuse Vite's emitted shell so script hashes and the existing app stay identical.
const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
// Pages people reach from an email or after a form. Search engines leave them out.
const unlisted = ['/confirmation', '/thank-you', '/donate/thank-you', '/unsubscribe'];
const shell = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
for (const [path, metadata] of Object.entries(pageMetadata)) {
  if (path === '/' || path === '/thank-you') continue;
  let html = shell;
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${escape(metadata.title)}</title>`);
  const meta = [
    ['name', 'description', metadata.description],
    ['property', 'og:title', metadata.title],
    ['property', 'og:description', metadata.description],
    ['property', 'og:url', `https://ignitefindyourfire.org${path}`],
  ] as const;
  for (const [attribute, key, value] of meta) {
    html = html.replace(new RegExp(`<meta\\s+${attribute}="${key}"[^>]*>`), `<meta ${attribute}="${key}" content="${escape(value)}" />`);
  }
  html = html.replace(/<link\s+rel="canonical"[^>]*>/, `<link rel="canonical" href="https://ignitefindyourfire.org${path}" />`);
  if (unlisted.includes(path)) html = html.replace('</head>', '<meta name="robots" content="noindex" />\n  </head>');
  const directory = new URL(`../dist${path}/`, import.meta.url);
  await mkdir(directory, { recursive: true });
  await writeFile(new URL('index.html', directory), html);
}

const publicPaths = Object.keys(pageMetadata).filter(path => !unlisted.includes(path));
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${publicPaths.map(path => `  <url><loc>https://ignitefindyourfire.org${escape(path)}</loc></url>`).join('\n')}
</urlset>
`;
await writeFile(new URL('../dist/sitemap.xml', import.meta.url), sitemap);
