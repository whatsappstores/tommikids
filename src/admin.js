const { site, categories } = DATA;
const API = site.supabase.url, KEY = site.supabase.key;
const BASE = new URL(site.url).pathname.replace(/\/$/, '');
const BUCKET = 'tommi-products';
const $ = s => document.querySelector(s);
const editor = $('#editor');

/* ---------- вход ---------- */
const SKEY = 'tommi-admin-session';
let session = null;
try { session = JSON.parse(localStorage.getItem(SKEY)); } catch {}
function keep(s) {
  session = s && { access: s.access_token, refresh: s.refresh_token, until: Date.now() + s.expires_in * 1000 };
  try { session ? localStorage.setItem(SKEY, JSON.stringify(session)) : localStorage.removeItem(SKEY); } catch {}
}
class ApiError extends Error { constructor(status, body) { super(body?.message || body?.msg || body?.error_description || `Ошибка ${status}`); this.status = status; this.code = body?.code || body?.error_code; } }
async function call(path, { method = 'GET', body, headers = {}, auth = true } = {}) {
  const h = { apikey: KEY, ...headers };
  if (auth) h.authorization = `Bearer ${await token()}`;
  if (body && !(body instanceof Blob)) { h['content-type'] = 'application/json'; body = JSON.stringify(body); }
  let r;
  try { r = await fetch(API + path, { method, body, headers: h }); } catch { throw new Error('Нет связи с базой. Проверьте интернет и попробуйте ещё раз.'); }
  const t = await r.text(); let data = null; try { data = t ? JSON.parse(t) : null; } catch {}
  if (!r.ok) throw new ApiError(r.status, data);
  return data;
}
let refreshing;
async function token() {
  if (!session) throw new ApiError(401, { message: 'Нужно войти заново.' });
  if (session.until - Date.now() > 60000) return session.access;
  refreshing ??= call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.refresh }, auth: false })
    .then(keep, e => { if (e instanceof ApiError) { keep(null); throw new ApiError(401, { message: 'Вход истёк. Войдите заново.' }); } throw e; })
    .finally(() => { refreshing = null; });
  await refreshing;
  return session.access;
}
const human = e => e.status === 401 ? 'Вход истёк. Войдите заново.' : e.status === 403 || e.code === '42501' ? 'У этой учётной записи нет прав на изменение товаров.' : e.message;

function view(name, text = '') {
  $('#login').hidden = name !== 'login'; $('#list').hidden = name !== 'list'; $('#logout').hidden = name === 'login' || !session;
  $('#state').hidden = !text; $('#state').textContent = text;
}
async function start() {
  if (!session) return view('login');
  view('', 'Загрузка…');
  try {
    if (!await call('/rest/v1/rpc/tommi_is_admin', { method: 'POST', body: {} })) return view('', 'У этой учётной записи нет доступа к магазину. Выйдите и войдите под другой почтой.');
    await reload(); view('list');
  } catch (e) {
    if (e.status === 401) { keep(null); view('login'); $('#login-error').textContent = human(e); }
    else if (e.status === 404) view('', 'Таблицы ещё не созданы. Выполните в Supabase файл supabase/1-tables.sql.');
    else view('', human(e));
  }
}
$('#login').addEventListener('submit', async e => {
  e.preventDefault();
  const b = $('#login .btn'); b.disabled = true; $('#login-error').textContent = '';
  try {
    keep(await call('/auth/v1/token?grant_type=password', { method: 'POST', auth: false, body: { email: $('#email').value.trim(), password: $('#password').value } }));
    $('#password').value = '';
    await start();
  } catch (e) { $('#login-error').textContent = e.code === 'email_not_confirmed' ? 'Почта не подтверждена. Подтвердите её в Supabase: Authentication → Users.' : e.status === 400 ? 'Почта или пароль не подходят.' : e.status === 429 ? 'Слишком много попыток. Подождите минуту.' : e.message; }
  b.disabled = false;
});
$('#logout').addEventListener('click', async () => {
  try { await call('/auth/v1/logout?scope=local', { method: 'POST' }); } catch {}
  keep(null); rows = []; view('login');
});

