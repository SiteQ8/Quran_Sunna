'use strict';
/* The rules of tajweed read off the mushaf's own marks, the colours laid over
   the page by them, and the meanings of the words beside it. */
const test = require('node:test');
const assert = require('node:assert');
const { boot, click, until } = require('./page');

/* a page with the browser's highlights, which jsdom has not */
function highlighted(options) {
  const page = boot(options);
  const win = page.win;
  win.Highlight = class extends Set {};
  win.StaticRange = function (at) { Object.assign(this, at); };
  win.CSS = Object.assign(win.CSS || {}, { highlights: new Map() });
  return page;
}

/* what a verse gives, as «rule letters», in its order */
function read(win, s, a) {
  const text = win.Mushaf.ayah(s, a);
  return Array.from(win.Tajweed.rules(text), (r) => one(r[2] + ' ' + text.slice(r[0], r[1])));
}
/* the mushaf writes a long alef in two signs and an editor in one, and the
   doubling and the vowel of a letter in either order: the same letters, brought
   to one spelling before they are set side by side */
function one(text) { return text.normalize('NFC'); }

test('each rule is read where the mushaf writes it', () => {
  const { win } = boot();
  const verses = {
    /* the wasla is not read within the verse and is read where it begins, the
       lam merges into the letters of the sun, and stopping lengthens the yeh */
    '1:2': ['silent ٱ', 'stop ي'],
    '1:3': ['silent ل', 'silent ٱل', 'stop ي'],
    /* الضالين: held for six before the doubled lam */
    '1:7': ['silent ٱ', 'silent ٱ', 'silent ٱل', 'long آ', 'stop ي'],
    /* الم: the lam and the meem by name, the alef by its name alone */
    '2:1': ['long لٓمٓ'],
    '20:1': [],
    /* بمآ أنزل, the hidden noons, and the qalqalah of قبلك */
    '2:4': ['silent ٱ', 'madd آ', 'ghunnah ن', 'madd آ', 'ghunnah ن', 'ghunnah ن', 'qalqalah بْ', 'silent ٱ', 'stop و'],
    /* a tanween merged into a meem, and a noon into a reh with no ghunnah */
    '2:5': ['silent و۟', 'madd لَٰٓ', 'ghunnah دًۭ', 'ghunnah مِّ', 'silent ن', 'silent و۟', 'madd لَٰٓ', 'silent ٱ', 'stop و'],
    /* the qalqalah on the stop, and of the doubled beh of تبّ */
    '112:1': ['silent ٱ', 'qalqalah دٌ'],
    '111:1': ['madd آ', 'ghunnah بٍۢ', 'ghunnah وَ', 'qalqalah بَّ'],
    /* the soft yeh before a stop */
    '106:1': ['stop يْ'],
    /* a clear noon, مِنْ خَوْفٍ, beside a hidden and a merged one */
    '106:4': ['madd ىٓ', 'qalqalah طْ', 'ghunnah م', 'ghunnah مِّن', 'ghunnah عٍۢ', 'ghunnah وَ', 'ghunnah م', 'ghunnah مِّ', 'stop وْ'],
    '110:1': ['madd آ', 'silent ٱ', 'silent ٱ']
  };
  Object.keys(verses).forEach(function (k) {
    const at = k.split(':');
    assert.deepStrictEqual(read(win, +at[0], +at[1]), verses[k].map(one), k);
  });
});

