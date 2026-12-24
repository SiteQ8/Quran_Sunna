/* What the reader writes himself: reminders tied to a prayer or an hour, and
   adhkar of his own on the tasbih. */
const test = require('node:test');
const assert = require('node:assert');
const { boot, click, storage } = require('./page.js');

const now = new Date(2026, 11, 24, 10);   /* a thursday, before the noon prayer */

function choose(win, id, value) {
  const el = win.document.getElementById(id);
  el.value = String(value);
  el.dispatchEvent(new win.Event('change', { bubbles: true }));
}

function write(win, text) {
  const el = win.document.getElementById('own-text');
  el.value = text;
  el.dispatchEvent(new win.Event('input', { bubbles: true }));
}

test('a reminder in his own words rings at the minute tied to its prayer', () => {
  const handed = [];
  const { win, doc } = boot({ now: now, bridge: { setReminders: (j) => handed.push(JSON.parse(j)) } });
  win.App.go('reminders');
  click(win, doc.querySelector('#own-reminds [data-act="own-remind"]'));
  write(win, '  سورة   الملك ');
  choose(win, 'own-when', 'asr');
  choose(win, 'own-step', 10);
  click(win, doc.querySelector('[data-act="own-remind-save"]'));
  const mine = handed[handed.length - 1].filter((r) => r.k === 'own');
  assert.strictEqual(mine.length, 8, 'one for each day the list covers');
  assert.strictEqual(mine[0].t, 'سورة الملك');
  assert.strictEqual(mine[0].b, 'بعد أذان العصر بـ10 دقائق');
  const at = new Date(mine[0].at);
  const asr = win.App.computeTimes(new win.Date()).asr;
  assert.strictEqual(at.getHours() * 60 + at.getMinutes(), asr + 10);
  assert.match(doc.getElementById('own-reminds').textContent, /سورة الملك.*كل يوم.*بعد أذان العصر/);
});

test('one set for an hour comes on its days alone, and its switch silences it', () => {
  const { win, doc } = boot({ now: now });
  win.App.go('reminders');
  click(win, doc.querySelector('#own-reminds [data-act="own-remind"]'));
  assert.strictEqual(doc.getElementById('own-hour-row').hidden, true, 'the clock waits for an hour to be chosen');
  write(win, 'الاتصال بالوالدة');
  choose(win, 'own-when', 'hour');
  assert.strictEqual(doc.getElementById('own-step-row').hidden, true);
  choose(win, 'own-hour', '17:30');
  click(win, doc.querySelector('#own-days [data-ref="5"]'));
  click(win, doc.querySelector('#own-days [data-ref="1"]'));
  click(win, doc.querySelector('[data-act="own-remind-save"]'));
  let mine = win.App.helpers.reminderList().filter((r) => r.k === 'own').map((r) => new Date(r.at));
  assert.deepStrictEqual(Array.from(mine, (d) => d.getDay()), [5, 1], 'the friday and the monday to come');
  assert.ok(mine.every((d) => d.getHours() === 17 && d.getMinutes() === 30));
  click(win, doc.querySelector('#own-reminds [data-act="own-remind-on"]'));
  mine = win.App.helpers.reminderList().filter((r) => r.k === 'own');
  assert.strictEqual(mine.length, 0);
  assert.strictEqual(win.Store.get('ownReminds').length, 1, 'switched off is not deleted');
});

