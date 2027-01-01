// Ignite, Jan 1: copies of the open courses' worksheets and slides in 16 more languages, and new slide copies in the first 14.
// Never edits the originals. Texts are in the tab T30. Order: setup30, test30, start30 (repeats by timer until done).
const L30 = [["ar", "العربية", "Arabic"], ["bn", "বাংলা", "Bangla"], ["es", "Español", "Spanish"], ["fa", "فارسی", "Persian"], ["fil", "Filipino", "Filipino"], ["fr", "Français", "French"], ["hi", "हिन्दी", "Hindi"], ["id", "Indonesia", "Indonesian"], ["ne", "नेपाली", "Nepali"], ["sw", "Kiswahili", "Swahili"], ["ur", "اردو", "Urdu"], ["am", "አማርኛ", "Amharic"], ["ja", "日本語", "Japanese"], ["zh", "简体中文", "Chinese"], ["pt", "Português", "Portuguese"], ["ru", "Русский", "Russian"], ["de", "Deutsch", "German"], ["it", "Italiano", "Italian"], ["pl", "Polski", "Polish"], ["uk", "Українська", "Ukrainian"], ["tr", "Türkçe", "Turkish"], ["vi", "Tiếng Việt", "Vietnamese"], ["ko", "한국어", "Korean"], ["th", "ไทย", "Thai"], ["ms", "Melayu", "Malay"], ["ta", "தமிழ்", "Tamil"], ["te", "తెలుగు", "Telugu"], ["mr", "मराठी", "Marathi"], ["pa", "ਪੰਜਾਬੀ", "Punjabi"], ["ha", "Hausa", "Hausa"]];
const F30 = [
["1W-cyeg-FTvXjZPHRFb8TSNMZ4m-L2ifS6tvzyul7iCo", "d", "Economics - Career Explorer", "Economics", 0],
["1jyZRQiVDi7Ih7k3xyburFh5fCmyKiRWG2qFg0VVFYNQ", "d", "Economics - Letter to My Future Self", "Economics", 0],
["1DZS1HsOLaBSuU92vcoCFK_FztaQLLP2UTMefaQCQJkg", "d", "Economics - Money Lab 1: The $50 Decision", "Economics", 0],
["1rtga2zIjaWN8SV6VBopYX3rlKBEEsSUV5QmTT6Eo9lM", "d", "Economics - Money Lab 2: The Sneaker Drop", "Economics", 0],
["1Zc-hAK5P9D9QZv7hpma8hYqZEmouVCpJMm2E-v8Auuk", "d", "Economics - Money Lab 3: My Start-Up Pitch", "Economics", 0],
["1ul5DzLuWTldhWsYnprRkiR7S55un_Xz_Kfq4VObNv9s", "d", "Economics - Money Lab 4: My Monthly Budget", "Economics", 0],
["1dPTfjrXVrZv0qKU7UQfBJ1ydAXIXFW0Bh6jCP1zgK6U", "d", "Economics - Money Lab 5: Smart Shopper Showdown", "Economics", 0],
["1bfvVtpIv3yFFO9_fI1sA0cRK2TzHNB4aa_ezOY8tUKg", "s", "Economics - My Money Plan Template", "Economics", 0],
["1q4LZQdyJWCij6aCzBXYiqPNEx35QsbvKF82zajurYq8", "d", "Economics - Price Watch", "Economics", 0],
["1qUQfbWb7wZjWR-xNnE69YlOVk6tpUnAfTmV8e5XM7X8", "d", "Economics - Scam Alert Poster", "Economics", 0],
["1gjaTJGcthj3HkZVU-XAAViFCtEsdxfSfKa05d6ak8PE", "d", "Economics - Spending Detective", "Economics", 0],
["1vunZtQDeH0SBwCDpRikSaUUDRyhkRD6nxOu_b-FKyUM", "s", "Economics - Week 1 Slideshow: Every Choice Has a Cost", "Economics", 1],
["1lrLBJIRP9RvnOzdPoXRf15wVWbExYvI3uk88b1cpREU", "s", "Economics - Week 2 Slideshow: Why Do Prices Change?", "Economics", 1],
["1IapYIDIPs60XEFvX9xf8ueR08mg3yUsYigbdK6hDNiw", "s", "Economics - Week 3 Slideshow: Making Money", "Economics", 1],
["1Ba__c_00QxqYq6Fq0juTrd05gf0SQFoNKl5uc_ycMqU", "s", "Economics - Week 4 Slideshow: Tell Your Money Where to Go", "Economics", 1],
["1iXCVHgPamz9qYX_aUFi7IKKMhTJDKIJArrHjeH_XnW0", "s", "Economics - Week 5 Slideshow: Be Money Smart", "Economics", 1],
["1m1x1SQjELBvphtAPmhtBgy4TblnqchkrMRZP75J9F60", "s", "Economics - Week 6 Slideshow: My Money Plan", "Economics", 1],
["10dCTRQWtrNvT8yjmuk4rTrKmHo0jRFSOUL-tAioJh5o", "s", "Stock Market & Investing Basics", "Investing", 1],
["1PU6XohiWheO211Z8LQS7ASWvTBRTYP4DFWOreatkI10", "s", "What Is the Stock Market?", "Investing", 1],
["1uigtxZGlGRXL4yRdO-1uVnIAR81ydqbFhHwAXLQ04Zo", "d", "Leadership - Case Study 1: The First Meeting", "Leadership", 0],
["1Y__k4-_gG5WujHsLCwVFk3c2FkbpU9QCtTPvx-KBb_k", "d", "Leadership - Case Study 2: The Group Chat Mix-Up", "Leadership", 0],
["1Eupklki2EYp2MPpLXvWEjsp8SFmLwgRIu_kbkTijO9c", "d", "Leadership - Case Study 3: Who Does What?", "Leadership", 0],
["1PHR7oP9ueJoYJkJiqkf1RVouB0WQi1UuLyFKdV2Fl60", "d", "Leadership - Case Study 4: The Poster Problem", "Leadership", 0],
["1DuK_EIFmG3BtEtVGu8zr1kZp-WGz0NF5TbNFgO5ipgQ", "d", "Leadership - Case Study 5: Fixing the Poster Problem", "Leadership", 0],
["1H-nqxEslcIktcqS8QmO2tjB9jfN5rdK2qKcFKKjE7eo", "d", "Leadership - Club Launch Leadership Plan Template", "Leadership", 0],
["1h0ytdFrS4wgAmZsE3jAWOGkU6lkt5bW0WDN71BxMzr0", "d", "Leadership - Club Launch: Teammate Cards", "Leadership", 0],
["120ucV-WgIw19R7sROpzRlygdKP-TjVVXL3AMbF9Wqnw", "s", "Leadership - Week 1 Slideshow: What Makes a Leader?", "Leadership", 1],
["1CfK0muNjK85Sm-6guS0fdWn-2enQgrYAVHPglH71scw", "s", "Leadership - Week 2 Slideshow: Communicating Like a Leader", "Leadership", 1],
["1yXEVP8RATCZfMxbtLeZvnG6uIc_he_Ur605qhV6x40Y", "d", "Leadership - Week 2 Teammate Cards: How Your Team Communicates", "Leadership", 0],
["1CDiWAPmzRegh2cQxu4JWt8r1ttqOU1VmTlirA4VtCjM", "s", "Leadership - Week 3 Slideshow: Building a Strong Team", "Leadership", 1],
["1FMyID3QiymEWEJOuLpUIi-rpbC4VdeCey_uuJR9oOwg", "d", "Leadership - Week 3 Teammate Cards: Strengths and Roles", "Leadership", 0],
["1mshQzAs-ZceEdW0nkqCcCQqIfZT9DpZ5l7HM5GoBdkA", "s", "Leadership - Week 4 Slideshow: Understanding Conflict", "Leadership", 1],
["1NCc2hrx152N0SlG_U6zvsiMtYy3P3GKZawDnIE91bEQ", "d", "Leadership - Week 4 Teammate Cards: How Each Teammate Handles Conflict", "Leadership", 0],
["1k77PJRQ3kbKSgt1JxnFS2hUSR_x5oqkGGo73iImKck4", "s", "Leadership - Week 5 Slideshow: Working It Out", "Leadership", 1],
["14aDsOZP0sbbKGCoa_7_I1Ir39D7tzavys20MiF_NG-o", "d", "Leadership - Week 5 Teammate Cards: The Day After the Post", "Leadership", 0],
["1vTMll_LJ-IDzViPveg5OCrTXqdZYKHz51YjwBGj5N4I", "s", "Leadership - Week 6 Slideshow: Putting It All Together", "Leadership", 1],
["1cNi3t0HQNz3ZL8rOhQm6Ae4274u05IlZvDIklNDvk1o", "d", "Week 1 Study Guide: Self-Direction & Current Patterns", "Productivity", 0],
["16HqvnBj_rAZM4K9nWPXaBUz_TEcsHdCXs7Lv5ueGTco", "d", "Week 2 Study Guide: Goals & Personal Responsibility", "Productivity", 0],
["1qxXdu1oZSVrFJtHSTKgSCdsQRZQkU_Zh8DwWt-W9bHI", "d", "Week 3 Study Guide: Priorities & Deliberate Time Use", "Productivity", 0],
["1uqNHOveuhhPvjV6Z1Uomx7pSyU3D4iFO7lmi6-SjchE", "d", "Week 4 Study Guide: Follow-Through & Overcoming Procrastination", "Productivity", 0],
["1FZM-kqoqTzmfRtQFycJszYmOUyfIX8wgfa9enI4OgWI", "d", "Week 5 Study Guide: Practice, Skill Building & Tools", "Productivity", 0],
["1-lstyQ5v1BJOIFgZWbyd5vYNxT-Ep0V7JpIOrQnYlQs", "d", "Week 6 Study Guide: Habits, Energy & Your Productivity System", "Productivity", 0],
["1t6gG70jXQMUIyOtaBWBiKZeWxfL_znuTs__MIRA7vyA", "d", "Relationships - Case Study 1: The Borrowed Hoodie", "Relationships", 0],
["1WusUevQehUDVW94XvQUxr_vSiUzU2nrWFuBj4PHeCc4", "d", "Relationships - Case Study 2: The Homework Favor", "Relationships", 0],
["16PXnlrMcdcyO5hmxEzvV5RkU45yEku-sv6PWZZVgvrg", "d", "Relationships - Case Study 3: The Joke That Went Too Far", "Relationships", 0],
["1iLPOn-PBdwJ3GfLZVgTG8-e8IUUeRoFegIAuj-EPn5M", "d", "Relationships - Case Study 4: The Lunch Table", "Relationships", 0],
["1ZWKz1cV3ACkUT3n8w_PeKiwldyD-q_OsxbAW6UhYpHo", "d", "Relationships - Case Study 5: The Screenshot", "Relationships", 0],
["19HVvHY9Y6CyCKEJvJC3u116aPAdnEwadP6LPpxf-69k", "s", "Relationships - Playbook Slides Template", "Relationships", 0],
["1DOTbDAUNR3ITsAnFecsdciTxJroBvI7B01eZUeGIcLM", "d", "Relationships - Week 1 Friend Cards: Meet the Friend Group", "Relationships", 0],
["1_zflNWf2lY7VFrNE3RxykVr9BJLS6B6Ezk28Ukmlso8", "s", "Relationships - Week 1 Slideshow: What Are Boundaries?", "Relationships", 1],
["1PTmHECfyxkA9WOCuQZv8F2x0pqjLPOKpVExeRWPgdBk", "d", "Relationships - Week 2 Friend Cards", "Relationships", 0],
["1KSAWrD_UgHItPL3ntm9kUq_gj37q3h6HNc-QEroObXQ", "s", "Relationships - Week 2 Slideshow: Speaking Up for Yourself", "Relationships", 1],
["1R9qPPlm4bsB_W-fZ2hV6tgAEidkyYQRjMkJ-X9TzH4k", "d", "Relationships - Week 3 Friend Cards", "Relationships", 0],
["1ggH3hCfWnhQyJaCBE-WnCz1U5yY15JSx4YNYATMIc2U", "s", "Relationships - Week 3 Slideshow: Reading the Room", "Relationships", 1],
["16nKwNVJuXr-E63mItK6kZVvXtNMWV7dG_KNhkIRrpVM", "d", "Relationships - Week 4 Friend Cards", "Relationships", 0],
["192Yt1yKi6nB6VPKUOCzt2uDiD6hrDL2qCnWcA3yPZc0", "s", "Relationships - Week 4 Slideshow: Friendship Skills", "Relationships", 1],
["16iRZ6T8u7R5K6FXo3bpBc6jvq9t1fl0mEpRUtWpPUaI", "d", "Relationships - Week 5 Friend Cards", "Relationships", 0],
["1Kl9Kzn_eKpoT_C1fXI_7gMCtSGpQ6DTa6UbYgmfW8hY", "s", "Relationships - Week 5 Slideshow: Your Choice, Your Boundaries", "Relationships", 1],
["11Wllm5ox2ysP2TN1kdGj2tVmEKuZHYaeGlSbb2TKOVY", "s", "Relationships - Week 6 Slideshow: Your Playbook", "Relationships", 1]];
const TIGHT30 = { zh: 1, ja: 1, th: 1 };
const sq30_ = s => s.replace(/[\s\u200b¦~⏎]+/g, '');
const clean30_ = s => String(s).replace(/\uE001/g, '').replace(/\uE000/g, '"');
const names30_ = l => l[2] + ' (' + l[1] + ')';

