-- Дать доступ в админку. Сначала пользователь должен существовать:
-- Authentication → Users → Add user → Create new user (почта, пароль, Auto Confirm User).
-- Затем впишите его почту ниже и нажмите Run. Почту в файл репозитория не сохраняйте: он публичный.
do $$
declare
    admin_email text := 'ПОЧТА@example.com';
    found_id uuid;
begin
    select id into found_id from auth.users where lower(email) = lower(btrim(admin_email));
    if found_id is null then
        raise exception 'Пользователь % не найден. Сначала создайте его в Authentication → Users.', admin_email;
    end if;
    insert into public.tommi_admins (user_id) values (found_id) on conflict do nothing;
end $$;

-- Забрать доступ:
-- delete from public.tommi_admins where user_id = (select id from auth.users where email = 'ПОЧТА@example.com');
