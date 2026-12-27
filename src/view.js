// Разметка, общая для сборки (Node) и браузера.
export const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const money = n => String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0') + '\u00a0сом';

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
export const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

export const productUrl = (base, p) => `${base}/p/${p.slug}/`;
// фото лежат либо в репозитории (assets/…), либо в хранилище Supabase
export const photo = (base, site, path) => path.startsWith('assets/') ? `${base}/${path}` : `${site.supabase.url}/storage/v1/object/public/tommi-products/${path}`;
export const cardPhoto = (base, site, p) => p.images[0] ? photo(base, site, p.images[0].card) : `${base}/assets/img/flower.svg`;
// строка таблицы tommi_products → товар сайта
export const fromRow = r => ({ slug: r.slug, name: r.name, price: r.price, categories: r.categories, new: r.is_new, sizes: r.sizes, text: r.text, images: r.images });
export const PRODUCTS_QUERY = '/rest/v1/tommi_products?select=slug,name,price,categories,is_new,sizes,text,images&is_visible=eq.true&order=sort_at.desc,id';
export const waUrl = (site, text) => `https://wa.me/${site.phone}?text=${encodeURIComponent(text)}`;

export function orderText(site, lines, note) {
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

export function card(base, site, p, eager) {
  const url = productUrl(base, p);
  return `<article class="card" data-id="${esc(p.slug)}">
<a class="pic" href="${url}" data-open tabindex="-1" aria-hidden="true"><img src="${esc(cardPhoto(base, site, p))}" alt="" width="688" height="540" ${eager ? '' : 'loading="lazy" '}decoding="async"></a>
<div class="tools"><button data-fav aria-pressed="false" aria-label="В избранное: ${esc(p.name)}">${icon('heart')}</button><button data-share aria-label="Поделиться: ${esc(p.name)}">${icon('share')}</button></div>
<div class="info"><div><a class="name" href="${url}" data-open>${esc(p.name)}</a><b>${money(p.price)}</b></div><button class="add" data-add aria-label="В корзину: ${esc(p.name)}">${icon('plus')}</button></div>
</article>`;
}

export function productView(base, site, p, h = 'h1') {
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

export function gridView(base, site, list, eager = 4) {
  if (list.length) return list.map((p, i) => card(base, site, p, i < eager)).join('');
  return `<p class="empty">Скоро здесь появятся новые вещи. Что есть сейчас, подскажем в <a href="${esc(waUrl(site, 'Здравствуйте! Пишу с сайта Tommi Kids.'))}"><u>WhatsApp</u></a>.</p>`;
}
// какие товары показывает сетка: new | all | slug категории
export const pick = (products, key) => key === 'all' ? products : key === 'new' ? products.filter(p => p.new).slice(0, 12) : products.filter(p => p.categories.includes(key));

export function productMain(base, site, p, products) {
  const near = products.filter(x => x.slug !== p.slug).map(x => [x.categories.filter(c => p.categories.includes(c)).length, x]).sort((a, b) => b[0] - a[0]).slice(0, 4).map(x => x[1]);
  return `<div class="wrap"><p class="crumbs"><a href="${base}/">Главная</a> / <a href="${base}/catalog/">Каталог</a></p>${productView(base, site, p)}${near.length ? `<section class="also"><h2 class="title">Смотрите также</h2><div class="grid">${gridView(base, site, near, 0)}</div></section>` : ''}</div>`;
}
export const goneMain = base => `<div class="wrap"><p class="crumbs"></p><h1 class="title">Такой страницы нет</h1><p>Возможно, вещь уже продана.</p><p class="more" style="text-align:left"><a class="btn" href="${base}/catalog/">В каталог</a></p></div>`;
