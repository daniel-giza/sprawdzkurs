-- Krok 2/4: widoki raportowe (czyta je Daniel w Supabase albo Claude przez SQL; nie są publiczne).
-- Uwaga metodyczna: bez identyfikatora gościa liczymy ZDARZENIA, nie osoby.
-- „Wejścia” (pierwsza strona wizyty) to najlepsze przybliżenie liczby wizyt.

create or replace view cm.ruch_dni as
select (ts at time zone 'Europe/Warsaw')::date as dzien,
  count(*) filter (where z='odslona')                       as odslony,
  count(*) filter (where z='odslona' and wej)               as wejscia,
  count(*) filter (where z='odslona' and wej and e='tel')   as wejscia_tel,
  count(*) filter (where z='kupon_dodaj')                   as kupon_dodaj,
  count(*) filter (where z in ('kupon_wklej','kupon_zrzut')) as kupon_import,
  count(*) filter (where z='kupon_bukmacher')               as kupon_bukmacher,
  count(*) filter (where z='moj_bukmacher')                 as moj_bukmacher,
  count(*) filter (where z='moi_bukmacherzy')               as moi_bukmacherzy,
  count(*) filter (where z='wyjscie' and (d->>'dom') ~ '(sts|fortuna|superbet|betclic|betfan|etoto|totalbet|fuksiarz|forbet|lvbet|betters|comeon|noblebet)') as wyjscia_do_bukmachera,
  count(*) filter (where z='wyjscie')                       as wyjscia_wszystkie,
  count(*) filter (where z='zapis_zaawansowany')            as zapisy_email,
  count(*) filter (where z='alert_wlacz')                   as alerty
from cm.ruch group by 1 order by 1 desc;

create or replace view cm.ruch_zrodla_30d as
with w as (
  select coalesce(us, r, '(bezpośrednio)') as zrodlo, um as medium, uc as kampania
  from cm.ruch where z='odslona' and wej and ts > now() - interval '30 days')
select zrodlo,
  case when zrodlo ~ '(^|\.)(google|bing|duckduckgo|yahoo|ecosia|yandex|seznam)\.' then 'wyszukiwarka'
       when zrodlo ~ '(facebook|fb|instagram|t\.co|x\.com|twitter|wykop|reddit|tiktok|youtube|linkedin|threads)' then 'social'
       when zrodlo = '(bezpośrednio)' then 'bezpośrednio'
       else 'odesłanie/kampania' end as kanal,
  medium, kampania, count(*) as wejscia
from w group by 1,2,3,4 order by wejscia desc;

create or replace view cm.ruch_strony_30d as
select s as strona,
  count(*) filter (where z='odslona') as odslony,
  count(*) filter (where z='odslona' and wej) as wejscia,
  round(100.0 * count(*) filter (where z='odslona' and e='tel') / nullif(count(*) filter (where z='odslona'),0)) as proc_tel
from cm.ruch where ts > now() - interval '30 days' group by 1 order by odslony desc;

create or replace view cm.ruch_bukmacherzy_30d as
select z as zdarzenie, coalesce(d->>'bk', d->>'dom') as bukmacher, d->>'gdzie' as miejsce, count(*) as ile
from cm.ruch where z in ('kupon_bukmacher','moj_bukmacher','wyjscie') and ts > now() - interval '30 days'
group by 1,2,3 order by ile desc;

-- Lejek tygodniowy (zdarzenia, nie osoby): wejścia → dodanie do kuponu → wybór bukmachera → wyjście do bukmachera → zapis
create or replace view cm.ruch_lejek_tyg as
select date_trunc('week', ts at time zone 'Europe/Warsaw')::date as tydzien,
  count(*) filter (where z='odslona' and wej) as wejscia,
  count(*) filter (where z='kupon_dodaj') as kupon_dodaj,
  count(*) filter (where z='kupon_bukmacher') as kupon_bukmacher,
  count(*) filter (where z='wyjscie' and (d->>'dom') ~ '(sts|fortuna|superbet|betclic|betfan|etoto|totalbet|fuksiarz|forbet|lvbet|betters|comeon|noblebet)') as wyjscia_do_bukmachera,
  count(*) filter (where z in ('zapis_zaawansowany','alert_wlacz')) as zapisy
from cm.ruch group by 1 order by 1 desc;

revoke all on cm.ruch_dni, cm.ruch_zrodla_30d, cm.ruch_strony_30d, cm.ruch_bukmacherzy_30d, cm.ruch_lejek_tyg from anon, authenticated;
