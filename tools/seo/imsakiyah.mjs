/* The month as a picture to send and a page to print, in Arabic and in English,
   and the picture a link to the Ramadan pages shows. The days and the times are
   those of ramadan.js, so the picture and the page never differ.

     node tools/seo/imsakiyah.mjs        writes them into docs/ramadan
   It needs playwright, and takes the painting of Kuwait and the fonts from docs. */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DOCS = path.join(HERE, '..', '..', 'docs');
const OUT = path.join(DOCS, 'ramadan');
const require = createRequire(import.meta.url);
const R = require('./ramadan.js');
let playwright;
try { playwright = require('playwright'); } catch { playwright = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'); }

const rows = R.month();
const first = rows[0].date, last = rows[R.DAYS - 1].date;
const qr = fs.readFileSync(path.join(HERE, 'qr-app.svg'), 'utf8');

const TYPES = { '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  const f = path.join(DOCS, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!f.startsWith(DOCS) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'access-control-allow-origin': '*' });
  fs.createReadStream(f).pipe(r);
});
await new Promise((ok) => server.listen(0, ok));
const BASE = 'http://localhost:' + server.address().port;

const AR = {
  dir: 'rtl', lang: 'ar', title: 'إمساكية رمضان ' + R.YEAR, full: 'إمساكية رمضان ' + R.YEAR + ' في الكويت',
  place: 'الكويت، ', under: 'من ' + R.dayMonth(first) + ' إلى ' + R.dayMonth(last) + ' ' + R.FIRST[0],
  source: 'بمواقيت تقويم العجيري لمدينة الكويت، ويثبت الشهر برؤية الهلال',
  heads: ['رمضان', 'اليوم', 'التاريخ'], names: R.NAMES, sub: { fajr: 'آخر السحور', maghrib: 'الإفطار' }, ten: 'العشر الأواخر',
  week: (d) => R.WEEK[d.getDay()], date: (d) => R.dayMonth(d),
  app: 'سُنّتي', line: 'مواقيت مدينتك وتنبيه السحور والإفطار، مجانا وبلا إعلانات', url: 'sunnati.3li.info/ramadan'
};
const EN = {
  dir: 'ltr', lang: 'en', title: 'Ramadan ' + R.FIRST[0], full: 'Ramadan ' + R.FIRST[0] + ' in Kuwait',
  place: 'Kuwait, ', under: R.dayMonthEn(first) + ' to ' + R.dayMonthEn(last) + ' ' + R.FIRST[0],
  source: 'By the Ojeiri calendar for Kuwait City, ' + R.YEAR + ' AH',
  heads: ['Day', '', 'Date'], names: R.NAMES_EN, sub: { fajr: 'suhoor ends', maghrib: 'iftar' }, ten: 'The last ten nights',
  week: (d) => R.WEEK_EN[d.getDay()].slice(0, 3), date: (d) => R.dayMonthEn(d).replace('February', 'Feb').replace('March', 'Mar'),
  app: 'Sunnati', line: 'The times of your town, suhoor and iftar reminders, no ads', url: 'sunnati.3li.info/ramadan/en.html'
};

