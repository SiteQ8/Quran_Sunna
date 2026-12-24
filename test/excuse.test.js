/* Days of excuse: a woman in her menses or after a birth prays nothing and
   owes none of it, and fasts nothing and owes the days of ramadan. */
const test = require('node:test');
const assert = require('node:assert');
const { boot, click, storage } = require('./page.js');

/* noon and evening of days in Kuwait, where the times are known */
const at = (d, h, m) => new Date(2026, 11, d, h, m || 0);

test('while the excuse runs, each prayer that comes in is marked with it and owed by no one', () => {
  const kept = storage();
  let { win } = boot({ now: at(20, 10), storage: kept });
  win.Store.setPrayer('fajr', 'ontime', at(20, 10));
  win.App.go('prayers');
  click(win, win.document.getElementById('excuse-now'));
  assert.strictEqual(win.Store.prayersOf(at(20, 10)).fajr, 'ontime', 'what was prayed stays');
  assert.strictEqual(win.Store.prayersOf(at(20, 10)).dhuhr, undefined, 'what has not come is not marked');

  /* three days later, opened in the evening */
  ({ win } = boot({ now: at(23, 21), storage: kept }));
  assert.deepStrictEqual(Object.assign({}, win.Store.prayersOf(at(20, 10))),
    { fajr: 'ontime', dhuhr: 'excused', asr: 'excused', maghrib: 'excused', isha: 'excused' });
  assert.strictEqual(Object.values(win.Store.prayersOf(at(22, 10))).filter((s) => s === 'excused').length, 5);
  const owed = win.Store.qadaOwed();
  assert.strictEqual(Object.values(owed).reduce((a, b) => a + b, 0), 0);

  /* ended, and the next prayer is hers again */
  win.App.go('prayers');
  assert.strictEqual(win.document.getElementById('excuse-tally').textContent, 'قائم');
  click(win, win.document.getElementById('excuse-now'));
  assert.strictEqual(win.Store.get('excuse'), null);
  ({ win } = boot({ now: at(24, 13), storage: kept }));
  assert.strictEqual(win.Store.prayersOf(at(24, 13)).fajr, undefined);
});

test('the excuse breaks no run and adds nothing to it', () => {
  const { win } = boot({ now: at(23, 23) });
  const S = win.Store;
  const five = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  [17, 18].forEach((d) => five.forEach((k) => S.setPrayer(k, 'ontime', at(d, 12))));
  [19, 20, 21].forEach((d) => five.forEach((k) => S.setPrayer(k, 'excused', at(d, 12))));
  ['fajr', 'dhuhr'].forEach((k) => S.setPrayer(k, 'excused', at(22, 12)));
  ['asr', 'maghrib', 'isha'].forEach((k) => S.setPrayer(k, 'jamaah', at(22, 12)));
  five.forEach((k) => S.setPrayer(k, 'ontime', at(23, 12)));
  const st = S.prayerStats(30);
  assert.strictEqual(st.streak, 4, 'the two before, the one she took up again, and today');
  assert.strictEqual(st.missed, 0);
  assert.strictEqual(st.excused, 17);
});

test('a mark of excuse is offered only to a reader who has used it', () => {
  const { win, doc } = boot({ now: at(23, 21) });
  win.App.helpers.markPrayerSheet('isha', new win.Date());
  assert.strictEqual(doc.querySelectorAll('#sheet-body [data-act="prayer-mark"]').length, 4);
  assert.strictEqual(doc.getElementById('legend-excused').hidden, true);
  win.Store.set('excuseUsed', true);
  win.App.helpers.markPrayerSheet('isha', new win.Date());
  const marks = [...doc.querySelectorAll('#sheet-body [data-act="prayer-mark"]')].map((b) => b.textContent.trim());
  assert.ok(marks.indexOf('بعذر') !== -1);
  win.App.go('prayers');
  assert.strictEqual(doc.getElementById('legend-excused').hidden, false);
});

