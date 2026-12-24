#!/usr/bin/env node
/* The meanings of the hadiths the app quotes, from HadeethEnc.com (the
   encyclopedia of translated prophetic hadiths), which publishes each hadith
   with its translation into many languages, its grade and its source.

   The forty two of an-Nawawi the app carries (HADITHS in docs/data/content.js)
   are named below by their HadeethEnc id, and each is written, in every
   language HadeethEnc has it in, into docs/data/meanings/hadith-<lang>.json,
   keyed by its number: n, the title it is listed by, t, its text, r, who
   recorded it, and g, its grade, all as published, with that id.

   A hadith the interface quotes in a line of its own, «مَن دلّ على خيرٍ فله
   مثلُ أجرِ فاعله» beside the button that shares the app, is kept under q by
   a name the page gives it: HadeethEnc translates the whole report, and the
   Prophet's words are its last quotation, taken from it as they stand.

     node tools/i18n/hadith.js           read HadeethEnc and write
     node tools/i18n/hadith.js --tidy    the files already written, tidied again
     node tools/i18n/hadith.js --quoted  only the quoted ones, into those files */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'docs', 'data', 'meanings');
const LANGS = ['en', 'ur', 'id', 'tr', 'fr', 'bn', 'fa', 'ms', 'ru', 'ha'];
const API = 'https://hadeethenc.com/api/v1/';

/* The forty two of an-Nawawi, by their number in his book, and their HadeethEnc
   id. They were found by their opening words at first, and the fifteenth,
   «من كان يؤمن بالله واليوم الآخر فليقل خيرا أو ليصمت», was taken for another
   that opens the same way, on the rights of a guest, so a reader of another
   language read the wrong hadith under it. Each is named here now, and was read
   beside the Arabic it stands under. */
const IDS = {
  1: '66511', 2: '4563', 3: '66512', 4: '66513', 5: '66514', 6: '4314',
  7: '66516', 8: '4211', 9: '66517', 10: '66518', 11: '66519', 12: '65255',
  13: '66520', 14: '4714', 15: '5437', 16: '4709', 17: '66521', 18: '4302',
  19: '66522', 20: '66523', 21: '66524', 22: '66525', 23: '66526', 24: '4810',
  25: '4558', 26: '66527', 27: '66540', 28: '66529', 29: '66530', 30: '66510',
  31: '4307', 32: '66531', 33: '66532', 34: '65001', 35: '4706', 36: '4801',
  37: '66533', 38: '66534', 39: '4216', 40: '4704', 41: '66535', 42: '5456'
};

/* the quoted hadiths, by the name the page gives them, and their HadeethEnc id */
const QUOTED = {
  dal: '5354',
  /* the hadiths of the Ramadan screen, RAMADAN_SUNAN in docs/data/content.js */
  rGates: '10107', rFast: '4196', rRayyan: '3738', rSuhoor: '4498', rHaste: '4438',
  rDates: '6185', rFeed: '6271', rGenerous: '6179', rSeek: '4540', rStrive: '4944',
  rItikaf: '4495', rQadr: '4202', rFitr: '4520'
};
/* A report that tells what the Prophet ﷺ did, rather than quoting him, is
   kept whole: its last quotation is not its meaning. */
const WHOLE = ['rDates', 'rGenerous', 'rStrive', 'rItikaf', 'rFitr'];

/* The app's typography writes no long dash: the few a translation has become
   the hyphen, where they stand, every word and space as published. */
function dashes(text) {
  return String(text).replace(/[\u2013\u2014]/g, '-');
}

/* The Malay narrations are published with the honorific of a companion in
   Arabic in the middle of a Malay sentence; it is written there as the rest of
   the Malay text writes it. */
const HONORIFICS = [['رضي الله عنهما', 'radhiallahu ‘anhuma'], ['رضي الله عنهم', 'radhiallahu ‘anhum'],
  ['رضي الله عنها', 'radhiallahu ‘anha'], ['رضي الله عنه', 'radhiallahu ‘anhu']];
