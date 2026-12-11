// Generează câte o pagină pentru fiecare produs din magazin: produs/<slug>.html (+ sitemap).
// Rulează zilnic din GitHub Actions (.github/workflows/produse.yml) sau manual: node scripts/produse.mjs [catalog.json]
// Conținutul (nume, poze, descriere, specificații) e static, ca să-l vadă Google; prețul și stocul se reîncarcă în pagină din catalog.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const API = 'https://proxy.supraveghere24h.ro/public/catalog';
const SITE = 'https://supraveghere24h.ro';

const data = process.argv[2] ? JSON.parse(fs.readFileSync(process.argv[2], 'utf8')) : await (await fetch(API)).json();
const items = (data.items || []).filter(x => x && x.id && x.name);
const SHOP = data.shop && data.shop.on;
if (items.length < 20) { console.error('Catalog prea mic (' + items.length + ') — nu schimb nimic.'); process.exit(1); }

const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const lei = n => (Math.round(n * 100) / 100).toLocaleString('ro-RO');
const slugify = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
const SLUG = {}; { const used = {}; for (const x of items) { const b = slugify([x.brand, x.model || x.name].filter(Boolean).join(' ')) || x.id; let k = b; if (used[k]) k = b + '-' + String(x.id).slice(-4); used[k] = 1; SLUG[x.id] = k; } }
const SUBN = { bullet: 'Cameră bullet', dome: 'Cameră dome / turret', ptz: 'Cameră rotativă', wifi: 'Cameră Wi-Fi', kit: 'Kit supraveghere', hdd: 'Hard disk', microsd: 'Card microSD', switch: 'Switch PoE', router: 'Router', sursa: 'Sursă de alimentare', alimentator: 'Alimentator', ups: 'UPS', doza: 'Doză de joncțiune', rack: 'Rack', cablu: 'Cablu', accesorii: 'Accesorii de montaj', alarmkit: 'Kit alarmă', alarmacc: 'Accesoriu alarmă', vikit: 'Kit videointerfon', viacc: 'Accesoriu videointerfon', acces: 'Control acces' };
const CAT = { exterior: 'Cameră exterior', interior: 'Cameră interior', lift: 'Cameră lift', nvr: 'Înregistrator (NVR)', hdd: 'Stocare', retea: 'Rețea', alimentare: 'Alimentare', rack: 'Montaj și accesorii', monitor: 'Monitor', alarma: 'Alarmă', interfon: 'Videointerfon', altele: 'Accesorii' };
const isCam = x => ['exterior', 'interior', 'lift'].includes(x.cat);
const catName = x => SUBN[x.sub] ? SUBN[x.sub] + (isCam(x) && x.sub !== 'kit' ? ' · ' + x.cat : '') : (CAT[x.cat] || '');
const AV = { stoc: ['În stoc', 'ok', 'InStock'], furnizor: ['Livrare în 1–3 zile', 'soon', 'InStock'], comanda: ['La comandă', 'ord', 'BackOrder'] };
const priced = x => SHOP && x.price > 0;
const hasDisc = x => priced(x) && x.oldPrice > x.price;
const fam = b => (b === 'HiLook' || b === 'Hikvision') ? 'hik' : b;
const photo = x => x.photo || '/images/kit-hilook-8.svg';

