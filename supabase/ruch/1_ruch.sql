-- SprawdźKurs: pomiar ruchu bez cookies. Krok 1/4: tabela + funkcja zapisu.
-- Uruchomić w Supabase (SQL Editor) dopiero po akceptacji Daniela.
-- Zasada: zero identyfikatorów. Nie zapisujemy IP, przeglądarki, cookies ani ID gościa.

create table if not exists cm.ruch (
  id    bigint generated always as identity primary key,
  ts    timestamptz not null default now(),
  z     text not null,            -- zdarzenie: odslona, kupon_dodaj, wyjscie...
  s     text not null,            -- ścieżka strony, np. /mecz.html (bez parametrów)
  r     text,                     -- domena strony odsyłającej; 'wewn' = z naszej strony
  wej   boolean,                  -- odsłona będąca pierwszą stroną wizyty (wejście)
  us    text, um text, uc text,   -- utm_source / utm_medium / utm_campaign
  e     text,                     -- klasa ekranu: tel / tablet / komp
  d     jsonb not null default '{}'::jsonb  -- szczegóły zdarzenia, np. {"n":3} albo {"bk":"sts"}
);
create index if not exists ruch_ts on cm.ruch (ts);
create index if not exists ruch_z_ts on cm.ruch (z, ts);
alter table cm.ruch enable row level security;            -- brak polityk = nikt z zewnątrz nie czyta
revoke all on cm.ruch from anon, authenticated;

create or replace function public.ruch_zapisz(
  p_z text, p_s text, p_r text default null, p_wej boolean default null,
  p_us text default null, p_um text default null, p_uc text default null,
  p_e text default null, p_d jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path to 'cm', 'public'
as $$
declare ua text := lower(coalesce(current_setting('request.headers', true)::json->>'user-agent', ''));
begin
  -- 1) tylko znane zdarzenia i poprawne pola; śmieci odrzucamy po cichu
  if p_z is null or p_z not in ('odslona','wyjscie','kupon_dodaj','kupon_bukmacher','kupon_wklej','kupon_zrzut',
       'kupon_kalkulator','typ_zapisz','moi_bukmacherzy','moj_bukmacher','szukaj','zapis_zaawansowany','alert_wlacz') then return; end if;
  if p_s is null or p_s !~ '^/[A-Za-z0-9_./-]{0,79}$' then return; end if;
  if p_r is not null and p_r !~ '^[a-z0-9.-]{1,80}$' then p_r := null; end if;
  if p_e is not null and p_e not in ('tel','tablet','komp') then p_e := null; end if;
  if p_d is null or jsonb_typeof(p_d) <> 'object' or length(p_d::text) > 300 then p_d := '{}'::jsonb; end if;
  -- 2) roboty (przeglądarki z nagłówkiem bota, narzędzia skryptowe) nie liczą się; UA NIE jest zapisywany
  if ua = '' or ua ~ '(bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|curl|wget|python|node-fetch|axios|go-http|java/)' then return; end if;
  -- 3) bezpiecznik przed zalaniem bazy: maks. 600 zdarzeń na minutę dla całego serwisu
  if (select count(*) from cm.ruch where ts > now() - interval '1 minute') >= 600 then return; end if;
  insert into cm.ruch(z, s, r, wej, us, um, uc, e, d)
  values (p_z, p_s, p_r, p_wej, left(p_us, 60), left(p_um, 60), left(p_uc, 60), p_e, p_d);
end $$;

revoke all on function public.ruch_zapisz(text,text,text,boolean,text,text,text,text,jsonb) from public;
grant execute on function public.ruch_zapisz(text,text,text,boolean,text,text,text,text,jsonb) to anon;
