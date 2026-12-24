'use strict';
/* The adhkar pages a search engine reads are made from the data, and stay
   what the data says: a dhikr corrected in the app is corrected on its page. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const DOCS = path.join(__dirname, '..', 'docs');
const { render } = require('../tools/seo/build.js');

test('every adhkar page is what the data says', () => {
  const made = render();
  Object.keys(made.files).forEach(function (f) {
    const there = path.join(DOCS, 'adhkar', f);
    assert.ok(fs.existsSync(there), f + ' is written');
    assert.strictEqual(fs.readFileSync(there, 'utf8'), made.files[f], f + ' is stale: run node tools/seo/build.js');
  });
  assert.strictEqual(fs.readFileSync(path.join(DOCS, 'sitemap.xml'), 'utf8'), made.sitemap);
  assert.strictEqual(fs.readFileSync(path.join(DOCS, 'robots.txt'), 'utf8'), made.robots);
  fs.readdirSync(path.join(DOCS, 'adhkar')).forEach(function (f) {
    if (/\.html$/.test(f)) assert.ok(made.files[f], f + ' has no list behind it');
  });
});

test('a page names itself, leads into the app at its list, and names both stores', () => {
  const made = render();
  const morning = made.files['morning.html'];
  assert.ok(morning.indexOf('<title>أذكار الصباح مكتوبة كاملة بعددها ومصدرها | سُنّتي</title>') !== -1);
  assert.ok(morning.indexOf('<link rel="canonical" href="https://sunnati.3li.info/adhkar/morning.html">') !== -1);
  assert.ok(morning.indexOf('href="../#azkar/morning"') !== -1);
  assert.ok(morning.indexOf('app-id=6814355836') !== -1);
  assert.ok(made.files['hisn-25.html'].indexOf('href="../#hisn/25"') !== -1);
  Object.keys(made.files).forEach(function (f) {
    const page = made.files[f];
    assert.ok(page.indexOf('https://apps.apple.com/app/id6814355836') !== -1 &&
      page.indexOf('https://play.google.com/store/apps/details?id=com.eworldq8.sunnati') !== -1, f);
    assert.strictEqual((page.match(/<h1>/g) || []).length, 1, f + ' has one heading');
    assert.ok(!/[\u2013\u2014]/.test(page), f + ' has no dash');
    const d = /<meta name="description" content="([^"]*)"/.exec(page)[1];
    assert.ok(d.length >= 50 && d.length <= 200, f + ' description is ' + d.length);
  });
  /* the sitemap names every page, and robots.txt names the sitemap */
  assert.strictEqual((made.sitemap.match(/<loc>/g) || []).length, Object.keys(made.files).length + Object.keys(made.ramadan).length + 3);
  assert.ok(made.robots.indexOf('Sitemap: https://sunnati.3li.info/sitemap.xml') !== -1);
});

test('the app page tells Safari of the app and names its own address', () => {
  const index = fs.readFileSync(path.join(DOCS, 'index.html'), 'utf8');
  assert.ok(index.indexOf('<meta name="apple-itunes-app" content="app-id=6814355836">') !== -1);
  assert.ok(index.indexOf('<link rel="canonical" href="https://sunnati.3li.info/">') !== -1);
});

/* ---------------- the pages of ramadan ---------------- */

test('the ramadan pages are what the calendar and the data say', () => {
  const made = render();
  assert.deepStrictEqual(Object.keys(made.ramadan).sort(), ['duas.html', 'en.html', 'index.html']);
  Object.keys(made.ramadan).forEach(function (f) {
    const page = made.ramadan[f];
    assert.strictEqual(fs.readFileSync(path.join(DOCS, 'ramadan', f), 'utf8'), page, f + ' is stale: run node tools/seo/build.js');
    assert.strictEqual((page.match(/<h1>/g) || []).length, 1, f + ' has one heading');
    assert.ok(!/[\u2013\u2014]/.test(page), f + ' has no dash');
    const d = /<meta name="description" content="([^"]*)"/.exec(page)[1];
    assert.ok(d.length >= 50 && d.length <= 200, f + ' description is ' + d.length);
    assert.ok(page.indexOf('href="../#ramadan"') !== -1, f + ' leads into the app at its ramadan screen');
    (page.match(/(?:href|src)="([^"#:]+)"/g) || []).forEach(function (a) {
      const to = a.replace(/^\w+="/, '').replace(/"$/, '');
      let at = path.join(DOCS, 'ramadan', to);
      if (/\/$/.test(to)) at = path.join(at, 'index.html');
      assert.ok(fs.existsSync(at), f + ' points at ' + to + ', which is not there');
    });
  });
});

test('every time on the timetable is the calendar\'s own', () => {
  const table = JSON.parse(/var OJEIRI = (\{.*?\});/s.exec(fs.readFileSync(path.join(DOCS, 'data', 'ojeiri.js'), 'utf8'))[1]);
  const { ramadan } = render();
  ['index.html', 'en.html'].forEach(function (f) {
    const rows = [...ramadan[f].matchAll(/<tr data-day="(\d{4})-(\d{2}-\d{2})"[^>]*><th scope="row"><b>(\d+)<\/b>.*?<\/th>(.*?)<\/tr>/g)];
    assert.strictEqual(rows.length, 30, f);
    assert.strictEqual(rows[0][1] + '-' + rows[0][2], '2027-02-08');
    rows.forEach(function (r, i) {
      assert.strictEqual(+r[3], i + 1);
      const shown = [...r[4].matchAll(/<td[^>]*>(\d+):(\d+)<\/td>/g)].map(function (c) { return (+c[1] % 12) * 60 + +c[2]; });
      assert.deepStrictEqual(shown, table['2026-' + r[2]].map(function (m) { return m % 720; }), f + ' day ' + r[3]);
    });
  });
});

test('the month begins on the day the app\'s own calendar gives it', () => {
  const R = require('../tools/seo/ramadan.js');
  require(path.join(DOCS, 'js', 'hijri.js'));
  const h = globalThis.Hijri.toHijri(new Date(R.FIRST[0], R.FIRST[1] - 1, R.FIRST[2]), 0);
  assert.deepStrictEqual([h.d, h.m, h.y], [1, 9, R.YEAR]);
});