// Produse compatibile: ce se cumpără împreună cu produsul (reguli pe tip; alarmele și videointerfoanele doar în aceeași familie de brand)
const M = y => String(y.model || y.sku || '').toUpperCase(), N = y => String(y.name || '');
const analog = y => isCam(y) && (/^(THC|HAC|DS-2CE|TC-A)/.test(M(y)) || /turbo ?hd|hdcvi|analogic/i.test(N(y)));
const dvr = y => y.cat === 'nvr' && (/^(DVR|XVR|IDS-72|DS-72)/.test(M(y)) || /\b(dvr|xvr)\b/i.test(N(y)));
const ipNvr = y => y.cat === 'nvr' && !dvr(y);
const wifiCam = y => isCam(y) && (y.sub === 'wifi' || /wi-?fi|4g|baterie|solar/i.test(N(y)));
const ipCam = y => isCam(y) && y.sub !== 'kit' && !analog(y) && !wifiCam(y);
const poeSw = y => y.sub === 'switch' && /poe/i.test(N(y)) && !/injector|extender/i.test(N(y));
const hdd = y => y.cat === 'hdd' && y.sub === 'hdd';
const sd = y => y.sub === 'microsd';
const utp = y => y.sub === 'cablu' && /utp|ftp|cat ?5|cat ?6/i.test(N(y));
const coax = y => y.sub === 'cablu' && /coaxial|rg6|rg59/i.test(N(y));
const sursa = y => y.sub === 'sursa' && /12 ?v/i.test(N(y));
const solar = y => /panou solar/i.test(N(y)) && !isCam(y);
function compat(x, others) {
  const L = others.filter(y => y.price > 0), used = new Set(), out = [];
  const near = (a, b) => (fam(b.brand) === fam(x.brand)) - (fam(a.brand) === fam(x.brand)) || Math.abs((a.price || 0) - (x.price || 0) * .6) - Math.abs((b.price || 0) - (x.price || 0) * .6);
  const add = (f, n, sameFam) => { for (const y of L.filter(y => f(y) && !used.has(y.id) && (!sameFam || fam(y.brand) === fam(x.brand))).sort(near).slice(0, n)) { used.add(y.id); out.push(y); } };
  if (x.sub === 'kit' && isCam(x)) { add(hdd, 2); add(y => y.sub === 'doza', 2); add(y => y.sub === 'ups', 1); add(y => y.cat === 'monitor', 1); }
  else if (analog(x)) { add(dvr, 2); add(hdd, 1); add(coax, 1); add(sursa, 2); add(y => y.sub === 'doza', 1); add(y => /balun/i.test(N(y)), 1); }
  else if (wifiCam(x)) { add(sd, 3); if (/baterie|solar/i.test(N(x))) add(solar, 2, true); add(y => y.sub === 'router', 1); }
  else if (ipCam(x)) { add(ipNvr, 2); add(hdd, 2); add(poeSw, 2); add(y => y.sub === 'doza', 1); add(utp, 1); }
  else if (dvr(x)) { add(hdd, 2); add(analog, 3); add(coax, 1); add(sursa, 1); add(y => y.cat === 'monitor', 1); }
  else if (ipNvr(x)) { add(hdd, 2); add(ipCam, 3); add(poeSw, 1); add(y => y.sub === 'ups', 1); add(y => y.cat === 'monitor', 1); }
  else if (hdd(x)) { add(ipNvr, 3); add(dvr, 2); add(y => y.sub === 'ups', 1); }
  else if (sd(x)) add(wifiCam, 6);
  else if (x.sub === 'switch') { add(ipCam, 3); add(ipNvr, 2); add(utp, 1); add(y => y.sub === 'ups', 1); }
  else if (x.sub === 'ups') { add(ipNvr, 2); add(poeSw, 2); add(y => y.sub === 'router', 1); }
  else if (x.sub === 'sursa' || x.sub === 'alimentator') { if (solar(x)) add(y => wifiCam(y) && /baterie|solar/i.test(N(y)), 4, true); else { add(analog, 3); add(dvr, 2); } }
  else if (x.cat === 'monitor') { add(ipNvr, 2); add(dvr, 2); }
  else if (x.sub === 'doza') { add(y => isCam(y) && y.sub !== 'wifi', 6, true); add(y => isCam(y) && y.sub !== 'wifi', 6 - out.length); }
  else if (x.sub === 'cablu') { if (coax(x)) { add(analog, 3); add(dvr, 2); } else { add(ipCam, 3); add(poeSw, 2); add(ipNvr, 1); } }
  else if (x.sub === 'router') { add(wifiCam, 3); add(ipNvr, 1); }
  else if (x.cat === 'alarma') { const wl = /wireless/i.test(N(x)), b = y => y.cat === 'alarma' && y.brand === x.brand && !(wl && /cu fir|cablat/i.test(N(y))), cen = y => /central|hub|kit/i.test(N(y));
    if (x.sub === 'alarmkit' || cen(x)) add(y => b(y) && y.sub === 'alarmacc' && !cen(y), 8); else { add(y => b(y) && (y.sub === 'alarmkit' || cen(y)), 2); add(y => b(y) && y.sub === 'alarmacc' && !cen(y), 6); } }
  else if (x.cat === 'interfon' && x.sub === 'acces') { add(y => y.cat === 'interfon' && y.sub === 'acces' && fam(y.brand) === fam(x.brand), 3); add(y => y.cat === 'interfon' && y.sub === 'acces', 6); }
  else if (x.cat === 'interfon') { const b = y => y.cat === 'interfon' && fam(y.brand) === fam(x.brand); if (x.sub === 'vikit') add(y => b(y) && y.sub === 'viacc', 6); else { add(y => b(y) && y.sub === 'vikit', 3); add(y => b(y) && y.sub === 'viacc', 3); } add(sd, 1); }
  else if (x.cat === 'rack') { add(y => y.cat === 'rack' && y.sub !== x.sub, 4); add(poeSw, 2); }
  return out.slice(0, 8);
}

