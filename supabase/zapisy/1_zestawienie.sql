-- Piątkowe zestawienie „Kursy na weekend po podatku” (plan zapisów i powrotów, decyzja Daniela „buduj” 10.12.2026).
-- Lista z podwójnym potwierdzeniem: adres trafia na listę dopiero po kliknięciu w mailu.
-- Tabela dostępna tylko dla funkcji Edge „zest” (klucz serwisowy); odwiedzający nie ma do niej dostępu (RLS bez polityk).
create table if not exists cm.zest_sub(
  id bigserial primary key,
  email text unique,                    -- po wypisaniu: null (adres usunięty, wiersz zostaje jako licznik)
  token uuid not null default gen_random_uuid() unique,
  zrodlo text check (zrodlo in ('kupon','strona','raport','zaawansowany')),
  zgoda_wersja text not null,           -- wersja treści zgody, np. 'z1-2026-12-10'
  ts_zapis timestamptz not null default now(),
  ts_mail timestamptz,                  -- ostatni mail z potwierdzeniem (maks. 1 na 10 min)
  ts_potw timestamptz,                  -- kliknięcie „Potwierdzam”
  przerwa_do timestamptz,               -- „Zrób przerwę na 30 dni”: do tej daty nic nie wysyłamy
  ts_wypis timestamptz
);
alter table cm.zest_sub enable row level security;
revoke all on cm.zest_sub from anon, authenticated;

-- Liczniki do raportu (piętro 3 lejka): rozpoczęte, potwierdzone, aktywne
create or replace view cm.zest_liczniki as
select count(*) filter (where true)                          as rozpoczete,
       count(*) filter (where ts_potw is not null)           as potwierdzone,
       count(*) filter (where ts_potw is not null and email is not null
                          and (przerwa_do is null or przerwa_do < now())) as aktywne,
       count(*) filter (where ts_wypis is not null)          as wypisane
from cm.zest_sub;

-- Funkcje dla funkcji Edge „zest” (tylko klucz serwisowy; anon nie może ich wywołać).
create or replace function public.zest_zapisz(p_email text, p_zrodlo text, p_zgoda text)
returns jsonb language plpgsql security definer set search_path = cm, public as $$
declare e text := lower(trim(p_email)); r cm.zest_sub;
begin
  if e !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' or length(e) > 200 then return jsonb_build_object('s','zly_email'); end if;
  if (select count(*) from cm.zest_sub where ts_zapis > now() - interval '1 minute') >= 20 then return jsonb_build_object('s','pozniej'); end if;
  select * into r from cm.zest_sub where email = e;
  if not found then
    insert into cm.zest_sub(email, zrodlo, zgoda_wersja, ts_mail)
    values (e, case when p_zrodlo in ('kupon','strona','raport','zaawansowany') then p_zrodlo else 'strona' end, p_zgoda, now())
    returning * into r;
    return jsonb_build_object('s','wyslij','t',r.token);
  end if;
  if r.ts_potw is not null then return jsonb_build_object('s','juz'); end if;
  if r.ts_mail > now() - interval '10 minutes' then return jsonb_build_object('s','wyslano'); end if;
  update cm.zest_sub set ts_mail = now() where id = r.id;
  return jsonb_build_object('s','wyslij','t',r.token);
end $$;

create or replace function public.zest_token(p_a text, p_t uuid)
returns text language plpgsql security definer set search_path = cm, public as $$
declare r cm.zest_sub;
begin
  select * into r from cm.zest_sub where token = p_t;
  if not found or r.email is null then return 'brak'; end if;
  if p_a = 'potwierdz' then
    if r.ts_potw is not null then return 'juz'; end if;
    update cm.zest_sub set ts_potw = now() where id = r.id; return 'potwierdzone';
  elsif p_a = 'wypisz' then
    update cm.zest_sub set email = null, ts_wypis = now() where id = r.id; return 'wypisany';
  elsif p_a = 'przerwa' then
    update cm.zest_sub set przerwa_do = now() + interval '30 days' where id = r.id; return 'przerwa';
  end if;
  return 'blad';
end $$;

revoke all on function public.zest_zapisz(text, text, text) from public, anon, authenticated;
revoke all on function public.zest_token(text, uuid) from public, anon, authenticated;
grant execute on function public.zest_zapisz(text, text, text) to service_role;
grant execute on function public.zest_token(text, uuid) to service_role;
