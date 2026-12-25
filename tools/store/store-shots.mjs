/* The screenshots of both stores, in the look the app has now: the opening
   screen of the reader's country by night, the hour's countdown, the sky of
   the time on the whole screen, the painted sections, the mushaf in the colours
   of tajweed, a passage recited from memory, the morning azkar, the prayers kept
   and the qibla. Each is taken
   from the app itself with its clock held, then set in a phone on the night of
   the paintings under a line in gold, as the film shows them.

   Two are of the app once it is left. The lock screen of an iPhone is its own
   to draw, so it is a picture taken on one, in tools/store/lock, a language to
   each (the «iOS check» workflow, with tongues). The small window of an Android
   phone is the app at the size of the window, set over one of its own
   paintings and not over other companies' apps.

     python3 -m http.server 8765 --directory docs &
     node tools/store/store-shots.mjs [language]

   → ios/screenshots/6.9-inch/*.png   nine, 1320 × 2868, for the 6.9 inch set
   → play/listing/phone/*.png         eight, 1080 × 1920, for Google Play

   That is Arabic, with no language given. Any other the app speaks is drawn
   in the same scenes from the app opened in it, under its own words from
   captions.mjs, into the folders of the store code of that language beside
   the Arabic: ios/screenshots/en-US/6.9-inch and play/listing/en-US/phone for
   en. A language one store does not take is drawn for the other alone.

   The App Store listing workflow places the first, the Play listing workflow
   the second. Needs Playwright's Chromium. */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { target } from './captions.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const SITE = process.env.SITE || 'http://127.0.0.1:8765/';
const T = target(process.argv[2] || 'ar');
if (!T.phone && !T.play) {
  console.log(T.lang + ': no store takes a page in this language, so there is nothing to draw');
  process.exit(0);
}

async function playwright() {
  for (const where of ['playwright', '/opt/npm-tools/node_modules/playwright/index.js', '/tmp/node_modules/playwright-core/index.mjs']) {
    try {
      const m = await import(where);
      return m.chromium ? m : m.default;
    } catch (e) { /* the next */ }
  }
  throw new Error('playwright is missing');
}

/* Kuwait keeps one offset all year; the 25th of October, as the film */
const DAY = new Date('2026-10-25T00:00:00+03:00').getTime();
const at = (h, m) => DAY + (h * 60 + m) * 60000;
/* and the fifteenth of Ramadan 1448 for the month's own screen, half an hour before the iftar */
const FAST = new Date('2027-02-22T17:12:00+03:00').getTime();

/* what each screen says over it: what it is, and what is worth knowing, in
   the words of captions.mjs for the language drawn */
const SHOTS = [
  { name: 'splash', time: at(20, 40) },
  { name: 'home', time: at(17, 40) },
  { name: 'ramadan', time: FAST },
  { name: 'sky', time: at(17, 16) },
  { name: 'sections', time: at(17, 40) },
  { name: 'mushaf', time: at(17, 40) },
  { name: 'tasmee', time: at(17, 40) },
  { name: 'azkar', time: at(7, 10) },
  { name: 'lock' },
  { name: 'float' },
  { name: 'prayers', time: at(17, 40) },
  { name: 'qibla', time: at(17, 40) }
].map((s) => Object.assign(s, T.words[s.name]));
/* Apple shows the first three in a search, so its set leads with the country
   and the hour */
/* From the new year to the feast the month's own screen stands third, and Play,
   which takes eight at most, gives up the sections for it. After the feast this
   is false, and every language is drawn again. */
const SEASON = true;
const IOS = ['splash', 'home', SEASON && 'ramadan', 'sky', 'mushaf', 'tasmee', 'lock', 'azkar', 'sections'].filter(Boolean);
const PLAY = ['splash', 'home', SEASON && 'ramadan', 'sky', 'mushaf', 'tasmee', 'float', 'azkar', !SEASON && 'sections'].filter(Boolean);

const { chromium } = await playwright();
const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const raw = fs.mkdtempSync(path.join(os.tmpdir(), 'store-shots-'));

async function settle(page, ms) {
  await page.clock.runFor(ms);
  await page.evaluate(() => {
    for (const a of document.getAnimations()) {
      if (a.effect && a.effect.getComputedTiming().iterations !== Infinity) a.finish();
    }
    return Promise.all(Array.from(document.images).map((i) => (i.complete ? null : i.decode().catch(() => null))));
  });
}

