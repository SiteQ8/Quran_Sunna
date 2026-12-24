/* What the iPhone alone has: a card on the lock screen once the app is left, an
   alarm for the fajr that rings over the silence, and the way from Safari into
   the app for a khatma's plan. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { boot, click, until } = require('./page.js');

const ROOT = path.join(__dirname, '..');
const swift = (f) => fs.readFileSync(path.join(ROOT, 'ios', f), 'utf8');
const now = new Date(2026, 11, 24, 18);

function iphone(more) {
  const heard = { alarm: [], asked: 0, card: [] };
  return Object.assign({
    heard: heard,
    platform: () => 'ios',
    canStay: () => true, holdSitting: (j) => heard.card.push(j ? JSON.parse(j) : null),
    canAlarm: () => true, askAlarm: () => { heard.asked++; }, setFajrAlarm: (j) => heard.alarm.push(JSON.parse(j))
  }, more);
}
const last = (list) => list[list.length - 1];

function pick(win, id, value) {
  const list = win.document.getElementById(id);
  list.value = value;
  list.dispatchEvent(new win.Event('change', { bubbles: true }));
  return list;
}

/* a sound that is heard at once and stays at its first second */
function Sound() {
  const clip = { paused: true, ended: false, src: '', currentTime: 0, duration: 10,
    play() { clip.paused = false; return Promise.resolve(); }, pause() { clip.paused = true; }, removeAttribute() {}, load() {} };
  return clip;
}

/* ---------------- the alarm of the fajr ---------------- */

test('the alarm is offered where the phone has alarms, and nowhere else', () => {
  [undefined, { setReminders() {} }, iphone({ canAlarm: () => false })].forEach(function (bridge) {
    const { win, doc } = boot(bridge ? { bridge: bridge } : {});
    win.App.go('reminders');
    assert.strictEqual(doc.getElementById('settings-fajr-alarm').closest('.setting').hidden, true);
  });
  const { win, doc } = boot({ bridge: iphone() });
  win.App.go('reminders');
  assert.strictEqual(doc.getElementById('settings-fajr-alarm').closest('.setting').hidden, false);
  assert.strictEqual(doc.getElementById('settings-fajr-alarm').value, '', 'and none rings until one is chosen');
  win.Store.set('fajrAlarm', '-20');
  win.App.go('home');
  win.App.go('reminders');
  assert.strictEqual(doc.querySelector('.for-settings-fajr-alarm .picker-label').textContent, 'قبل الأذان بثلث ساعة', 'the one chosen is read there on every visit');
});

test('chosen and allowed, it rings at the fajr of each of the days ahead', () => {
  const app = iphone();
  const { win } = boot({ bridge: app, now: now });
  win.App.go('reminders');
  pick(win, 'settings-fajr-alarm', '-20');
  assert.strictEqual(app.heard.asked, 1, 'the phone is asked first');
  assert.deepStrictEqual((last(app.heard.alarm) || { at: [] }).at, [], 'and nothing is set before it answers');
  win.App.helpers.alarmAnswered(true);
  const set = last(app.heard.alarm);
  assert.strictEqual(set.at.length, 19, 'today\'s has gone, and nineteen are left of the twenty days');
  set.at.forEach(function (at, i) {
    const day = new Date(2026, 11, 25 + i);
    const fajr = Math.round(win.App.computeTimes(day).fajr);
    assert.strictEqual(at, new Date(2026, 11, 25 + i, 0, fajr - 20).getTime(), 'day ' + i);
  });
  assert.match(set.t, /بقي على أذان الفجر 20/);
  assert.ok(set.x, 'with the word on its stop');
  const told = app.heard.alarm.length;
  win.App.helpers.handTimesToApp();
  win.App.setPlace({ n: 'مكة المكرمة', lat: 21.4225, lng: 39.8262, tz: 3, z: 'Asia/Riyadh', method: 'Makkah' }, true);
  assert.ok(app.heard.alarm.length > told, 'another place is another fajr');
  assert.notStrictEqual(last(app.heard.alarm).at[0], set.at[0]);
  pick(win, 'settings-fajr-alarm', '');
  assert.deepStrictEqual(last(app.heard.alarm).at, [], 'and turned off, none is left');
});

test('refused by the phone, the list goes back to none', () => {
  const app = iphone();
  const { win, doc } = boot({ bridge: app, now: now });
  win.App.go('reminders');
  pick(win, 'settings-fajr-alarm', '0');
  win.App.helpers.alarmAnswered(false);
  assert.strictEqual(win.Store.get('fajrAlarm'), '');
  assert.strictEqual(doc.getElementById('settings-fajr-alarm').value, '');
  assert.strictEqual(doc.querySelector('.for-settings-fajr-alarm .picker-label').textContent, 'لا منبه',
    'what is read on the button is what will happen');
  assert.match(doc.getElementById('toast').textContent, /المنبهات/);
});

/* ---------------- the card on the lock screen ---------------- */

test('a walk through the verses hands the card its verse, and moves it on', () => {
  const app = iphone();
  const { win } = boot({ bridge: app, Audio: Sound });
  win.App.helpers.reciteFrom(18, 10);
  const first = last(app.heard.card);
  assert.deepStrictEqual([first.kind, first.top, first.side, first.count, first.on, first.rtl],
    ['verse', 'سورة الكهف', 'آية 10', 10, true, true]);
  assert.ok(win.Mushaf.ayah(18, 10).indexOf(first.words) === 0);
  win.App.helpers.mediaKey('next');
  assert.strictEqual(last(app.heard.card).side, 'آية 11');
  win.App.helpers.mediaKey('stop');
  return until(() => last(app.heard.card) === null);
});