test('the places where two markings of the mushaf parted are kept as they were settled', () => {
  const { win } = boot();
  const holds = (s, a, what) => assert.ok(read(win, s, a).indexOf(one(what)) !== -1, s + ':' + a + ' should give «' + what + '»: ' + read(win, s, a).join(' | '));
  const lacks = (s, a, what) => assert.ok(read(win, s, a).indexOf(one(what)) === -1, s + ':' + a + ' should not give «' + what + '»');
  /* ءالذكرين, ءالله and ءالان, a madd of six though the lam is not written doubled */
  holds(6, 143, 'long آ'); holds(10, 59, 'long آ'); holds(10, 91, 'long آ');
  /* الر, with words after it in its verse, is read by name all the same */
  holds(10, 1, 'long لٓ');
  /* a letter merged into its like, قل لكم and اضرب بعصاك, as into its neighbour */
  holds(2, 33, 'silent ل'); holds(2, 60, 'silent ب'); holds(77, 20, 'silent ق'); holds(7, 176, 'silent ث'); holds(11, 42, 'silent ب');
  /* the name of Allah keeps its lams, and اللهو and اللهب are nouns like the rest */
  lacks(112, 1, 'silent ٱل'); holds(62, 11, 'silent ٱل'); holds(77, 31, 'silent ٱل');
  /* التقتا begins with a wasla and a lam that is not the article's */
  assert.ok(!read(win, 3, 13).some((r) => /^silent ٱل/.test(r) && /ٱلْتَقَ/.test(r)));
  /* the alef of الظنونا is read where its verse ends, and that of لكنا هو is not */
  assert.ok(!read(win, 33, 10).some((r) => /ا۠/.test(r)));
  holds(18, 38, 'silent ا۠');
  /* the last letter of a verse shakes on the stop, with a mark on it or none */
  holds(94, 8, 'qalqalah ب'); holds(96, 19, 'qalqalah ب');
  /* and the count of the whole, so a change to a rule is a change that is seen */
  const count = {};
  for (let s = 1; s <= 114; s++) {
    win.Mushaf.surah(s).forEach((t) => win.Tajweed.rules(t).forEach((r) => { count[r[2]] = (count[r[2]] || 0) + 1; }));
  }
  assert.deepStrictEqual(count, { silent: 18164, stop: 4543, long: 134, ghunnah: 20237, qalqalah: 3834, madd: 5228 });
});

test('no rule falls outside its verse, on a mark alone, or over another', () => {
  const { win } = boot();
  for (let s = 1; s <= 114; s++) {
    win.Mushaf.surah(s).forEach(function (t, i) {
      let end = 0;
      win.Tajweed.rules(t).forEach(function (r) {
        assert.ok(r[0] >= end && r[1] > r[0] && r[1] <= t.length, s + ':' + (i + 1) + ' ' + r);
        assert.ok(!/[\u064B-\u065F\s]/.test(t.charAt(r[0])), s + ':' + (i + 1) + ' begins on a mark');
        end = r[1];
      });
    });
  }
});

test('the colours are laid over the page only when asked for, and every piece of it finds its place in its verse', async () => {
  const { win, doc } = highlighted();
  const T = win.Tajweed;
  win.App.go('page');
  assert.strictEqual(win.CSS.highlights.size, 0, 'the mushaf opens as it is');
  assert.strictEqual(doc.getElementById('page-key').hidden, true);

  win.App.go('settings');
  assert.strictEqual(doc.getElementById('settings-tajweed-row').hidden, false);
  click(win, doc.getElementById('settings-tajweed'));
  assert.strictEqual(win.Store.get('tajweed'), true);
  assert.strictEqual(doc.getElementById('settings-tajweed').getAttribute('aria-checked'), 'true');

  /* both layouts, pages that begin inside a verse among them */
  win.App.go('page');
  for (const layout of ['flow', 'madinah']) {
    win.Store.set('pageLayout', layout);
    for (const n of [1, 2, 3, 50, 187, 255, 282, 302, 440, 562, 604]) {
      win.App.state.page = n;
      win.App.render.page();
      if (layout === 'madinah' && !doc.querySelector('#page-body .mad-line')) {
        await until(() => doc.querySelector('#page-body .mad-line'));
        win.App.render.page();
      }
      const body = doc.getElementById('page-body');
      const done = T.paint(body, win.Mushaf.ayah);
      assert.strictEqual(done.left, 0, layout + ' page ' + n + ' leaves a piece without its place');
      assert.ok(done.marks > 15, layout + ' page ' + n + ' coloured ' + done.marks);
    }
  }
  /* what is coloured on the page is what the rule names */
  win.App.state.page = 1; win.App.render.page();
  const long = Array.from(win.CSS.highlights.get('tajweed-long'), (r) => one(r.startContainer.data.slice(r.startOffset, r.endOffset)));
  assert.deepStrictEqual(long, [one('آ')], 'the one madd of six in al-Fatiha');
  const text = one(doc.querySelector('#page-body .ayah').textContent);
  assert.ok(text.indexOf(one('بِسْمِ ٱللَّهِ')) !== -1, 'and the text is whole, no word of it cut');

  /* its key stands under the page, opens the rules, and turns them off */
  const key = doc.getElementById('page-key');
  assert.strictEqual(key.hidden, false);
  assert.strictEqual(key.querySelectorAll('.tj-name').length, T.names.length);
  click(win, key);
  assert.strictEqual(doc.querySelectorAll('#sheet-body .tj-row').length, T.names.length);
  click(win, doc.querySelector('[data-act="tajweed-off"]'));
  assert.strictEqual(win.Store.get('tajweed'), false);
  assert.strictEqual(win.CSS.highlights.size, 0, 'and the page is as it was');
});

