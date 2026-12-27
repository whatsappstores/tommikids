-- Tommi Kids: товары, список администраторов, хранилище фотографий.
-- Всё с приставкой tommi_, таблицы prints_ не затрагиваются.
-- Выполнить один раз: Supabase → SQL Editor → вставить целиком → Run.
begin;

-- Кто может управлять магазином. В этой базе регистрация открыта для художников prints,
-- поэтому одного входа мало: нужен ещё и этот список. Через сайт его изменить нельзя.
create table public.tommi_admins (
    user_id uuid primary key references auth.users(id) on delete cascade,
    created_at timestamptz not null default now()
);
alter table public.tommi_admins enable row level security;
revoke all on public.tommi_admins from public, anon, authenticated;

create function public.tommi_is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.tommi_admins where user_id = (select auth.uid())) $$;
revoke all on function public.tommi_is_admin() from public, anon;
grant execute on function public.tommi_is_admin() to authenticated;

create table public.tommi_products (
    id uuid primary key default gen_random_uuid(),
    slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
    name text not null check (char_length(btrim(name)) between 1 and 120),
    price integer not null check (price between 1 and 10000000),
    categories text[] not null default '{}'
        check (categories <@ array['devochkam', 'malchikam', 'malysham', 'verhnyaya-odezhda']),
    sizes text[] not null default '{}' check (cardinality(sizes) <= 40),
    text text not null default '' check (char_length(text) <= 2000),
    images jsonb not null default '[]' check (jsonb_typeof(images) = 'array' and jsonb_array_length(images) <= 12),
    is_new boolean not null default true,
    is_visible boolean not null default true,
    sort_at timestamptz not null default now(),
    created_at timestamptz not null default now()
);
create index tommi_products_sort_idx on public.tommi_products (sort_at desc, id);

alter table public.tommi_products enable row level security;
revoke all on public.tommi_products from public, anon, authenticated;
grant select on public.tommi_products to anon, authenticated;
grant insert, update, delete on public.tommi_products to authenticated;

create policy tommi_products_read_visible on public.tommi_products
    for select to anon, authenticated using (is_visible);
create policy tommi_products_admin on public.tommi_products
    for all to authenticated
    using ((select public.tommi_is_admin())) with check ((select public.tommi_is_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tommi-products', 'tommi-products', true, 5242880, array['image/jpeg', 'image/webp']);

create policy tommi_photos_admin on storage.objects
    for all to authenticated
    using (bucket_id = 'tommi-products' and (select public.tommi_is_admin()))
    with check (bucket_id = 'tommi-products' and (select public.tommi_is_admin()));

-- Товары, которые уже есть на сайте
insert into public.tommi_products (slug, name, price, categories, text, images, sort_at) values
('plate-svitshot-minnie', 'Платье-свитшот Minnie', 2850, '{devochkam}',
 'Бордовый свитшот с пышной фатиновой юбкой в горошек и рисунком Minnie на груди.',
 '[{"full":"assets/products/plate-svitshot-minnie.jpg","card":"assets/products/plate-svitshot-minnie.webp"}]', now() - interval '1 minute'),
('puhovik-s-kapyushonom', 'Пуховик с капюшоном', 4200, '{malchikam,verhnyaya-odezhda}',
 'Синий стёганый пуховик на молнии, с капюшоном и манжетами на рукавах.',
 '[{"full":"assets/products/puhovik-s-kapyushonom.jpg","card":"assets/products/puhovik-s-kapyushonom.webp"}]', now() - interval '2 minutes'),
('kardigan-vyazanyj', 'Кардиган вязаный', 2600, '{malysham,devochkam,malchikam}',
 'Бежевый кардиган с узором из кос, V-образным вырезом и пуговицами.',
 '[{"full":"assets/products/kardigan-vyazanyj.jpg","card":"assets/products/kardigan-vyazanyj.webp"}]', now() - interval '3 minutes'),
('kostyum-hlopkovyj', 'Костюм хлопковый', 2950, '{devochkam,malysham}',
 'Розовый комплект: свитшот с ромашкой и брюки на резинке.',
 '[{"full":"assets/products/kostyum-hlopkovyj.jpg","card":"assets/products/kostyum-hlopkovyj.webp"}]', now() - interval '4 minutes');

commit;
