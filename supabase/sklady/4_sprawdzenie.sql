-- 1) jeden przebieg ręcznie (zużywa max 1–4 zapytania, tylko gdy mecz startuje w ciągu 3 h)
select cm.af_tick();
-- 2) zużycie dzisiaj (reset API-Football 00:00 UTC = 1:00 w Polsce zimą)
select count(*) dzis, count(*) filter (where status = 200) ok, count(*) filter (where status < 0 or status between 300 and 999) bledy
from cm.af_req where ts >= date_trunc('day', now());
-- 3) stan meczów
select f, t at time zone 'Europe/Warsaw' start_pl, l, h, a, af_h, af_a, stan, proby,
  sprawdzono at time zone 'Europe/Warsaw' sprawdzono_pl, potwierdzono at time zone 'Europe/Warsaw' potwierdzono_pl
from cm.af_mecz order by t;
-- 4) to, co dostaje strona
select public.sk_sklady((select f from cm.af_mecz order by t limit 1));
-- 5) alarmy
select * from cm.alarm where typ = 'af' order by id desc limit 10;
