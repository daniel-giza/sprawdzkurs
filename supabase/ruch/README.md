# Pomiar ruchu bez cookies (szkic, NIEWDROŻONY)

Wdrożenie, po „tak” Daniela:
1. Supabase → SQL Editor: `1_ruch.sql`, `2_raporty.sql`, `3_cron.sql` (w tej kolejności).
2. Merge PR (GitHub Pages podaje `ruch.js`; workflow prerender sam odświeży `index.html` z `src/index.html`).
3. Wejść na https://sprawdzkurs.pl, dodać mecz do kuponu, uruchomić `4_sprawdzenie.sql`.

Podgląd bez wysyłania danych: dowolna strona z `?ruch=pokaz`.

Raporty (schemat `cm`, niepubliczne): `ruch_dni`, `ruch_zrodla_30d`, `ruch_strony_30d`,
`ruch_bukmacherzy_30d`, `ruch_lejek_tyg`. Liczymy zdarzenia, nie osoby: „wejścia” = pierwsza strona wizyty.

Zdarzenia: odslona, kupon_dodaj, kupon_wklej, kupon_zrzut, kupon_kalkulator, kupon_bukmacher,
moj_bukmacher, moi_bukmacherzy, typ_zapisz, wyjscie, szukaj, zapis_zaawansowany, alert_wlacz.