function table(w) {
  const head = '<tr>' + w.heads.map((h) => '<th>' + h + '</th>').join('') + R.PRAYERS.map((k) =>
    '<th' + (w.sub[k] ? ' class="key"' : '') + '>' + w.names[k] + (w.sub[k] ? '<small>' + w.sub[k] + '</small>' : '') + '</th>').join('') + '</tr>';
  return '<table><thead>' + head + '</thead><tbody>' + rows.map((r) =>
    (r.day === 21 ? '<tr class="ten"><td colspan="9"><span>' + w.ten + '</span></td></tr>' : '') +
    '<tr' + (r.date.getDay() === 5 ? ' class="friday"' : '') + '><td class="n">' + r.day + '</td><td>' + w.week(r.date) + '</td><td class="d">' + w.date(r.date) + '</td>' +
    r.t.map((m, i) => '<td class="t' + (i === 0 || i === 4 ? ' key' : '') + '">' + R.clock(m) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
}

const foot = (w) => '<footer><img src="' + BASE + '/icons/icon-256.png" alt=""><div><b>' + w.app + '</b><p>' + w.line + '</p><p class="url"><bdi dir="ltr">' + w.url + '</bdi></p></div><i class="qr">' + qr + '</i></footer>';

const common = `
  * { box-sizing: border-box; margin: 0; }
  html { -webkit-font-smoothing: antialiased; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: 'IBM Plex Sans Arabic', sans-serif; font-variant-numeric: tabular-nums; }
  table { width: 100%; border-collapse: collapse; }
  td, th { text-align: center; }
  .t { direction: ltr; }
  small { display: block; font-weight: 600; }
  footer { display: flex; align-items: center; }
  footer div { flex: 1; }
  .qr svg { display: block; width: 100%; height: auto; }`;

/* the picture: a story's shape, so it goes to a status as it is */
const picture = (w) => `<!doctype html><html lang="${w.lang}" dir="${w.dir}"><meta charset="utf-8"><link rel="stylesheet" href="${BASE}/css/fonts.css"><style>${common}
  body { width: 1080px; height: 1920px; background: linear-gradient(#021046, #021349 16%, #020c33 34%, #010824); color: #eef1f8; position: relative; overflow: hidden; }
  /* the towers stand clear of the words, on the far side of the heading, with the sea at the edge of the sheet */
  .art { position: absolute; top: 0; ${w.dir === 'rtl' ? 'left' : 'right'}: 0; width: 470px; height: 470px; background: url(${BASE}/img/splash/kw-night.webp) ${w.dir === 'rtl' ? '-70px' : '0'} -500px / 540px auto no-repeat;
    -webkit-mask: linear-gradient(to ${w.dir === 'rtl' ? 'right' : 'left'}, #000 48%, transparent 98%), linear-gradient(#000 70%, transparent); -webkit-mask-composite: source-in; mask-composite: intersect; }
  .page { position: absolute; inset: 0; padding: 66px 44px 40px; display: flex; flex-direction: column; }
  h1 { font-size: 84px; font-weight: 700; line-height: 1.15; letter-spacing: ${w.lang === 'en' ? '-.02em' : '0'}; }
  .under { font-size: 35px; font-weight: 500; margin-top: 14px; color: #f3cf86; }
  .source { font-size: 25px; margin-top: 6px; color: #c9d1e6; }
  .sheet { margin-top: auto; background: rgba(4,18,64,.82); border: 1px solid rgba(243,207,134,.35); border-radius: 26px; padding: 6px 14px 12px; }
  th { font-size: 23px; font-weight: 500; color: #b9c3de; padding: 12px 0 8px; vertical-align: top; }
  th small { font-size: 17px; }
  td { font-size: 26px; height: 40.5px; border-top: 1px solid rgba(255,255,255,.09); white-space: nowrap; }
  .key { color: #f6d48c; font-weight: 700; }
  .n { font-weight: 700; color: #fff; }
  .d { color: #c9d1e6; }
  .friday td { background: rgba(255,255,255,.07); }
  .ten td { height: 40px; border-top: 2px solid #c79a45; font-size: 24px; font-weight: 700; color: #f6d48c; }
  .ten + tr td { border-top: 0; }
  footer { gap: 24px; margin-top: 24px; }
  footer img { width: 112px; height: 112px; border-radius: 26px; }
  footer b { font-size: 36px; line-height: 1.2; } footer p { font-size: 24px; color: #dbe1f0; line-height: 1.45; } footer .url { font-size: 24px; color: #f3cf86; }
  .qr { width: 124px; padding: 10px; background: #fff; border-radius: 14px; }
</style><body><div class="art"></div><div class="page"><h1>${w.title}</h1><p class="under">${w.place}${w.under}</p><p class="source">${w.source}</p><div class="sheet">${table(w)}</div>${foot(w)}</div></body></html>`;

/* the page to print: white paper, little ink, one side of A4 */
const paper = (w) => `<!doctype html><html lang="${w.lang}" dir="${w.dir}"><meta charset="utf-8"><title>${w.full}</title><link rel="stylesheet" href="${BASE}/css/fonts.css"><style>${common}
  @page { size: A4; margin: 0; }
  body { width: 210mm; height: 297mm; padding: 11mm 13mm 9mm; color: #16241c; display: flex; flex-direction: column; }
  .top { display: flex; align-items: stretch; justify-content: space-between; gap: 8mm; border-bottom: .6mm solid #9c2b2b; padding-bottom: 4.5mm; }
  .top i { flex: none; width: 38mm; border-radius: 3mm; background: url(${BASE}/img/splash/kw-night.webp) -2.5mm -42.5mm / 44mm auto; }
  h1 { font-size: 25pt; font-weight: 700; line-height: 1.25; }
  .under { font-size: 12.5pt; font-weight: 600; margin-top: 1.4mm; color: #8f2323; }
  .source { font-size: 9.5pt; margin-top: .8mm; color: #3d4a44; }
  .sheet { margin: 3mm 0; flex: 1; }
  table { height: 100%; }
  th { font-size: 10pt; font-weight: 600; color: #3d4a44; padding: 1.2mm 0; vertical-align: top; border-bottom: .3mm solid #16241c; }
  th small { font-size: 7.6pt; }
  td { font-size: 11pt; border-bottom: .15mm solid #cfcabd; white-space: nowrap; }
  .key { color: #8f2323; font-weight: 700; }
  .n { font-weight: 700; }
  .friday td { background: #f1ede3; }
  .ten td { font-size: 10pt; font-weight: 700; color: #8f2323; text-align: start; border-top: .5mm solid #b08833; }
  footer { gap: 4mm; border-top: .3mm solid #cfcabd; padding-top: 3.2mm; }
  footer img { width: 15mm; height: 15mm; border-radius: 3.4mm; }
  footer b { font-size: 12.5pt; } footer p { font-size: 9.5pt; color: #3d4a44; line-height: 1.5; }
  .qr { width: 17mm; }
</style><body><div class="top"><div><h1>${w.full}</h1><p class="under">${w.under}</p><p class="source">${w.source}</p></div><i></i></div><div class="sheet">${table(w)}</div>${foot(w)}</body></html>`;

/* what a link to these pages shows */
const card = `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><link rel="stylesheet" href="${BASE}/css/fonts.css"><style>${common}
  body { width: 1200px; height: 630px; color: #fff; background: #020d33 url(${BASE}/img/splash/kw-night.webp) left 73% / 880px auto no-repeat; position: relative; overflow: hidden; }
  body::before { content: ''; position: absolute; inset: 0; background: linear-gradient(to left, #020d33 34%, rgba(2,13,51,.75) 52%, rgba(2,13,51,0) 72%); }
  div { position: absolute; inset-block: 0; right: 76px; width: 660px; display: flex; flex-direction: column; justify-content: center; }
  h1 { font-size: 82px; line-height: 1.22; font-weight: 700; } p { font-size: 34px; margin-top: 20px; color: #f3cf86; font-weight: 500; }
  img { width: 88px; height: 88px; border-radius: 20px; margin-bottom: 26px; }
</style><body><div><img src="${BASE}/icons/icon-256.png" alt=""><h1>إمساكية رمضان<br>${R.YEAR} في الكويت</h1><p>من ${R.dayMonth(first)} إلى ${R.dayMonth(last)} ${R.FIRST[0]}</p></div></body></html>`;

const browser = await playwright.chromium.launch({ args: ['--no-sandbox'] });
async function show(html, width, height) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(html, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  return page;
}
async function draw(html, width, height, file) {
  const page = await show(html, width, height);
  const over = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  if (over > 1) throw new Error(file + ' runs over by ' + over);
  await page.screenshot({ path: path.join(OUT, file), type: 'jpeg', quality: 88 });
  await page.close();
}
async function print(html, file) {
  const page = await show(html, 794, 1123);
  await page.pdf({ path: path.join(OUT, file), preferCSSPageSize: true, printBackground: true });
  await page.close();
}
await draw(picture(AR), 1080, 1920, 'imsakiyah-kuwait-' + R.YEAR + '.jpg');
await draw(picture(EN), 1080, 1920, 'ramadan-kuwait-' + R.FIRST[0] + '.jpg');
await draw(card, 1200, 630, 'share.jpg');
await print(paper(AR), 'imsakiyah-kuwait-' + R.YEAR + '.pdf');
await print(paper(EN), 'ramadan-kuwait-' + R.FIRST[0] + '.pdf');
await browser.close();
server.close();
console.log('كتبت صور الإمساكية ونسخ الطباعة');
