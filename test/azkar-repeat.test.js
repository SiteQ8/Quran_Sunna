'use strict';
/* No adhkar list shows the same words on two cards. The book gives the
   morning tahlil twice, ten times and a hundred times, and two identical
   cards one under the other read as a mistake, so the hundred stands alone,
   since it holds the ten. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'docs', 'data', 'azkar.js'), 'utf8') +
  ';this.__D = AZKAR_DB;', ctx);
const DB = ctx.__D;

function bare(t) {
  return t.replace(/[ً-ْٰـ]/g, '').replace(/[ٱأإآ]/g, 'ا')
    .replace(/[^ء-ي ]/g, ' ').replace(/\s+/g, ' ').trim();
}

test('no adhkar list repeats a dhikr on two cards', () => {
  Object.keys(DB).forEach(function (key) {
    const seen = {};
    DB[key].items.forEach(function (it, i) {
      const b = bare(it.t);
      assert.ok(!(b in seen), DB[key].title + ': card ' + (i + 1) + ' repeats card ' + (seen[b] + 1));
      seen[b] = i;
    });
  });
});

test('the morning tahlil is said a hundred times on one card', () => {
  const hits = DB.morning.items.filter(function (it) {
    return bare(it.t) === 'لا اله الا الله وحده لا شريك له له الملك وله الحمد وهو على كل شيء قدير';
  });
  assert.strictEqual(hits.length, 1);
  assert.strictEqual(hits[0].c, 100);
});

test('every morning card keeps its meaning in line', () => {
  const m = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'docs', 'data', 'meanings', 'hisn-en.json'), 'utf8'));
  assert.strictEqual(m.daily.morning.length, DB.morning.items.length);
});

test('a morning counted before the merge keeps its counts on their cards', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'docs', 'js', 'store.js'), 'utf8');
  assert.ok(/var AZKAR_ORDER = 4;/.test(src), 'the order moved on for the merge');
});
