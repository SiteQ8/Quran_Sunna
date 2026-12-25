/* Puts the package on an emulator and does what a reader does with it away from
   the page: listens, leaves the app, presses the buttons of a headset and of the
   shade, taps the small window, counts a tasbih in it, turns the screen off, and
   comes back. What a test in jsdom cannot see is written out here line by line,
   and the screens are kept as pictures.

     node tools/android/try.mjs <folder for the pictures>

   An emulator must be running and the debug package installed on it (its web
   view answers to the developer tools, which is how the page is asked). The
   page is the live site's, as on any phone. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const APP = 'com.eworldq8.sunnati';
const OUT = process.argv[2] || 'try';
fs.mkdirSync(OUT, { recursive: true });

/* nothing here may wait for ever: a command that hangs is stopped and said */
const adb = (...a) => execFileSync('adb', a, { maxBuffer: 1 << 27, timeout: 60000 });
const began = Date.now();
const sh = (cmd) => adb('shell', cmd).toString().trim();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const say = (ok, what, more) => { if (!ok) bad++; console.log((ok ? 'ok    ' : 'NOT   ') + what + (more === undefined ? '' : '  [' + more + ']') + '  ' + Math.round((Date.now() - began) / 1000) + 's'); };
const picture = (name) => { try { fs.writeFileSync(path.join(OUT, name + '.png'), adb('exec-out', 'screencap', '-p')); } catch (e) { console.log('      no picture of ' + name); } };
setTimeout(() => { console.log('NOT   finished in twelve minutes'); picture('0-stopped'); process.exit(1); }, 12 * 60000);

let socket = null, turn = 0, life = '', ready = false;
const alive = () => { try { return sh('pidof ' + APP); } catch (e) { return ''; } };
const waiting = new Map();
/* The line to the page. A new language opens the page again, and with it a new
   line; the app itself is to live through the whole trial. */
async function connect() {
  let pid = alive();
  if (life && pid !== life) {
    /* the system writes down why it ended a process: its own services, which an
       emulator just started brings up to date, take every app down that leans on
       them, and that is not the app's doing */
    const why = sh("logcat -d -b events | grep -E 'am_(kill|proc_died|crash|anr)' | grep " + APP + ' | tail -4 || true');
    say(/am_crash|am_anr/.test(why) ? false : !ready, 'the app was taken down' + (ready ? ' in the middle of the trial' : ' before the trial began, and is opened again'), why || 'with no word of why');
    if (!pid) { sh('am start -n ' + APP + '/.MainActivity'); await wait(8000); pid = alive(); }
  }
  life = pid;
  adb('forward', 'tcp:9333', 'localabstract:webview_devtools_remote_' + pid);
  for (let i = 0; i < 40; i++) {
    try {
      const list = await (await fetch('http://127.0.0.1:9333/json', { signal: AbortSignal.timeout(5000) })).json();
      const at = list.find((t) => /sunnati\.3li\.info/.test(t.url));
      if (at) {
        socket = new WebSocket(at.webSocketDebuggerUrl);
        await new Promise((ok, no) => { socket.onopen = ok; socket.onerror = no; setTimeout(() => no(new Error('the page did not open its door')), 8000); });
        socket.onclose = () => { socket = null; waiting.forEach((told) => told({ result: { exceptionDetails: 'the line was cut' } })); waiting.clear(); };
        socket.onmessage = (m) => { const d = JSON.parse(m.data); if (waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); } };
        return;
      }
    } catch (e) { if (i % 10 === 9) console.log('      still waiting for the page: ' + e.message); }
    await wait(1000);
  }
  throw new Error('the page never answered');
}
async function page(expression) {
  if (!socket) await connect();
  return new Promise((ok, no) => {
    const id = ++turn;
    waiting.set(id, (d) => (d.result && d.result.exceptionDetails ? no(new Error(JSON.stringify(d.result.exceptionDetails).slice(0, 300))) : ok(d.result.result.value)));
    socket.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true, userGesture: true } }));
    setTimeout(() => { if (waiting.has(id)) { waiting.delete(id); no(new Error('no answer: ' + expression.slice(0, 80))); } }, 15000);
  });
}
async function until(expression, seconds) {
  for (const end = Date.now() + (seconds || 30) * 1000; Date.now() < end;) { try { if (await page(expression)) return true; } catch (e) { /* the page is still coming */ } await wait(500); }
  return false;
}

