/**
 * Shows the website and the Learning Hub in the reader's language. Both sites load this same file.
 *
 * The words live in <language>.json beside it, made by scripts/build-translations.mjs from src/translate/. Each entry is
 * filed under a short code of its English text, so anything without a translation simply stays in English, and
 * nothing a student writes or reads is sent anywhere.
 *
 * On the Learning Hub, a course has its own file of lesson and quiz texts, courses/<course id>/<language>.json. Those texts
 * are filed whole, numbers included. The courses that have one are listed on the script tag: data-courses="1 31". Course 1 is
 * the Hub itself: the names of all lessons, for Home and other pages outside a course.
 *
 * Text is changed inside the text nodes that are already there, never by adding or moving elements, so React and
 * Moodle's own scripts keep working. Form values stay in English; only the words on screen change.
 */
(function () {
  'use strict';
  if (window.IgniteTranslate) return;

  var LANGUAGES = [
    ['en', 'English'], ['de', 'Deutsch'], ['es', 'Español'], ['fil', 'Filipino'], ['fr', 'Français'], ['ha', 'Hausa'],
    ['id', 'Indonesia'], ['it', 'Italiano'], ['sw', 'Kiswahili'], ['ms', 'Melayu'], ['pl', 'Polski'], ['pt', 'Português'],
    ['vi', 'Tiếng Việt'], ['tr', 'Türkçe'], ['ru', 'Русский'], ['uk', 'Українська'], ['ar', 'العربية'], ['fa', 'فارسی'],
    ['ur', 'اردو'], ['hi', 'हिन्दी'], ['mr', 'मराठी'], ['ne', 'नेपाली'], ['bn', 'বাংলা'], ['pa', 'ਪੰਜਾਬੀ'], ['ta', 'தமிழ்'],
    ['te', 'తెలుగు'], ['th', 'ไทย'], ['am', 'አማርኛ'], ['zh', '简体中文'], ['ja', '日本語'], ['ko', '한국어']
  ];
  var RTL = { ar: 1, fa: 1, ur: 1 };
  // These write no spaces between words, so the pieces of a sentence hold the spaces they need.
  var SPACELESS = { zh: 1, ja: 1, th: 1 };
  // These put the largest part of a date first, and count the weekdays from Sunday like this.
  var BIG_FIRST = {
    zh: ['星期', '日一二三四五六', '', '上午', '下午', '年', '月', '日'], ja: ['', '日月火水木金土', '曜日', '午前', '午後', '年', '月', '日'],
    ko: ['', '일월화수목금토', '요일', '오전 ', '오후 ', '년 ', '월 ', '일']
  };
  var COOKIE = 'ignite_lang';
  var ASK = 'Choose Your Language';
  var INLINE = {};
  'A ABBR B BDI BR CITE EM FONT I LABEL MARK S SMALL SPAN STRONG SUB SUP TIME U'.split(' ').forEach(function (t) { INLINE[t] = 1; });
  var SKIP = 'script,style,noscript,code,pre,svg,textarea,[contenteditable="true"],[translate="no"],.ignite-language,' +
    // What people or Sol wrote: our own pages mark it dir="auto", then come Moodle's posts and messages and the website's chat.
    '[dir="auto"],.post-content-container,[data-region="text-container"],.message-app [data-region="message"],.sol-message > p';
  var ATTRIBUTES = ['placeholder', 'aria-label', 'title', 'alt'];
  var NUMBER = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+|\d+(?:[.,:]\d+)*/g; // Email addresses and numbers.
  var LETTERS = /[A-Za-z]{2}/;

  var script = document.currentScript;
  var base = script ? script.src.replace(/[^/]*$/, '') : '/translate/';
  var version = script ? (script.src.split('?')[1] || '') : '';
  var courses = ((script && script.getAttribute('data-courses')) || '').split(' ');
  var language = 'en';
  var words = null;
  var lessons = {}; // The texts of the course on screen.
  var patterns = null; // Sentences with a name or other words in them: [RegExp, translation, the names of the gaps].
  var nodes = new WeakMap(); // Text node -> { source, shown }
  var attributes = new WeakMap(); // Element -> { name: { source, shown } }
  var turned = []; // Elements given a right-to-left direction.
  var missing = {};
  var observer = null;
  var WATCHED = { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES };
  var chats = []; // The website's Ask Sol box keeps its text in a shadow root, which a search of the page does not enter.

  function known(code) { return LANGUAGES.some(function (l) { return l[0] === code; }); }

  function saved() {
    var m = document.cookie.match(/(?:^|; )ignite_lang=([a-z]+)/);
    return m && known(m[1]) ? m[1] : '';
  }

  function save(code) {
    var host = location.hostname, shared = /(^|\.)ignitefindyourfire\.org$/.test(host);
    document.cookie = COOKIE + '=' + code + '; path=/; max-age=31536000; SameSite=Lax' +
      (shared ? '; domain=.ignitefindyourfire.org; Secure' : '');
  }

  /** The first of the browser's languages that we have. Tagalog and Dari are Filipino and Persian here. */
  function guess() {
    var list = navigator.languages || [navigator.language || 'en'];
    var code = String(list[0] || 'en').toLowerCase().split('-')[0];
    code = { tl: 'fil', prs: 'fa', in: 'id' }[code] || code;
    return known(code) ? code : 'en';
  }

  function hash(text) {
    var h = 0x811c9dc5;
    for (var i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    var g = 5381;
    for (var j = 0; j < text.length; j++) g = (Math.imul(g, 33) + text.charCodeAt(j)) | 0;
    return (h >>> 0).toString(36) + (g >>> 0).toString(36).slice(-3);
  }

  /** "Week 3 of 8" is filed as "Week {1} of {2}", so one translation covers every number. Email addresses work the same way. */
  function normal(text) {
    var found = [];
    var key = text.replace(/[\s\u00a0]+/g, ' ').trim().replace(NUMBER, function (n) { found.push(n); return '{' + found.length + '}'; });
    return { key: key, numbers: found };
  }

  function lookup(text, quiet) {
    if (!LETTERS.test(text)) return null;
    text = text.replace(/&amp;/g, '&'); // Moodle writes this into the names screen readers read out.
    var lesson = lessons[hash(text.replace(/[\s\u00a0]+/g, ' ').trim())];
    if (lesson) return lesson;
    var n = normal(text);
    // "Grade" is a school year where a student's details are asked for, and a mark everywhere else on the Hub.
    if (n.key === 'Grade' && /^page-/.test(document.body.id) && !/signup|user-edit|user-profile/.test(document.body.id)) n.key = 'Grade (mark)';
    var hit = words && words[hash(n.key)];
    // "January 15" and "January 2027" are filed as the same text, and only the second one is meant.
    if (hit && MONTH_DAY.test(text.trim())) hit = null;
    if (!hit) {
      var plain = text.replace(/[\s\u00a0]+/g, ' ').trim();
      var filled = words ? timeText(plain) : null;
      if (filled === null) filled = fill(plain);
      // Moodle writes a number before the name of a book's chapter: "2. What risk means".
      var chapter = filled === null && /^(\d+(?:\.\d+)*\.? )([^¦]+)$/.exec(plain);
      if (chapter) { filled = lookup(chapter[2], true); if (filled !== null) filled = chapter[1] + filled; }
      if (filled === null && !quiet) missing[n.key] = 1;
      return filled;
    }
    return hit.replace(/\{(\d+)\}/g, function (all, i) { return n.numbers[i - 1] === undefined ? all : n.numbers[i - 1]; });
  }

  var DAYS = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');
  var MONTHS = 'January February March April May June July August September October November December'.split(' ');
  var DAY_OR_MONTH = new RegExp('\\b(' + DAYS.concat(MONTHS).join('|') + ')\\b', 'g');
  var DATE = new RegExp('^(?:(?:' + DAYS.join('|') + '),? ?)?(?:\\d{1,2} )?(?:(?:' + MONTHS.join('|') + ')(?: \\d{1,2})?)?(?:,? \\d{4})?(?:(?:,| at)? \\d{1,2}:\\d{2}(?: ?[AP]M)?(?: PT)?)?$');
  var MONTH_DAY = new RegExp('^(' + MONTHS.join('|') + ') (\\d{1,2})$');
  // Many browsers have no calendar in these.
  var OWN_MONTHS = {
    ne: 'जनवरी फेब्रुअरी मार्च अप्रिल मे जुन जुलाई अगस्ट सेप्टेम्बर अक्टोबर नोभेम्बर डिसेम्बर'.split(' '),
    pa: 'ਜਨਵਰੀ ਫ਼ਰਵਰੀ ਮਾਰਚ ਅਪ੍ਰੈਲ ਮਈ ਜੂਨ ਜੁਲਾਈ ਅਗਸਤ ਸਤੰਬਰ ਅਕਤੂਬਰ ਨਵੰਬਰ ਦਸੰਬਰ'.split(' '),
    ha: 'Janairu Faburairu Maris Afirilu Mayu Yuni Yuli Agusta Satumba Oktoba Nuwamba Disamba'.split(' ')
  };
  // Arabic has its own words for two of something and for 3 to 10.
  var ARABIC_TWO = { year: 'سنتين', month: 'شهرين', week: 'أسبوعين', day: 'يومين', hour: 'ساعتين', minute: 'دقيقتين', min: 'دقيقتين', second: 'ثانيتين', sec: 'ثانيتين' };
  var ARABIC = { year: 'سنوات', month: 'أشهر', week: 'أسابيع', day: 'أيام', hour: 'ساعات', minute: 'دقائق', min: 'دقائق', second: 'ثوانٍ', sec: 'ثوانٍ' };
  // These have more than one plural, which the browser knows: "2 дня", "5 дней".
  var COUNTED = { ru: 1, uk: 1, pl: 1 };
  var LENGTH = /^(?:\d+ (?:year|month|week|day|hour|minute|min|second|sec)s? ?)+$/;

  /** "Thursday, 31 December 2026, 11:59 PM" as "2026年12月31日 星期四 下午11:59". */
  function bigFirst(text, names) {
    var time = /(\d{1,2}:\d{2})(?: ?([AP])M)?( PT)?$/.exec(text);
    var date = time ? text.slice(0, time.index) : text;
    var year = /\d{4}/.exec(date), day = /\b\d{1,2}\b/.exec(date), month = -1, weekday = -1;
    MONTHS.forEach(function (name, i) { if (date.indexOf(name) > -1) month = i; });
    DAYS.forEach(function (name, i) { if (date.indexOf(name) > -1) weekday = i; });
    return [
      ((year ? year[0] + names[5] : '') + (month > -1 ? month + 1 + names[6] : '') + (day ? day[0] + names[7] : '')).trim(),
      weekday > -1 ? names[0] + names[1].charAt(weekday) + names[2] : '',
      time ? (time[2] ? names[time[2] === 'A' ? 3 : 4] : '') + time[1] + (time[3] || '') : ''
    ].filter(Boolean).join(' ');
  }

  /** Day and month names come from the browser, like the countries. The numbers stay where they are. */
  function dates(text) {
    if (BIG_FIRST[language]) return bigFirst(text, BIG_FIRST[language]);
    text = text.replace(' at ', ', ');
    // Most of our languages write the day before the month.
    if (language !== 'am' && language !== 'fil') text = text.replace(new RegExp('\\b(' + MONTHS.join('|') + ') (\\d{1,2})(?![\\d:])(?:,( \\d{4}))?'), function (all, month, day, year) { return day + ' ' + month + (year || ''); });
    if (language === 'de') text = text.replace(new RegExp('\\b(\\d{1,2}) (?=' + MONTHS.join('|') + ')'), '$1. ');
    if (language === 'es' || language === 'pt') text = text.replace(new RegExp('(\\d )?\\b(' + MONTHS.join('|') + ')( \\d{4})?'), function (all, day, month, year) { return (day ? day + 'de ' : '') + month + (year ? ' de' + year : ''); });
    var beside = new RegExp('\\d\\.? (?:' + MONTHS.join('|') + ')').test(text); // Russian, Ukrainian and Polish word a month differently beside a day.
    return text.replace(DAY_OR_MONTH, function (name) {
      var day = DAYS.indexOf(name), month = MONTHS.indexOf(name);
      if (OWN_MONTHS[language]) return day > -1 ? words[hash(name)] || name : OWN_MONTHS[language][month];
      try {
        if (!Intl.DateTimeFormat.supportedLocalesOf(language).length) return name;
        // January 1, 2023 was a Sunday.
        var when = new Date(Date.UTC(2023, day > -1 ? 0 : month, day > -1 ? day + 1 : 1, 12)), locale = language + '-u-ca-gregory-nu-latn';
        if (month > -1 && beside && COUNTED[language]) {
          return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' }).formatToParts(when)
            .filter(function (part) { return part.type === 'month'; })[0].value;
        }
        var local = new Intl.DateTimeFormat(locale, day > -1 ? { weekday: 'long', timeZone: 'UTC' } : { month: 'long', timeZone: 'UTC' }).format(when);
        return language === 'vi' && month > -1 && beside ? local.toLowerCase() : local; // "31 tháng 12"
      } catch (e) { return name; }
    });
  }

  /** "1 day 10 hours" and "Thursday, 31 December 2026, 11:59 PM", or null when the text is neither. */
  function timeText(text) {
    if (LENGTH.test(text)) {
      return text.replace(/(\d+) ([a-z]+)/g, function (all, n, unit) {
        if (language === 'ar' && +n === 2) return ARABIC_TWO[unit.replace(/s$/, '')];
        if (language === 'ar' && n > 2 && n < 11) return n + ' ' + ARABIC[unit.replace(/s$/, '')];
        if (COUNTED[language]) {
          try {
            return new Intl.NumberFormat(language, { style: 'unit', unit: { min: 'minute', sec: 'second' }[unit.replace(/s$/, '')] || unit.replace(/s$/, ''), unitDisplay: /^(min|sec)/.test(unit) && !/^(minute|second)/.test(unit) ? 'short' : 'long' }).format(n);
          } catch (e) { /* An old browser, which takes the plain words below. */ }
        }
        return (words[hash('{1} ' + unit)] || all).replace('{1}', n);
      });
    }
    return /\d/.test(text) && DATE.test(text) ? dates(text) : null;
  }

  /** What stands in a gap: a time, one of our own texts, or a name that stays as it is. A bare "May" is a month only where a month is expected. */
  function inGap(gap, text) {
    if (!LETTERS.test(text)) return text;
    var lesson = lessons[hash(text)];
    if (lesson) return lesson;
    var time = timeText(text);
    if (time !== null) return time;
    if (/month|date|next|last/.test(gap) && DATE.test(text)) return dates(text);
    var n = normal(text), hit = words[hash(n.key)];
    return hit ? hit.replace(/\{(\d+)\}/g, function (all, i) { return n.numbers[i - 1] === undefined ? all : n.numbers[i - 1]; }) : text;
  }

  /** "Hi, {name}!" is kept with its gap, and whatever stands there is carried over, translated if it is a text of ours. */
  function fill(text) {
    if (!patterns) patterns = ((words && words['*']) || []).map(function (p) {
      var gaps = [];
      var source = p[0].split(/(\{\w+\})/).map(function (part) {
        if (/^\{\w+\}$/.test(part)) { gaps.push(part); return '([^¦]+?)'; }
        return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      }).join('');
      return [new RegExp('^' + source + '$'), p[1], gaps];
    });
    for (var i = 0; i < patterns.length; i++) {
      var m = patterns[i][0].exec(text);
      if (m) return patterns[i][2].reduce(function (out, gap, g) {
        return out.split(gap).join(inGap(gap, m[g + 1]));
      }, patterns[i][1]);
    }
    return null;
  }

  function source(node) {
    var kept = nodes.get(node);
    return kept && kept.shown === node.nodeValue ? kept.source : node.nodeValue;
  }

  function put(node, text, tight) {
    var from = source(node);
    var shown = text === null ? from : tight ? text : from.match(/^\s*/)[0] + text + from.match(/\s*$/)[0];
    nodes.set(node, { source: from, shown: shown });
    if (node.nodeValue !== shown) node.nodeValue = shown;
  }

  /** Part of a sentence: a link or bold word, but not one laid out as a box of its own, such as a button or a menu item. */
  function inline(e) {
    return INLINE[e.tagName] === 1 && /^(inline|inline-block|none|contents)$/.test(getComputedStyle(e).display);
  }

  function blockOf(node) {
    var e = node.parentElement;
    while (e && e.parentElement && e.parentElement !== document.body && inline(e)) e = e.parentElement;
    return e;
  }

  function textIn(block) {
    var list = [];
    (function walk(e) {
      for (var c = e.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) { if (source(c).trim()) list.push(c); }
        else if (c.nodeType === 1 && !c.matches(SKIP) && inline(c)) walk(c);
      }
    })(block);
    return list;
  }

  function turn(block, on) {
    if (!block || block === document.body) return;
    // A sign-in card and the choices of a quiz question turn as a whole, so their labels and boxes line up. Elsewhere each paragraph or list turns by itself.
    var e = block.closest('.login-container,#page-admin-tool-policy-index #region-main,#page-admin-tool-policy-view #region-main,.que .answer') ||
      (block.tagName === 'LI' && block.parentElement ? block.parentElement : block);
    if (e.tagName === 'OPTION') return;
    if (!on || e.hasAttribute('dir')) return;
    e.setAttribute('dir', 'rtl');
    if (/^[UO]L$/.test(e.tagName) && getComputedStyle(e).listStyleType !== 'none') e.setAttribute('data-ignite-list', '');
    turned.push(e);
  }

  /** A sentence with a link or bold words in it is translated whole: its pieces are filed together, joined by "¦". */
  function doBlock(block) {
    var list = textIn(block);
    if (!list.length) return;
    var done = false;
    if (list.length > 1) {
      var whole = lookup(list.map(function (n) { return source(n).replace(/[\s\u00a0]+/g, ' ').trim(); }).join('¦'));
      var parts = whole && whole.split('¦');
      if (parts && parts.length === list.length) {
        list.forEach(function (n, i) { put(n, SPACELESS[language] ? parts[i] : parts[i].trim(), SPACELESS[language]); });
        done = true;
      }
    }
    if (!done) list.forEach(function (n) {
      // A lone linking word stays with the rest of a sentence we do not have, such as one in a lesson.
      if (list.length > 1 && /^\s*(and|or|to|with|no)\s*$/.test(source(n))) return put(n, null);
      var t = lookup(source(n), list.length > 1);
      put(n, t);
      if (t !== null) done = true;
    });
    if (done && RTL[language]) turn(block, true);
  }

  function doAttributes(e) {
    ATTRIBUTES.forEach(function (name) {
      var now = e.getAttribute(name);
      if (!now) return;
      swap(e, name, now, function (v) { e.setAttribute(name, v); });
    });
    if (e.tagName === 'INPUT' && (e.type === 'submit' || e.type === 'button') && e.value) {
      swap(e, 'value', e.value, function (v) { e.value = v; });
    }
  }

  function swap(e, name, now, write) {
    var kept = attributes.get(e) || {};
    var from = kept[name] && kept[name].shown === now ? kept[name].source : now;
    var to = lookup(from);
    if (to === null) to = from;
    kept[name] = { source: from, shown: to };
    attributes.set(e, kept);
    if (to !== now) write(to);
  }

  function isCountry(e) {
    return e.tagName === 'OPTION' && /^[A-Z]{2}$/.test(e.value) && e.closest('select') && /country/.test(e.closest('select').name);
  }

  /** Countries come from the browser, by code. The English name stays first because the list is in that order. */
  function doCountries(select) {
    if (typeof Intl === 'undefined' || !Intl.DisplayNames) return;
    var names;
    try { names = new Intl.DisplayNames([language === 'fil' ? 'fil' : language], { type: 'region' }); } catch (e) { return; }
    Array.prototype.forEach.call(select.options, function (o) {
      var node = o.firstChild;
      if (!node || !isCountry(o)) return;
      var from = source(node), local = '';
      try { local = names.of(o.value); } catch (e) { /* Not a code the browser knows. */ }
      put(node, language !== 'en' && local && local !== from && local !== o.value ? from.trim() + ' (' + local + ')' : null);
    });
  }

  function translate(root) {
    if (!root || (root.nodeType !== 1 && root.nodeType !== 11)) return;
    if (!root.closest || !root.closest(SKIP)) translateText(root);
    var selector = ATTRIBUTES.map(function (a) { return '[' + a + ']'; }).join(',') + ',input[type="submit"],input[type="button"]';
    if (root.matches && root.matches(selector)) doAttributes(root);
    root.querySelectorAll(selector).forEach(function (e) { if (!e.closest('svg,.ignite-language,[translate="no"]')) doAttributes(e); });
    root.querySelectorAll('select[name*="country"]').forEach(doCountries);
  }

  function translateText(root) {
    var blocks = [], seen = new Set();
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (var n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!LETTERS.test(source(n))) continue;
      if (n.parentElement.closest(SKIP)) continue;
      if (isCountry(n.parentElement)) continue;
      var b = blockOf(n);
      if (b && !seen.has(b)) { seen.add(b); blocks.push(b); }
    }
    blocks.forEach(doBlock);
  }

  function findChats() {
    document.querySelectorAll('sol-widget').forEach(function (e) {
      if (!e.shadowRoot || chats.indexOf(e.shadowRoot) > -1) return;
      chats.push(e.shadowRoot);
      if (observer) { translate(e.shadowRoot); observer.observe(e.shadowRoot, WATCHED); }
    });
  }

  function title() {
    var node = document.querySelector('title');
    if (node && node.firstChild) {
      var parts = source(node.firstChild).split(' | ');
      put(node.firstChild, language === 'en' ? null : parts.map(function (p) { return lookup(p) || p; }).join(' | '));
    }
  }

  function browserIsTranslating() { return /\btranslated-(ltr|rtl)\b/.test(document.documentElement.className); }

  function watch() {
    if (observer) observer.disconnect();
    if (language === 'en') { observer = null; return; }
    observer = new MutationObserver(function (changes) {
      if (browserIsTranslating()) return; // The browser's own translation is on; two at once would garble the page.
      var roots = new Set();
      changes.forEach(function (c) {
        if (c.type === 'childList') c.addedNodes.forEach(function (n) {
          if (n.nodeType === 1) roots.add(n); else if (n.nodeType === 3 && n.parentElement) roots.add(n.parentElement);
        });
        else if (c.type === 'characterData') {
          var kept = nodes.get(c.target);
          if (c.target.parentElement && !(kept && kept.shown === c.target.nodeValue)) roots.add(blockOf(c.target) || c.target.parentElement);
        } else {
          var a = attributes.get(c.target), v = c.target.getAttribute(c.attributeName);
          if (!(a && a[c.attributeName] && a[c.attributeName].shown === v)) roots.add(c.target);
        }
      });
      roots.forEach(function (r) { if (r.isConnected) translate(r.tagName === 'HEAD' || r.tagName === 'TITLE' ? null : (blockOf({ parentElement: r }) || r)); });
      title();
    });
    [document.documentElement].concat(chats).forEach(function (r) { observer.observe(r, WATCHED); });
  }

  function show(code) {
    language = code;
    document.documentElement.lang = code;
    if (observer) observer.disconnect();
    turned.forEach(function (e) { e.removeAttribute('dir'); e.removeAttribute('data-ignite-list'); });
    turned = [];
    if (!browserIsTranslating()) { [document.body].concat(chats).forEach(translate); title(); }
    document.querySelectorAll('.ignite-language select').forEach(function (s) { s.value = code; });
    askWords();
    watch();
  }

  function load(path) {
    return fetch(base + path + '.json' + (version ? '?' + version : ''))
      .then(function (r) { if (!r.ok) throw new Error('No ' + path + ' translation'); return r.json(); });
  }

  /** The course on screen, if its lessons are translated. Signed-out pages show no lessons. */
  function course() {
    var id = (document.body.className.match(/(?:^| )course-(\d+)(?: |$)/) || [])[1];
    return id && courses.indexOf(id) > -1 && !document.body.classList.contains('notloggedin') ? id : '';
  }

  function use(code) {
    if (code === 'en') { words = {}; lessons = {}; patterns = null; show('en'); return Promise.resolve(); }
    var id = course();
    return Promise.all([load(code), id ? load('courses/' + id + '/' + code).catch(function () { return {}; }) : {}])
      .then(function (w) { words = w[0]; lessons = w[1]; patterns = null; show(code); })
      .catch(function () { words = {}; lessons = {}; patterns = null; show('en'); });
  }

  /** Puts the menu in an empty element. A plain <select>, so a phone opens its own list. */
  function menu(place) {
    if (!place || place.querySelector('select')) return;
    place.classList.add('ignite-language');
    place.setAttribute('translate', 'no');
    place.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/>' +
      '<path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20"/></svg>';
    var select = document.createElement('select');
    select.setAttribute('aria-label', 'Language');
    LANGUAGES.forEach(function (l) {
      var o = document.createElement('option');
      o.value = l[0]; o.textContent = l[1]; o.lang = l[0];
      select.appendChild(o);
    });
    select.value = language;
    select.addEventListener('change', function () { save(select.value); use(select.value); });
    place.appendChild(select);
    if (/--ask/.test(place.className)) {
      var label = document.createElement('label');
      label.htmlFor = select.id = 'ignite-language-ask';
      place.insertBefore(label, place.firstChild);
      select.removeAttribute('aria-label');
      askWords();
    }
  }

  function askWords() {
    var label = document.querySelector('.ignite-language--ask label');
    if (!label) return;
    label.textContent = (language !== 'en' && lookup(ASK)) || ASK;
    label.parentNode.toggleAttribute('data-rtl', !!RTL[language]);
    label.parentNode.dir = RTL[language] ? 'rtl' : 'ltr';
  }

  function style() {
    var s = document.createElement('style');
    s.textContent = '.ignite-language{display:inline-flex;align-items:center;gap:6px;min-height:44px;color:#1a1a2e;font-weight:700}' +
      '.ignite-language svg{flex:none}' +
      '.ignite-language select{appearance:none;-webkit-appearance:none;border:0;background:none;color:inherit;font:inherit;' +
      'min-height:44px;max-width:8.5rem;padding:0 2px;cursor:pointer;text-overflow:ellipsis;field-sizing:content}' +
      '.ignite-language select:focus-visible{outline:2px solid #f07b2a;outline-offset:2px;border-radius:6px}' +
      '.ignite-language option{color:#1a1a2e;background:#fff}' +
      '.login-container[dir="rtl"] .femptylabel{padding-right:0}' +
      '[dir="rtl"] .float-start{float:right!important}' +
      '.que .answer[dir="rtl"] .answernumber{margin-inline-end:.4rem}' +
      ':is(h1,h2,h3):lang(ja){word-break:auto-phrase}' + // Headings break between words where the browser can tell them apart.
      '[data-ignite-list]{padding-left:0!important;padding-right:1.5rem!important}' + // The bullets are on the right now.
      // On the Hub the menu lies over its own globe, so a tap on the globe opens it too.
      '.ignite-language--card,.ignite-language--bar{position:relative}' +
      '.ignite-language--card{display:flex;width:fit-content;margin-block-start:-8px;margin-inline-start:auto}' +
      '@media(max-width:369px){.ignite-language--card{margin-inline-end:15px}}' +
      '.ignite-language--card select,.ignite-language--bar select{max-width:none;padding:0;padding-inline:26px 2px}' +
      '.ignite-language--card svg,.ignite-language--bar svg{position:absolute;top:50%;inset-inline-start:0;margin-top:-10px;pointer-events:none}' +
      // While signing up the language is asked like the first question of the form.
      '.ignite-language--ask{position:relative;display:block;margin:0 0 24px;text-align:start;font-weight:400;color:inherit}' +
      '@media(max-width:767px){.login-container .ignite-language--ask{margin-inline:15px}}' + // In line with the form's own boxes.
      '.ignite-language--ask label{display:block;margin-bottom:4px}' +
      '.ignite-language--ask select{display:block;width:100%;max-width:none;min-height:48px;padding:0 44px 0 14px;' +
      'border:1px solid #dee2e6;border-radius:12px;background:#f8f9fb}' +
      '.ignite-language--ask[data-rtl] select{padding:0 14px 0 44px}' +
      '.ignite-language--ask svg{position:absolute;bottom:14px;right:14px;pointer-events:none}' +
      '.ignite-language--ask[data-rtl] svg{right:auto;left:14px}' +
      '.ignite-language--bar{align-self:center;margin-inline-end:8px;white-space:nowrap}' +
      // Between a phone and a computer the logo leaves room for the globe alone; the name is cut off, and the list still opens.
      '@media(min-width:768px) and (max-width:991px){.ignite-language--bar{margin-inline-end:2px}.ignite-language--bar svg{inset-inline-start:10px}' +
      '.ignite-language--bar select{width:40px;padding:0;padding-inline-start:40px;text-overflow:clip}}' +
      // A phone's top bar has two rows, and the corner beside the logo is empty.
      '@media(max-width:767px){.ignite-language--bar{position:absolute;top:2px;inset-inline-end:12px;margin:0}' +
      '.ignite-language--bar select{max-width:calc(50vw - 81px)}}' +
      '@media(max-width:389px){.ignite-language--bar select{font-size:14px}}' +
      '@media(max-width:349px){.ignite-language--bar select{font-size:12px}}';
    document.head.appendChild(s);
  }

  /** The Learning Hub has no place set aside, so one is made: beside the account menu, in the corner of a sign-in card, or as the first question of sign-up. */
  function hubPlace() {
    if (!/^page-/.test(document.body.id) || document.querySelector('[data-ignite-language]:not(pre)')) return;
    var bar = document.querySelector('nav.navbar #usernavigation');
    var card = document.querySelector('.login-container') ||
      (/^page-admin-tool-policy-/.test(document.body.id) && document.querySelector('#region-main'));
    var home = bar && bar.getClientRects().length ? bar : card;
    if (!home) return;
    var place = document.createElement('div');
    place.setAttribute('data-ignite-language', '');
    var form = home === card && (/^page-login-signup$/.test(document.body.id) || card.querySelector('.ignite-details') || !card.matches('.login-container')) &&
      card.querySelector('form');
    place.className = home === bar ? 'ignite-language--bar' : form ? 'ignite-language--ask' : 'ignite-language--card';
    if (form) form.parentNode.insertBefore(place, form); else home.insertBefore(place, home.firstChild);
  }

  /** A lesson's code box carries the same attribute, for the language of its code, so a <pre> is never a place for the menu. */
  function menus() { document.querySelectorAll('[data-ignite-language]:not(pre)').forEach(menu); }

  window.IgniteTranslate = {
    menu: menu, use: use, key: hash, normal: normal,
    language: function () { return language; },
    missing: function () { return Object.keys(missing); }
  };

  /** A button's words are sent with its form, so they go back to English just before that and return right after. */
  function sendEnglish(event) {
    var buttons = [];
    event.target.querySelectorAll('input[type="submit"],input[type="button"]').forEach(function (e) {
      var kept = (attributes.get(e) || {}).value;
      if (kept && kept.shown === e.value && kept.source !== e.value) { e.value = kept.source; buttons.push([e, kept.shown]); }
    });
    if (buttons.length) setTimeout(function () { buttons.forEach(function (b) { b[0].value = b[1]; }); }, 0);
  }

  function start() {
    style();
    hubPlace();
    menus();
    findChats();
    window.addEventListener('submit', sendEnglish, true);
    new MutationObserver(function () { menus(); findChats(); }).observe(document.body, { childList: true, subtree: true });
    var code = saved() || guess();
    if (code !== 'en') use(code);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
