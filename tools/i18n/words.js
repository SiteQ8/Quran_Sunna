#!/usr/bin/env node
/* The meanings of the Quran's uncommon words, verse by verse, from the book
   السراج في بيان غريب القرآن as QuranEnc.com publishes it, written into
   docs/data/words.json for the app to show with the verse and under the page.

   QuranEnc.com lets its texts be published again on terms: that nothing in
   them is changed, that the publisher and the source are named, and the number
   of the version with them. So each line is kept exactly as it stands, the word
   and its meaning, and the file names the book, its source and its version.

     node tools/i18n/words.js      read it again and write it */
'use strict';

const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '..', '..', 'docs', 'data', 'words.json');
const API = 'https://quranenc.com/api/v1/';
const KEY = 'arabic_seraj';
const PAGE = 'https://quranenc.com/ar/browse/' + KEY;
const mushaf = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'data', 'mushaf.json'), 'utf8'));

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function read(url, as) {
  for (let tries = 0; tries < 5; tries++) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res[as]();
    } catch (e) { /* again */ }
    await wait(1500 * (tries + 1));
  }
  throw new Error('could not read ' + url);
}

(async function main() {
  /* its version is given on the page it is read on, and not in the list the
     API gives of the translations */
  const version = (/"version":"([\d.]+)"/.exec(await read(PAGE, 'text')) || [])[1];
  if (!version) throw new Error('no version on ' + PAGE);
  const a = [];
  let verses = 0, lines = 0;
  for (let s = 1; s <= 114; s++) {
    const got = (await read(API + 'translation/sura/' + KEY + '/' + s, 'json')).result;
    if (got.length !== mushaf.a[s - 1].length) throw new Error('surah ' + s + ' came with ' + got.length + ' verses');
    a.push(got.map(function (v) {
      const text = String(v.translation || '').trim();
      if (text) { verses++; lines += text.split('\n').length; }
      return text;
    }));
    await wait(80);
  }
  fs.writeFileSync(OUT, JSON.stringify({
    book: 'السراج في بيان غريب القرآن', source: 'QuranEnc.com', url: PAGE, version: version, a: a
  }));
  console.log(lines + ' words of ' + verses + ' verses, version ' + version + ', ' + Math.round(fs.statSync(OUT).size / 1024) + ' KB');
})().catch(function (e) { console.error(e.message); process.exit(1); });
