-- SKŁADY MECZÓW (API-Football, plan Free) — przygotowane 6/7.12.2026, NIE WDROŻONE.
-- Wdrożenie: patrz supabase/sklady/README.md (kolejność: 1_sklady.sql → 2_klucz.sql → 3_cron.sql → 4_sprawdzenie.sql).
-- Zasada: klucz API-Football leży tylko w cm.config (schemat cm nie jest wystawiony dla anon), strona czyta
-- wyłącznie gotowy wynik przez public.sk_sklady(f). Odwiedzający nie zużywa żadnego zapytania do API-Football.
-- Budżet: plan Free = 100 zapytań/dobę (reset 00:00 UTC). Twardy limit w kodzie: 90/dobę (10 w zapasie na ręczne testy).

create table if not exists cm.af_req(
  id bigserial primary key,
  ts timestamptz not null default now(),          -- moment wysłania = „godzina pobrania” pokazywana na stronie
  typ text not null check (typ in ('date','lineups')),
  param text not null,                            -- data (YYYY-MM-DD) albo id meczu w API-Football
  rid bigint,                                     -- id żądania pg_net
  status int,                                     -- kod HTTP; -1 = brak odpowiedzi 10 min; -2 = błąd API (pole errors)
  body jsonb,
  uzyte boolean not null default false);
create index if not exists af_req_ts on cm.af_req(ts);

-- Ręczne poprawki nazw: nasza nazwa (jak w sk_dane) → nazwa w API-Football. Tylko gdy automat nie dopasuje.
create table if not exists cm.af_alias(nasza text primary key, af text not null);
insert into cm.af_alias values
 ('1. FC Cologne','1. FC Köln'),('Bayern Munich','Bayern München'),('Inter Milano','Inter'),
 ('Juventus Turin','Juventus'),('Lazio Rome','Lazio'),('Real Betis Seville','Real Betis'),
 ('Real Sociedad San Sebastian','Real Sociedad'),('Bruk-Bet Termalica','Termalica B-B.'),
 ('Strasbourg Alsace','Strasbourg'),('Racing Club De Lens','Lens'),('Stade Brest 29','Stade Brestois 29'),
 ('Olympique Lyon','Lyon'),('Olympique Marseille','Marseille'),('Stade Rennais FC','Rennes'),
 ('Wolverhampton Wanderers','Wolves'),('Brighton & Hove Albion','Brighton')
on conflict (nasza) do nothing;

create table if not exists cm.af_mecz(
  f text primary key,                 -- nasze id meczu (pole f w sk_dane, link mecz.html?f=…)
  t timestamptz not null, l text, h text, a text,
  af_id int, af_h text, af_a text, af_h_id int, af_a_id int,
  stan text not null default 'czeka', -- czeka | sprawdzam | potwierdzone | blad | limit | brak_dopasowania | brak_ligi
  proby int not null default 0,
  sprawdzono timestamptz,             -- ostatnie zapytanie o składy (godzina pobrania)
  potwierdzono timestamptz,           -- pierwsze zapytanie, które zwróciło komplet 11+11
  sklady jsonb,
  zmieniono timestamptz not null default now());

create or replace function cm.af_liga(l text) returns int language sql immutable as $$
  select case l when 'Premier League' then 39 when 'LaLiga' then 140 when 'Serie A' then 135
    when 'Bundesliga' then 78 when 'Ligue 1' then 61 when 'Ekstraklasa' then 106 when 'I liga' then 107 end
$$;

-- Nazwa → zestaw znaczących słów (bez polskich/niemieckich/francuskich znaków, bez skrótów typu FC, AC, Calcio).
create or replace function cm.af_norm(x text) returns text[] language sql immutable as $$
  select coalesce(array_agg(distinct w) filter (where w <> '' and w !~ '^[0-9]+$' and w <> all (array[
    'fc','cf','ac','as','ss','ssc','us','sc','afc','cfc','bc','acf','calcio','club','de','la','el','sv','fsv','tsg',
    'rc','ud','ca','ogc','osc','sco','estac','aj','ks','kks','gks','the','and','city','united','town','real','stade',
    'olympique','racing','borussia','athletic','atletico','sporting','hove','albion','cd','sd','vfl','vfb','b','bb'])), '{}')
  from regexp_split_to_table(regexp_replace(translate(replace(lower(coalesce(x,'')),'ß','ss'),
    'ąćęłńóśźżäöüéèêëáàâíìîñçãõôúùûýřšžčěůőű','acelnoszzaoueeeeaaaiiincaoouuuyrszceuou'),'[^a-z0-9]+',' ','g'),' ') w
