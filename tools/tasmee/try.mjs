#!/usr/bin/env node
/* Reciting from memory as a reader meets it: the screen itself in Chrome, with a
   recording standing for the microphone. It fetches the engine's files as a
   first time does, recites, and prints what opened and when, what was covered
   as left out, and how it ended, with pictures of the screen on the way.

     node tools/tasmee/try.mjs <voice.wav> <surah> <from> <to> [--out <dir>] [--lang en] [--dark] [--safari]

   The recording is any recitation of the passage, in a wav, with some seconds of
   silence after it. To see what is said of a slip, cut a word or a verse out of
   the recording first. After the engine in docs/tasmee is changed this is run
   before anything else, and its files' sizes and sums in js/tasmee-worker.js
   are what it checks first.

   With --safari it runs in the engine of Safari, which is the iPhone's. That one
   takes no file for its microphone, so the recording is played into a stream
   that is handed to the page in its place.

   Needs a browser, as review-ui.js does:  npm install --no-save playwright-core
   and for the second:  npx playwright install --with-deps webkit */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const { chromium, webkit } = createRequire(import.meta.url)('playwright-core');
const DOCS = path.join(import.meta.dirname, '..', '..', 'docs');
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf('--' + name); if (i === -1) return null; return args.splice(i, /dark|safari/.test(name) ? 1 : 2)[1] || true; };
const out = flag('out'), lang = flag('lang') || 'ar', dark = !!flag('dark'), safari = !!flag('safari');
const [wav, surah, from, to] = args;
if (!to) { console.error('node tools/tasmee/try.mjs <voice.wav> <surah> <from> <to>'); process.exit(2); }

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.gz': 'application/gzip' };
const server = http.createServer(function (req, res) {
  const rel = decodeURIComponent(req.url.split('?')[0]), file = rel === '/__voice.wav' ? path.resolve(wav) : path.join(DOCS, rel === '/' ? 'index.html' : rel);
  if (!(file.startsWith(DOCS) || rel === '/__voice.wav') || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'content-length': fs.statSync(file).size });
  fs.createReadStream(file).pipe(res);
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.on('listening', ok));

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
/* how long the recording is, from its own header */
const head = fs.readFileSync(wav).subarray(0, 44), seconds = (fs.statSync(wav).size - 44) / head.readUInt32LE(28);

const browser = safari ? await webkit.launch() : await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + path.resolve(wav) + '%noloop', '--autoplay-policy=no-user-gesture-required']
});
const page = await browser.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
let faults = 0;
page.on('pageerror', (e) => { faults++; console.log('error on the page:', e.message); });
await page.addInitScript(({ lang, dark }) => {
  localStorage.setItem('quran_sunna-notice', '1');
  localStorage.setItem('sunnati.lang', lang);
  localStorage.setItem('sunnati.settings', JSON.stringify({ theme: dark ? 'dark' : 'light', tour: true, newsSeen: 'seen', placeAsked: true }));
}, { lang, dark });
if (safari) await page.addInitScript(() => {
  let ctx = null;
  document.addEventListener('click', () => { if (!ctx) { ctx = new AudioContext(); ctx.resume(); } }, true);
  MediaDevices.prototype.getUserMedia = async () => {
    const to = ctx.createMediaStreamDestination(), voice = ctx.createBufferSource();
    voice.buffer = await ctx.decodeAudioData(await (await fetch('/__voice.wav')).arrayBuffer());
    voice.connect(to);
    voice.start();
    return to.stream;
  };
});
await page.goto('http://127.0.0.1:' + server.address().port + '/');
await page.waitForFunction(() => window.Mushaf && window.Mushaf.ready() && !document.getElementById('boot-splash'), null, { timeout: 30000 });
await page.evaluate(() => { window.App.helpers.endTour(); window.App.kit.closeSheet(); });
const shot = async (name) => { if (out) { fs.mkdirSync(out, { recursive: true }); await page.screenshot({ path: path.join(out, name + '.png') }); } };

if (!await page.evaluate(() => window.Tasmee.able())) { console.log('this browser cannot follow a voice'); process.exit(1); }
await page.evaluate((ref) => window.App.actions['tasmee-open'](ref), surah + ':' + from);
await page.evaluate((to) => { const el = document.getElementById('tasmee-to'); el.value = to; el.dispatchEvent(new Event('change')); }, to);
await wait(400);
await shot('1-choices');
await page.tap('#tasmee-start');
await page.waitForFunction(() => document.getElementById('tasmee-fetch'), null, { timeout: 10000 });
await wait(400);
await shot('2-files');
let at = Date.now();
await page.tap('#tasmee-fetch');
await page.waitForFunction(() => !document.getElementById('sheet').classList.contains('is-open'), null, { timeout: 180000 });
console.log('files kept in', ((Date.now() - at) / 1000).toFixed(1), 's');

at = Date.now();
await wait(600);
await page.tap('#tasmee-start');
await page.waitForFunction(() => window.Tasmee.trial.state().mode === 'on', null, { timeout: 120000 });
console.log('listening after', ((Date.now() - at) / 1000).toFixed(1), 's');

at = Date.now();
let last = '', shots = 0;
while (Date.now() - at < seconds * 1000 + 4000) {
  const now = await page.evaluate(function () {
    const s = window.Tasmee.trial.state(), n = (k) => s.words.filter((w) => w[k]).length;
    return { mode: s.mode, line: n('said') + ' of ' + s.words.length + ' said, ' + n('shown') + ' shown, ' + n('left') + ' left out, ' + n('doubt') + ' in doubt | ' + document.getElementById('voice-title').textContent + ' | ' + document.getElementById('voice-sub').textContent };
  });
  await page.evaluate(() => window.App.banner.hide());
  if (now.mode !== 'on') break;
  if (now.line !== last) console.log(((Date.now() - at) / 1000).toFixed(1).padStart(6), now.line);
  last = now.line;
  if ((Date.now() - at) / 1000 > (shots + 1) * seconds / 4 && shots < 3) await shot('3-reciting-' + (++shots));
  await wait(300);
}
await page.evaluate(() => { if (window.Tasmee.trial.state().mode === 'on') window.App.actions['tasmee-stop'](); });
/* stopped before a word of the passage was heard, the screen goes back to its choices */
await page.waitForFunction(() => !document.getElementById('tasmee-end').hidden || window.Tasmee.trial.state().mode === 'set', null, { timeout: 60000 });
await wait(500);
await shot('4-end');
console.log('\n' + await page.evaluate(() => (document.getElementById('tasmee-end').hidden ? 'nothing of the passage was heard' : document.getElementById('tasmee-end').innerText)));
await browser.close();
server.close();
process.exit(faults ? 1 : 0);