/* the app at the size of the window Android keeps it in, and that window on a
   phone that shows one of the app's paintings */
async function takeWindow(file) {
  const seed = (lang) => {
    localStorage.setItem('sunnati.settings', JSON.stringify({ placeAsked: true, notifyAsked: true, tour: true, floatSeen: 9, listenAs: 'follow', lat: 29.3759, lng: 47.9774, city: 'الكويت' }));
    localStorage.setItem('quran_sunna-notice', '1');
    if (lang !== 'ar') localStorage.setItem('sunnati.lang', lang);
    window.SunnatiApp = { canFloat: () => true, floatWith() {}, showPlayer() {}, setSounding() {} };
  };
  const ctx = await browser.newContext({
    viewport: { width: 412, height: 232 }, deviceScaleFactor: 3,
    locale: T.locale, timezoneId: 'Asia/Kuwait', colorScheme: 'light', serviceWorkers: 'block'
  });
  await ctx.addInitScript(seed, T.lang);
  const page = await ctx.newPage();
  /* the sound of the verse is not heard here, so any sound will do for it */
  const sound = fs.readFileSync(path.join(ROOT, 'docs', 'audio', 'adhan', 'takbir.mp3'));
  await page.route(/\.mp3/, (r) => r.fulfill({ status: 200, contentType: 'audio/mpeg', body: sound }));
  await page.goto(SITE, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.App && window.App.helpers.floating && window.Mushaf && window.Mushaf.ready(), null, { timeout: 40000 });
  await page.evaluate(() => { App.state.surah = 67; App.go('reader'); App.helpers.reciteFrom(67, 1); });
  await page.waitForTimeout(700);
  await page.evaluate(() => App.helpers.floating(true));
  await page.waitForTimeout(700);
  const small = (await page.screenshot()).toString('base64');
  await ctx.close();
  const wall = fs.readFileSync(path.join(ROOT, 'docs', 'img', 'splash', 'sa-day.webp')).toString('base64');
  const figures = T.locale + '-u-ca-gregory-nu-' + ({ bn: 'beng', fa: 'arabext' }[T.lang] || 'latn');
  const day = new Intl.DateTimeFormat(figures, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kuwait' }).format(new Date(at(17, 40)));
  const hour = [5, 40].map((n) => new Intl.NumberFormat(figures).format(n)).join(':');
  const phone = await browser.newPage({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3 });
  const html = path.join(raw, 'window.html');
  fs.writeFileSync(html, `<!doctype html><html dir="${T.dir}" lang="${T.lang}"><head><meta charset="utf-8">
<link rel="stylesheet" href="file://${path.join(ROOT, 'docs', 'css', 'fonts.css')}">
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{width:440px;height:956px;overflow:hidden;position:relative;font-family:'IBM Plex Sans Arabic',sans-serif;color:#fff;
    background:url(data:image/webp;base64,${wall}) 50% 100%/cover}
  .clock{position:absolute;top:104px;left:0;right:0;text-align:center;text-shadow:0 2px 14px rgba(10,30,60,.35)}
  .clock b{display:block;font-size:92px;font-weight:300;line-height:1.1;direction:ltr}
  .clock span{font-size:21px;font-weight:500}
  .window{position:absolute;right:16px;bottom:150px;width:330px;border-radius:20px;overflow:hidden;box-shadow:0 18px 44px rgba(20,16,8,.42)}
  .window img{display:block;width:100%}
  .bar{position:absolute;left:50%;bottom:12px;width:128px;height:5px;margin-left:-64px;border-radius:3px;background:rgba(255,255,255,.86)}
</style></head><body>
<div class="clock"><b>${hour}</b><span>${day}</span></div>
<div class="window"><img src="data:image/png;base64,${small}"></div>
<div class="bar"></div></body></html>`);
  await phone.goto('file://' + html);
  await phone.evaluate(async () => { await document.fonts.ready; await Promise.all(Array.from(document.images).map((i) => i.decode())); });
  await phone.waitForTimeout(200);
  await phone.screenshot({ path: file });
  await phone.close();
}

async function take(shot) {
  if (shot.name === 'float') return takeWindow(path.join(raw, 'float.png'));
  if (shot.name === 'lock') {
    fs.copyFileSync(path.join(ROOT, 'tools', 'store', 'lock', T.lang + '.jpg'), path.join(raw, 'lock.png'));
    return;
  }
  /* the 6.9 inch phone exactly: 440 by 956 at three to the point */
  const ctx = await browser.newContext({
    viewport: { width: 440, height: 956 }, deviceScaleFactor: 3,
    locale: T.locale, timezoneId: 'Asia/Kuwait', colorScheme: 'light', reducedMotion: 'no-preference',
    serviceWorkers: 'block'
  });
  await ctx.addInitScript((lang) => {
    localStorage.setItem('sunnati.settings', JSON.stringify({
      placeAsked: true, notifyAsked: true, lat: 29.3759, lng: 47.9774, city: 'الكويت'
    }));
    localStorage.setItem('sunnati.greet', 'الكويت');
    /* the note of a first visit has been read */
    localStorage.setItem('quran_sunna-notice', '1');
    localStorage.setItem('sunnati.lastPage', '249');
    /* the app opened in the language drawn, as a reader who chose it would */
    if (lang !== 'ar') localStorage.setItem('sunnati.lang', lang);
  }, T.lang);
  /* nothing is heard here, so what follows the reader is a stand-in, ready at
     once and with its files in place, and what it says is said for it below */
  if (shot.name === 'tasmee') await ctx.addInitScript(() => {
    window.Worker = function () {
      const me = this;
      me.terminate = () => {};
      me.postMessage = (m) => { if (m.do === 'load') Promise.resolve().then(() => me.onmessage({ data: { say: 'ready' } })); };
    };
    const open = caches.open.bind(caches);
    caches.open = (name) => (name === 'sunnati-tasmee-1' ? Promise.resolve({ keys: () => Promise.resolve([1, 2, 3, 4]) }) : open(name));
  });
  const page = await ctx.newPage();
  const file = path.join(raw, shot.name + '.png');

  if (shot.name === 'splash') {
    /* the opening screen is gone once the app is up; boot.js has chosen its
       painting by then, from the zone and the hour, so the screen is put back
       as the page itself writes it, with the greeting boot.js gives */
    await page.clock.install({ time: shot.time - 30000 });
    await page.goto(SITE, { waitUntil: 'networkidle' });
    await page.clock.pauseAt(shot.time);
    await page.evaluate(async () => {
      if (!document.getElementById('boot-splash')) {
        const html = await (await fetch(location.href)).text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const splash = doc.getElementById('boot-splash');
        document.body.appendChild(document.importNode(splash, true));
      }
      const splash = document.getElementById('boot-splash');
      splash.style.opacity = '1';
      splash.style.display = 'block';
      /* the greeting as the app says it in the language drawn */
      const say = (w) => (window.I18n && window.I18n.lang !== 'ar' ? window.I18n.tx(w) : w);
      document.getElementById('boot-hail').textContent = say('حيّ الله أهل');
      document.getElementById('boot-city').textContent = say('الكويت');
      await document.fonts.ready;
      const sky = document.getElementById('boot-sky');
      const m = /url\(["']?([^"')]+)/.exec(getComputedStyle(sky).backgroundImage);
      if (m) { const i = new Image(); i.src = m[1]; await i.decode().catch(() => null); }
      const mark = document.getElementById('boot-mark');
      if (mark && !mark.complete) await mark.decode().catch(() => null);
    });
    await page.waitForTimeout(300);
    const where = await page.evaluate(() => document.documentElement.getAttribute('data-splash'));
    console.log('splash', where);
    await page.screenshot({ path: file });
    await ctx.close();
    return;
  }

  await page.clock.install({ time: shot.time - 30000 });
  await page.goto(SITE, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.App && window.App.go && document.getElementById('arc-count'));
  await page.clock.pauseAt(shot.time - 12000);
  await page.clock.runFor(12000);
  await page.evaluate(() => {
    const st = document.createElement('style');
    st.textContent = '#banner,#toast,.toast,#sheet,#tour{display:none!important}::-webkit-scrollbar{display:none}';
    document.head.appendChild(st);
    /* a month of use, as a reader's phone would show it */
    const today = App.helpers.sunnahDay();
    for (let n = 0; n <= 30; n++) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - n, 12);
      const ids = App.helpers.sunnahTicks(d);
      const share = n === 0 ? .66 : .3 + .6 * (Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1);
      Store.updateDay((rec) => { ids.slice(0, Math.round(ids.length * share)).forEach((id) => { rec.sunnah[id] = true; }); }, d);
    }
    const day = (n) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - n, 12);
    for (let n = 1; n <= 24; n++) {
      Store.PRAYER_KEYS.forEach((k, i) => Store.setPrayer(k, (n + i) % 5 === 0 ? 'ontime' : (n + i) % 7 === 0 ? 'late' : 'jamaah', day(n)));
    }
    Store.setPrayer('fajr', 'jamaah'); Store.setPrayer('dhuhr', 'jamaah'); Store.setPrayer('asr', 'ontime');
  });

  if (shot.name === 'home' || shot.name === 'sky' || shot.name === 'sections') {
    await page.evaluate(() => { App.go('home'); window.scrollTo(0, 0); });
    await settle(page, 900);
    if (shot.name === 'sky') {
      const r = await page.evaluate(() => {
        const b = document.getElementById('arc-wrap').getBoundingClientRect();
        return { x: b.x + b.width / 2, y: b.y + b.height * .45 };
      });
      await page.mouse.click(r.x, r.y);
      await settle(page, 1600);
      await page.evaluate(() => Promise.all(Array.from(document.querySelectorAll('#skyview img')).map((i) => (i.complete ? null : i.decode().catch(() => null)))));
    }
    if (shot.name === 'sections') {
      await page.evaluate(() => {
        const h = document.getElementById('home-tiles').previousElementSibling;
        window.scrollTo(0, Math.round(h.getBoundingClientRect().top + window.scrollY - 14));
      });
      await settle(page, 600);
    }
  } else if (shot.name === 'mushaf') {
    await page.waitForFunction(() => window.Mushaf && window.Mushaf.ready(), null, { timeout: 40000 });
    await page.evaluate(() => { Store.set('tajweed', true); App.helpers.openPage(562); });
    await settle(page, 900);
  } else if (shot.name === 'tasmee') {
    /* al-Kahf recited as far as its fifth verse, and the word after it shown */
    await page.waitForFunction(() => window.Mushaf && window.Mushaf.ready(), null, { timeout: 40000 });
    await page.evaluate(() => App.actions['tasmee-open']('18:1'));
    await settle(page, 500);
    await page.evaluate(() => document.getElementById('tasmee-start').click());
    for (let i = 0; i < 40 && !await page.evaluate(() => Tasmee.trial.state().mode === 'on'); i++) { await page.waitForTimeout(100); await page.clock.runFor(50); }
    await page.evaluate(() => {
      const T = Tasmee.trial;
      T.hears({ say: 'place', turn: T.state().turn, state: 'locked', at: [18, 5, 9], from: [18, 1, 1] });
      App.actions['tasmee-next']();
      document.getElementById('voice-level').style.transform = 'scaleX(.42)';
      window.scrollTo(0, 0);
    });
    await settle(page, 600);
  } else if (shot.name === 'azkar') {
    await page.evaluate(() => { window.location.hash = '#azkar/morning'; });
    await settle(page, 600);
    await page.evaluate(() => { App.go('azkar-list'); window.scrollTo(0, 0); });
    await settle(page, 600);
    /* the first card said more than once, counted half way, in the middle */
    const card = await page.evaluate(() => {
      /* the count as the language writes its figures: Arabic, Persian, Bengali or plain */
      const digits = (s) => +String(s).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
        .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d));
      const c = Array.from(document.querySelectorAll('#azkar-items .dhikr'))
        .find((el) => { const n = digits(el.querySelector('.dhikr-left').textContent.trim()); return n >= 3 && n <= 4; });
      if (!c) return null;
      const r = c.getBoundingClientRect();
      /* a card the meaning under it makes taller than the screen leaves is
         brought up until its count stands above the tabs */
      const tabs = document.querySelector('.tabs');
      const floor = (tabs ? tabs.getBoundingClientRect().top : window.innerHeight) - 24;
      const tall = r.height + 210 > floor;
      window.scrollTo(0, Math.max(0, Math.round(tall ? r.bottom + window.scrollY - floor : r.top + window.scrollY - 210)));
      const t = c.querySelector('.dhikr-text').getBoundingClientRect();
      if (tall) {
        const box = c.getBoundingClientRect();
        /* below the bar the list's title stays in */
        return { x: box.left + box.width / 2, y: Math.max(box.top, 0) + 160 };
      }
      return { x: t.left + t.width / 2, y: t.top + Math.min(t.height / 2, 60) };
    });
    if (card) {
      for (let k = 0; k < 2; k++) { await page.mouse.click(card.x, card.y); await settle(page, 300); }
    }
    await settle(page, 600);
  } else if (shot.name === 'ramadan') {
    /* half the month behind the reader: one fast owed, and the khatma on its way */
    await page.evaluate(() => {
      const today = App.helpers.sunnahDay();
      for (let n = 0; n < 15; n++) Store.updateDay((rec) => { rec.ramadan = n === 9 ? 2 : 1; }, new Date(today.getFullYear(), today.getMonth(), today.getDate() - n, 12));
      Store.setReadPages(302);
      App.go('ramadan'); window.scrollTo(0, 0);
    });
    await settle(page, 900);
  } else {
    await page.evaluate((v) => { App.go(v); window.scrollTo(0, 0); }, shot.name);
    await settle(page, 900);
  }
  await page.screenshot({ path: file });
  await ctx.close();
}