/* where the page stands, and since when it has been this page: one opened anew
   has another beginning */
const stands = () => page('App.state.view + ", " + history.length + " steps, open since " + Math.round(performance.timeOrigin / 1000) % 10000 + ", " + (App.state.audio ? App.state.audio.paused ? "paused" : "sounding" : "silent")').catch((e) => 'no page: ' + e.message.slice(0, 120));
const pinned = () => /mode=pinned|windowingMode=2\b/.test(sh('dumpsys activity activities'));
function windowAt() {
  /* the task the system pinned, and where it stands */
  const all = sh('dumpsys activity activities');
  const at = all.split(/\n(?=\s*\* ?Task|\s*Task\{|\s*Stack #)/).find((t) => t.includes(APP) && /mode=pinned|mWindowingMode=pinned|mActivityType=standard.*pinned/.test(t)) || all;
  const m = /mBounds=Rect\((\d+), (\d+) - (\d+), (\d+)\)/.exec(at) || /bounds=\[(\d+),(\d+)\]\[(\d+),(\d+)\]/.exec(at);
  return m ? { x: (+m[1] + +m[3]) / 2, y: (+m[2] + +m[4]) / 2, w: m[3] - m[1], h: m[4] - m[2] } : null;
}
/* how much of the window is anything but its paper: a web view can hold the
   right page and draw none of it */
function inked() {
  const box = windowAt();
  if (!box) return 0;
  const raw = adb('exec-out', 'screencap'), w = raw.readUInt32LE(0), h = raw.readUInt32LE(4), head = raw.length - w * h * 4;
  const seen = new Map(); let all = 0;
  for (let y = Math.round(box.y - box.h / 2) + 16; y < box.y + box.h / 2 - 16; y += 3) {
    for (let x = Math.round(box.x - box.w / 2) + 16; x < box.x + box.w / 2 - 16; x += 3) {
      const c = raw.readUInt32LE(head + (y * w + x) * 4); seen.set(c, (seen.get(c) || 0) + 1); all++;
    }
  }
  return Math.round((1 - Math.max(...seen.values()) / all) * 1000) / 10;
}
async function notEmpty() {
  const from = Date.now(); let much = inked();
  while (much <= 1 && Date.now() - from < 6000) { await wait(300); much = inked(); }
  say(much > 1, 'and it is not empty', much + '% of it, after ' + (Date.now() - from) + ' ms');
}
const session = () => { const all = sh('dumpsys media_session'); const i = all.indexOf('sunnati ' + APP); return i === -1 ? '' : all.slice(i, i + 1600); };
const key = (code) => sh('input keyevent ' + code);
const home = () => key(3);
const back = () => sh('am start -n ' + APP + '/.MainActivity');

const api = +sh('getprop ro.build.version.sdk');
console.log('android ' + sh('getprop ro.build.version.release') + ', api ' + api + ', web view ' + (/versionName=(\S+)/.exec(sh('dumpsys package com.google.android.webview')) || [])[1]);
/* answered beforehand: a question of the phone's own over the app is in the way
   of everything after it */
for (const p of ['POST_NOTIFICATIONS', 'ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION']) {
  try { sh('pm grant ' + APP + ' android.permission.' + p); } catch (e) { /* before android 13 there is no leave to ask for notices */ }
}
console.log('      ' + back());
await wait(8000);
picture('0-first');
await connect();
say(await until('!!(window.App && App.state.view && Mushaf.ready() && window.Player && window.Float)', 60), 'the page opened, with the player and the window', await page('App.version'));
/* as a reader who has been here before, in Arabic: no walk through the app, no
   note of a first visit. Begun again if the phone takes the app down in the
   middle of it. */
for (let i = 1; ; i++) {
  try {
    await page('Store.set("tour", true); Store.set("newsSeen", App.helpers.newsSteps.id); Store.set("appNewsSeen", (App.helpers.appNews() || {}).id || ""); Store.set("jumuahNightSheet", false); Store.set("placeAsked", true); localStorage.setItem("quran_sunna-notice", "1"); localStorage.setItem("sunnati.lang", "ar"); setTimeout(function () { location.reload(); }, 50); 1');
    await wait(3000);
    await until('App.state.view && Mushaf.ready() && document.documentElement.lang === "ar"', 60);
    await wait(4000);
    await page('(function(){ var d = document.querySelector("dialog[open]"); if (d) d.close(); if (App.helpers.tourState.open) App.helpers.endTour(); App.kit.closeSheet(); return 1; })()');
    break;
  } catch (e) {
    if (i === 3) throw e;
    await wait(3000);
    await until('!!(window.App && App.state.view && Mushaf.ready())', 60);
  }
}
ready = true;
say(await page('SunnatiApp.canFloat()'), 'this phone has the small window');

/* ---- a recitation ---- */
await page('App.state.surah = 18; App.go("reader"); App.helpers.reciteFrom(18, 10); 1');
say(await until('App.state.audio && !App.state.audio.paused && App.state.audio.currentTime > 0.5', 30), 'a recitation sounds');
await wait(1500);
const wide = await page('innerWidth'), high = await page('innerHeight');
const before = session();
say(/state=PlaybackState \{state=(PLAYING\(3\)|3)/.test(before), 'the phone has a player, and it plays', (/state=PlaybackState \{state=[^,]+/.exec(before) || [''])[0]);
say(/description=[^\n]*سورة الكهف/.test(before), 'which names the surah', (/description=[^\n]*/.exec(before) || [''])[0].slice(0, 90));
picture('1-reader');
const scroll = await page('Math.round(scrollY)');
home();
await wait(1500); picture('2-window-at-once');
await wait(4000);
say(pinned(), 'leaving opens the small window', JSON.stringify(windowAt()));
say(await page('(function () { var f = document.getElementById("float"), r = f && f.getBoundingClientRect(); return !!r && r.top === 0 && Math.round(r.width) === innerWidth && document.elementFromPoint(innerWidth / 2, r.height / 2).closest("#float") === f; })()'),
  'and what stands in it is drawn over the page', await page('JSON.stringify(document.getElementById("float") && document.getElementById("float").getBoundingClientRect())'));
say(await page('innerWidth') === wide && await page('innerHeight') === high, 'and keeps its own size under it', await page('innerWidth + "x" + innerHeight') + ' was ' + wide + 'x' + high);
picture('2-window');
await notEmpty();

let at = await page('App.state.recite.a');
key(87); await wait(2500);
say(await page('App.state.recite.a') > at, 'the next button of a headset or a car goes on', at + ' to ' + await page('App.state.recite.a'));
key(127); await wait(1200);
say(await page('App.state.audio.paused'), 'pause pauses');
say(/state=(PAUSED\(2\)|2)/.test(session()), 'and the phone knows it');
key(79); await wait(1800);
say(!(await page('App.state.audio.paused')), 'the one button of a headset plays');
sh('cmd statusbar expand-notifications'); await wait(2500); picture('3-shade'); sh('cmd statusbar collapse'); await wait(3000);

const box = windowAt();
if (box) {
  sh('input tap ' + box.x + ' ' + box.y); await wait(900); picture('4-buttons');
  await wait(4500);
}
at = await page('App.state.recite.a');
key(26); await wait(9000);
const dark = await page('App.state.recite ? App.state.recite.a + App.state.audio.currentTime : 0').catch(() => 0);
say(dark > at, 'the recitation goes on with the screen off', at + ' to ' + dark);
key(224); await wait(800); sh('wm dismiss-keyguard'); await wait(1500);
back(); await wait(2500);
for (let i = 0; i < 8 && pinned(); i++) await wait(1000);
say(!pinned(), 'opening the app brings it back whole');
say(await page('!document.getElementById("float") && innerWidth === ' + wide), 'with nothing of the window over it', await page('innerWidth + ", scrolled " + Math.round(scrollY)') + ', before ' + scroll);
picture('5-back');

/* ---- the back button ---- */
const since = await page('performance.timeOrigin');
await page('App.go("tasbih"); 1');
await wait(800);
key(4); await wait(1500);
say(await page('App.state.view') === 'reader', 'a step back goes to the screen before', await stands());
await page('App.go("home"); 1');
await wait(500);
console.log('      ' + await stands());
for (let i = 0; i < 6 && !pinned() && /mResumedActivity.*sunnati|topResumedActivity=.*sunnati/.test(sh('dumpsys activity activities')); i++) {
  key(4); await wait(1500);
  console.log('      back ' + (i + 1) + ': ' + await stands() + (pinned() ? ', in the window' : ''));
}
await wait(1500);
say(await page('App.state.audio && !App.state.audio.paused').catch(() => false), 'the last step back leaves the app and not the recitation');
say(await page('performance.timeOrigin').catch(() => 0) === since, 'and opens nothing anew on the way');
picture('6-back-button');
if (pinned()) await notEmpty();
back(); await wait(2500);
console.log('      ' + await stands());

/* ---- a whole surah, stopped from outside ---- */
await page('Store.set("reciter", "ar.minshawi"); App.helpers.playWholeSurah(36); 1');
say(await until('App.state.audio && App.state.audio.duration > 60 && App.state.audio.currentTime > 0.3', 40), 'a surah in one recording knows its length', await page('App.state.audio && App.state.audio.duration'));
home(); await wait(6000); picture('7-surah');
await notEmpty();
key(86); await wait(2500);
say(await page('!App.state.audio'), 'stop stops it');
say(!/AudioService/.test(sh('dumpsys activity services ' + APP)), 'and the notice goes');
back(); await wait(2000);

/* ---- a tasbih ---- */
await page('App.go("tasbih"); App.state.tasbih.count = 0; for (let i = 0; i < 5; i++) App.helpers.countTasbih(); 1');
await wait(800);
home(); await wait(6000);
say(pinned(), 'leaving in the middle of a tasbih opens the window');
picture('8-tasbih');
await notEmpty();
const beads = windowAt();
if (beads) {
  /* the first tap calls the buttons up, and android 11 makes the window larger
     for them; the one that counts stands at its foot, in the middle */
  sh('input tap ' + beads.x + ' ' + beads.y); await wait(900);
  const now = windowAt() || beads, foot = Math.round(now.y + now.h * 0.33);
  sh('input tap ' + now.x + ' ' + foot); await wait(500);
  sh('input tap ' + now.x + ' ' + foot); await wait(500); picture('9-tasbih-button');
}
say(await page('App.state.tasbih.count') === 7, 'the button on the window counts', await page('App.state.tasbih.count') + ' after two taps, from 5');
picture('10-tasbih-counted');
back(); await wait(1500);
await page('for (let i = App.state.tasbih.count; i < 33; i++) App.helpers.countTasbih(); 1');
await wait(500); home(); await wait(3500);
say(!pinned(), 'a tasbih that reached its target asks for none');

const crash = sh('logcat -d -b crash -t 200');
say(crash.indexOf(APP) === -1, 'nothing crashed', crash.slice(0, 400));
console.log(bad ? bad + ' not as they should be' : 'all as it should be');
process.exit(bad ? 1 : 0);
