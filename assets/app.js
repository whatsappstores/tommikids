(()=>{const DATA={"site":{"url":"https://tommikids.com","name":"Tommi Kids","phone":"996502777797","phoneText":"+996 502 777 797","instagram":"tommikids_korea","supabase":{"url":"https://pclcxmnswbslqzohobst.supabase.co","key":"sb_publishable_mTMUQWh571gz4u09JpCq5g__cWiSLXA"}},"categories":[{"slug":"devochkam","name":"Девочкам","title":"Одежда для девочек"},{"slug":"malchikam","name":"Мальчикам","title":"Одежда для мальчиков"},{"slug":"malysham","name":"Малышам","title":"Одежда для малышей"},{"slug":"verhnyaya-odezhda","name":"Верхняя одежда","short":"Верхняя","title":"Верхняя одежда для детей"}],"products":[{"slug":"plate-svitshot-minnie","name":"Платье-свитшот Minnie","price":2850,"categories":["devochkam"],"new":true,"sizes":[],"text":"Бордовый свитшот с пышной фатиновой юбкой в горошек и рисунком Minnie на груди.","images":[{"full":"assets/products/plate-svitshot-minnie.jpg","card":"assets/products/plate-svitshot-minnie.webp"}]},{"slug":"puhovik-s-kapyushonom","name":"Пуховик с капюшоном","price":4200,"categories":["malchikam","verhnyaya-odezhda"],"new":true,"sizes":[],"text":"Синий стёганый пуховик на молнии, с капюшоном и манжетами на рукавах.","images":[{"full":"assets/products/puhovik-s-kapyushonom.jpg","card":"assets/products/puhovik-s-kapyushonom.webp"}]},{"slug":"kardigan-vyazanyj","name":"Кардиган вязаный","price":2600,"categories":["malysham","devochkam","malchikam"],"new":true,"sizes":[],"text":"Бежевый кардиган с узором из кос, V-образным вырезом и пуговицами.","images":[{"full":"assets/products/kardigan-vyazanyj.jpg","card":"assets/products/kardigan-vyazanyj.webp"}]},{"slug":"kostyum-hlopkovyj","name":"Костюм хлопковый","price":2950,"categories":["devochkam","malysham"],"new":true,"sizes":[],"text":"Розовый комплект: свитшот с ромашкой и брюки на резинке.","images":[{"full":"assets/products/kostyum-hlopkovyj.jpg","card":"assets/products/kostyum-hlopkovyj.webp"}]}]};
// Разметка, общая для сборки (Node) и браузера.
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const money = n => String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0') + '\u00a0сом';

const P = {
  search: '<circle cx="11" cy="11" r="7.5"/><path d="m16.5 16.5 5 5"/>',
  heart: '<path d="M12 20.5C5 15.5 2.5 12 2.5 8.5A5 5 0 0 1 12 6.3 5 5 0 0 1 21.5 8.5c0 3.5-2.5 7-9.5 12Z"/>',
  bag: '<path d="M4.5 7.5h15l1 11a2.5 2.5 0 0 1-2.5 2.5H6a2.5 2.5 0 0 1-2.5-2.5ZM8.5 10V6a3.5 3.5 0 0 1 7 0v4"/>',
  share: '<path d="M12 15V3m-4 4 4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3.5-3.5a4 4 0 0 0-5.7-5.7L12 6.3M14 10a4 4 0 0 0-5.7 0l-3.5 3.5a4 4 0 0 0 5.7 5.7l1.5-1.5"/>',
  close: '<path d="m5 5 14 14M19 5 5 19"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  chat: '<path d="M3.5 20.5 5 16a8.5 8.5 0 1 1 3.2 3.1ZM9 8.5c0 3.5 3 6.5 6.5 6.5l.5-2-2-.8-1 1a5 5 0 0 1-2.2-2.2l1-1L11 8Z"/>'
};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

const productUrl = (base, p) => `${base}/p/${p.slug}/`;
// фото лежат либо в репозитории (assets/…), либо в хранилище Supabase
const photo = (base, site, path) => path.startsWith('assets/') ? `${base}/${path}` : `${site.supabase.url}/storage/v1/object/public/tommi-products/${path}`;
const cardPhoto = (base, site, p) => p.images[0] ? photo(base, site, p.images[0].card) : `${base}/assets/img/flower.svg`;
// строка таблицы tommi_products → товар сайта
const fromRow = r => ({ slug: r.slug, name: r.name, price: r.price, categories: r.categories, new: r.is_new, sizes: r.sizes, text: r.text, images: r.images });
const PRODUCTS_QUERY = '/rest/v1/tommi_products?select=slug,name,price,categories,is_new,sizes,text,images&is_visible=eq.true&order=sort_at.desc,id';
const waUrl = (site, text) => `https://wa.me/${site.phone}?text=${encodeURIComponent(text)}`;

function orderText(site, lines, note) {
  const out = ['Здравствуйте! Хочу заказать:', ''];
  lines.forEach(({ p, size, qty }, i) => {
    out.push(`${i + 1}. ${p.name}${size ? `, размер ${size}` : ''}`);
    out.push(qty > 1 ? `${qty} шт. × ${money(p.price)} = ${money(p.price * qty)}` : money(p.price));
    out.push(`${site.url}/p/${p.slug}/`, '');
  });
  if (lines.length > 1) out.push(`Итого: ${money(lines.reduce((s, l) => s + l.p.price * l.qty, 0))}`);
  if (note) out.push(`Рост или возраст ребёнка: ${note}`);
  return out.join('\n').trim();
}

function card(base, site, p, eager) {
  const url = productUrl(base, p);
  return `<article class="card" data-id="${esc(p.slug)}">
<a class="pic" href="${url}" data-open tabindex="-1" aria-hidden="true"><img src="${esc(cardPhoto(base, site, p))}" alt="" width="688" height="540" ${eager ? '' : 'loading="lazy" '}decoding="async"></a>
<div class="tools"><button data-fav aria-pressed="false" aria-label="В избранное: ${esc(p.name)}">${icon('heart')}</button><button data-share aria-label="Поделиться: ${esc(p.name)}">${icon('share')}</button></div>
<div class="info"><div><a class="name" href="${url}" data-open>${esc(p.name)}</a><b>${money(p.price)}</b></div><button class="add" data-add aria-label="В корзину: ${esc(p.name)}">${icon('plus')}</button></div>
</article>`;
}

function productView(base, site, p, h = 'h1') {
  return `<div class="product" data-id="${esc(p.slug)}">
<div class="gallery">${p.images.map((f, i) => `<img src="${esc(photo(base, site, f.full))}" alt="${esc(p.name)}${i ? `, фото ${i + 1}` : ''}" width="688" height="540"${i ? ' loading="lazy"' : ''}>`).join('')}</div>
<div class="about"><${h}>${esc(p.name)}</${h}>
<p class="price">${money(p.price)}</p>
<p>${esc(p.text || '')}</p>
${p.sizes?.length ? `<fieldset class="sizes"><legend>Размер</legend>${p.sizes.map(s => `<label><input type="radio" name="size-${h}" value="${esc(s)}"><span>${esc(s)}</span></label>`).join('')}</fieldset>` : '<p class="hint">Размер и наличие подскажем в WhatsApp.</p>'}
<div class="buy"><button class="btn" data-add>${icon('bag')}В корзину</button><a class="btn line" data-order target="_blank" rel="noopener" href="${esc(waUrl(site, orderText(site, [{ p, qty: 1 }])))}">${icon('chat')}Заказать в WhatsApp</a></div>
<div class="links"><button data-share>${icon('share')}Поделиться</button><button data-copy>${icon('link')}Скопировать ссылку</button><button data-fav aria-pressed="false">${icon('heart')}<span>В избранное</span></button></div>
</div></div>`;
}

function gridView(base, site, list, eager = 4) {
  if (list.length) return list.map((p, i) => card(base, site, p, i < eager)).join('');
  return `<p class="empty">Скоро здесь появятся новые вещи. Что есть сейчас, подскажем в <a href="${esc(waUrl(site, 'Здравствуйте! Пишу с сайта Tommi Kids.'))}"><u>WhatsApp</u></a>.</p>`;
}
// какие товары показывает сетка: new | all | slug категории
const pick = (products, key) => key === 'all' ? products : key === 'new' ? products.filter(p => p.new).slice(0, 12) : products.filter(p => p.categories.includes(key));

function productMain(base, site, p, products) {
  const near = products.filter(x => x.slug !== p.slug).map(x => [x.categories.filter(c => p.categories.includes(c)).length, x]).sort((a, b) => b[0] - a[0]).slice(0, 4).map(x => x[1]);
  return `<div class="wrap"><p class="crumbs"><a href="${base}/">Главная</a> / <a href="${base}/catalog/">Каталог</a></p>${productView(base, site, p)}${near.length ? `<section class="also"><h2 class="title">Смотрите также</h2><div class="grid">${gridView(base, site, near, 0)}</div></section>` : ''}</div>`;
}
const goneMain = base => `<div class="wrap"><p class="crumbs"></p><h1 class="title">Такой страницы нет</h1><p>Возможно, вещь уже продана.</p><p class="more" style="text-align:left"><a class="btn" href="${base}/catalog/">В каталог</a></p></div>`;

const { site } = DATA;
let products = DATA.products;
const BASE = new URL(site.url).pathname.replace(/\/$/, '');
const START = location.pathname;
const byId = new Map(products.map(p => [p.slug, p]));
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const pd = $('#pd'), drawer = $('#drawer'), toastEl = $('#toast'), menu = $('#share');

/* ---------- хранение ---------- */
const read = k => { try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : []; } catch { return []; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
let cart, fav, note = '';
function load() {
  cart = read('tommi-cart').filter(l => l && l.id && l.qty > 0);
  fav = read('tommi-fav');
}
// вещь могли снять с продажи: она остаётся в памяти, но не показывается
const lines = () => cart.map((l, i) => ({ i, p: byId.get(l.id), size: l.size, qty: l.qty })).filter(l => l.p);
const favs = () => fav.map(id => byId.get(id)).filter(Boolean);

function paint() {
  const n = lines().reduce((s, l) => s + l.qty, 0);
  for (const [k, v] of [['cart', n], ['fav', favs().length]]) { const e = $(`[data-count=${k}]`); e.textContent = v; e.hidden = !v; }
  $$('[data-fav]').forEach(b => {
    const on = fav.includes(b.closest('[data-id]').dataset.id);
    b.setAttribute('aria-pressed', on);
    const t = $('span', b); if (t) t.textContent = on ? 'В избранном' : 'В избранное';
  });
}
function save() { write('tommi-cart', cart); write('tommi-fav', fav); paint(); }

let toastTimer;
function toast(text) {
  ($('dialog[open]') || document.body).append(toastEl); // поверх открытого окна
  toastEl.textContent = text; toastEl.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('on'), 2200);
}

/* ---------- ссылки и «поделиться» ---------- */
const linkOf = p => location.origin + productUrl(BASE, p);
async function copy(p) {
  const url = linkOf(p);
  try { await navigator.clipboard.writeText(url); }
  catch {
    const t = document.createElement('textarea'); t.value = url; t.style.cssText = 'position:fixed;opacity:0';
    ($('dialog[open]') || document.body).append(t); t.select();
    const ok = document.execCommand('copy'); t.remove();
    if (!ok) { prompt('Скопируйте ссылку:', url); return; }
  }
  toast('Ссылка скопирована');
}
let menuFor, menuBtn;
function openMenu(btn, p) {
  if (menuFor === p && !menu.hidden) return closeMenu();
  menuFor = p; menuBtn = btn;
  const t = encodeURIComponent(`${p.name}, ${money(p.price)}`), u = encodeURIComponent(linkOf(p));
  $('[data-m=wa]', menu).href = `https://wa.me/?text=${t}%0A${u}`;
  $('[data-m=tg]', menu).href = `https://t.me/share/url?url=${u}&text=${t}`;
  $('[data-m=more]', menu).hidden = !navigator.share;
  (btn.closest('dialog') || document.body).append(menu);
  menu.hidden = false;
  const r = btn.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
  // диалог с transform не используется, поэтому fixed отсчитывается от окна
  menu.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + 'px';
  menu.style.top = (r.bottom + h + 8 < innerHeight ? r.bottom + 6 : Math.max(8, r.top - h - 6)) + 'px';
  $('button', menu).focus({ preventScroll: true });
}
function closeMenu(refocus) { if (menu.hidden) return; menu.hidden = true; if (refocus) menuBtn?.focus(); }
menu.addEventListener('click', e => {
  const b = e.target.closest('[data-m]'); if (!b) return;
  if (b.dataset.m === 'copy') copy(menuFor);
  if (b.dataset.m === 'more') navigator.share({ title: menuFor.name, url: linkOf(menuFor) }).catch(() => {});
  closeMenu(true);
});
addEventListener('scroll', () => closeMenu(), { passive: true, capture: true });

/* ---------- окно товара: у него тот же адрес, что и у страницы ---------- */
let pageTitle = document.title;
const slugAt = path => path.startsWith(BASE + '/p/') ? path.slice(BASE.length + 3).replace(/\/(index\.html)?$/, '') : '';
function showProduct(p) {
  drawer.close();
  $('.body', pd).innerHTML = productView(BASE, site, p, 'h2');
  if (!pd.open) pd.showModal();
  pd.scrollTop = 0; $('.x', pd).focus({ preventScroll: true });
  document.title = `${p.name} | ${site.name}`;
  paint();
}
function openProduct(p) {
  if (productUrl(BASE, p) === START && !pd.open) { drawer.close(); return; }
  if (pd.open) history.replaceState({ pd: 1 }, '', productUrl(BASE, p));
  else history.pushState({ pd: 1 }, '', productUrl(BASE, p));
  showProduct(p);
}
function hideProduct() { if (pd.open) pd.close(); document.title = pageTitle; }
// один шаг назад, даже если «закрыть» нажали дважды подряд
let leaving = false;
function leave() { if (leaving) return; leaving = true; history.back(); }
addEventListener('popstate', () => {
  leaving = false;
  closeMenu();
  if (location.pathname === START) return hideProduct();
  const p = byId.get(slugAt(location.pathname));
  p ? showProduct(p) : location.reload();
});
pd.addEventListener('cancel', e => { e.preventDefault(); if (!menu.hidden) closeMenu(true); else leave(); });
// браузер может закрыть окно сам (повторный Esc) — вернуть адрес страницы
pd.addEventListener('close', () => { if (location.pathname !== START) leave(); });

/* ---------- корзина, избранное, поиск ---------- */
let mode;
const row = (p, extra = '', attrs = '') => `<li data-id="${esc(p.slug)}" ${attrs}><a href="${productUrl(BASE, p)}" data-open><img src="${esc(cardPhoto(BASE, site, p))}" alt="" width="84" height="84"></a><div><a href="${productUrl(BASE, p)}" data-open>${esc(p.name)}</a>${extra}</div></li>`;
const empty = t => `<p class="empty">${t}</p>`;
function renderDrawer() {
  const box = $('.body', drawer);
  $('h2', drawer).textContent = { cart: 'Корзина', fav: 'Избранное', search: 'Поиск' }[mode];
  if (mode === 'cart') {
    const ls = lines();
    box.innerHTML = !ls.length ? empty('Здесь появятся выбранные вещи.') + `<a class="btn" href="${BASE}/catalog/">В каталог</a>` :
      `<ul class="rows">${ls.map(({ i, p, size, qty }) => row(p, `${size ? `<small>Размер ${esc(size)}</small>` : ''}<b>${money(p.price * qty)}</b><span class="qty"><button data-q="-1" aria-label="Меньше">${icon('minus')}</button><output>${qty}</output><button data-q="1" aria-label="Больше">${icon('plus')}</button><button data-q="0" class="del">Удалить</button></span>`, `data-i="${i}"`)).join('')}</ul>
<label class="field" for="note">Рост или возраст ребёнка<input id="note" autocomplete="off" maxlength="80" placeholder="Например, 104 см" value="${esc(note)}"></label>
<p class="total"><span>Итого</span><b>${money(ls.reduce((s, l) => s + l.p.price * l.qty, 0))}</b></p>
<a class="btn wide" id="checkout" target="_blank" rel="noopener">${icon('chat')}Оформить в WhatsApp</a><p class="hint">Откроется чат с готовым списком. Останется нажать «Отправить».</p>`;
    setCheckout();
  } else if (mode === 'fav') {
    box.innerHTML = favs().length ? `<ul class="rows">${favs().map(p => row(p, `<b>${money(p.price)}</b><span class="qty"><button class="del" data-add>В корзину</button><button class="del" data-unfav>Убрать</button></span>`)).join('')}</ul>` : empty('Нажмите на сердечко у вещи, и она сохранится здесь.');
  } else {
    box.innerHTML = '<label class="field" for="q">Название или категория<input id="q" type="search" autocomplete="off" enterkeyhint="search"></label><ul class="rows" id="found" aria-live="polite"></ul>';
    find('');
  }
}
function setCheckout() { const a = $('#checkout'); if (a) a.href = waUrl(site, orderText(site, lines(), note.trim())); }
const norm = s => s.toLowerCase().replace(/ё/g, 'е');
const catNames = Object.fromEntries(DATA.categories.map(c => [c.slug, c.name]));
function find(q) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  const res = products.filter(p => { const t = norm([p.name, p.text, ...p.categories.map(c => catNames[c])].join(' ')); return words.every(w => t.includes(w)); }).slice(0, 30);
  $('#found').innerHTML = res.map(p => row(p, `<b>${money(p.price)}</b>`)).join('') || '<li class="empty">Ничего не нашлось. Попробуйте другое слово.</li>';
}
function openDrawer(m) { closeMenu(); mode = m; renderDrawer(); if (!drawer.open) drawer.showModal(); if (m === 'search') $('#q').focus(); }
drawer.addEventListener('input', e => {
  if (e.target.id === 'note') { note = e.target.value; setCheckout(); }
  if (e.target.id === 'q') find(e.target.value);
});

/* ---------- клики ---------- */
function pickSize(root, p) {
  if (!p.sizes?.length) return '';
  return $('.sizes input:checked', root)?.value ?? null;
}
document.addEventListener('click', e => {
  const t = e.target;
  if (!menu.hidden && !t.closest('#share') && !t.closest('[data-share]')) closeMenu();
  if (t === pd) return leave();
  if (t === drawer) return drawer.close();
  const el = t.closest('button,a'); if (!el) return;
  if (el.matches('#pd .x')) return leave();
  if (el.matches('#drawer .x')) return drawer.close();
  if (el.dataset.drawer) return openDrawer(el.dataset.drawer);
  const root = el.closest('[data-id]'); if (!root) return;
  const p = byId.get(root.dataset.id), d = el.dataset;
  if (!p) return;
  if ('open' in d) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); openProduct(p);
  } else if ('share' in d) openMenu(el, p);
  else if ('copy' in d) copy(p);
  else if ('fav' in d || 'unfav' in d) {
    const on = fav.includes(p.slug);
    fav = on ? fav.filter(x => x !== p.slug) : [p.slug, ...fav];
    save(); if ('unfav' in d) renderDrawer();
  } else if ('add' in d) {
    const size = root.matches('.product') ? pickSize(root, p) : p.sizes?.length ? null : '';
    if (size === null) { if (!root.matches('.product')) openProduct(p); return toast('Выберите размер'); }
    const l = cart.find(x => x.id === p.slug && (x.size || '') === size);
    l ? l.qty++ : cart.push({ id: p.slug, size, qty: 1 });
    save(); toast('Добавлено в корзину');
  } else if ('order' in d) {
    const size = pickSize(root, p);
    if (size === null) { e.preventDefault(); return toast('Выберите размер'); }
    el.href = waUrl(site, orderText(site, [{ p, size, qty: 1 }]));
  } else if ('q' in d) {
    const i = +root.dataset.i, q = +d.q;
    if (q && cart[i].qty + q > 0) cart[i].qty += q; else cart.splice(i, 1);
    save(); renderDrawer();
    ($(`[data-i="${i}"] [data-q="${d.q}"]`, drawer) || $('.x', drawer)).focus();
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { e.preventDefault(); closeMenu(true); } });
addEventListener('storage', () => { load(); paint(); if (drawer.open && mode !== 'search') renderDrawer(); });
addEventListener('pageshow', e => { if (e.persisted) { load(); paint(); } });