test('a page that does not read as its verse is left without colours', () => {
  const { win, doc } = highlighted();
  const box = doc.createElement('div');
  box.innerHTML = '<span class="ayah" data-ayah="1:2">ٱلْحَمْدُ لِلَّهِ رَبَّ</span>';
  const done = win.Tajweed.paint(box, win.Mushaf.ayah);
  assert.strictEqual(done.left, 1);
  assert.strictEqual(done.marks, 0);
});

test('a phone without the highlights is not offered the colours', () => {
  const { win, doc } = boot({ storage: undefined });
  win.Store.set('tajweed', true);
  win.App.go('settings');
  assert.strictEqual(doc.getElementById('settings-tajweed-row').hidden, true);
  win.App.go('page');
  assert.strictEqual(doc.getElementById('page-key').hidden, true, 'and no key to what is not there');
});

test('a verse opens with the meanings of its words, from the book named under them', async () => {
  const { win, doc } = boot();
  win.App.go('reader');
  win.App.state.surah = 2; win.App.render.reader();
  click(win, doc.querySelector('#reader-body .ayah[data-ayah="2:7"]'));
  await until(() => doc.querySelector('#words-slot .word-line'));
  const lines = Array.from(doc.querySelectorAll('#words-slot .word-line'), (l) => l.textContent);
  assert.deepStrictEqual(lines, ['خَتَمَ اللهُ: طَبَعَ اللهُ.', 'غِشَاوَةٌ: غِطَاءٌ.']);
  const credit = doc.querySelector('#words-slot .source').textContent;
  ['السراج في بيان غريب القرآن', 'QuranEnc.com', '1.0.1'].forEach((w) => assert.ok(credit.indexOf(w) !== -1, 'the terms ask that it is named: ' + w));
});

test('the page keeps the meanings of its words in a fold under it', async () => {
  const { win, doc } = boot();
  win.App.state.page = 604;
  win.App.go('page');
  const fold = doc.getElementById('page-words');
  assert.strictEqual(fold.hidden, false);
  assert.ok(!fold.classList.contains('is-open'), 'closed, as every fold opens');
  click(win, fold.querySelector('.fold-head'));
  await until(() => fold.querySelector('.word-line'));
  assert.strictEqual(fold.querySelector('.fold-head').getAttribute('aria-expanded'), 'true');
  const heads = Array.from(fold.querySelectorAll('.page-words-surah'), (h) => h.textContent);
  assert.deepStrictEqual(heads, ['سورة الإخلاص', 'سورة الفلق', 'سورة الناس'], 'a page of three surahs names each');
  /* and it stays open as the page is turned, on the words of the new page */
  win.App.state.page = 3; win.App.render.page();
  await until(() => /طَبَعَ اللهُ/.test(fold.textContent));
  assert.strictEqual(fold.querySelectorAll('.page-words-surah').length, 0, 'one surah needs no name over it');
});

test('the book of the words is whole, and each line is a word and its meaning', () => {
  const book = require('../docs/data/words.json');
  const mushaf = require('../docs/data/mushaf.json');
  assert.strictEqual(book.a.length, 114);
  let lines = 0;
  book.a.forEach(function (surah, s) {
    assert.strictEqual(surah.length, mushaf.a[s].length, 'surah ' + (s + 1));
    surah.forEach(function (text, a) {
      if (!text) return;
      text.split('\n').forEach(function (line) {
        lines++;
        assert.ok(line.indexOf(':') > 0, (s + 1) + ':' + (a + 1) + ' ' + line);
      });
    });
  });
  assert.strictEqual(lines, 6109);
});
