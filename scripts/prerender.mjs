// Prerender: wkleja aktualne kursy do HTML, zeby strona pokazywala mecze, godzine i kwote
// bez czekania na JavaScript i zapytanie do bazy. Uruchamiany co ~10 min przez GitHub Actions.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';

const data = readFileSync('data.json', 'utf8');
// Stawki podatku: jedno źródło = tabela cm.podatek (pole "podatek" w sk_dane).
const pod = JSON.parse(data).podatek;
let tpl = readFileSync('src/index.html', 'utf8');
if (pod && [pod.stawka, pod.wygrana, pod.prog].every(Number.isFinite)) {
  const re = /const PODATEK=\{[^}]*\};/;
  if (!re.test(tpl)) { console.error('Brak stałej PODATEK w szablonie'); process.exit(1); }
  tpl = tpl.replace(re, `const PODATEK={stawka:${pod.stawka},wygrana:${pod.wygrana},prog:${pod.prog}};`);
} else console.warn('Brak pola podatek w danych, zostaje wartość z szablonu');
const d = JSON.parse(data);
if (!Array.isArray(d.mecze) || d.mecze.length === 0) { console.error('brak meczow w danych, nie nadpisuje'); process.exit(1); }

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, timezoneId: 'Europe/Warsaw', locale: 'pl-PL' });
const errs = [];
page.on('pageerror', e => errs.push(String(e)));
await page.route('**/*', r => {
  const u = r.request().url();
  if (u.startsWith('https://sprawdzkurs.local/') && !/\.js($|\?)/.test(u)) return r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: tpl });
  if (u.includes('/rest/v1/rpc/sk_dane')) return r.fulfill({ status: 200, contentType: 'application/json', body: data });
  return r.abort();
});
await page.goto('https://sprawdzkurs.local/?prerender=1');
await page.waitForSelector('#list .m', { timeout: 20000 });
await page.waitForTimeout(300);
if (errs.length) { console.error('bledy JS:', errs); process.exit(1); }
let html = await page.evaluate(() => {
  document.querySelectorAll('#bd,#side').forEach(e => e.classList.remove('open'));
  return '<!DOCTYPE html>\n' + document.documentElement.outerHTML;
});
await browser.close();
const snap = '<script id="snap" type="application/json">' + data.replace(/</g, '\\u003c') + '</script>';
html = html.replace('<script>', snap + '\n<script>');
if (!html.includes('id="snap"')) { console.error('brak snapshotu'); process.exit(1); }
writeFileSync('index.html', html);
console.log('OK', d.mecze.length, 'meczow, kursy z', d.pobrano);
