/* The tasbih over other apps: what the page tells the package before the reader
   leaves, what it takes up when he is back, and how it asks for his leave. How
   it is drawn and counts is the package's own (tools/android/bead.mjs tries that
   on a phone). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { boot, click } = require('./page.js');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const java = (f) => read('android/app/src/main/java/com/eworldq8/sunnati/' + f)
  .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
const last = (list) => list[list.length - 1];

function phone(more) {
  const heard = { bead: [], at: [], float: [], out: 0, asked: 0 };
  return Object.assign({
    heard: heard, may: true,
    canFloat: () => true, floatWith: (j) => heard.float.push(j ? JSON.parse(j) : null),
    canBead: () => true, mayBead() { return this.may; },
    beadWith: (j) => heard.bead.push(j ? JSON.parse(j) : null),
    beadAt: (i, n) => heard.at.push([i, n]),
    beadOut: () => { heard.out++; }, askBead: () => { heard.asked++; }
  }, more);
}
function counting(win, times) {
  win.App.go('tasbih');
  win.App.state.tasbih = { index: 0, count: 0 };
  for (let i = 0; i < times; i++) win.App.helpers.countTasbih();
}
const shown = (win) => win.document.getElementById('sheet').classList.contains('is-open');

test('a tasbih in hand is told to the package once, and after it only where the count stands', () => {
  const app = phone(), { win } = boot({ bridge: app });
  win.Store.set('bead', true);
  counting(win, 5);
  assert.strictEqual(app.heard.bead.filter(Boolean).length, 1);
  assert.deepStrictEqual(app.heard.at, [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5]]);
  const said = app.heard.bead.filter(Boolean)[0];
  assert.strictEqual(said.dir, 'rtl');
  assert.deepStrictEqual(said.phrases[0], { t: 'سبحان الله', n: 33 });
  assert.strictEqual(said.phrases.length, win.App.helpers.phraseList().length);
  assert.deepStrictEqual(Object.keys(said.words).sort(), ['close', 'next', 'open', 'reached']);
  assert.strictEqual(said.digits.length, 10);
  assert.strictEqual(last(app.heard.float), null, 'and the small window is not asked for it');
  win.App.go('home');
  assert.strictEqual(last(app.heard.bead), null, 'on another screen there is no tasbih in hand');
});

test('at its target the tasbih is done, and leaving then is only leaving', () => {
  const app = phone(), { win } = boot({ bridge: app });
  win.Store.set('bead', true);
  counting(win, 33);
  assert.strictEqual(last(app.heard.bead), null);
  win.App.helpers.countTasbih();
  assert.ok(last(app.heard.bead), 'and one more takes it up again');
});

test('without his leave, or with its switch off, the tasbih has the small window it had', () => {
  [[false, true], [true, false]].forEach(function (one) {
    const app = phone({ may: one[0] }), { win } = boot({ bridge: app });
    win.Store.set('bead', one[1]);
    counting(win, 3);
    assert.strictEqual(app.heard.bead.filter(Boolean).length, 0);
    assert.strictEqual(last(app.heard.float).acts[0].k, 'add');
  });
  const app = phone(), { win } = boot({ bridge: app });
  win.Store.setMany({ bead: true, float: false });
  counting(win, 3);
  assert.ok(last(app.heard.bead), 'and with the small window off the bead still comes');
});

test('a package that does not have it is asked for nothing, and shows no row and no switch', () => {
  [undefined, { canFloat: () => true, floatWith() {} }, phone({ canBead: () => false })].forEach(function (bridge) {
    const { win, doc } = boot(bridge ? { bridge: bridge } : {});
    counting(win, 3);
    win.App.helpers.renderSettings();
    assert.strictEqual(win.Bead.can(), false);
    assert.strictEqual(doc.getElementById('tasbih-bead').hidden, true);
    assert.strictEqual(doc.getElementById('settings-bead-row').hidden, true);
    assert.strictEqual(win.Bead.news(), null);
    if (bridge && bridge.heard) assert.strictEqual(bridge.heard.bead.length, 0);
  });
});

test('what was counted outside joins the day it was counted on, and the page goes on from it', () => {
  const app = phone(), { win, doc } = boot({ bridge: app });
  win.Store.set('bead', true);
  counting(win, 4);
  const now = Date.now(), yesterday = now - 86400000;
  assert.strictEqual(win.App.helpers.fromBead({ i: 2, c: 9, on: true, lots: [{ at: yesterday, n: 21 }, { at: now, n: 9 }] }), true);
  assert.strictEqual(win.Store.day().tasbih, 13);
  assert.strictEqual(win.Store.day(new Date(yesterday)).tasbih, 21);
  assert.deepStrictEqual([win.App.state.tasbih.index, win.App.state.tasbih.count], [2, 9]);
  assert.strictEqual(doc.getElementById('tasbih-value').textContent, '9');
  assert.deepStrictEqual([win.Store.get('tasbihNow').i, win.Store.get('tasbihNow').c], [2, 9], 'and it is kept as any count is');
  assert.strictEqual(app.heard.at.filter((a) => a[1] === 9).length, 0, 'the package is not told what it said itself');
  win.App.helpers.countTasbih();
  assert.deepStrictEqual(last(app.heard.at), [2, 10]);
});

test('a dhikr that is no more, or a lot of nothing, breaks nothing', () => {
  const { win } = boot({ bridge: phone() });
  counting(win, 4);
  assert.strictEqual(win.App.helpers.fromBead({ i: 99, c: 5, lots: [{ at: 0, n: 0 }, { n: -3 }] }), true);
  assert.deepStrictEqual([win.App.state.tasbih.index, win.App.state.tasbih.count], [0, 4]);
  assert.strictEqual(win.Store.day().tasbih, 4);
});

test('he is told what it is for before the phone\'s own page, and how it is used after', async () => {
  const app = phone({ may: false }), { win, doc } = boot({ bridge: app });
  counting(win, 2);
  click(win, doc.getElementById('tasbih-bead'));
  assert.ok(shown(win) && doc.querySelector('[data-act="bead-ask"]'));
  assert.strictEqual(app.heard.asked, 0, 'not sent there before he asks');
  click(win, doc.querySelector('[data-act="bead-ask"]'));
  assert.strictEqual(app.heard.asked, 1);
  /* back with nothing given: the sheet stands as it was */
  win.App.helpers.beadBack();
  assert.ok(doc.querySelector('[data-act="bead-ask"]'));
  assert.strictEqual(win.Store.get('bead'), false);
  /* and given: an android 8 may say so only a moment later */
  app.may = true;
  await new Promise((r) => setTimeout(r, 560));
  assert.ok(doc.querySelector('[data-act="bead-start"]'), 'how it is used, and a way to begin');
  assert.strictEqual(win.Store.get('bead'), true);
  assert.strictEqual(app.heard.out, 0, 'it does not come out before he says');
  click(win, doc.querySelector('[data-act="bead-start"]'));
  assert.strictEqual(app.heard.out, 1);
  assert.strictEqual(shown(win), false);
  assert.deepStrictEqual(last(app.heard.at), [0, 2], 'told where the count stands before it comes out');
  /* known by now, the row brings it out at once */
  click(win, doc.getElementById('tasbih-bead'));
  assert.strictEqual(app.heard.out, 2);
});