function setup30() {
  const ss = book_(); if (ss.getSheetByName('Files30')) return Logger.log('already set up');
  const root = DriveApp.getFolderById(PROP.getProperty('root')); const rows = [];
  L30.forEach((l, i) => F30.forEach(f => { if (i > 13 || f[4]) rows.push([f[3], f[2], l[0], f[0], f[1], '', '', '']); }));
  const s = ss.insertSheet('Files30'); s.getRange(1, 1, 1, 8).setValues([['course', 'english title', 'language', 'original id', 'kind', 'copy id', 'status', 'note']]);
  s.getRange(2, 1, rows.length, 8).setValues(rows); s.setFrozenRows(1);
  [...new Set(F30.map(f => f[3]))].forEach(c => { const d = child_(root, c); L30.slice(14).forEach(l => child_(d, names30_(l))); });
  Logger.log(rows.length + ' files to make');
}

function table30_(lang) { // each cell of T30 holds several languages, with tabs between them
  const s = book_().getSheetByName('T30'), n = s.getLastRow(), head = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].map(h => clean30_(h).split('\t').map(x => x.trim()));
  const c = head.findIndex(h => h.includes(lang)), i = head[c].indexOf(lang), o = {};
  const en = s.getRange(2, 1, n - 1, 1).getValues(), to = c ? s.getRange(2, c + 1, n - 1, 1).getValues() : en;
  en.forEach((r, k) => { const a = clean30_(String(r[0]).split('\t')[0]), b = clean30_(String(to[k][0]).split('\t')[i] || ''); if (b) o[sq30_(a)] = [a.split('¦'), b.split('¦')]; });
  Logger.log(lang + ': ' + Object.keys(o).length + ' texts');
  return o;
}

