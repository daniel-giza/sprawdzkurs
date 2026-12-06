-- Krok 3/4: retencja. Surowe zdarzenia trzymamy 13 miesięcy, potem kasujemy (codziennie 4:10 UTC).
select cron.schedule('cm-ruch-retencja', '10 4 * * *',
  $$delete from cm.ruch where ts < now() - interval '13 months'$$);