function related(x) {
  const others = items.filter(y => y.id !== x.id && y.photo);
  const pick = (L, n) => L.slice(0, n);
  const same = others.filter(y => y.cat === x.cat && (y.sub || '') === (x.sub || '')).sort((a, b) => (fam(b.brand) === fam(x.brand)) - (fam(a.brand) === fam(x.brand)) || Math.abs((a.price || 0) - (x.price || 0)) - Math.abs((b.price || 0) - (x.price || 0)));
  const match = compat(x, others);
  const mids = new Set(match.map(y => y.id));
  return { match, same: pick(same.filter(y => !mids.has(y.id)), 4) };
}

const rcard = (y, addBtn) => `<a class="s24p-rc" href="/produs/${SLUG[y.id]}"><span class="s24p-rc-img"><img src="${esc(photo(y))}" alt="${esc(y.name)}" loading="lazy" width="300" height="225"></span><span class="s24p-rc-b"><span class="s24p-rc-c">${esc(catName(y))}</span><span class="s24p-rc-n">${esc(y.name)}</span><span class="s24p-rc-p" data-rp="${esc(y.id)}">${priced(y) ? (hasDisc(y) ? `<s class="s24x-old">${lei(y.oldPrice)} lei</s> ` : '') + `<b${hasDisc(y) ? ' class="s24x-red"' : ''}>${lei(y.price)} lei</b>` : '<b>Preț la cerere</b>'}</span>${addBtn && priced(y) ? `<span class="s24p-rc-add" role="button" tabindex="0" data-radd="${esc(y.id)}">Adaugă în coș</span>` : ''}</span></a>`;

const ICON = {
  cart: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12.2a1.5 1.5 0 0 0 1.5 1.2h8.8a1.5 1.5 0 0 0 1.5-1.2L21 7H6"/></svg>',
  pdf: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6"/></svg>',
  shield: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>',
  truck: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 4h14v12H1zM15 9h4l3 3v4h-7"/><circle cx="6" cy="18.5" r="2"/><circle cx="18" cy="18.5" r="2"/></svg>',
  tool: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z"/></svg>'
};

function buy(x) {
  const av = AV[x.avail];
  return priced(x) ? `<div class="s24x-pm-buy"><div>${hasDisc(x) ? `<div class="s24x-pmd"><s class="s24x-old">${lei(x.oldPrice)} lei</s><span class="s24x-offi">-${x.disc}%</span></div>` : ''}<div class="s24x-price s24x-price-l${hasDisc(x) ? ' s24x-red' : ''}">${lei(x.price)}<small> lei</small></div>${av ? `<span class="s24x-av ${av[1]}">${av[0]}</span>` : ''}</div>` +
    `<div class="s24x-pm-act"><div class="s24x-qty"><button type="button" data-q="-1" aria-label="Mai puține">−</button><input type="number" value="1" min="1" max="99" inputmode="numeric" aria-label="Cantitate"><button type="button" data-q="1" aria-label="Mai multe">+</button></div><button type="button" class="s24x-add s24x-add-l" data-padd="${esc(x.id)}">${ICON.cart}<span>Adaugă în coș</span></button></div></div>`
    : `<div class="s24x-pm-buy"><div><div class="s24x-ask">Preț la cerere</div></div><a href="#contact" class="s24x-add s24x-add-l" data-ofr="${esc([x.brand, x.model || x.name].filter(Boolean).join(' '))}">Cere ofertă</a></div>`;
}

