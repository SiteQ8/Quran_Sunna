/* What sounds, outside the app: the phone's own player, a headset's and a car's
   buttons, and the small window that keeps a recitation or a tasbih in sight. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { boot, click, until, DOCS } = require('./page.js');

const ROOT = path.join(__dirname, '..');
const java = (f) => fs.readFileSync(path.join(ROOT, 'android/app/src/main/java/com/eworldq8/sunnati', f), 'utf8');
/* the comments name what they warn against, so they are read out first */
const code = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

/* A sound that plays, pauses and says so a moment later, as a real one does.
   The last one made may be the next verse, fetched ahead and not yet heard, so
   the one sounding is asked of the page. */
function sounds() {
  const made = [];
  const Audio = function () {
    const say = (what) => setImmediate(() => { if (clip['on' + what]) clip['on' + what](); });
    const clip = {
      paused: true, ended: false, src: '', currentTime: 0, duration: NaN,
      play() { clip.paused = false; say('play'); return Promise.resolve(); },
      pause() { if (!clip.paused) { clip.paused = true; say('pause'); } },
      removeAttribute() { clip.src = ''; }, load() {},
      learn(seconds) { clip.duration = seconds; if (clip.ondurationchange) clip.ondurationchange(); },
      end() { clip.paused = true; clip.ended = true; if (clip.onpause) clip.onpause(); if (clip.onended) clip.onended(); }
    };
    made.push(clip);
    return clip;
  };
  return { Audio, last: () => made[made.length - 1], playing: () => made.filter((c) => !c.paused).length };
}
const beat = () => new Promise((r) => setTimeout(r, 15));

/* the android package, which keeps all it is told */
function phone(more) {
  const heard = { player: [], shade: [], sounding: [], float: [] };
  return Object.assign({
    heard: heard,
    showPlayer: (j) => heard.player.push(JSON.parse(j)),
    showSounding: (t) => heard.shade.push(t),
    setSounding: (on) => heard.sounding.push(on),
    canFloat: () => true,
    floatWith: (j) => heard.float.push(j ? JSON.parse(j) : null)
  }, more);
}
const last = (list) => list[list.length - 1];

test('a walk tells the phone of each verse, and the notice keeps the name of the surah', async () => {
  const s = sounds(), app = phone();
  const { win } = boot({ Audio: s.Audio, bridge: app });
  win.App.helpers.reciteFrom(112, 1);
  await beat();
  assert.strictEqual(app.heard.player.length, 1, 'said once, not again for each event of the clip');
  assert.deepStrictEqual(
    [app.heard.player[0].head, app.heard.player[0].title, app.heard.player[0].on, app.heard.player[0].step, app.heard.player[0].of],
    ['سورة الإخلاص', 'سورة الإخلاص، آية 1', true, true, 0]);
  win.App.state.audio.end();
  await beat();
  assert.strictEqual(app.heard.player.length, 2, 'the pause at the end of a verse is not told as a pause');
  assert.strictEqual(last(app.heard.player).title, 'سورة الإخلاص، آية 2');
  assert.strictEqual(last(app.heard.player).head, 'سورة الإخلاص');
  assert.strictEqual(app.heard.shade.length, 0, 'the older notice is left alone where the package has a player');
  assert.deepStrictEqual(app.heard.sounding.filter((on) => !on), [], 'and listening never ended between two verses');
});

test('a headset, a car and the lock screen pause, go on, and step through the verses', async () => {
  const s = sounds(), app = phone();
  const { win } = boot({ Audio: s.Audio, bridge: app });
  const press = win.App.helpers.mediaKey;
  win.App.helpers.reciteFrom(18, 10);
  await beat();
  press('next'); await beat();
  assert.strictEqual(win.App.state.recite.a, 11);
  press('prev'); press('prev'); await beat();
  assert.strictEqual(win.App.state.recite.a, 9);
  assert.strictEqual(s.playing(), 1, 'one voice at a time');
  press('play'); await beat();
  assert.strictEqual(win.App.state.audio.paused, false, 'play while it plays changes nothing');
  press('pause'); await beat();
  assert.strictEqual(win.App.state.audio.paused, true);
  assert.strictEqual(last(app.heard.player).on, false, 'and the phone shows it paused');
  press('pause'); await beat();
  assert.strictEqual(win.App.state.audio.paused, true, 'pause while it is paused changes nothing');
  press('toggle'); await beat();
  assert.strictEqual(win.App.state.audio.paused, false, 'the one button of a headset does both');
  press('stop'); await beat();
  assert.strictEqual(s.playing(), 0);
  assert.strictEqual(win.App.state.recite, null);
  assert.strictEqual(last(app.heard.sounding), false, 'the notice goes with it');
});