/* ---------- свежие товары из базы ----------
   Страница уже показана из готового HTML; база нужна, чтобы правки из админки были видны сразу. */
function apply(list) {
  const old = new Map(byId);
  products = list; byId.clear(); list.forEach(p => byId.set(p.slug, p));
  $$('[data-grid]').forEach(g => {
    const now = pick(list, g.dataset.grid);
    const was = pick(DATA.products, g.dataset.grid);
    if (JSON.stringify(now) !== JSON.stringify(was)) g.innerHTML = gridView(BASE, site, now);
  });
  const slug = slugAt(START), main = $('main');
  if (slug) {
    const p = byId.get(slug);
    if (!p) { if (old.has(slug)) main.innerHTML = goneMain(BASE); }
    else if (JSON.stringify(p) !== JSON.stringify(old.get(slug))) {
      main.innerHTML = productMain(BASE, site, p, list);
      if (!pd.open) document.title = pageTitle = `${p.name} | ${site.name}`;
    }
  }
  paint();
  if (drawer.open && mode !== 'search') renderDrawer();
}
async function refresh() {
  try {
    const r = await fetch(site.supabase.url + PRODUCTS_QUERY, { headers: { apikey: site.supabase.key }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return;
    const list = (await r.json()).map(fromRow);
    if (JSON.stringify(list) !== JSON.stringify(DATA.products)) apply(list);
  } catch {} // база недоступна: остаётся то, что на странице
}

// новая вещь, для которой GitHub ещё не собрал страницу: её покажет 404.html
const early = slugAt(START) && !byId.has(slugAt(START)) && $('main');
const missing = early && early.innerHTML;
if (early) early.innerHTML = '<div class="wrap"><p class="empty" role="status">Загрузка…</p></div>';
load(); paint();
refresh().then(() => { if (early && !byId.has(slugAt(START))) early.innerHTML = missing; });
})();