test('its switch turns it off and on, and leads to the leave when there is none', () => {
  const app = phone(), { win, doc } = boot({ bridge: app });
  win.Store.setMany({ bead: true, beadSeen: true });
  win.App.go('settings');
  const sw = doc.getElementById('settings-bead');
  assert.strictEqual(sw.getAttribute('aria-checked'), 'true');
  click(win, sw);
  assert.strictEqual(win.Store.get('bead'), false);
  assert.strictEqual(sw.getAttribute('aria-checked'), 'false');
  click(win, sw);
  assert.strictEqual(win.Store.get('bead'), true);
  /* taken back in the phone's settings */
  app.may = false;
  win.App.helpers.beadBack();
  assert.strictEqual(sw.getAttribute('aria-checked'), 'false');
  click(win, sw);
  assert.ok(shown(win) && doc.querySelector('[data-act="bead-ask"]'));
});

test('a phone with no such page says so', () => {
  const app = phone({ may: false }), { win, doc } = boot({ bridge: app });
  win.App.helpers.beadBack(true);
  assert.ok(/لا يتيح/.test(doc.getElementById('toast').textContent));
});

test('the package shows it with his leave alone, and with no service and no notice', () => {
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  assert.ok(manifest.indexOf('android.permission.SYSTEM_ALERT_WINDOW') !== -1);
  const bead = java('Bead.java'), main = java('MainActivity.java'), bridge = java('Bridge.java');
  assert.ok(/static void show\(Context c\) \{\s*if \(out != null \|\| !holds\(\) \|\| !able\(c\) \|\| !allowed\(c\)\) return;/.test(bead));
  assert.ok(bead.indexOf('TYPE_APPLICATION_OVERLAY') !== -1 && !/startForeground|NotificationManager/.test(bead));
  ['canBead', 'mayBead', 'askBead', 'beadWith', 'beadAt', 'beadOut'].forEach(function (m) {
    assert.ok(new RegExp('@JavascriptInterface\\s+public [a-z]+ ' + m + '\\(').test(bridge), 'the bridge offers ' + m);
  });
  /* gone as soon as the app is in sight, and what it counted handed over */
  assert.ok(/void onStart\(\) \{[\s\S]*?Bead\.hide\(\);\s*handBead\(\);/.test(main));
  assert.ok(/if \("true"\.equals\(done\)\) Bead\.taken\(/.test(main), 'kept until the page has it');
  const out = /void leaveBead\(\) \{([\s\S]*?)\n    \}/.exec(main)[1];
  assert.ok(/sentOut > 0/.test(out), 'not when the app itself opened something');
  assert.ok(/isInteractive\(\)/.test(out), 'nor when the screen goes dark');
  assert.ok(/MODE_NORMAL/.test(out), 'nor over a call');
});

test('no press is lost to a phone that is late: the finger\'s own clock says what it was', () => {
  /* the app is being put away just as the reader begins to press. A finger that
     had long gone was then taken for one that rests on the bead: its card came
     up, the press was not counted, and the next one only put the card away */
  const view = java('BeadView.java'), up = view.slice(view.indexOf('case MotionEvent.ACTION_UP:'), view.indexOf('case MotionEvent.ACTION_CANCEL:'));
  assert.ok(/else if \(e\.getEventTime\(\) - e\.getDownTime\(\) < HOLD_MS\) \{ hands\.notHeld\(\); performClick\(\); \}/.test(up));
  const bead = java('Bead.java'), not = bead.slice(bead.indexOf('public void notHeld()'));
  assert.ok(/^public void notHeld\(\) \{\s*shutCard\(\);\s*cardShut = 0;\s*\}/.test(not), 'and the next press is free too');
  /* held and then drawn, it is carried: it used to stand still under its card */
  const move = view.slice(view.indexOf('case MotionEvent.ACTION_MOVE:'), view.indexOf('case MotionEvent.ACTION_UP:'));
  assert.ok(/if \(holding\) hands\.notHeld\(\);\s*holding = false;\s*dragging = true;/.test(move));
});

test('one context serves every bead, however often the reader comes and goes', () => {
  /* android 11 refuses an app its sixth context for such windows while five of
     them hold none, and each bead that is put away leaves its own empty */
  const bead = java('Bead.java');
  assert.strictEqual(bead.split('createWindowContext(').length - 1, 1);
  assert.ok(/if \(screen == null\) \{[^}]*createWindowContext\(/.test(bead), 'made once');
});

test('what is under it is neither read nor kept, and nothing of it is sent', () => {
  const bead = java('Bead.java') + java('BeadView.java') + java('BeadCard.java');
  assert.ok(!/AccessibilityService|MediaProjection|HttpURLConnection|java\.net/.test(bead));
});