test('a call that pauses the recitation from outside shows as a pause', async () => {
  const s = sounds(), app = phone();
  const { win } = boot({ Audio: s.Audio, bridge: app });
  win.App.helpers.reciteFrom(112, 1);
  await beat();
  win.App.state.audio.pause();
  await beat();
  assert.strictEqual(last(app.heard.player).on, false);
});

test('a surah in one recording shows its length, moves where it is asked to, and steps to the next', async () => {
  const s = sounds(), app = phone();
  const { win } = boot({ Audio: s.Audio, bridge: app });
  win.Store.set('reciter', 'ar.minshawi');
  win.App.helpers.playWholeSurah(36);
  s.last().learn(1200);
  await beat();
  assert.deepStrictEqual([last(app.heard.player).of, last(app.heard.player).at, last(app.heard.player).step], [1200000, 0, true]);
  win.App.helpers.mediaSeek(600000);
  assert.strictEqual(s.last().currentTime, 600);
  assert.strictEqual(last(app.heard.player).at, 600000, 'the phone is told where it went');
  const before = s.last();
  win.App.helpers.mediaKey('prev');
  assert.strictEqual(s.last(), before, 'back goes to the start of the surah first');
  assert.strictEqual(before.currentTime, 0);
  win.App.helpers.mediaKey('prev'); await beat();
  assert.strictEqual(win.App.state.surahAudio, 35, 'and from its start to the one before it');
  win.App.helpers.mediaKey('next'); await beat();
  assert.strictEqual(win.App.state.surahAudio, 36);
  assert.deepStrictEqual(app.heard.sounding.filter((on) => !on), [],
    'with the app away a notice taken down could not be raised again, so it is never taken down between two surahs');
  assert.strictEqual(s.playing(), 1);
});

test('the radio steps from station to station and comes round', async () => {
  const s = sounds(), app = phone();
  const { win } = boot({ Audio: s.Audio, bridge: app });
  const list = win.RADIO_STATIONS;
  assert.strictEqual(new Set(list.map((x) => x.name)).size, list.length, 'a station is known by its name');
  win.App.helpers.playStation(list[0]);
  await beat();
  assert.deepStrictEqual([last(app.heard.player).title, last(app.heard.player).step, last(app.heard.player).of], [list[0].name, true, 0]);
  win.App.helpers.mediaKey('prev'); await beat();
  assert.strictEqual(last(app.heard.player).title, list[list.length - 1].name);
  win.App.helpers.mediaKey('next'); await beat();
  assert.strictEqual(last(app.heard.player).title, list[0].name);
});

test('a verse heard on its own ends the walk that was going', async () => {
  const s = sounds();
  const { win, doc } = boot({ Audio: s.Audio });
  win.App.helpers.reciteFrom(18, 10);
  win.App.helpers.playVerse(2, 255);
  await beat();
  assert.strictEqual(win.App.state.recite, null);
  assert.ok(!doc.getElementById('player').classList.contains('can-step'), 'and it has nothing to step to');
  assert.strictEqual(s.playing(), 1);
});

test('the iPhone and the browser are told through the media session', async () => {
  const s = sounds(), does = {}, ms = { metadata: null, playbackState: 'none', setActionHandler: (what, f) => { does[what] = f; }, setPositionState: (p) => { ms.place = p; } };
  const { win } = boot({ Audio: s.Audio });
  Object.defineProperty(win.navigator, 'mediaSession', { value: ms, configurable: true });
  win.MediaMetadata = function (m) { Object.assign(this, m); };
  win.App.helpers.reciteFrom(18, 10);
  await beat();
  assert.strictEqual(ms.metadata.title, 'سورة الكهف، آية 10');
  assert.strictEqual(ms.playbackState, 'playing');
  does.nexttrack();
  await beat();
  assert.strictEqual(ms.metadata.title, 'سورة الكهف، آية 11');
  assert.strictEqual(does.seekto, null, 'a walk has no place to move to');
  does.pause();
  await beat();
  assert.strictEqual(ms.playbackState, 'paused');
  win.Store.set('reciter', 'ar.minshawi');
  win.App.helpers.playWholeSurah(18);
  s.last().learn(900);
  assert.strictEqual(ms.place.duration, 900);
  does.seekto({ seekTime: 60 });
  assert.strictEqual(s.last().currentTime, 60);
  does.stop();
  await beat();
  assert.strictEqual(ms.playbackState, 'none');
  assert.strictEqual(ms.metadata, null);
  assert.strictEqual(does.nexttrack, null, 'and nothing is left to press');
});

