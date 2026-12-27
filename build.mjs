// Сборка сайта: node build.mjs   |   просмотр: node build.mjs --serve
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { esc, money, icon, photo, fromRow, PRODUCTS_QUERY, gridView, pick, productMain, goneMain, waUrl } from './src/view.js';

const ROOT = import.meta.dirname;
const file = (...p) => path.join(ROOT, ...p);
const DATA = JSON.parse(fs.readFileSync(file('data/catalog.json'), 'utf8'));
const { site, categories } = DATA;
site.url = site.url.replace(/\/$/, '');
if (process.env.TOMMI_SUPABASE_URL) site.supabase.url = process.env.TOMMI_SUPABASE_URL; // только для проверок
const BASE = new URL(site.url).pathname.replace(/\/$/, '');

// Товары берутся из базы. Копия в data/catalog.json нужна на случай, если база недоступна.
try {
  const r = await fetch(site.supabase.url + PRODUCTS_QUERY, { headers: { apikey: site.supabase.key }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`ответ ${r.status}: ${(await r.text()).slice(0, 200)}`);
  DATA.products = (await r.json()).map(fromRow);
  if (!process.env.CI && !process.env.TOMMI_SUPABASE_URL) {
    const saved = JSON.parse(fs.readFileSync(file('data/catalog.json'), 'utf8'));
    fs.writeFileSync(file('data/catalog.json'), JSON.stringify({ ...saved, products: DATA.products }, null, 2) + '\n');
  }
} catch (e) {
  console.error('База недоступна:', e.message);
  if (process.env.CI) process.exit(1); // не заменять живой сайт старой копией
  console.error('Собираю из копии в data/catalog.json');
}
const { products } = DATA;

// проверка каталога: опечатка не должна попасть на сайт
const errors = [], seen = new Set();
for (const p of products) {
  const at = p.slug || p.name || '(без имени)';
  if (!/^[a-z0-9-]+$/.test(p.slug || '')) errors.push(`${at}: slug — только латиница, цифры и дефис`);
  if (seen.has(p.slug)) errors.push(`${at}: slug повторяется`);
  seen.add(p.slug);
  if (!p.name) errors.push(`${at}: нет name`);
  if (!Number.isInteger(p.price) || p.price <= 0) errors.push(`${at}: price должна быть целым числом`);
  for (const f of (p.images || []).flatMap(i => [i.full, i.card])) if (f.startsWith('assets/') && !fs.existsSync(file(f))) errors.push(`${at}: нет файла ${f}`);
  p.categories ??= [];
  for (const c of p.categories) if (!categories.some(x => x.slug === c)) errors.push(`${at}: нет категории ${c}`);
}
if (errors.length) { console.error('Ошибки в товарах:\n' + errors.join('\n')); process.exit(1); }

const js = `(()=>{const DATA=${JSON.stringify(DATA)};\n${fs.readFileSync(file('src/view.js'), 'utf8').replace(/^export /gm, '')}\n${fs.readFileSync(file('src/app.js'), 'utf8')}})();`;
fs.writeFileSync(file('assets/app.js'), js);
const ver = createHash('sha1').update(js).digest('hex').slice(0, 8);
const css = fs.readFileSync(file('src/style.css'), 'utf8').replace(/\n/g, '');

const fonts = 'https://fonts.googleapis.com/css2?family=Golos+Text:wght@400..700&display=swap';
const heroFont = 'https://fonts.googleapis.com/css2?family=Nunito:wght@900&display=swap&text=' + encodeURIComponent('Детство в уюте');
const hello = waUrl(site, 'Здравствуйте! Пишу с сайта Tommi Kids.');

function page({ url, title, desc, image, main, home, current, ld, noindex }) {
  const full = site.url + url;
  return `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${full}">`}
<meta property="og:type" content="website"><meta property="og:site_name" content="${esc(site.name)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${full}"><meta property="og:image" content="${esc(image || `${site.url}/assets/img/og.jpg`)}"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffffff"><link rel="icon" href="${BASE}/assets/img/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="${BASE}/assets/img/apple-touch-icon.png">
<link rel="preconnect" href="${site.supabase.url}" crossorigin><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
${[fonts, ...(home ? [heroFont] : [])].map(f => `<link rel="stylesheet" href="${esc(f)}" media="print" onload="this.media='all'">`).join('')}
<style>${css}</style><script src="${BASE}/assets/app.js?v=${ver}" defer></script>
<script type="speculationrules">{"prefetch":[{"where":{"and":[{"href_matches":"${BASE}/*"},{"not":{"selector_matches":"[data-open]"}}]},"eagerness":"moderate"}]}</script>
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}</head><body>
<header><div class="wrap"><a class="logo" href="${BASE}/"><img src="${BASE}/assets/img/logo.svg" alt="${esc(site.name)}" width="1076" height="465"></a>
<nav aria-label="Разделы"><a href="${BASE}/#novinki">Новинки</a>${categories.slice(0, 3).map(c => `<a href="${BASE}/${c.slug}/"${c.slug === current ? ' aria-current="page"' : ''}>${esc(c.name)}</a>`).join('')}</nav>
<div class="acts"><button data-drawer="search" aria-label="Поиск">${icon('search')}</button><button data-drawer="fav" aria-label="Избранное">${icon('heart')}<span data-count="fav" hidden></span></button><button data-drawer="cart" aria-label="Корзина">${icon('bag')}<span data-count="cart" hidden></span></button></div></div></header>
<main>${main}</main>
<footer><div class="wrap"><a class="logo" href="${BASE}/"><img src="${BASE}/assets/img/logo.svg" alt="${esc(site.name)}" width="1076" height="465" loading="lazy"></a>
<div class="contacts"><a href="${esc(hello)}" target="_blank" rel="noopener"><small>WhatsApp</small><b>${esc(site.phoneText)}</b></a><a href="https://www.instagram.com/${esc(site.instagram)}/" target="_blank" rel="noopener"><small>Instagram</small><b>@${esc(site.instagram)}</b></a></div></div></footer>
<dialog id="pd" aria-label="Товар"><button class="x" aria-label="Закрыть">${icon('close')}</button><div class="body"></div></dialog>
<dialog id="drawer" aria-labelledby="dt"><div class="head"><h2 id="dt"></h2><button class="x" aria-label="Закрыть">${icon('close')}</button></div><div class="body"></div></dialog>
<div id="share" hidden><button data-m="copy">Скопировать ссылку</button><a data-m="wa" target="_blank" rel="noopener">WhatsApp</a><a data-m="tg" target="_blank" rel="noopener">Telegram</a><button data-m="more">Другие способы…</button></div>
<div id="toast" role="status"></div>
</body></html>`;
}

const cats = current => `<div class="cats">${categories.map(c => `<a href="${BASE}/${c.slug}/"${c.slug === current ? ' aria-current="page"' : ''}><picture><source media="(max-width:700px)" srcset="${BASE}/assets/img/thumb-${c.slug}.webp"><img src="${BASE}/assets/img/cat-${c.slug}.webp" alt="" width="688" height="286"></picture><span><i class="full">${esc(c.name)}</i><i class="short">${esc(c.short || c.name)}</i>${icon('arrow')}</span></a>`).join('')}</div>`;
const grid = key => `<div class="grid" data-grid="${key}">${gridView(BASE, site, pick(products, key))}</div>`;

const out = new Map();
out.set('index.html', page({
  url: '/', home: true, title: 'Tommi Kids — детская одежда', desc: 'Детство в уюте: одежда для девочек, мальчиков и малышей. Заказ в WhatsApp.',
  main: `<section class="hero"><picture><source media="(max-width:700px)" srcset="${BASE}/assets/img/hero-m.webp"><img class="ph" src="${BASE}/assets/img/hero.webp" alt="Девочка в розовом свитере и мальчик в синем пуховике" width="1554" height="528" fetchpriority="high"></picture>