/* Informații GPSR (Regulamentul UE 2023/988, art. 19): producător, persoana responsabilă în UE, avertismente.
   Datele sunt luate din declarațiile de conformitate / paginile oficiale ale producătorilor. */
// Oprit la cererea utilizatorului (10.12.2026). Pune GPSR_ON = true ca să reapară tabul „Siguranță și producător”.
const GPSR_ON = false;
const HIK = { m: 'Hangzhou Hikvision Digital Technology Co., Ltd., No. 555 Qianmo Road, Binjiang District, Hangzhou 310052, China', w: 'www.hikvision.com', eu: 'Hikvision Europe B.V., Dirk Storklaan 3, 2132 PX Hoofddorp, Țările de Jos · sales.eu@hikvision.com' };
const MFR = {
  Hikvision: HIK, HiLook: HIK,
  Ezviz: { m: 'Hangzhou Ezviz Software Co., Ltd., Room 302, Unit B, Building 2, 399 Danfeng Road, Binjiang District, Hangzhou 310051, China', w: 'www.ezviz.com', eu: 'EZVIZ Europe B.V., Dirk Storklaan 3, 2132 PX Hoofddorp, Țările de Jos' },
  Dahua: { m: 'Zhejiang Dahua Vision Technology Co., Ltd., No. 1199 Bin\'an Road, Binjiang District, Hangzhou 310053, China · supportoverseas@dahuatech.com', w: 'www.dahuasecurity.com' },
  'TP-Link': { m: 'TP-Link Corporation Pte. Ltd., 7 Temasek Boulevard #29-03 Suntec Tower One, Singapore 038987', w: 'www.tp-link.com', eu: 'TP-Link Deutschland GmbH, Niederkasseler Lohweg 175, 40547 Düsseldorf, Germania · info.de@tp-link.com' },
  'Western Digital': { m: 'Western Digital Technologies, Inc., 5601 Great Oaks Parkway, San Jose, CA 95119, SUA', w: 'www.westerndigital.com', eu: 'Western Digital, BP 80006, 92135 Issy-les-Moulineaux, Franța' },
  Imou: { m: 'Hangzhou Huacheng Network Technology Co., Ltd., 13th Floor, Building 3, No. 582 Liye Road, Changhe Street, Binjiang District, Hangzhou, China · service.global@imoulife.com', w: 'www.imoulife.com' },
  Ajax: { m: '„AS Manufacturing” LLC (Ajax Systems), S. Sklyarenka Str. 5, Kyiv 04073, Ucraina', w: 'ajax.systems', eu: 'Ajax Systems Poland Sp. z o.o., ul. Grzybowska 12/14, lok. B-5, 00-132 Varșovia, Polonia' },
};
function gpsr(x) {
  const f = MFR[x.brand], n = `${x.name || ''} ${(x.specs || []).join(' ')}`, mains = x.cat === 'nvr' || x.sub === 'ups' || x.sub === 'sursa' || x.sub === 'alimentator' || x.cat === 'monitor' || x.cat === 'retea' || /230 ?V|alimentator|adaptor/i.test(n);
  const bat = x.sub === 'ups' || /baterie|acumulator/i.test(n) || (x.cat === 'alarma' && /wireless/i.test(n)), out = x.cat === 'exterior' || /IP6[5-7]|exterior/i.test(n);
  const W = ['Citește instrucțiunile și avertismentele producătorului din cutie înainte de montaj și de utilizare.',
    mains ? 'Se alimentează de la rețeaua de 230 V: folosește doar alimentatorul livrat sau unul cu aceleași caracteristici, nu deschide carcasa și nu-l folosi dacă carcasa sau cablul sunt deteriorate.' : 'Montajul și conexiunile se fac cu alimentarea oprită, respectând tensiunea indicată de producător.',
    bat ? 'Conține baterii sau acumulatori: nu le expune la foc sau la căldură excesivă, nu le scurtcircuita și nu le arunca la gunoiul menajer.' : '',
    out ? 'Pentru exterior, respectă gradul de protecție (IP) și temperatura de funcționare din specificații și etanșează conexiunile.' : 'Produs pentru interior: ferește-l de apă și umezeală.',
    x.sub === 'microsd' ? 'Piese mici: nu lăsa produsul la îndemâna copiilor mici.' : '',
    'Nu-l arunca la gunoiul menajer la sfârșitul utilizării: predă-l la un punct de colectare DEEE sau la noi, la cumpărarea unui produs nou.'].filter(Boolean);
  return `<dl class="s24p-gp"><dt>Marca</dt><dd>${esc(x.brand || 'nespecificată')}</dd>` +
    (f ? `<dt>Producător</dt><dd>${esc(f.m)} · ${esc(f.w)}</dd>` : `<dt>Producător</dt><dd>${esc(x.brand || '')}: numele și adresa producătorului sunt pe eticheta produsului și în manual; ți le trimitem imediat la cerere.</dd>`) +
    (f && f.eu ? `<dt>Persoana responsabilă în UE</dt><dd>${esc(f.eu)}</dd>` : '') +
    `<dt>Vânzător</dt><dd>Yca Solutions SRL, Str. Aviator Mircea Petre nr. 10, Camera 1, Sector 1, București · contact@supraveghere24h.ro</dd>` +
    `<dt>Identificare</dt><dd>Cod produs: ${esc(x.model || x.sku || '')}</dd></dl>` +
    `<h3 class="s24p-h4">Avertismente și informații de siguranță</h3><ul class="s24x-pack">${W.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` +
    `<p class="s24p-gp-n">Manualul și declarația de conformitate CE ți le trimitem gratuit pe e-mail, la cerere.</p>`;
}

