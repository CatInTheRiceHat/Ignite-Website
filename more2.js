/* ignite-more-languages: adds course languages and newer sentences to the Hub without changing its translate.js.
   Data: files tnew-N.js, <language>-hub-N.json, <language>-c<course>-N.json and ov-N.json attached to page 1130. Delete this block to undo. */
(function () {
  var N = '2', B = '/pluginfile.php/8701/mod_page/content/0/', COURSES = '1 11 16 22 25 31 33';
  var NEW = [];
  var is = {}; NEW.forEach(function (l) { is[l[0]] = 1; });
  var real = window.fetch, extra = null, on = false;
  function more() { return extra || (extra = real.call(window, B + 'ov-' + N + '.json').then(function (r) { return r.json(); }).catch(function () { return {}; })); }
  window.fetch = function (u) {
    var t = typeof u === 'string' ? u : '', m = on && /^(?:courses\/(\d+)\/)?([a-z]+)\.json$/.exec(t);
    if (m) return real.call(window, is[m[2]] ? B + m[2] + (m[1] ? '-c' + m[1] : '-hub') + '-' + N + '.json' : '/ignite-assets/translate/' + t);
    m = /\/ignite-assets\/translate\/courses\/\d+\/([a-z]+)\.json/.exec(t);
    if (!m) return real.apply(window, arguments);
    return Promise.all([real.apply(window, arguments), more()]).then(function (a) {
      var add = a[1][m[1]];
      if (!a[0].ok || !add) return a[0];
      return a[0].json().then(function (d) { for (var k in add) d[k] = add[k]; return new Response(JSON.stringify(d), { headers: { 'Content-Type': 'application/json' } }); });
    });
  };
  if (!NEW.length || document.body.classList.contains('notloggedin')) return;
  function wanted() {
    var m = document.cookie.match(/(?:^|; )ignite_lang=([a-z]+)/); if (m) return is[m[1]] ? m[1] : '';
    var b = String((navigator.languages || [navigator.language || 'en'])[0] || 'en').toLowerCase().split('-')[0];
    return is[b] ? b : '';
  }
  function menus() {
    document.querySelectorAll('.ignite-language select').forEach(function (s) {
      if (s.dataset.more) return; s.dataset.more = '1';
      NEW.forEach(function (l) {
        if (s.querySelector('option[value="' + l[0] + '"]')) return;
        var o = document.createElement('option'); o.value = l[0]; o.textContent = l[1]; o.lang = l[0]; s.appendChild(o);
      });
    });
  }
  // The Hub's own script knows 15 languages, and the newer one all of them: a change between the two loads the page again.
  document.addEventListener('change', function (e) {
    var s = e.target;
    if (!s.matches || !s.matches('.ignite-language select') || !!is[s.value] === on) return;
    e.stopImmediatePropagation();
    document.cookie = 'ignite_lang=' + s.value + '; path=/; max-age=31536000; SameSite=Lax' + (/(^|\.)ignitefindyourfire\.org$/.test(location.hostname) ? '; domain=.ignitefindyourfire.org; Secure' : '');
    location.reload();
  }, true);
  function watchMenus() { menus(); new MutationObserver(menus).observe(document.body, { childList: true, subtree: true }); }
  function ready(f) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', f); else f(); }
  ready(function () { setTimeout(watchMenus, 0); });
  if (!wanted()) return;
  // The Hub's own script stops when this name is taken, so the newer one can run in its place.
  var stub = window.IgniteTranslate = { language: function () { return 'en'; }, use: function () { return Promise.resolve(); }, missing: function () { return []; } };
  function run(code, src) {
    var s = document.createElement('script'); s.setAttribute('data-courses', COURSES);
    if (src) s.src = src; else s.textContent = code;
    document.head.appendChild(s);
  }
  real.call(window, B + 'tnew-' + N + '.js').then(function (r) { return r.text(); }).catch(function () { return ''; }).then(function (code) {
    ready(function () { setTimeout(function () {
      if (window.IgniteTranslate !== stub) return;
      delete window.IgniteTranslate;
      if (code.indexOf('window.IgniteTranslate') > 0 && code.charAt(0) === '/') { on = true; run(code); }
      else run('', '/ignite-assets/translate/translate.js');
    }, 0); });
  });
})();
