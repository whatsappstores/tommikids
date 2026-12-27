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
