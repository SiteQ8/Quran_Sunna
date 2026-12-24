/* A khatma read together: the plan is its first day and its number of days,
   and a link carries both. */
const test = require('node:test');
const assert = require('node:assert');
const { boot, click, until } = require('./page.js');

const now = new Date(2026, 11, 24, 18);

test('the plan leaves as words with a link that opens the same plan', () => {
  const sent = [];
  const { win, doc } = boot({ now: now, bridge: { shareText: (t) => sent.push(t) } });
  win.App.go('khatma');
  const field = doc.getElementById('khatma-start');
  field.value = '2027-02-08';
  field.dispatchEvent(new win.Event('change', { bubbles: true }));
  assert.match(doc.getElementById('khatma-state').textContent, /تبدأ ختمتك/);
  click(win, doc.querySelector('[data-act="khatma-share"]'));
  assert.strictEqual(sent.length, 1);
  assert.match(sent[0], /https:\/\/sunnati\.3li\.info\/#khatma\/2027-02-08\/30$/);
});

test('opening the link offers the plan, and taking it sets the same days', async () => {
  const { win, doc } = boot({ now: now, hash: '#khatma/2027-02-08/30' });
  assert.strictEqual(win.App.state.view, 'khatma');
  assert.ok(doc.getElementById('sheet').classList.contains('is-open'));
  assert.strictEqual(win.Store.get('khatmaStart'), null, 'nothing is changed before it is accepted');
  assert.strictEqual(win.location.hash, '#khatma', 'and a reload does not ask again');
  assert.strictEqual(doc.querySelectorAll('[data-act="plan-join"]').length, 1);
  click(win, doc.querySelector('[data-act="plan-join"]'));
  assert.strictEqual(win.Store.dayKey(new win.Date(win.Store.get('khatmaStart'))), '2027-02-08');
  assert.strictEqual(win.Store.get('khatmaDays'), 30);
  await until(() => !doc.getElementById('sheet').classList.contains('is-open'));
});

test('a reader part way through chooses to begin with them or to keep his count', () => {
  const open = () => {
    const page = boot({ now: now });
    page.win.Store.setReadPages(40);
    page.win.location.hash = '#khatma/2026-12-25/7';
    page.win.dispatchEvent(new page.win.PopStateEvent('popstate'));
    return page;
  };
  let { win, doc } = open();
  assert.strictEqual(doc.querySelectorAll('[data-act="plan-join"]').length, 2);
  click(win, doc.querySelector('[data-act="plan-join"][data-ref="keep"]'));
  assert.strictEqual(win.Store.progress().pagesRead, 40);
  ({ win, doc } = open());
  click(win, doc.querySelector('[data-act="plan-join"][data-ref="new"]'));
  assert.strictEqual(win.Store.progress().pagesRead, 0);
});

test('an address that is not a plan, or one long over, changes nothing', () => {
  ['#khatma/2027-13-40/30', '#khatma/2027-02-08/0', '#khatma/2027-02-08/9999', '#khatma/x/30', '#khatma/2025-01-01/30'].forEach((hash) => {
    const { win, doc } = boot({ now: now, hash: hash });
    assert.strictEqual(win.App.state.view, 'khatma', hash);
    assert.ok(!doc.getElementById('sheet').classList.contains('is-open'), hash);
    assert.strictEqual(win.Store.get('khatmaStart'), null, hash);
  });
});

test('a day of the plan runs from midnight to midnight, on the screen and in the reminder alike', () => {
  const { win, doc } = boot({ now: new Date(2026, 11, 25, 7) });
  /* begun yesterday evening: by the hours that was half a day ago */
  win.Store.setMany({ khatmaStart: new Date(2026, 11, 24, 20).getTime(), khatmaDays: 30, wirdAt: '21:00' });
  win.App.go('khatma');
  assert.match(doc.getElementById('khatma-state').textContent, /ورد اليوم من صفحة 22 إلى 42/);
  const wird = win.App.helpers.reminderList().filter((r) => r.k === 'wird')[0];
  assert.match(wird.b, /من صفحة 22 إلى صفحة 42/);
});