test('a dhikr of the book is on the phone\'s player, and pauses there', async () => {
  const s = sounds(), app = phone();
  const { win } = boot({ Audio: s.Audio, bridge: app });
  win.App.actions['hear-salawat']();
  await beat();
  assert.strictEqual(last(app.heard.player).on, true);
  assert.ok(last(app.heard.player).title);
  assert.strictEqual(last(app.heard.player).step, false);
  win.App.helpers.mediaKey('pause'); await beat();
  assert.strictEqual(last(app.heard.player).on, false);
  win.App.helpers.mediaKey('play'); await beat();
  assert.strictEqual(s.last().paused, false);
  win.App.helpers.mediaKey('stop'); await beat();
  assert.strictEqual(last(app.heard.sounding), false);
});

/* ---------------- the small window ---------------- */

test('the window is ready while a recitation sounds, and only then', async () => {
  const s = sounds(), app = phone();
  const { win } = boot({ Audio: s.Audio, bridge: app });
  assert.ok(!last(app.heard.float), 'leaving a silent app is only leaving it');
  win.App.helpers.reciteFrom(18, 10);
  await beat();
  assert.deepStrictEqual(last(app.heard.float).acts.map((a) => a.k + ':' + a.i), ['prev:prev', 'toggle:pause', 'next:next']);
  const told = app.heard.float.length;
  win.App.helpers.mediaKey('next'); await beat();
  assert.strictEqual(app.heard.float.length, told, 'another verse asks for the same window');
  win.App.helpers.mediaKey('pause'); await beat();
  assert.strictEqual(last(app.heard.float), null, 'paused before leaving, it is done with');
  win.App.helpers.mediaKey('play'); await beat();
  assert.ok(last(app.heard.float));
  win.App.helpers.mediaKey('stop'); await beat();
  assert.strictEqual(last(app.heard.float), null);
});

test('the window shows the verse being read, and keeps its buttons while it is paused', async () => {
  const s = sounds(), app = phone();
  const { win, doc } = boot({ Audio: s.Audio, bridge: app });
  win.App.helpers.reciteFrom(18, 10);
  await beat();
  win.App.helpers.floating(true);
  const box = doc.getElementById('float');
  assert.strictEqual(box.querySelector('.float-verse').textContent, win.Mushaf.ayah(18, 10));
  assert.strictEqual(box.querySelector('.float-name').textContent, 'سورة الكهف');
  assert.strictEqual(box.querySelector('.float-side').textContent, 'آية 10');
  win.App.helpers.mediaKey('next'); await beat();
  assert.strictEqual(box.querySelector('.float-verse').textContent, win.Mushaf.ayah(18, 11));
  win.App.helpers.mediaKey('toggle'); await beat();
  assert.ok(box.classList.contains('is-paused'));
  assert.strictEqual(last(app.heard.float).acts[1].i, 'play', 'the button now goes on');
  win.App.helpers.mediaKey('toggle'); await beat();
  assert.ok(!box.classList.contains('is-paused'));
  win.App.helpers.floating(false);
  assert.strictEqual(doc.getElementById('float'), null, 'and nothing of it stays over the page');
});

test('a tasbih stays in the window until its target, and the button counts there', () => {
  const app = phone();
  const { win, doc } = boot({ bridge: app });
  win.App.go('tasbih');
  assert.ok(!last(app.heard.float), 'a tasbih not begun is not kept');
  for (let i = 0; i < 31; i++) win.App.helpers.countTasbih();
  assert.deepStrictEqual(last(app.heard.float).acts.map((a) => [a.k, a.over]), [['add', true]]);
  win.App.helpers.floating(true);
  const num = () => doc.querySelector('#float .float-num').textContent;
  assert.strictEqual(num(), '31');
  win.App.helpers.mediaKey('add');
  win.App.helpers.mediaKey('add');
  assert.strictEqual(num(), '33');
  assert.match(doc.querySelector('#float .float-sub').textContent, /بلغت الهدف/);
  assert.strictEqual(win.Store.day().tasbih, 33, 'and the day counts them');
  win.App.helpers.mediaKey('add');
  assert.strictEqual(num(), '34', 'the window goes on for a reader who does');
  assert.strictEqual(doc.getElementById('tasbih-value').textContent, '31', 'the page under it is not seen, and waits');
  win.App.helpers.floating(false);
  assert.strictEqual(doc.getElementById('tasbih-value').textContent, '34', 'and has the count when it closes');
});

/* The system lays its own button in the middle of the window, and the count used
   to stand under it: what was pressed hid what it changed. */