/* ONLY=prayers,qibla redraws those alone and leaves every other picture as
   it is, so a changed line does not churn the whole set */
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const wanted = (name) => !ONLY.length || ONLY.includes(name);

/* a scene of one store alone is not taken for a language that store has no page in */
const shown = (name) => (T.phone && IOS.includes(name)) || (T.play && PLAY.includes(name));

for (const s of SHOTS) {
  if (!wanted(s.name) || !shown(s.name)) continue;
  await take(s);
  console.log('took', s.name);
}

/* ---- the frame: the night of the paintings, a phone, a line in gold ---- */
const FONTS = path.join(ROOT, 'docs', 'css', 'fonts.css');

/* Arabic is placed as it always was. Another language's words are longer for
   the same thought, so once its faces are in, a title that would break onto a
   second line is set a little smaller, down to four fifths, and only then
   broken, evenly; the line under it is broken evenly too, so no word is left
   alone on a line of its own. */
const FIT = T.lang === 'ar' ? '  place();' : `  window.placed = false;
  document.fonts.ready.then(() => {
    const top = document.querySelector('.top'), sub = document.querySelector('.sub');
    const base = parseFloat(getComputedStyle(top).fontSize);
    const lines = () => top.getBoundingClientRect().height / parseFloat(getComputedStyle(top).lineHeight);
    for (let size = base; lines() > 1.5 && size > base * .8; size -= 2) top.style.fontSize = (size - 2) + 'px';
    if (lines() > 1.5) { top.style.fontSize = base + 'px'; top.style.textWrap = 'balance'; }
    sub.style.textWrap = 'balance';
    place();
    window.placed = true;
  });`;