$$;

-- Ile słów nazwy a ma odpowiednik w nazwie b (równe albo jedno jest początkiem drugiego, min. 4 litery).
create or replace function cm.af_wspolne(a text[], b text[]) returns int language sql immutable as $$
  select count(*)::int from unnest(a) x
  where exists (select 1 from unnest(b) y where x = y
    or (length(x) >= 4 and length(y) >= 4 and (x like y || '%' or y like x || '%')))
$$;

-- Komplet składu z odpowiedzi /fixtures/lineups → zwięzły jsonb (bez zdjęć i herbów).
create or replace function cm.af_sklad(t jsonb) returns jsonb language sql immutable as $$
  select jsonb_build_object(
    'id', (t->'team'->>'id')::int, 'druzyna', t->'team'->>'name', 'ustawienie', t->>'formation',
    'trener', t->'coach'->>'name',
    'xi', coalesce((select jsonb_agg(jsonb_build_object('n', p->'player'->'number', 'z', p->'player'->>'name',
             'poz', p->'player'->>'pos', 'grid', p->'player'->>'grid') order by o)
           from jsonb_array_elements(t->'startXI') with ordinality e(p,o)), '[]'),
    'rez', coalesce((select jsonb_agg(jsonb_build_object('n', p->'player'->'number', 'z', p->'player'->>'name',
             'poz', p->'player'->>'pos') order by o)
           from jsonb_array_elements(t->'substitutes') with ordinality e(p,o)), '[]'))
$$;

create or replace function cm.af_tick() returns text language plpgsql as $$
declare
  k text; r record; m record; kand record; used int; lim constant int := 90; wolne int;
  odp jsonb; ok boolean; lg int; d text; dreq record; nb int; n2 int; wysl int := 0; info text := '';
  rh jsonb; ra jsonb;