test('the count stands beside the button and not under it, and moves at each press', async () => {
  const felt = [];
  const { win, doc } = boot({ bridge: phone() });
  doc.head.appendChild(doc.createElement('style')).textContent = fs.readFileSync(path.join(DOCS, 'css/style.css'), 'utf8');
  Object.defineProperty(win.navigator, 'vibrate', { configurable: true, value: (ms) => felt.push(ms) });
  win.App.go('tasbih');
  for (let i = 0; i < 5; i++) win.App.helpers.countTasbih();
  win.App.helpers.floating(true);
  const box = doc.getElementById('float');
  const cells = Array.from(box.querySelector('.float-main').children).map((el) => el.className.split(' ')[0]);
  assert.deepStrictEqual(cells, ['float-tally', 'float-mid', 'float-name'], 'the ring alone is in the middle');
  assert.strictEqual(box.querySelector('.float-mid').textContent.trim(), '', 'and holds no words');
  const gone = () => 276.5 - parseFloat(box.querySelector('.float-arc').style.strokeDashoffset);
  assert.ok(Math.abs(gone() - 276.5 * 5 / 33) < 0.2);
  assert.ok(!box.querySelector('.float-wave') && !box.querySelector('.is-new'), 'it opens at rest');
  felt.length = 0;
  win.App.helpers.mediaKey('add');
  assert.ok(box.querySelector('.float-num .is-new'), 'the new count comes up');
  assert.ok(Math.abs(gone() - 276.5 * 6 / 33) < 0.2, 'the ring goes on by one');
  const first = box.querySelector('.float-wave');
  assert.ok(first, 'and something goes out from the button');
  assert.ok(felt[0] >= 20, 'and it is felt, by a finger that is not on the bead');
  win.App.helpers.mediaKey('add');
  assert.strictEqual(box.querySelectorAll('.float-wave').length, 1);
  assert.notStrictEqual(box.querySelector('.float-wave'), first, 'made anew, or it would not move again');
  const still = box.querySelector('.float-num i');
  await new Promise((r) => setTimeout(r, 1100));
  assert.strictEqual(box.querySelector('.float-num i'), still, 'and the clock of the window sets nothing moving');
  for (let i = win.App.state.tasbih.count; i < 33; i++) win.App.helpers.mediaKey('add');
  assert.ok(box.classList.contains('is-full'));
  win.App.helpers.mediaKey('add');
  assert.ok(!box.classList.contains('is-full') && Math.abs(gone() - 276.5 / 33) < 0.2, 'a second round begins the ring again');
  win.App.helpers.floating(false);
});

test('nothing but the window is painted while it is open, and the page is there again after it', () => {
  const { win, doc } = boot({ bridge: phone() });
  doc.head.appendChild(doc.createElement('style')).textContent = fs.readFileSync(path.join(DOCS, 'css/style.css'), 'utf8');
  const said = (el) => win.getComputedStyle(el).visibility;
  win.App.go('tasbih');
  win.App.helpers.countTasbih();
  const under = Array.from(doc.body.children).filter((el) => !/^(SCRIPT|STYLE|TEMPLATE|DIALOG)$/.test(el.tagName));
  assert.ok(under.length > 2);
  win.App.helpers.floating(true);
  under.forEach((el) => assert.strictEqual(said(el), 'hidden', el.tagName + '.' + el.className));
  assert.notStrictEqual(said(doc.getElementById('float')), 'hidden');
  assert.strictEqual(win.getComputedStyle(doc.querySelector('dialog')).display, 'none', 'a dialog left open does not stand over it');
  win.App.helpers.floating(false);
  assert.ok(!doc.documentElement.classList.contains('is-floating'));
  under.forEach((el) => assert.notStrictEqual(said(el), 'hidden', el.tagName + '.' + el.className));
});

test('a finished tasbih, an old one and a window turned off ask for nothing', () => {
  const app = phone(), now = new Date(2026, 11, 24, 18);
  const { win, doc } = boot({ bridge: app, now: now });
  win.App.go('tasbih');
  for (let i = 0; i < 33; i++) win.App.helpers.countTasbih();
  assert.strictEqual(last(app.heard.float), null, 'the target reached is the end of it');
  win.App.helpers.countTasbih();
  assert.ok(last(app.heard.float));
  win.App.go('home');
  assert.strictEqual(last(app.heard.float), null, 'nor does it follow the reader to another screen');
  win.App.go('tasbih');
  assert.ok(last(app.heard.float));
  win.__setNow(new Date(2026, 11, 24, 18, 6));
  win.App.go('tasbih');
  assert.strictEqual(last(app.heard.float), null, 'left alone for five minutes it is over');
  win.App.go('settings');
  const sw = doc.getElementById('settings-float');
  assert.strictEqual(sw.closest('.setting').hidden, false);
  assert.strictEqual(sw.getAttribute('aria-checked'), 'true');
  click(win, sw);
  assert.strictEqual(win.Store.get('float'), false);
  win.App.go('tasbih');
  win.App.helpers.countTasbih();
  assert.strictEqual(last(app.heard.float), null);
});

