/* The walk through what is new, on the screens where each thing lives. */
const test = require('node:test');
const assert = require('node:assert');
const { boot, click, until, storage } = require('./page.js');

test('what is new is walked through over the rows it speaks of, and what came with the app the first time the app can do it', async () => {
  const used = () => storage({ 'sunnati.days': JSON.stringify({ '2026-10-01': {} }) });
  const walk = async function (win, doc) {
    const h = win.App.helpers, steps = h.tourState.steps, seen = [];
    for (let i = 0; i < steps.length; i++) {
      await until(() => doc.getElementById('tour-title').textContent === steps[i].title);
      seen.push(steps[i].title);
      if (steps[i].at) {
        assert.strictEqual(win.App.state.view, steps[i].go);
        const row = doc.querySelector(steps[i].at);
        assert.ok(row && !row.hidden && doc.getElementById('v-' + steps[i].go).contains(row), steps[i].at + ' stands on its screen');
      }
      assert.strictEqual(doc.getElementById('tour-next').textContent, i === 0 ? 'اعرضه' : i === steps.length - 1 ? 'تم' : 'التالي');
      click(win, doc.getElementById('tour-next'));
    }
    assert.strictEqual(h.tourState.open, false);
    await until(() => !(win.history.state && win.history.state.tour));
    assert.strictEqual(win.App.state.view, 'home', 'and it ends where it began');
    return seen;
  };
  const open = (bridge) => { const p = boot({ storage: used(), bridge: bridge }); p.win.App.helpers.dismissBootSplash(true); return p; };

  /* a browser with no way to colour the text is not sent to a row it has not */
  const web = open();
  assert.strictEqual(web.win.App.helpers.maybeStartTour(), 'news');
  assert.strictEqual(web.doc.documentElement.getAttribute('data-view'), 'home');
  assert.deepStrictEqual(await walk(web.win, web.doc), ['الجديد في سُنّتي', 'ختمة مع الأهل', 'أيام العذر', 'تذكيراتك']);
  assert.strictEqual(web.win.App.helpers.maybeStartTour(), false, 'there is no app here to speak of');

  /* an android package that keeps a window, at its next opening */
  const droid = open({ platform: () => 'android', canFloat: () => true, floatWith: () => {} });
  assert.strictEqual(droid.win.App.helpers.maybeStartTour(), 'news');
  droid.win.App.helpers.endTour();
  await until(() => !(droid.win.history.state && droid.win.history.state.tour));
  assert.strictEqual(droid.win.App.helpers.maybeStartTour(), 'news');
  assert.deepStrictEqual(await walk(droid.win, droid.doc), ['الجديد في سُنّتي', 'النافذة العائمة']);
  assert.strictEqual(droid.win.App.helpers.maybeStartTour(), false, 'each once');

  /* an iPhone, with the alarm and before it */
  const phone = (alarm) => open({ platform: () => 'ios', canStay: () => true, holdSitting: () => {}, canAlarm: () => alarm, setFajrAlarm: () => {}, askAlarm: () => {} });
  for (const [alarm, titles] of [[true, ['الجديد في سُنّتي', 'على شاشة القفل', 'منبه الفجر']], [false, ['الجديد في سُنّتي', 'على شاشة القفل']]]) {
    const { win, doc } = phone(alarm);
    win.Store.set('newsSeen', win.App.helpers.newsSteps.id);
    assert.strictEqual(win.App.helpers.maybeStartTour(), 'news');
    assert.deepStrictEqual(await walk(win, doc), titles);
  }

  /* and whoever is new to the app is shown none of it as news */
  const fresh = boot({ bridge: { platform: () => 'android', canFloat: () => true, floatWith: () => {} } });
  fresh.win.App.helpers.dismissBootSplash(true);
  assert.strictEqual(fresh.win.App.helpers.maybeStartTour(), 'first');
  fresh.win.App.helpers.endTour();
  await until(() => !(fresh.win.history.state && fresh.win.history.state.tour));
  assert.strictEqual(fresh.win.App.helpers.maybeStartTour(), false);

  /* one sentence to a step, its stop at its end */
  const all = web.win.App.helpers.newsSteps.steps.concat(droid.win.App.helpers.appNews().steps, phone(true).win.App.helpers.appNews().steps, phone(false).win.App.helpers.appNews().steps);
  all.forEach(function (s) {
    assert.ok(/\.$/.test(s.body) && s.body.split('.').length === 2, s.title);
    assert.ok(!/[\u2013\u2014]/.test(s.title + s.body), s.title + ' has no dashes');
    assert.ok(!/[\u064B-\u0652]/.test(s.body), s.title + ' is written plain');
  });
});
