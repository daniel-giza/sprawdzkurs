-- Deklaracje osobno dla Plus (9,99 zł/mc) i Pro (29 zł/mc). Decyzja Daniela 8.12.2026.
-- Uruchomić PRZED scaleniem zmian strony (nowa strona wysyła p_plan).
alter table cm.zapisy_zaaw add column if not exists plan text check (plan in ('plus','pro'));
-- Stara funkcja ma jeden argument; dwie wersje naraz dałyby PostgREST niejednoznaczne wywołanie.
drop function if exists public.zapis_zaawansowany(text);
create or replace function public.zapis_zaawansowany(p_email text, p_plan text default null) returns text
language plpgsql security definer set search_path = cm, public as $$
declare e text := lower(trim(p_email)); pl text := lower(nullif(trim(p_plan),'')); old text;
begin
  if e !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' or length(e) > 200 then raise exception 'zly email'; end if;
  if pl is not null and pl not in ('plus','pro') then raise exception 'zly pakiet'; end if;
  if (select count(*) from cm.zapisy_zaaw where ts > now() - interval '1 minute') >= 20 then raise exception 'za duzo zapisow'; end if;
  select plan into old from cm.zapisy_zaaw where email = e;
  if found then
    if pl is not null and old is distinct from pl then
      update cm.zapisy_zaaw set plan = pl where email = e; return 'zmiana';
    end if;
    return 'juz';
  end if;
  insert into cm.zapisy_zaaw(email, plan) values (e, pl);
  return 'ok';
end $$;
revoke all on function public.zapis_zaawansowany(text, text) from public;
grant execute on function public.zapis_zaawansowany(text, text) to anon, authenticated;
-- Liczniki do checkpointu 30.12 (zapisy sprzed 8.12 mają plan = null, czyli „19 zł, bez wyboru”):
-- select coalesce(plan,'bez wyboru') plan, count(*) from cm.zapisy_zaaw group by 1;
