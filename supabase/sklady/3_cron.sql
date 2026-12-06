-- Co 2 minuty: odbiór odpowiedzi, dopasowanie meczów, zapytania o składy (twardy limit 90/dobę w cm.af_tick)
select cron.schedule('af-sklady', '*/2 * * * *', $$select cm.af_tick()$$);
-- Wyłączenie w razie potrzeby:  select cron.unschedule('af-sklady');