function frame(W, H, shot, png) {
  const big = W > 1200;
  return `<!doctype html><html dir="${T.dir}" lang="${T.lang}"><head><meta charset="utf-8">
<link rel="stylesheet" href="file://${FONTS}">
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{width:${W}px;height:${H}px;overflow:hidden}
  body{font-family:'IBM Plex Sans Arabic',sans-serif;color:#fff8ea;
    background:radial-gradient(120% 78% at 50% 44%,#1b3a7c 0%,#0d1f49 44%,#050b1e 100%);position:relative}
  canvas{position:absolute;inset:0}
  .glow{position:absolute;left:50%;width:${Math.round(W * 1.05)}px;height:${Math.round(W * 1.05)}px;margin-left:-${Math.round(W * .525)}px;border-radius:50%;
    background:radial-gradient(circle,rgba(232,190,104,.30) 0%,rgba(232,190,104,.10) 36%,rgba(232,190,104,0) 68%)}
  .words{position:absolute;left:0;right:0;top:${big ? 150 : 96}px;text-align:center;padding:0 ${big ? 90 : 70}px}
  .top{font-size:${big ? 106 : 82}px;font-weight:700;line-height:1.2;
    background:linear-gradient(180deg,#fff4d2 0%,#f5d482 46%,#c9953b 100%);-webkit-background-clip:text;background-clip:text;color:transparent;
    filter:drop-shadow(0 6px 22px rgba(0,0,0,.5))}
  .sub{font-size:${big ? 50 : 39}px;font-weight:500;line-height:1.5;margin-top:${big ? 22 : 14}px;text-shadow:0 3px 18px rgba(0,0,0,.5)}
  .phone{position:absolute;left:50%;border-radius:${big ? 96 : 72}px;padding:${big ? 18 : 14}px;
    background:linear-gradient(150deg,#474c58 0%,#17191f 22%,#0b0c10 55%,#23262e 85%,#3a3e48 100%);
    box-shadow:0 70px 130px rgba(0,0,0,.6),0 0 0 2px rgba(255,255,255,.13) inset,0 0 0 1px rgba(0,0,0,.7)}
  .phone img{display:block;width:100%;border-radius:${big ? 78 : 58}px}
</style></head><body>
<canvas id="stars" width="${W}" height="${H}"></canvas>
<div class="glow" id="glow"></div>
<div class="words" id="words"><div class="top">${shot.top}</div><div class="sub">${shot.sub}</div></div>
<div class="phone" id="phone"><img id="screen" src="data:image/${png.startsWith('/9j/') ? 'jpeg' : 'png'};base64,${png}"></div>
<script>
  /* stars that are the same every time */
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const c = document.getElementById('stars').getContext('2d');
  for (let i = 0; i < ${big ? 260 : 190}; i++) {
    const x = r() * ${W}, y = r() * ${H}, rad = .5 + r() * r() * ${big ? 2.2 : 1.7};
    c.fillStyle = 'rgba(255,248,232,' + (.15 + .7 * r() * r()).toFixed(3) + ')';
    c.beginPath(); c.arc(x, y, rad, 0, 6.2832); c.fill();
  }
  /* the phone fills what the words leave, its screen in the 6.9 inch shape */
  /* window.top is the page's own, so the phone's is named otherwise */
  function place() {
    const words = document.getElementById('words').getBoundingClientRect();
    const phoneTop = Math.ceil(words.bottom + ${big ? 70 : 46});
    const bottom = ${big ? 120 : 70};
    const pad = ${big ? 18 : 14};
    const h = ${H} - phoneTop - bottom;
    const w = Math.round((h - 2 * pad) * 1320 / 2868) + 2 * pad;
    const phone = document.getElementById('phone');
    phone.style.top = phoneTop + 'px'; phone.style.width = w + 'px'; phone.style.marginLeft = (-w / 2) + 'px';
    const glow = document.getElementById('glow');
    glow.style.top = (phoneTop + h * .42 - ${Math.round(W * .525)}) + 'px';
  }
${FIT}
</script></body></html>`;
}