test('a running excuse is ended from the prayer sheet as well', () => {
  const { win, doc } = boot({ now: at(23, 21) });
  win.App.go('prayers');
  click(win, doc.getElementById('excuse-now'));
  win.App.helpers.markPrayerSheet('isha', new win.Date());
  click(win, doc.querySelector('#sheet-body [data-act="excuse-end"]'));
  assert.strictEqual(win.Store.get('excuse'), null);
});

test('days gone by are marked together, and what she prayed in them stays', () => {
  const { win, doc } = boot({ now: at(23, 21) });
  const S = win.Store;
  S.setPrayer('fajr', 'missed', at(19, 12));
  S.setPrayer('dhuhr', 'ontime', at(19, 12));
  win.App.go('prayers');
  doc.getElementById('excuse-from').value = '2026-12-19';
  doc.getElementById('excuse-to').value = '2026-12-21';
  click(win, doc.querySelector('[data-act="excuse-days"][data-ref="on"]'));
  assert.strictEqual(S.prayersOf(at(19, 12)).fajr, 'excused', 'a prayer that stood as missed was not hers to miss');
  assert.strictEqual(S.prayersOf(at(19, 12)).dhuhr, 'ontime');
  assert.strictEqual(Object.keys(S.prayersOf(at(21, 12))).length, 5);
  assert.strictEqual(S.prayersOf(at(22, 12)).fajr, undefined);
  click(win, doc.querySelector('[data-act="excuse-days"][data-ref="off"]'));
  assert.deepStrictEqual(Object.assign({}, S.prayersOf(at(19, 12))), { dhuhr: 'ontime' });
  assert.deepStrictEqual(Object.assign({}, S.prayersOf(at(21, 12))), {});
});

test('the days of ramadan it touches go to the fasts owed, each once', () => {
  /* 10 to 13 February 2027 are the third to the sixth of ramadan 1448 */
  const day = (d, h) => new Date(2027, 1, d, h || 12);
  const kept = storage();
  let { win } = boot({ now: day(10, 14), storage: kept });
  assert.strictEqual(win.Hijri.toHijri(day(10), 0).m, 9);
  win.App.go('prayers');
  click(win, win.document.getElementById('excuse-now'));
  assert.strictEqual(+win.Store.day(day(10)).ramadan, 2, 'begun in the day, the day is owed');
  ({ win } = boot({ now: day(12, 21), storage: kept }));
  assert.strictEqual(win.Store.fastOwed(), 3);
  win.App.go('prayers');
  click(win, win.document.getElementById('excuse-now'));
  assert.strictEqual(win.Store.fastOwed(), 3, 'ending it adds nothing');
  ({ win } = boot({ now: day(13, 21), storage: kept }));
  assert.strictEqual(+win.Store.day(day(13)).ramadan, 0, 'ended after the sunset, the next day is hers to fast');
});

test('begun after the sunset, the day already fasted is not owed', () => {
  const day = (d, h) => new Date(2027, 1, d, h || 12);
  const { win } = boot({ now: day(10, 20) });
  win.Store.updateDay((r) => { r.ramadan = 1; }, day(10));
  win.App.go('prayers');
  click(win, win.document.getElementById('excuse-now'));
  assert.strictEqual(+win.Store.day(day(10)).ramadan, 1);
  assert.strictEqual(win.Store.fastOwed(), 0);
});

test('she is not called to what she is excused from, and is again when it ends', () => {
  const { win, doc } = boot({ now: at(23, 21) });
  win.Store.setMany({ duha: true, fastNote: true, iqamaCall: true, preAdhan: 10, morningAdhkar: true });
  const kinds = () => new Set(win.App.helpers.reminderList().map((r) => r.k));
  assert.ok(kinds().has('duha') && kinds().has('iqama') && kinds().has('preAdhan'));
  win.App.go('prayers');
  click(win, doc.getElementById('excuse-now'));
  const now = kinds();
  ['duha', 'iqama', 'preAdhan', 'fastNote', 'suhoor'].forEach((k) => assert.ok(!now.has(k), k));
  assert.ok(now.has('morningAdhkar'), 'the adhkar are hers all the while');
  click(win, doc.getElementById('excuse-now'));
  assert.ok(kinds().has('duha'));
});
