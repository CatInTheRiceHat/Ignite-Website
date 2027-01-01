/* ignite-more-languages: adds course languages and newer sentences to the Hub's translate.js without changing it.
   Data: files <language>-hub-N.json, <language>-c<course>-N.json and ov-N.json attached to page 1130. Delete this block to undo. */
(function () {
  var N = '1', B = '/pluginfile.php/8701/mod_page/content/0/';
  var NEW = [];
  var is = {}; NEW.forEach(function (l) { is[l[0]] = 1; });
  var real = window.fetch, extra = null;
  function more() { return extra || (extra = real.call(window, B + 'ov-' + N + '.json').then(function (r) { return r.json(); }).catch(function () { return {}; })); }
  window.fetch = function (u) {
    var m = /\/ignite-assets\/translate\/(?:courses\/(\d+)\/)?([a-z]+)\.json/.exec(typeof u === 'string' ? u : '');
    if (!m) return real.apply(window, arguments);
    if (is[m[2]]) return real.call(window, B + m[2] + (m[1] ? '-c' + m[1] : '-hub') + '-' + N + '.json');
    if (!m[1]) return real.apply(window, arguments);
    return Promise.all([real.apply(window, arguments), more()]).then(function (a) {
      var add = a[1][m[2]];
      if (!a[0].ok || !add) return a[0];
      return a[0].json().then(function (d) { for (var k in add) d[k] = add[k]; return new Response(JSON.stringify(d), { headers: { 'Content-Type': 'application/json' } }); });
    });
  };
  if (!NEW.length) return;
  function saved() { var m = document.cookie.match(/(?:^|; )ignite_lang=([a-z]+)/); return m ? m[1] : ''; }
  function wanted() {
    var s = saved(); if (s) return is[s] ? s : '';
    var b = String((navigator.languages || [navigator.language || 'en'])[0] || 'en').toLowerCase().split('-')[0];
    return is[b] ? b : '';
  }
  function menus() {
    document.querySelectorAll('.ignite-language select').forEach(function (s) {
      if (s.dataset.more) return; s.dataset.more = '1';
      NEW.forEach(function (l) { var o = document.createElement('option'); o.value = l[0]; o.textContent = l[1]; o.lang = l[0]; s.appendChild(o); });
      var T = window.IgniteTranslate; if (T && is[T.language()]) s.value = T.language();
    });
  }
  function start() {
    menus(); new MutationObserver(menus).observe(document.body, { childList: true, subtree: true });
    var w = wanted(); if (w && window.IgniteTranslate) setTimeout(function () { window.IgniteTranslate.use(w); }, 0);
  }
  if (document.readyState === 'complete') start(); else document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 0); });
})();
