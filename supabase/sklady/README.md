# Składy meczów — API-Football (plan Free)

Przygotowane w nocy 6/7.12.2026. **Nie wdrożone.** Strona produkcyjna i baza bez zmian.

## Jak to działa
1. `cm.af_tick()` (pg_cron co 2 min) bierze mecze z `cm.sk_cache` (te same, które widzi gracz), startujące w ciągu 3 h.
2. Raz na datę wysyła `fixtures?date=YYYY-MM-DD` (1 zapytanie, odświeżane najwyżej co 6 h) i dopasowuje nasz mecz do id w API-Football:
   ta sama liga (mapa 7 lig), start ±15 min i zgodne nazwy obu drużyn (albo jednej, gdy to jedyny mecz ligi o tej godzinie).
   Niejednoznaczne → `brak_dopasowania`, strona nic nie pokazuje. Ręczne poprawki nazw: tabela `cm.af_alias`.
3. Od 55 min przed meczem pyta `fixtures/lineups?fixture=ID` co 13 min, maks. 4 razy (≈T−55, −42, −29, −16); kończy na pierwszym komplecie 11+11.
4. Strona (`mecz.html`) czyta tylko `public.sk_sklady(f)` — klucz nigdy nie trafia do przeglądarki, odwiedzający nie zużywa limitu.

## Budżet (100/dobę na Free)
Twardy limit w kodzie: **90/dobę** (10 zapasu). Typowo: 1–2 zapytania „date” + 1–2 na mecz. Weekend z 25 meczami ≈ 30–60 zapytań.
Po przekroczeniu: stan `limit`, strona mówi to wprost.

## Stany pokazywane graczowi
| stan | co widzi gracz |
|---|---|
| przed oknem | „Kluby ogłaszają składy zwykle 20–60 min przed meczem. Zaczniemy sprawdzać [data] ok. HH:MM” |
| sprawdzam | NIEPOTWIERDZONE · „Sprawdzone o HH:MM: kluby jeszcze nie ogłosiły składów. Kolejne ok. HH:MM” |
| potwierdzone | POTWIERDZONE · ustawienie, trener, 11 + rezerwowi · „Źródło: API-Football, pobrane o HH:MM” |
| blad / limit | żółta ramka: sprawdzenie się nie udało / limit wyczerpany |
| brak_dopasowania / brak_ligi | „nie pokazujemy” (wolimy nic niż pomyłkę) |

## Wdrożenie (po akceptacji Daniela)
1. SQL Editor Supabase (projekt cashmacher): `1_sklady.sql`.
2. `2_klucz.sql` z kluczem z `cashmacher/sekrety/api-football.env` (klucz tylko w bazie, nie w repozytorium).
3. `3_cron.sql`.
4. `4_sprawdzenie.sql` — pierwszy przebieg i kontrola.
5. Merge zmiany `mecz.html` do `main` (GitHub Pages) + podbicie `bld.txt`.

Wycofanie: `select cron.unschedule('af-sklady');` i revert `mecz.html`. Tabele `cm.af_*` można zostawić.

## Do potwierdzenia przed startem publicznym
Regulamin API-Football a publiczne wyświetlanie danych (decyzja z 6.12: pisemna zgoda dostawcy przed startem).