// The pieces of a translated sentence with the spaces between them.
function join30_(p, lang) {
  p = p.map(x => x.replace(/\s*⏎\s*/g, '\u000b')); if (TIGHT30[lang]) return p.map(x => x.replace(/~/g, ''));
  p = p.map(x => x.trim());
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i], b = p[i + 1];
    let tight = a.endsWith('~') || b.startsWith('~') || /[\u000b]$/.test(a) || /^[\u000b.,;:!?)\]}»”’…،؛؟।۔%]/.test(b) || /[(\[{«“‘„¿¡\/]$/.test(a) || /^["'](?=[\s.,:;!?)]|$)/.test(b) || /(?:^|[\s(])["']$/.test(a);
    const thin = lang === 'fr' && /^[;:!?»]/.test(b); if (thin) tight = false;
    p[i] = a.replace(/~$/, '') + (tight ? '' : thin ? '\u00a0' : ' '); p[i + 1] = b.replace(/^~/, '');
  }
  return p;
}

// runs: the differently styled pieces of an English text. Returns [[run number, text], ...], or null when nothing changes.
function turn30_(runs, T, lang, miss) {
  const all = runs.join(''); if (!/[A-Za-z]{2}/.test(all.replace(/https?:\/\/\S+|\S+@\S+/g, ''))) return null;
  const t = T[sq30_(all)];
  if (t) {
    const to = join30_(t[1], lang), ends = []; let p = 0; runs.forEach(r => { p += sq30_(r).length; ends.push(p); });
    let q = 0; const out = t[0].map((e, i) => {
      const a = q, b = q + sq30_(e).length; q = b; let best = 0, most = -1;
      ends.forEach((z, k) => { const o = Math.min(b, z) - Math.max(a, k ? ends[k - 1] : 0); if (o > most) { most = o; best = k; } });
      return [best, to[i]];
    });
    out[0][1] = all.match(/^\s*/)[0] + out[0][1].replace(/^\s+/, ''); out[out.length - 1][1] = out[out.length - 1][1].replace(/\s+$/, '') + all.match(/\s*$/)[0];
    return out;
  }
  if (/\S[\r\n\u000b]+\s*\S/.test(all)) { // A text with line breaks: line by line.
    const lines = [[]]; runs.forEach((r, k) => r.split(/([\r\n\u000b])/).forEach((x, i) => { if (i % 2) lines.push([[k, x]], []); else if (x) lines[lines.length - 1].push([k, x]); }));
    let any = false; const out = [];
    lines.forEach(l => { const r = l.length && turn30_(l.map(x => x[1]), T, lang, miss); if (r) { any = true; r.forEach(x => out.push([l[x[0]][0], x[1]])); } else l.forEach(x => out.push(x)); });
    return any ? out : null;
  }
  miss.push(all.slice(0, 120)); return null;
}

function doc30_(id, lang, T, miss) {
  const doc = DocumentApp.openById(id);
  const J = docTexts_(doc).map(t => { const runs = docRuns_(t); let p = 0; const at = runs.map(r => { const a = r.length ? t.getAttributes(p) : {}; p += r.length; return a; }); return { t, runs, at, to: turn30_(runs, T, lang, miss) }; });
  J.forEach(j => { if (j.to) { j.to = j.to.map(x => [x[0], x[1].replace(/\u000b/g, '\r')]); j.t.setText(j.to.map(x => x[1]).join('')); } });
  J.forEach(j => { let p = 0; (j.to || j.runs.map((r, i) => [i, r])).forEach(x => { const n = x[1].length; if (n) j.t.setAttributes(p, p + n - 1, j.at[x[0]]); p += n; }); });
  doc.saveAndClose();
}

const vis30_ = s => s.replace(/[\p{Mn}\u200b-\u200f]/gu, '').length;
function fit30_(e, ps, jobs, lang) {
  const zs = ps.map(o => Math.max(...o.r.runs.map(r => r.getTextStyle().getFontSize() || 12)));
  const was = ps.map(o => o.r.texts.join('')), now = ps.map((o, i) => { const j = jobs.find(q => q[0] === o); return j ? j[1].map(y => y[1]).join('') : was[i]; });
  const cw = { am: 0.64, ar: 0.47, fa: 0.47, ur: 0.47, hi: 0.56, ne: 0.56, mr: 0.56, bn: 0.56, pa: 0.56, ta: 0.72, te: 0.64, th: 0.52, ko: 0.9, zh: 1, ja: 1, ru: 0.57, uk: 0.57 }[lang] || 0.53;
  if (!e) { const a = Math.max(1, vis30_(was.join(''))) * 0.53, b = vis30_(now.join('')) * cw, g = b / a; return g <= 1.2 || vis30_(now.join('')) < 13 ? 1 : Math.max(0.72, Math.sqrt(1.15 / g)); }
  let W = e.getWidth(), H = e.getHeight(); W = Math.max(20, W - 14); H = Math.max(10, H - 8);
  const need = (tx, c, k) => tx.reduce((q, s, i) => q + s.split(/[\u000b\n]/).reduce((u, l) => u + Math.max(1, Math.ceil(vis30_(l) * c * zs[i] * k / W - 0.02)), 0) * zs[i] * k * 1.22, 0);
  const room = Math.max(H, need(was, 0.53, 1));
  const word = /^(zh|ja|ko|th)$/.test(lang) ? 0 : Math.max(...now.map((s, i) => Math.max(...s.split(/\s+/).map(w => vis30_(w) * (cw + 0.05) * zs[i]))));
  let k = 1; while (k > 0.6 && (need(now, cw, k) > room * 1.02 || word * k > W)) k -= 0.05;
  return k;
}
function slides30_(id, lang, T, miss) {
  const pres = SlidesApp.openById(id), rtl = RTL.includes(lang);
  slideRanges_(pres).forEach(x => {
    const seen = {}; const ps = x[0].getParagraphs().filter(p => { const g = p.getRange(), i = g.getStartIndex() + '-' + g.getEndIndex(); if (seen[i]) return false; return seen[i] = true; }).map(p => ({ p, r: paraRuns_(p) })).filter(o => o.r); const jobs = [];
    ps.forEach(o => { const pt = turn30_(o.r.texts, T, lang, miss); if (pt) jobs.push([o, pt]); });
    if (!jobs.length) return;
    const k = fit30_(x[1], ps, jobs, lang), sz = z => Math.max(Math.min(z, 7), Math.round(z * k * 2) / 2);
    if (k < 1) ps.forEach(o => { if (!jobs.some(j => j[0] === o)) o.r.runs.forEach(r => { const z = r.getTextStyle().getFontSize(); if (z) r.getTextStyle().setFontSize(sz(z)); }); });
    jobs.reverse().forEach(j => {
      const o = j[0], pt = j[1], one = o.r.runs.length === 1; const st = o.r.runs.map(r => { const s = r.getTextStyle(); const l = s.getLink(); return { z: s.getFontSize(), b: s.isBold(), i: s.isItalic(), u: s.isUnderline(), c: s.getForegroundColor(), f: s.getFontFamily(), l: l && l.getUrl() }; });
      const nr = o.r.body.setText(pt.map(y => y[1]).join('')); let q = 0;
      pt.forEach(y => { const s = st[y[0]]; if (!y[1].length) return; const ts = nr.getRange(q, q + y[1].length).getTextStyle(); q += y[1].length; if (s.z) ts.setFontSize(sz(s.z)); if (one) return; if (s.b !== null) ts.setBold(s.b); if (s.i !== null) ts.setItalic(s.i); if (s.f) ts.setFontFamily(s.f); if (s.l && s.l.length) ts.setLinkUrl(s.l); if (s.u !== null) ts.setUnderline(s.u); if (s.c) ts.setForegroundColor(s.c); });
      if (rtl) nr.getParagraphStyle().setTextDirection(SlidesApp.TextDirection.RIGHT_TO_LEFT);
    });
  });
  pres.saveAndClose();
}

function claim30_(only) {
  const lock = LockService.getScriptLock(); lock.waitLock(60000);
  try {
    const f = book_().getSheetByName('Files30'), v = f.getRange(2, 1, f.getLastRow() - 1, 8).getValues();
    for (let i = 0; i < v.length; i++) { const r = v[i], st = String(r[6]); if (only && !only(r)) continue; if (st === '' || (st.startsWith('working') && Date.now() - +st.slice(8) > 9 * 60000)) { f.getRange(i + 2, 7).setValue('working ' + Date.now()); SpreadsheetApp.flush(); return { row: i + 2, r }; } }
  } finally { lock.releaseLock(); }
  return null;
}
function build30(only) {
  const root = DriveApp.getFolderById(PROP.getProperty('root')); const tb = {}; let n = 0; if (typeof only !== 'function') only = null;
  while (!late()) {
    const j = claim30_(only); if (!j) { if (!only) stop30(); break; }
    const f = book_().getSheetByName('Files30'), r = j.r, l = L30.find(x => x[0] === r[2]), miss = [];
    try {
      const T = tb[r[2]] = tb[r[2]] || table30_(r[2]);
      if (r[5]) DriveApp.getFileById(r[5]).setTrashed(true); // our own unfinished copy from an earlier try
      const dir = child_(child_(root, r[0]), names30_(l)), tt = T[sq30_(r[1])];
      const copy = DriveApp.getFileById(r[3]).makeCopy((tt ? join30_(tt[1], r[2]).join('') + ' | ' : '') + r[1], dir); f.getRange(j.row, 6).setValue(copy.getId());
      (r[4] === 'd' ? doc30_ : slides30_)(copy.getId(), r[2], T, miss);
      copy.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      f.getRange(j.row, 7, 1, 2).setValues([['done', miss.length ? miss.length + ' left in English: ' + miss.slice(0, 3).join(' / ').slice(0, 300) : '']]); n++;
    } catch (e) { f.getRange(j.row, 7, 1, 2).setValues([['error', String(e).slice(0, 300) + ' ' + String(e.stack).slice(0, 200)]]); }
  }
  Logger.log(n + ' copies made');
}
function test30() { const p = ['Leadership - Case Study 4: The Poster Problem', 'Leadership - Week 5 Slideshow: Working It Out']; build30(r => (r[2] === 'pt' && p.includes(r[1])) || ((r[2] === 'th' || r[2] === 'ar') && r[1] === p[1])); }
function start30() { stop30(); for (let i = 0; i < 4; i++) ScriptApp.newTrigger('build30').timeBased().everyMinutes(5).create(); }
function stop30() { ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'build30') ScriptApp.deleteTrigger(t); }); }