function info(x) {
  const sp = (x.specs || []).length ? `<ul class="s24x-spec s24x-spec-l">${x.specs.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : '';
  const ds = (x.desc || []).map(p => `<p>${esc(p)}</p>`).join('') + ((x.pack || []).length ? `<h2 class="s24p-h4">Pachetul conține</h2><ul class="s24x-pack">${x.pack.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : '');
  const gs = GPSR_ON ? gpsr(x) : '';
  if (!ds) return (sp ? `<h2 class="s24x-pm-h3">Specificații tehnice</h2>${sp}` : '') + (gs ? `<h2 class="s24x-pm-h3">Siguranță și producător</h2>${gs}` : '');
  return `<div class="s24x-tabs" role="tablist" aria-label="Informații produs"><button type="button" role="tab" id="s24x-t-d" aria-controls="s24x-p-d" aria-selected="true" data-tab="d">Descriere</button>${sp ? '<button type="button" role="tab" id="s24x-t-s" aria-controls="s24x-p-s" aria-selected="false" tabindex="-1" data-tab="s">Specificații tehnice</button>' : ''}${gs ? '<button type="button" role="tab" id="s24x-t-g" aria-controls="s24x-p-g" aria-selected="false" tabindex="-1" data-tab="g">Siguranță și producător</button>' : ''}</div>` +
    `<div class="s24x-pane s24x-desc" role="tabpanel" id="s24x-p-d" aria-labelledby="s24x-t-d" data-pane="d">${ds}</div>` + (sp ? `<div class="s24x-pane" role="tabpanel" id="s24x-p-s" aria-labelledby="s24x-t-s" data-pane="s" hidden>${sp}</div>` : '') + (gs ? `<div class="s24x-pane" role="tabpanel" id="s24x-p-g" aria-labelledby="s24x-t-g" data-pane="g" hidden>${gs}</div>` : '');
}