/* ---------- список ---------- */
let rows = [];
const catName = Object.fromEntries(categories.map(c => [c.slug, c.name]));
async function reload() { rows = await call('/rest/v1/tommi_products?select=*&order=sort_at.desc,id'); paint(); }
function paint() {
  const q = $('#q').value.trim().toLowerCase();
  const list = rows.filter(r => r.name.toLowerCase().includes(q));
  $('#count').textContent = rows.length;
  $('#rows').innerHTML = list.map(r => `<li data-id="${esc(r.id)}" class="${r.is_visible ? '' : 'off'}"><img src="${esc(cardPhoto(BASE, site, r))}" alt="" loading="lazy">
<button class="open" data-do="edit"><b>${esc(r.name)}</b><span>${money(r.price)}${r.categories.length ? ' · ' + esc(r.categories.map(c => catName[c] || c).join(', ')) : ''}</span>${r.is_visible ? '' : '<span class="tag">Скрыт</span>'}${r.is_new ? '<span class="tag">Новинка</span>' : ''}</button>
<div class="acts"><button class="text" data-do="top" aria-label="Поднять наверх: ${esc(r.name)}">Наверх</button><button class="text" data-do="toggle" aria-label="${r.is_visible ? 'Скрыть' : 'Показать'}: ${esc(r.name)}">${r.is_visible ? 'Скрыть' : 'Показать'}</button></div></li>`).join('') || `<li><span></span><span>${rows.length ? 'Ничего не нашлось.' : 'Товаров пока нет.'}</span></li>`;
}
$('#q').addEventListener('input', paint);
// return=representation + проверка: если прав нет, база молча меняет 0 строк
async function patch(id, body) {
  const r = await call(`/rest/v1/tommi_products?id=eq.${id}`, { method: 'PATCH', body, headers: { prefer: 'return=representation' } });
  if (!r.length) throw new Error('Товар не найден. Возможно, его уже удалили.');
}
$('#rows').addEventListener('click', async e => {
  const b = e.target.closest('[data-do]'); if (!b) return;
  const r = rows.find(x => x.id === b.closest('li').dataset.id);
  if (b.dataset.do === 'edit') return edit(r);
  b.disabled = true;
  try {
    await patch(r.id, b.dataset.do === 'top' ? { sort_at: new Date().toISOString() } : { is_visible: !r.is_visible });
    await reload(); toast(b.dataset.do === 'top' ? 'Теперь первый в списке' : r.is_visible ? 'Скрыт с сайта' : 'Показан на сайте');
  } catch (e) { b.disabled = false; toast(human(e)); }
});

/* ---------- редактор ---------- */
let current, photos, before, busy = false;
$('#cats').innerHTML = categories.map(c => `<label><input type="checkbox" value="${esc(c.slug)}"><span>${esc(c.name)}</span></label>`).join('');
const sizesOf = s => [...new Set(s.split(/[,;\n]/).map(x => x.trim()).filter(Boolean))];
const values = () => ({
  name: $('#name').value.trim(), price: Number($('#price').value.replace(/\s/g, '')),
  categories: [...document.querySelectorAll('#cats input:checked')].map(i => i.value),
  sizes: sizesOf($('#sizes').value), text: $('#text').value.trim(), is_new: $('#is_new').checked, is_visible: $('#is_visible').checked
});
const snapshot = () => JSON.stringify([values(), photos.map(p => p.url)]);
function edit(r) {
  current = r || null;
  $('#et').textContent = r ? 'Изменить товар' : 'Новый товар';
  $('#name').value = r?.name || ''; $('#price').value = r?.price || ''; $('#sizes').value = (r?.sizes || []).join(', '); $('#text').value = r?.text || '';
  document.querySelectorAll('#cats input').forEach(i => { i.checked = !!r?.categories.includes(i.value); });
  $('#is_new').checked = r ? r.is_new : true; $('#is_visible').checked = r ? r.is_visible : true;
  photos = (r?.images || []).map(i => ({ saved: i, url: photo(BASE, site, i.card) }));
  $('#remove').hidden = !r; $('#form-error').textContent = '';
  paintPhotos(); before = snapshot(); editor.showModal(); editor.scrollTop = 0;
}
$('#create').addEventListener('click', () => edit());
function paintPhotos() {
  $('#photos').innerHTML = photos.map((p, i) => `<li data-i="${i}"><img src="${esc(p.url)}" alt="Фото ${i + 1}">${i ? '' : '<em>Главное</em>'}<div>${i ? '<button type="button" class="text" data-p="first">Главным</button>' : '<span></span>'}<button type="button" class="text danger" data-p="del" aria-label="Убрать фото ${i + 1}">Убрать</button></div></li>`).join('');
}
$('#photos').addEventListener('click', e => {
  const b = e.target.closest('[data-p]'); if (!b) return;
  const [p] = photos.splice(+b.closest('li').dataset.i, 1);
  if (b.dataset.p === 'first') photos.unshift(p);
  paintPhotos();
});
const blobOf = (c, type, q) => new Promise(r => c.toBlob(r, type, q));
async function shrink(img, max, type, q) {
  const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
  const b = await blobOf(c, type, q);
  // Safari не умеет WebP и молча отдаёт PNG
  return b?.type === type ? b : blobOf(c, 'image/jpeg', q);
}
async function addFiles(files) {
  $('#form-error').textContent = '';
  for (const f of files) {
    if (photos.length >= 12) { $('#form-error').textContent = 'Можно добавить не больше 12 фото.'; break; }
    try {
      const img = await createImageBitmap(f);
      const full = await shrink(img, 1400, 'image/jpeg', .84), small = await shrink(img, 700, 'image/webp', .8);
      img.close(); photos.push({ full, small, url: URL.createObjectURL(small) });
    } catch { $('#form-error').textContent = `Не получилось открыть «${f.name}». Подойдут JPG, PNG и WebP.`; }
  }
  paintPhotos();
}
$('#files').addEventListener('change', async e => { const f = [...e.target.files]; e.target.value = ''; await addFiles(f); });
const drop = $('#drop');
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); addFiles([...e.dataTransfer.files]); });

