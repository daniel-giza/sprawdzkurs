-- Deklaracja zapłaty za Plus/Pro (decyzja Daniela 10.12.2026: próg checkpointu 30.12 liczony jako deklaracje).
-- Uruchomić PRZED scaleniem zmian strony (strona wysyła p_dekl).
alter table cm.zapisy_zaaw add column if not exists deklaracja boolean not null default false;
drop function if exists public.zapis_zaawansowany(text, text);
create or replace function public.zapis_zaawansowany(p_email text, p_plan text default null, p_dekl boolean default false)
returns text language plpgsql security definer set search_path = cm, public as $$
declare e text := lower(trim(p_email)); pl text := lower(nullif(trim(p_plan),'')); r cm.zapisy_zaaw;
begin
  if e !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' or length(e) > 200 then raise exception 'zly email'; end if;
  if pl is not null and pl not in ('plus','pro') then raise exception 'zly pakiet'; end if;
  if (select count(*) from cm.zapisy_zaaw where ts > now() - interval '1 minute') >= 20 then raise exception 'za duzo zapisow'; end if;
  select * into r from cm.zapisy_zaaw where email = e;
  if found then
    if (pl is not null and r.plan is distinct from pl) or (coalesce(p_dekl,false) and not r.deklaracja) then
      update cm.zapisy_zaaw set plan = coalesce(pl, plan), deklaracja = deklaracja or coalesce(p_dekl,false) where email = e;
      return 'zmiana';
    end if;
    return 'juz';
  end if;
  insert into cm.zapisy_zaaw(email, plan, deklaracja) values (e, pl, coalesce(p_dekl,false));
  return 'ok';
end $$;
revoke all on function public.zapis_zaawansowany(text, text, boolean) from public;
grant execute on function public.zapis_zaawansowany(text, text, boolean) to anon, authenticated;
-- Licznik checkpointu 30.12 (rekord testowy test-sk@example.com pomijamy):
-- select coalesce(plan,'bez wyboru') plan, count(*) filter (where deklaracja) deklaracje, count(*) zapisy
-- from cm.zapisy_zaaw where email <> 'test-sk@example.com' group by 1;
