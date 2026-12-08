-- Klucz API-Football do prywatnej tabeli cm.config (schemat cm NIE jest wystawiony dla anon/strony).
-- Wklej klucz z pliku projektu cashmacher/sekrety/api-football.env w miejsce WKLEJ_KLUCZ. Nie commituj tego pliku z kluczem.
insert into cm.config(key, value) values ('apifootball_key', 'WKLEJ_KLUCZ')
on conflict (key) do update set value = excluded.value;
