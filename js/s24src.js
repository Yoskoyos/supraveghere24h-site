/* s24src: de unde vine cererea. Ia etichetele utm_* din linkul reclamei, le duce mai departe prin linkurile
   interne (fără cookie-uri și fără nimic salvat pe dispozitiv) și le pune în formularele trimise la server. */
(function () {
  var KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'], tags = {};
  try { var q = new URLSearchParams(location.search); KEYS.forEach(function (k) { var v = (q.get(k) || '').slice(0, 60); if (v) tags[k] = v; }); } catch (e) { return; }
  var any = Object.keys(tags).length > 0;
  function data() { var o = { s24_pagina: location.pathname }; for (var k in tags) o[k] = tags[k]; return o; }
  window.s24src = data;
  function onLink(e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    var u; try { u = new URL(a.href, location.href); } catch (x) { return; }
    if (u.origin !== location.origin || (u.pathname === location.pathname && u.hash)) return;
    for (var k in tags) if (!u.searchParams.has(k)) u.searchParams.set(k, tags[k]);
    a.href = u.toString();
  }
  if (any) { document.addEventListener('click', onLink, true); document.addEventListener('auxclick', onLink, true); }
  document.addEventListener('submit', function (e) {
    var f = e.target; if (!f || !/^https:\/\/proxy\.supraveghere24h\.ro\/(cerere|contact)$/.test(f.getAttribute('action') || '')) return;
    var d = data();
    for (var k in d) { var i = f.querySelector('input[name="' + k + '"]'); if (!i) { i = document.createElement('input'); i.type = 'hidden'; i.name = k; f.appendChild(i); } i.value = d[k]; }
  }, true);
})();
