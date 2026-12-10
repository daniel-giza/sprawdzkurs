# Zapisy i powroty (Daniel „buduj”, 10.12.2026)

Kolejność wdrożenia, po akceptacji zrzutów:

1. `1_zestawienie.sql`: tabela `cm.zest_sub`, licznik `cm.zest_liczniki` oraz funkcje `zest_zapisz` i `zest_token` (wywołuje je tylko klucz serwisowy).
2. `2_cron.sql`: niepotwierdzone adresy kasowane po 7 dniach (zerowanie adresu, bez DELETE).
3. `3_deklaracja.sql`: kolumna `deklaracja` w `cm.zapisy_zaaw` i nowa wersja `zapis_zaawansowany(p_email, p_plan, p_dekl)`. **Uruchomić przed scaleniem**, bo strona wysyła `p_dekl`.
4. `4_ruch_zdarzenia.sql`: dopisuje do pomiaru ruchu zdarzenia zapis_email_start, zapis_email_potwierdzony, zaaw_deklaracja i zest_klik.
5. Funkcja Edge `supabase/functions/zest`: wdrożyć z `verify_jwt = false`, bo strona nie ma JWT, a funkcja sama sprawdza pochodzenie (tylko sprawdzkurs.pl).
   Sekrety: `RESEND_API_KEY`, `ZEST_FROM`.
6. Wysyłka maili potwierdzających wymaga konta Resend (darmowe do 3000 maili/mc), weryfikacji domeny sprawdzkurs.pl (rekordy DNS w OVH) i wybrania regionu UE.
   Do tego czasu blok na stronie zostaje za flagą `?zapisy=1`.

Licznik checkpointu 30.12 (deklaracje Plus i Pro):

    select coalesce(plan,'bez wyboru') plan, count(*) filter (where deklaracja) deklaracje, count(*) zapisy
    from cm.zapisy_zaaw where email <> 'test-sk@example.com' group by 1;
    select * from cm.zest_liczniki;

SQL przetestowany lokalnie na PostgreSQL 16 na pustej kopii tabel: zapis, ponowny zapis w ciągu 10 min, zły adres, potwierdzenie, przerwa, wypisanie z ponownym zapisem, deklaracja oraz brak dostępu dla anon.
