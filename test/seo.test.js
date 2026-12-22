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
  assert.strictEqual((made.sitemap.match(/<loc>/g) || []).length, Object.keys(made.files).length + 3);
  assert.ok(made.robots.indexOf('Sitemap: https://sunnati.3li.info/sitemap.xml') !== -1);
});

test('the app page tells Safari of the app and names its own address', () => {
  const index = fs.readFileSync(path.join(DOCS, 'index.html'), 'utf8');
  assert.ok(index.indexOf('<meta name="apple-itunes-app" content="app-id=6814355836">') !== -1);
  assert.ok(index.indexOf('<link rel="canonical" href="https://sunnati.3li.info/">') !== -1);
});