test('a browser, an iPhone and an older package are offered no such window', () => {
  [undefined, { setSounding() {}, showSounding() {} }, phone({ canFloat: () => false })].forEach(function (bridge) {
    const { win, doc } = boot(bridge ? { bridge: bridge } : {});
    win.App.go('settings');
    assert.strictEqual(doc.getElementById('settings-float').closest('.setting').hidden, true);
  });
});

test('the window tells how its buttons are reached the first three times', () => {
  const { win, doc } = boot({ bridge: phone() });
  win.App.go('tasbih');
  win.App.helpers.countTasbih();
  const hinted = [];
  for (let i = 0; i < 4; i++) {
    win.App.helpers.floating(true);
    hinted.push(doc.getElementById('float').classList.contains('has-hint'));
    win.App.helpers.floating(false);
  }
  assert.deepStrictEqual(hinted, [true, true, true, false]);
});

/* ---------------- the package ---------------- */

test('the package keeps a media session, and its buttons leave the app where it is', () => {
  const service = code(java('AudioService.java'));
  assert.ok(service.indexOf('new MediaSession(this') !== -1 && service.indexOf('Notification.MediaStyle()') !== -1);
  assert.ok(service.indexOf('ACTION_SKIP_TO_NEXT') !== -1 && service.indexOf('ACTION_SKIP_TO_PREVIOUS') !== -1);
  assert.ok(service.indexOf('session.release()') !== -1, 'and lets go of it');
  const buttons = code(java('PlayerButtons.java'));
  assert.ok(buttons.indexOf('PendingIntent.getBroadcast(') !== -1 && buttons.indexOf('PendingIntent.FLAG_IMMUTABLE') !== -1);
  assert.ok(buttons.indexOf('getActivity') === -1, 'a pause no longer opens the app');
  assert.ok(buttons.indexOf('FLAG_RECEIVER_FOREGROUND') !== -1, 'and a press does not wait behind the background');
  const manifest = fs.readFileSync(path.join(ROOT, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.match(manifest, /<receiver android:name="\.PlayerButtons" android:exported="false"\/>/);
});

test('the activity opens the window, and the page keeps its size under it', () => {
  const manifest = fs.readFileSync(path.join(ROOT, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.match(manifest, /android:name="\.MainActivity"[\s\S]*?android:supportsPictureInPicture="true"/);
  ['screenSize', 'smallestScreenSize', 'screenLayout', 'orientation'].forEach(function (c) {
    assert.ok(/android:configChanges="([^"]+)"/.exec(manifest)[1].split('|').indexOf(c) !== -1, c + ' would rebuild the page');
  });
  const main = code(java('MainActivity.java'));
  assert.ok(main.indexOf('setAutoEnterEnabled(held != null)') !== -1);
  assert.ok(/onUserLeaveHint\(\) \{[\s\S]*?SDK_INT < 31[\s\S]*?openWindow\(\)/.test(main), 'and android 8 to 11 open it themselves');
  assert.ok(main.indexOf('new FrameLayout.LayoutParams(\n            small ? pageWidth') !== -1);
  assert.ok(main.indexOf('App.helpers.floating(') !== -1 && main.indexOf('App.helpers.mediaKey') !== -1);
  assert.ok(main.indexOf('setOffscreenPreRaster(small)') !== -1, 'and is given enough to draw all of it with');
  assert.ok(/name, name, pressHere\(/.test(main), 'its buttons come to the app itself');
  assert.ok(/SDK_INT >= 33\) registerReceiver\(presses, [^;]*RECEIVER_NOT_EXPORTED\)/.test(main) && /SDK_INT >= 33\) unregisterReceiver\(presses\)/.test(main), 'heard from this app alone, and let go of with the page');
  const bridge = java('Bridge.java');
  ['showPlayer', 'showSounding', 'canFloat', 'floatWith'].forEach(function (m) {
    assert.ok(new RegExp('@JavascriptInterface\\s+public [a-zA-Z]+ ' + m + '\\(').test(bridge), 'the bridge offers ' + m);
  });
});
