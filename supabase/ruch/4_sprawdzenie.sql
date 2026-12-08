-- Krok 4/4: sprawdzenie po wdrożeniu (po wejściu na https://sprawdzkurs.pl i kliknięciu meczu do kuponu).
select z, s, r, wej, e, d, ts from cm.ruch order by id desc limit 20;
select * from cm.ruch_dni limit 7;