test('a long verse stands on the card a part at a time, and no word of it is lost', () => {
  const app = iphone();
  const { win } = boot({ bridge: app, Audio: Sound });
  win.App.helpers.reciteFrom(2, 282);
  const clip = win.App.state.audio;
  const seen = [];
  for (let i = 0; i < 400; i++) {
    clip.currentTime = 10 * i / 400;
    win.Float.tell();
    const words = last(app.heard.card).words;
    if (seen[seen.length - 1] !== words) seen.push(words);
  }
  assert.ok(seen.length > 5, 'got ' + seen.length);
  seen.forEach((w) => assert.ok(w.length <= 95, w.length + ' is more than three lines'));
  assert.strictEqual(seen.join(' '), win.Mushaf.ayah(2, 282).trim().split(/\s+/).join(' '));
});

test('what the phone\'s own player shows is not shown twice', () => {
  const app = iphone();
  const { win } = boot({ bridge: app, Audio: Sound });
  win.Store.set('reciter', 'ar.minshawi');
  win.App.helpers.playWholeSurah(36);
  assert.ok(!last(app.heard.card));
  win.App.helpers.playStation(win.RADIO_STATIONS[0]);
  assert.ok(!last(app.heard.card));
});

test('a tasbih hands the card its count, and takes back what was counted on it', () => {
  const app = iphone();
  const { win } = boot({ bridge: app });
  win.App.go('tasbih');
  for (let i = 0; i < 27; i++) win.App.helpers.countTasbih();
  const card = last(app.heard.card);
  assert.deepStrictEqual([card.kind, card.top, card.count, card.target], ['count', 'سبحان الله', 27, 33]);
  assert.match(card.reached, /بلغت الهدف/, 'the words of the target reached go with it, since the page will be asleep');
  win.App.helpers.tasbihAdd(4);
  assert.strictEqual(win.App.state.tasbih.count, 31);
  assert.strictEqual(win.Store.day().tasbih, 31);
});

test('the setting speaks of the lock screen on an iPhone', () => {
  const { win, doc } = boot({ bridge: iphone() });
  win.App.go('settings');
  const row = doc.getElementById('settings-float').closest('.setting');
  assert.strictEqual(row.hidden, false);
  assert.match(row.textContent, /شاشة القفل/);
  assert.ok(row.textContent.indexOf('النافذة العائمة') === -1);
});

test('the page and the phone name the parts of the card alike', () => {
  const shared = swift('Shared/Sitting.swift');
  const page = fs.readFileSync(path.join(ROOT, 'docs/js/float.js'), 'utf8');
  const read = [...shared.matchAll(/(?:word|number)\("(\w+)"\)|row\["(\w+)"\]/g)].map((m) => m[1] || m[2])
    .concat([...swift('Sunnati/SittingKeeper.swift').matchAll(/row\["(\w+)"\]/g)].map((m) => m[1]));
  assert.ok(read.length >= 12, 'got ' + read.join());
  new Set(read).forEach(function (key) {
    assert.ok(new RegExp('row\\.' + key + ' =|[{ ]' + key + ': ').test(page), 'the page never says ' + key);
  });
});

test('the bridge declares what the page calls, and the app says why it wants an alarm', () => {
  const reader = swift('Sunnati/ReaderController.swift');
  ['holdSitting', 'askAlarm', 'setFajrAlarm'].forEach(function (name) {
    assert.ok(reader.indexOf(name + ": call('" + name + "')") !== -1, name + ' is declared');
    assert.ok(reader.indexOf('case "' + name + '":') !== -1, name + ' is answered');
  });
  const plist = swift('Sunnati/Info.plist');
  assert.match(plist, /<key>NSSupportsLiveActivities<\/key><true\/>/);
  assert.match(plist, /<key>NSAlarmKitUsageDescription<\/key>/);
  fs.readdirSync(path.join(ROOT, 'ios/Sunnati')).filter((d) => /^(?!Base).*\.lproj$/.test(d)).forEach(function (d) {
    assert.match(swift('Sunnati/' + d + '/InfoPlist.strings'), /"NSAlarmKitUsageDescription" = "[^"]+";/, d);
  });
  /* a build for the store carries no door for a script */
  assert.ok(reader.indexOf('"-do"') !== -1);
  assert.strictEqual(reader.replace(/#if DEBUG[\s\S]*?#endif/g, '').indexOf('"-do"'), -1);
});

/* ---------------- a khatma's plan, from Safari ---------------- */

test('Safari shows the way into the app once the store has the version that knows it', async () => {
  const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
  const open = function (store) {
    const page = boot({ now: now, fetch: (url) => (/store\.json/.test(url)
      ? Promise.resolve({ ok: true, json: () => Promise.resolve(store) }) : Promise.reject(new Error('offline'))) });
    Object.defineProperty(page.win.navigator, 'userAgent', { value: ua, configurable: true });
    page.win.location.hash = '#khatma/2027-02-08/30';
    page.win.dispatchEvent(new page.win.PopStateEvent('popstate'));
    return page;
  };
  const wait = () => new Promise((r) => setTimeout(r, 30));
  for (const store of [{ android: '8.90' }, { ios: '8.87.167' }]) {
    const { doc } = open(store);
    await wait();
    assert.strictEqual(doc.querySelector('#sheet-body a[href^="sunnati://"]'), null);
  }
  const { doc } = open({ ios: '8.91.171' });
  await until(() => doc.querySelector('#sheet-body a[href="sunnati://khatma/2027-02-08/30"]'));
  const scene = swift('Sunnati/SceneDelegate.swift');
  assert.match(scene, /url\.host == "khatma", parts\.count == 2/, 'and the app answers it');
});