async function compose(W, H, names, dir) {
  fs.mkdirSync(dir, { recursive: true });
  if (!ONLY.length) for (const n of fs.readdirSync(dir)) if (n.endsWith('.png')) fs.unlinkSync(path.join(dir, n));
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  for (let i = 0; i < names.length; i++) {
    const shot = SHOTS.find((s) => s.name === names[i]);
    if (!wanted(shot.name)) continue;
    const png = fs.readFileSync(path.join(raw, shot.name + '.png')).toString('base64');
    const html = path.join(raw, 'frame.html');
    fs.writeFileSync(html, frame(W, H, shot, png));
    await page.goto('file://' + html);
    /* placed again once the faces are in: a line that fits in them may have
       been measured as two before */
    await page.evaluate(async () => { await document.fonts.ready; await document.getElementById('screen').decode(); place(); });
    await page.waitForFunction(() => window.placed !== false);
    await page.waitForTimeout(150);
    const out = path.join(dir, (i + 1) + '-' + shot.name + '.png');
    await page.screenshot({ path: out });
    console.log('framed', path.relative(ROOT, out));
  }
  await page.close();
}

if (T.phone) await compose(1320, 2868, IOS, path.join(ROOT, T.phone));
if (T.play) await compose(1080, 1920, PLAY, path.join(ROOT, T.play));
await browser.close();
console.log('raw screens in', raw);