<div class="in"><h1>Детство<img src="${BASE}/assets/img/flower.svg" alt="" width="156" height="146"><br>в уюте</h1><p>Одежда для маленьких открытий</p><a class="btn" href="${BASE}/catalog/">В каталог ${icon('arrow')}</a></div></section>
<div class="wrap">${cats()}<h2 class="title" id="novinki">Новинки</h2>${grid('new')}<p class="more"><a class="btn line" href="${BASE}/catalog/">Весь каталог</a></p></div>`
}));
const listing = (slug, title, key) => out.set(`${slug}/index.html`, page({
  url: `/${slug}/`, current: slug, title: `${title} | ${site.name}`, desc: `${title} в Tommi Kids. Заказ в WhatsApp.`,
  main: `<div class="wrap">${cats(slug)}<h1 class="title">${esc(title)}</h1>${grid(key)}</div>`
}));
listing('catalog', 'Каталог', 'all');
for (const c of categories) listing(c.slug, c.title, c.slug);
for (const p of products) {
  const image = p.images[0] && new URL(photo(BASE, site, p.images[0].full), site.url).href;
  out.set(`p/${p.slug}/index.html`, page({
    url: `/p/${p.slug}/`, title: `${p.name} | ${site.name}`, desc: `${money(p.price)}. ${p.text || ''}`.trim(), image,
    ld: { '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.text, image, offers: { '@type': 'Offer', price: p.price, priceCurrency: 'KGS', url: `${site.url}/p/${p.slug}/` } },
    main: productMain(BASE, site, p, products)
  }));
}
out.set('404.html', page({ url: '/404.html', noindex: true, title: `Страница не найдена | ${site.name}`, desc: 'Такой страницы нет.', main: goneMain(BASE) }));
const adminCss = fs.readFileSync(file('src/admin.css'), 'utf8').replace(/\n/g, '');
const adminJs = `(()=>{const DATA=${JSON.stringify({ site, categories })};\n${fs.readFileSync(file('src/view.js'), 'utf8').replace(/^export /gm, '')}\n${fs.readFileSync(file('src/admin.js'), 'utf8')}})();`;
fs.writeFileSync(file('assets/admin.js'), adminJs);
out.set('admin/index.html', fs.readFileSync(file('src/admin.html'), 'utf8').replaceAll('{{BASE}}', BASE).replace('{{FONT}}', esc(fonts)).replace('{{CSS}}', () => adminCss).replace('{{VER}}', createHash('sha1').update(adminJs).digest('hex').slice(0, 8)));
const urls = [...out.keys()].filter(k => k !== '404.html' && k !== 'admin/index.html').map(k => `${site.url}/${k.replace(/index\.html$/, '')}`);
out.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(u => `<url><loc>${u}</loc></url>`).join('')}</urlset>\n`);
out.set('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);
out.set('.nojekyll', '');

fs.rmSync(file('p'), { recursive: true, force: true }); // убрать страницы удалённых товаров
for (const [k, v] of out) { fs.mkdirSync(path.dirname(file(k)), { recursive: true }); fs.writeFileSync(file(k), v); }
console.log(`Готово: ${products.length} товаров, ${urls.length} страниц`);

if (process.argv.includes('--serve')) {
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.xml': 'text/xml', '.txt': 'text/plain' };
  const port = +process.env.PORT || 4173;
  http.createServer((q, s) => {
    let u = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (BASE && !u.startsWith(BASE + '/')) return s.writeHead(302, { location: BASE + '/' }).end();
    let f = path.join(ROOT, u.slice(BASE.length)); let code = 200;
    if (f.endsWith(path.sep)) f += 'index.html';
    if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { f = file('404.html'); code = 404; }
    s.writeHead(code, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f));
  }).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}${BASE}/`));
}