function page(x, tpl) {
  const url = `${SITE}/produs/${SLUG[x.id]}`;
  const phs = (x.photos && x.photos.length ? x.photos : [photo(x)]);
  const d0 = (x.desc && x.desc[0]) || (x.specs || []).slice(0, 3).join(', ');
  const descr = (x.name + '. ' + d0).replace(/\s+/g, ' ').slice(0, 155);
  const title = `${x.name}${x.model ? ' (' + x.model + ')' : ''} – SUPRAVEGHERE24h`;
  const r = related(x);
  const ld = { '@context': 'https://schema.org', '@type': 'Product', name: x.name, image: phs.slice(0, 6), description: [...(x.desc || []), ...(x.specs || [])].join(' ').slice(0, 2000) || x.name, sku: x.sku || x.model || x.id, mpn: x.model || undefined, brand: x.brand ? { '@type': 'Brand', name: x.brand } : undefined,
    offers: priced(x) ? { '@type': 'Offer', url, priceCurrency: 'RON', price: String(x.price), availability: 'https://schema.org/' + ((AV[x.avail] || [])[2] || 'InStock'), itemCondition: 'https://schema.org/NewCondition', seller: { '@type': 'Organization', name: 'YCA SOLUTIONS S.R.L.' } } : undefined };
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Acasă', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Magazin', item: SITE + '/echipamente' }, { '@type': 'ListItem', position: 3, name: x.name, item: url }] };
  const body = `<section class="s24-base s24-shop s24p">
    <div class="s24-wrap">
      <nav class="s24-crumb s24p-crumb" aria-label="Unde te afli"><a href="/">Acasă</a> › <a href="/echipamente">Magazin</a> › <span>${esc(x.name)}</span></nav>
      <article class="s24p-box s24x-pm-in" data-s24p="${esc(x.id)}">
        <div class="s24x-pm-gal"><div class="s24x-pm-img"><img src="${esc(phs[0])}" alt="${esc(x.name)}" width="600" height="450"></div>${phs.length > 1 ? `<div class="s24x-pm-th" role="group" aria-label="Poze produs">${phs.map((u, i) => `<button type="button" data-ph="${esc(u)}" aria-pressed="${i === 0}" aria-label="Poza ${i + 1}"><img src="${esc(u)}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}</div>
        <div class="s24x-pm-txt">
          <div class="s24x-cat">${esc([x.brand, catName(x)].filter(Boolean).join(' · '))}</div>
          <h1 class="s24p-h">${esc(x.name)}</h1>${x.model ? `<div class="s24x-sku">Cod produs: ${esc(x.model)}</div>` : ''}${x.tagline ? `<p class="s24x-tag">${esc(x.tagline)}</p>` : ''}
          <div data-pbuy>${buy(x)}</div>
          ${info(x)}
          ${x.datasheet ? `<a class="s24x-pdf" href="${esc(x.datasheet)}" target="_blank" rel="noopener">${ICON.pdf}Fișa tehnică (PDF)</a>` : ''}
          <ul class="s24x-pm-notes" role="list">${priced(x) ? `<li>${ICON.shield}Garanție 2 ani · factură fiscală</li><li>${ICON.truck}Livrare prin curier în 1–3 zile lucrătoare</li>` : ''}<li>${ICON.tool}Vrei și montaj? <a href="#contact" data-ofr="${esc('montaj pentru ' + [x.brand, x.model || x.name].filter(Boolean).join(' '))}">Cere ofertă cu montaj</a></li></ul>
        </div>
      </article>
      ${r.match.length ? `<h2 class="s24p-rh">Produse compatibile</h2><div class="s24p-car" data-car><button type="button" class="s24p-cb s24p-cb-p" data-car-go="-1" aria-label="Înapoi" hidden>‹</button><div class="s24p-rel s24p-rel-s">${r.match.map(y => rcard(y, true)).join('')}</div><button type="button" class="s24p-cb s24p-cb-n" data-car-go="1" aria-label="Înainte" hidden>›</button></div>` : ''}
      ${r.same.length ? `<h2 class="s24p-rh">Produse asemănătoare</h2><div class="s24p-rel">${r.same.map(rcard).join('')}</div>` : ''}
      <p class="s24p-back"><a href="/echipamente">← Înapoi la magazin</a></p>
    </div>
  </section>`;
  let h = tpl;
  h = h.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta content="[^"]*" name="description">/, `<meta content="${esc(descr)}" name="description">`)
    .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`)
    .replace(/<meta property="og:type" content="[^"]*">/, '<meta property="og:type" content="product">')
    .replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(title)}">`)
    .replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(descr)}">`)
    .replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`)
    .replace(/<meta property="og:image" content="[^"]*">\s*<meta property="og:image:width" content="\d+">\s*<meta property="og:image:height" content="\d+">/, `<meta property="og:image" content="${esc(phs[0].startsWith('/') ? SITE + phs[0] : phs[0])}">`)
    .replace('</head>', `  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n  <script type="application/ld+json">${JSON.stringify(crumbs).replace(/</g, '\\u003c')}</script>\n</head>`);
  const a = h.indexOf('<section class="s24-base s24-shop">'), b = h.indexOf('</section>', a) + '</section>'.length;
  if (a < 0) throw new Error('nu găsesc secțiunea magazinului în șablon');
  h = h.slice(0, a) + body + h.slice(b);
  return h;
}

// șablonul: pagina Echipamente, cu toate linkurile relative făcute absolute (paginile stau în /produs/)
let tpl = fs.readFileSync(path.join(ROOT, 'echipamente.html'), 'utf8');
tpl = tpl.replace(/(\s(?:href|src))="(?!https?:|\/|#|mailto:|tel:|data:|javascript:)([^"]+)"/g, '$1="/$2"');
tpl = tpl.replace(/<meta name="robots" content="noindex[^"]*">\s*/g, '');

const dir = path.join(ROOT, 'produs');
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
for (const x of items) fs.writeFileSync(path.join(dir, SLUG[x.id] + '.html'), page(x, tpl));

// sitemap: secțiunea dintre marcaje se rescrie de fiecare dată
const smf = path.join(ROOT, 'sitemap.xml'); let sm = fs.readFileSync(smf, 'utf8');
const today = new Date().toISOString().slice(0, 10);
const block = '  <!-- produse -->\n' + items.map(x => `  <url><loc>${SITE}/produs/${SLUG[x.id]}</loc><lastmod>${today}</lastmod><priority>0.6</priority></url>`).join('\n') + '\n  <!-- /produse -->\n';
sm = /<!-- produse -->[\s\S]*?<!-- \/produse -->\n?/.test(sm) ? sm.replace(/  <!-- produse -->[\s\S]*?<!-- \/produse -->\n?/, block) : sm.replace('</urlset>', block + '</urlset>');
fs.writeFileSync(smf, sm);
// fișierul pentru Google Merchant Center (Google Shopping): doar produsele cu preț
const GCAT = { exterior: '2228', interior: '2228', lift: '2228', nvr: '2228', hdd: '380', retea: '342', alimentare: '2145', rack: '2228', monitor: '397', alarma: '2226', interfon: '2228' };
const xe = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const abs = u => !u ? '' : u.startsWith('/') ? SITE + u : u;
const fitems = items.filter(x => priced(x) && x.photo);
const fx = fitems.map(x => {
  const ph = (x.photos && x.photos.length ? x.photos : [x.photo]).map(abs);
  const desc = [...(x.desc || []), ...(x.specs || [])].join(' ').replace(/\s+/g, ' ').trim().slice(0, 4900) || x.name;
  const av = x.avail === 'comanda' ? 'backorder' : 'in_stock';
  const pr = hasDisc(x) ? `<g:price>${x.oldPrice.toFixed(2)} RON</g:price>\n      <g:sale_price>${(+x.price).toFixed(2)} RON</g:sale_price>` : `<g:price>${(+x.price).toFixed(2)} RON</g:price>`;
  return `    <item>
      <g:id>${xe(x.sku || x.model || x.id)}</g:id>
      <g:title>${xe(x.name)}</g:title>
      <g:description>${xe(desc)}</g:description>
      <g:link>${SITE}/produs/${SLUG[x.id]}</g:link>
      <g:image_link>${xe(ph[0])}</g:image_link>
${ph.slice(1, 10).map(u => `      <g:additional_image_link>${xe(u)}</g:additional_image_link>`).join('\n')}${ph.length > 1 ? '\n' : ''}      <g:availability>${av}</g:availability>
      ${pr}
      <g:condition>new</g:condition>
${x.brand ? `      <g:brand>${xe(x.brand)}</g:brand>\n` : ''}${x.model ? `      <g:mpn>${xe(x.model)}</g:mpn>\n` : '      <g:identifier_exists>no</g:identifier_exists>\n'}      <g:google_product_category>${GCAT[x.cat] || '2228'}</g:google_product_category>
      <g:product_type>${xe(['Supraveghere video', catName(x)].filter(Boolean).join(' > '))}</g:product_type>
    </item>`; }).join('\n');
fs.writeFileSync(path.join(ROOT, 'google-feed.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>SUPRAVEGHERE24h – magazin</title>
    <link>${SITE}/echipamente</link>
    <description>Echipamente de supraveghere video: camere IP, NVR-uri, hard diskuri, alarme și accesorii.</description>
${fx}
  </channel>
</rss>
`);
console.log(`${items.length} pagini de produs generate, ${fitems.length} produse în fișierul Google Shopping.`);