function tidied(text, lang) {
  let out = dashes(String(text || '').trim());
  if (lang === 'ms') HONORIFICS.forEach((h) => { out = out.split(h[0]).join(h[1]); });
  return out;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function json(url) {
  for (let tries = 0; tries < 5; tries++) {
    try {
      const res = await fetch(url, { headers: { accept: 'application/json' } });
      if (res.ok) return await res.json();
    } catch (e) { /* again */ }
    await wait(1500 * (tries + 1));
  }
  throw new Error('could not read ' + url);
}

/* The Prophet's words in a translated report are its last quotation: from
   the last opening mark to the end, whichever marks the language uses, and
   without them. */
function lastQuote(text) {
  const s = String(text || '');
  const CLOSE = '\u00BB\u201D"'+'\u201C', OPEN = '\u00AB\u201C"'+'\u201E';
  let end = -1;
  for (let i = s.length - 1; i >= 0 && end < 0; i--) if (CLOSE.indexOf(s[i]) !== -1) end = i;
  for (let i = end - 1; i >= 0; i--) if (OPEN.indexOf(s[i]) !== -1) return s.slice(i + 1, end).trim();
  return '';
}

async function quoted() {
  const all = {};
  for (const name of Object.keys(QUOTED)) {
    const id = QUOTED[name];
    const one = await json(API + 'hadeeths/one/?language=ar&id=' + id);
    for (const lang of LANGS) {
      if ((one.translations || []).indexOf(lang) === -1) continue;
      const tr = await json(API + 'hadeeths/one/?language=' + lang + '&id=' + id);
      const words = WHOLE.indexOf(name) !== -1 ? String(tr.hadeeth || '').trim() : lastQuote(tr.hadeeth);
      if (!words) continue;
      (all[lang] = all[lang] || {})[name] = { id: id, t: dashes(words), r: dashes(String(tr.attribution || '').trim()) };
      await wait(80);
    }
  }
  return all;
}

function writeQuoted(all) {
  LANGS.forEach(function (lang) {
    const file = path.join(OUT, 'hadith-' + lang + '.json');
    if (!fs.existsSync(file)) return;
    const out = JSON.parse(fs.readFileSync(file, 'utf8'));
    out.q = all[lang] || {};
    fs.writeFileSync(file, JSON.stringify(out));
    console.log(lang + ': ' + Object.keys(out.q).length + ' quoted');
  });
}

if (process.argv[2] === '--quoted') {
  quoted().then(writeQuoted).catch(function (e) { console.error(e.message); process.exit(1); });
  return;
}

/* the files already written, as this tool now writes them */
if (process.argv[2] === '--tidy') {
  LANGS.forEach(function (lang) {
    const file = path.join(OUT, 'hadith-' + lang + '.json');
    if (!fs.existsSync(file)) return;
    const out = JSON.parse(fs.readFileSync(file, 'utf8'));
    Object.keys(out.h).forEach(function (n) {
      ['n', 't', 'r', 'g'].forEach(function (k) { out.h[n][k] = tidied(out.h[n][k], lang); });
    });
    fs.writeFileSync(file, JSON.stringify(out));
  });
  process.exit(0);
}

(async function main() {
  for (const lang of LANGS) {
    const out = { lang: lang, source: 'HadeethEnc.com', url: 'https://hadeethenc.com', h: {} };
    for (const n of Object.keys(IDS)) {
      const id = IDS[n];
      const one = await json(API + 'hadeeths/one/?language=ar&id=' + id);
      if ((one.translations || []).indexOf(lang) === -1) continue;
      const tr = await json(API + 'hadeeths/one/?language=' + lang + '&id=' + id);
      if (!tr.hadeeth) continue;
      out.h[n] = { id: id, n: tidied(tr.title, lang), t: tidied(tr.hadeeth, lang), r: tidied(tr.attribution, lang), g: tidied(tr.grade, lang) };
      await wait(80);
    }
    fs.writeFileSync(path.join(OUT, 'hadith-' + lang + '.json'), JSON.stringify(out));
    console.log(lang + ': ' + Object.keys(out.h).length + ' hadiths');
  }
  writeQuoted(await quoted());
})().catch(function (e) { console.error(e.message); process.exit(1); });