begin
  k := (select value from cm.config where key = 'apifootball_key');
  if coalesce(k, '') = '' then return 'brak klucza apifootball_key w cm.config'; end if;

  -- 1. Odpowiedzi pg_net → cm.af_req (API-Football zwraca 200 także przy błędach: wtedy pole errors nie jest puste)
  for r in select q.id, h.status_code, h.content from cm.af_req q join net._http_response h on h.id = q.rid
           where q.status is null loop
    begin
      odp := r.content::jsonb;
      ok := r.status_code = 200 and coalesce(jsonb_typeof(odp->'errors'), 'null') in ('array','object','null')
            and (odp->'errors' is null or odp->'errors' in ('[]'::jsonb, '{}'::jsonb));
      update cm.af_req set status = case when ok then 200 when r.status_code = 200 then -2 else r.status_code end,
        body = case when ok then odp else jsonb_build_object('err', left(r.content, 300)) end where id = r.id;
      if not ok then insert into cm.alarm(typ, klucz, opis) values ('af', r.id::text, left(r.content, 300))
        on conflict (typ, klucz) do nothing; end if;
    exception when others then
      update cm.af_req set status = -3, body = jsonb_build_object('err', left(coalesce(r.content, sqlerrm), 300)) where id = r.id;
    end;
  end loop;
  update cm.af_req set status = -1 where status is null and ts < now() - interval '10 minutes';

  -- 2. Mecze ze strony (sk_cache = to samo, co widzi gracz), start w ciągu 3 h
  insert into cm.af_mecz(f, t, l, h, a)
  select x->>'f', (x->>'t')::timestamptz, x->>'l', x->>'h', x->>'a'
  from cm.sk_cache sc, jsonb_array_elements(sc.dane->'mecze') x
  where sc.id = 1 and (x->>'t')::timestamptz between now() and now() + interval '3 hours'
  on conflict (f) do update set
    af_id = case when cm.af_mecz.t <> excluded.t then null else cm.af_mecz.af_id end,
    stan  = case when cm.af_mecz.t <> excluded.t and cm.af_mecz.stan <> 'potwierdzone' then 'czeka' else cm.af_mecz.stan end,
    t = excluded.t, zmieniono = now()
  where cm.af_mecz.t <> excluded.t;
  update cm.af_mecz set stan = 'brak_ligi' where cm.af_liga(l) is null and stan <> 'brak_ligi';

  -- 3. Odpowiedzi ze składami
  for r in select * from cm.af_req where typ = 'lineups' and not uzyte and status is not null order by id loop
    update cm.af_req set uzyte = true where id = r.id;
    select * into m from cm.af_mecz where af_id = r.param::int;
    if not found then continue; end if;
    if r.status = 200 then
      select x into rh from jsonb_array_elements(r.body->'response') x where (x->'team'->>'id')::int = m.af_h_id;
      select x into ra from jsonb_array_elements(r.body->'response') x where (x->'team'->>'id')::int = m.af_a_id;
      if rh is not null and ra is not null
         and jsonb_array_length(coalesce(rh->'startXI','[]')) = 11 and jsonb_array_length(coalesce(ra->'startXI','[]')) = 11 then
        update cm.af_mecz set stan = 'potwierdzone', sklady = jsonb_build_object('h', cm.af_sklad(rh), 'a', cm.af_sklad(ra)),
          potwierdzono = coalesce(potwierdzono, r.ts), sprawdzono = r.ts, zmieniono = now() where f = m.f;
      elsif m.stan <> 'potwierdzone' then
        update cm.af_mecz set stan = 'sprawdzam', sprawdzono = r.ts, zmieniono = now() where f = m.f;
      end if;
    elsif m.stan <> 'potwierdzone' then
      -- błąd: nie udajemy, że składów „jeszcze nie ma” — strona mówi wprost, że sprawdzenie się nie udało
      update cm.af_mecz set stan = case when r.body::text ilike '%request limit%' then 'limit' else 'blad' end,
        sprawdzono = r.ts, zmieniono = now() where f = m.f;
    end if;
    rh := null; ra := null;
  end loop;

  -- 4. Budżet dobowy (reset API-Football o 00:00 UTC; baza działa w UTC)
  select count(*) into used from cm.af_req where ts >= date_trunc('day', now());
  wolne := lim - used;
  if wolne <= 0 then
    update cm.af_mecz set stan = 'limit', zmieniono = now()
    where stan in ('czeka','sprawdzam','blad') and t between now() - interval '10 minutes' and now() + interval '60 minutes';
    return 'STOP limit dobowy ' || used;
  end if;
  if exists (select 1 from cm.af_req where status is null) then return 'czekam na odpowiedzi'; end if;

  -- 5. Dopasowanie naszych meczów do id w API-Football (1 zapytanie fixtures?date=… na datę, odświeżane co 6 h)
  for d in select distinct to_char(t, 'YYYY-MM-DD') from cm.af_mecz
           where af_id is null and stan in ('czeka','brak_dopasowania') and t between now() and now() + interval '3 hours' loop
    select * into dreq from cm.af_req where typ = 'date' and param = d and status = 200 order by id desc limit 1;
    if not found or dreq.ts < now() - interval '6 hours' then
      if wolne > 0 and not exists (select 1 from cm.af_req where typ = 'date' and param = d and ts > now() - interval '30 minutes') then
        insert into cm.af_req(typ, param, rid) values ('date', d,
          net.http_get('https://v3.football.api-sports.io/fixtures?date=' || d,
            headers => jsonb_build_object('x-apisports-key', k), timeout_milliseconds => 15000));
        wolne := wolne - 1; wysl := wysl + 1; info := info || ' date ' || d;
      end if;
      continue;
    end if;
    for m in select * from cm.af_mecz where af_id is null and stan in ('czeka','brak_dopasowania')
             and to_char(t, 'YYYY-MM-DD') = d and t between now() and now() + interval '3 hours' loop
      lg := cm.af_liga(m.l);
      nb := null; n2 := null; kand := null;
      for r in
        select (x->'fixture'->>'id')::int id, x->'teams'->'home'->>'name' hn, x->'teams'->'away'->>'name' an,
               (x->'teams'->'home'->>'id')::int hid, (x->'teams'->'away'->>'id')::int aid,
               (cm.af_wspolne(cm.af_norm(coalesce((select af from cm.af_alias where nasza = m.h), m.h)), cm.af_norm(x->'teams'->'home'->>'name')) > 0)::int
             + (cm.af_wspolne(cm.af_norm(coalesce((select af from cm.af_alias where nasza = m.a), m.a)), cm.af_norm(x->'teams'->'away'->>'name')) > 0)::int sc,
               count(*) over () ile
        from jsonb_array_elements(dreq.body->'response') x
        where (x->'league'->>'id')::int = lg
          and abs(extract(epoch from (x->'fixture'->>'date')::timestamptz - m.t)) <= 900
        order by 6 desc
      loop
        if nb is null then nb := r.sc; kand := r; elsif n2 is null then n2 := r.sc; end if;
      end loop;
      -- Akceptujemy tylko jednoznaczne dopasowanie: obie drużyny zgodne, albo jedna zgodna i to jedyny mecz ligi o tej godzinie.
      if nb is not null and nb > coalesce(n2, -1) and (nb = 2 or (nb = 1 and kand.ile = 1)) then
        update cm.af_mecz set af_id = kand.id, af_h = kand.hn, af_a = kand.an, af_h_id = kand.hid, af_a_id = kand.aid,
          stan = 'czeka', zmieniono = now() where f = m.f;
      else
        update cm.af_mecz set stan = 'brak_dopasowania', zmieniono = now() where f = m.f and stan <> 'brak_dopasowania';
      end if;
    end loop;
  end loop;

  -- 6. Zapytania o składy: od 55 min przed meczem, co 13 min, maks. 4 próby (≈T−55, −42, −29, −16), do 3 na minutę
  for m in select * from cm.af_mecz
           where af_id is not null and stan in ('czeka','sprawdzam','blad') and proby < 4
             and now() between t - interval '55 minutes' and t + interval '5 minutes'
             and (sprawdzono is null or sprawdzono < now() - interval '13 minutes')
           order by proby, t limit 3 loop
    exit when wolne <= 0;
    insert into cm.af_req(typ, param, rid) values ('lineups', m.af_id::text,
      net.http_get('https://v3.football.api-sports.io/fixtures/lineups?fixture=' || m.af_id,
        headers => jsonb_build_object('x-apisports-key', k), timeout_milliseconds => 15000));
    update cm.af_mecz set proby = proby + 1, sprawdzono = now(), stan = 'sprawdzam', zmieniono = now() where f = m.f;
    wolne := wolne - 1; wysl := wysl + 1;
  end loop;

  -- 7. Sprzątanie
  delete from cm.af_mecz where t < now() - interval '2 days';
  update cm.af_req set body = null where body is not null and ts < now() - interval '3 days';
  delete from cm.af_req where ts < now() - interval '14 days';

  return 'ok, wyslane ' || wysl || info || ', dzis ' || (used + wysl) || '/' || lim;
end $$;

-- Publiczny odczyt dla mecz.html (bez klucza, bez zapytań do API-Football)
create or replace function public.sk_sklady(f text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('stan', m.stan, 't', m.t, 'sprawdzono', m.sprawdzono, 'potwierdzono', m.potwierdzono,
    'proby', m.proby, 'af_h', m.af_h, 'af_a', m.af_a, 'sklady', m.sklady, 'teraz', now(), 'zrodlo', 'API-Football')
  from cm.af_mecz m where m.f = sk_sklady.f
$$;
revoke all on function public.sk_sklady(text) from public;
grant execute on function public.sk_sklady(text) to anon, authenticated;