const ABC = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'j', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya', ң: 'n', ө: 'o', ү: 'u' };
const slugify = s => s.toLowerCase().replace(/[а-яёңөү]/g, c => ABC[c] ?? '').replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-+|-+$/g, '') || 'tovar';

async function upload(b) {
  const name = `${crypto.randomUUID()}.${b.type === 'image/webp' ? 'webp' : 'jpg'}`;
  await call(`/storage/v1/object/${BUCKET}/${name}`, { method: 'POST', body: b, headers: { 'content-type': b.type, 'cache-control': 'max-age=31536000' } });
  return name;
}
const stored = imgs => imgs.flatMap(i => [i.full, i.card]).filter(f => !f.startsWith('assets/'));
// файлы убираются после записи: если не вышло, останется лишний файл, но не битая карточка
const dropFiles = async names => { if (names.length) try { await call(`/storage/v1/object/${BUCKET}`, { method: 'DELETE', body: { prefixes: names } }); } catch {} };

function setBusy(on, text) { busy = on; $('#fields').disabled = on; $('#save').disabled = $('#remove').disabled = $('#cancel').disabled = on; $('#save').textContent = on ? text : 'Сохранить'; }
$('#product').addEventListener('submit', async e => {
  e.preventDefault(); if (busy) return;
  const v = values(), err = $('#form-error');
  const bad = !v.name ? ['Напишите название.', '#name'] : !Number.isInteger(v.price) || v.price < 1 || v.price > 1e7 ? ['Укажите цену целым числом, например 2850.', '#price'] : !photos.length && v.is_visible ? ['Добавьте фото или снимите отметку «Показывать на сайте».', '#files'] : v.sizes.length > 40 ? ['Слишком много размеров.', '#sizes'] : null;
  err.textContent = bad ? bad[0] : ''; if (bad) return $(bad[1]).focus();
  setBusy(true, 'Сохраняю…');
  try {
    let n = 0; const total = photos.filter(p => !p.saved).length;
    for (const p of photos) if (!p.saved) { $('#save').textContent = `Загружаю фото ${++n} из ${total}…`; p.saved = { full: await upload(p.full), card: await upload(p.small) }; }
    v.images = photos.map(p => p.saved);
    if (current) {
      await patch(current.id, v);
      const now = new Set(stored(v.images)); await dropFiles(stored(current.images).filter(f => !now.has(f)));
    } else {
      const slug = slugify(v.name);
      for (let i = 1; ; i++) try { await call('/rest/v1/tommi_products', { method: 'POST', body: { ...v, slug: i > 1 ? `${slug}-${i}` : slug } }); break; }
        catch (e) { if (e.code !== '23505' || i > 50) throw e; } // такой адрес уже занят
    }
    before = snapshot(); editor.close(); toast(v.is_visible ? 'Сохранено, на сайте уже видно' : 'Сохранено, товар скрыт');
    await reload().catch(e => toast(human(e)));
  } catch (e) { err.textContent = human(e); }
  setBusy(false);
});
$('#remove').addEventListener('click', async () => {
  if (busy || !confirm(`Удалить «${current.name}» навсегда? Вернуть его будет нельзя. Чтобы убрать на время, используйте «Скрыть».`)) return;
  setBusy(true, 'Удаляю…');
  try {
    const r = await call(`/rest/v1/tommi_products?id=eq.${current.id}`, { method: 'DELETE', headers: { prefer: 'return=representation' } });
    if (r.length) await dropFiles(stored(current.images));
    before = snapshot(); editor.close(); toast('Товар удалён'); await reload().catch(e => toast(human(e)));
  } catch (e) { $('#form-error').textContent = human(e); }
  setBusy(false);
});
const leave = () => { if (!busy && (snapshot() === before || confirm('Закрыть без сохранения? Изменения пропадут.'))) editor.close(); };
$('#cancel').addEventListener('click', leave);
editor.addEventListener('cancel', e => { if (e.target !== editor) return; e.preventDefault(); leave(); });
addEventListener('beforeunload', e => { if (editor.open && (busy || snapshot() !== before)) e.preventDefault(); });

let timer;
function toast(t) { const el = $('#toast'); (editor.open ? editor : document.body).append(el); el.textContent = t; el.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => el.classList.remove('on'), 3000); }
start();