test('a reminder is opened again, changed and deleted, and an empty one is not kept', () => {
  const kept = storage();
  let { win, doc } = boot({ now: now, storage: kept });
  win.App.go('reminders');
  click(win, doc.querySelector('#own-reminds [data-act="own-remind"]'));
  click(win, doc.querySelector('[data-act="own-remind-save"]'));
  assert.strictEqual(win.Store.get('ownReminds').length, 0);
  write(win, 'ورد المساء');
  click(win, doc.querySelector('[data-act="own-remind-save"]'));
  ({ win, doc } = boot({ now: now, storage: kept }));
  assert.strictEqual(win.Store.get('ownReminds')[0].t, 'ورد المساء', 'and it is there at the next opening');
  win.App.go('reminders');
  click(win, doc.querySelector('.own-words'));
  assert.strictEqual(doc.getElementById('own-text').value, 'ورد المساء');
  choose(win, 'own-step', -15);
  click(win, doc.querySelector('[data-act="own-remind-save"]'));
  assert.strictEqual(win.Store.get('ownReminds').length, 1);
  assert.match(doc.getElementById('own-reminds').textContent, /قبل أذان العصر بـ15 دقيقة/);
  click(win, doc.querySelector('.own-words'));
  click(win, doc.querySelector('[data-act="own-remind-drop"]'));
  assert.strictEqual(win.Store.get('ownReminds').length, 0);
});

test('what he writes is shown as words, whatever it holds', () => {
  const { win, doc } = boot({ now: now });
  win.Store.set('ownReminds', [{ id: 'x"><img src=x>', t: '<img src=x onerror=alert(1)>', p: 'asr', m: 0, d: [], s: 'device', on: true }]);
  win.Store.set('ownDhikr', [{ t: '<b>x</b>', n: 3 }]);
  win.App.go('reminders');
  assert.strictEqual(doc.querySelectorAll('#own-reminds img').length, 0);
  win.App.go('tasbih');
  assert.strictEqual(doc.querySelectorAll('#tasbih-phrases b').length, 0);
});

test('a dhikr of his own joins the tasbih with its own number, and is counted like the rest', () => {
  const given = [];
  const { win, doc } = boot({ now: now, bridge: { setWidgetData: (j) => given.push(JSON.parse(j)) } });
  win.App.go('tasbih');
  const before = doc.querySelectorAll('#tasbih-phrases [data-phrase]').length;
  click(win, doc.querySelector('[data-act="own-dhikr"]'));
  doc.getElementById('own-dhikr').value = 'اللهم أعني على ذكرك وشكرك وحسن عبادتك';
  doc.getElementById('own-target').value = '3';
  click(win, doc.querySelector('[data-act="own-dhikr-save"]'));
  assert.strictEqual(doc.querySelectorAll('#tasbih-phrases [data-phrase]').length, before + 1);
  assert.strictEqual(doc.getElementById('tasbih-phrase').textContent, 'اللهم أعني على ذكرك وشكرك وحسن عبادتك');
  assert.match(doc.getElementById('tasbih-target').textContent, /الهدف 3/);
  assert.ok(doc.getElementById('tasbih-phrase').classList.contains('is-long'));
  click(win, doc.getElementById('tasbih-tap'));
  assert.strictEqual(win.App.state.tasbih.count, 1);
  win.App.helpers.handWidgetData();
  const last = given[given.length - 1];
  assert.strictEqual(last.tasbih ? last.tasbih.target : win.App.helpers.widgetData().tasbih.target, 3, 'the widget counts it too');
});

test('deleting one of his adhkar leaves the count on the phrase it was on', () => {
  const { win, doc } = boot({ now: now });
  win.Store.set('ownDhikr', [{ t: 'الأول', n: 3 }, { t: 'الثاني', n: 7 }]);
  win.App.go('tasbih');
  const own = [...doc.querySelectorAll('#tasbih-phrases [data-phrase]')];
  click(win, own[own.length - 1]);
  click(win, doc.getElementById('tasbih-tap'));
  click(win, doc.querySelector('[data-act="own-dhikr"]'));
  click(win, doc.querySelector('[data-act="own-dhikr-drop"][data-ref="0"]'));
  assert.strictEqual(doc.getElementById('tasbih-phrase').textContent, 'الثاني');
  assert.strictEqual(win.App.state.tasbih.count, 1);
  click(win, doc.querySelector('[data-act="own-dhikr-drop"][data-ref="0"]'));
  assert.strictEqual(win.App.state.tasbih.index, 0, 'the one being counted goes, and the first takes its place');
  assert.strictEqual(win.App.state.tasbih.count, 0);
});
