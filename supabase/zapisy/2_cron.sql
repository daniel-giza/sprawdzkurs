-- Niepotwierdzone adresy usuwamy po 7 dniach (minimalizacja danych). Bez DELETE: zerujemy adres.
select cron.schedule('zest-sprzataj', '41 3 * * *', $$
  update cm.zest_sub set email = null
  where email is not null and ts_potw is null and ts_zapis < now() - interval '7 days'
$$);
