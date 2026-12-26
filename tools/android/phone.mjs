/* What every trial on an emulator needs: the package opened as a reader who has
   been here before, a line to its page, the phone's own keys and what stands on
   its screen. An emulator must be running and the debug package installed on it
   (its web view answers to the developer tools, which is how the page is asked).
   The page is the live site's, as on any phone, or with PAGE=here the one in
   docs/ beside this, so that a page can be tried before anyone else has it. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const APP = 'com.eworldq8.sunnati';
const OUT = process.argv[2] || 'try';
fs.mkdirSync(OUT, { recursive: true });

/* nothing here may wait for ever: a command that hangs is stopped and said */
export const adb = (...a) => execFileSync('adb', a, { maxBuffer: 1 << 27, timeout: 60000 });
const began = Date.now();
export const sh = (cmd) => adb('shell', cmd).toString().trim();
/* what the app keeps, read as the app: a debug build opens its folder to the
   shell, and one built as the store's is read by the emulator's root */
const ROOT = sh('id -u') === '0';
export const own = (cmd) => sh((ROOT ? '' : 'run-as ' + APP + ' ') + cmd);
export const KEEPS = '/data/data/' + APP + '/shared_prefs/';
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
/* what the activity was told by the phone, and when, and what it had to say of
   it: read when a step did not go as it should */
export const lived = () => sh("logcat -d -b events -v time | grep -E 'wm_(on_[a-z_]+_called|set_resumed_activity|relaunch|finish_activity|destroy_activity)' | grep sunnati | tail -8; logcat -d -v time -s sunnati | tail -4; date '+%m-%d %H:%M:%S now'").replace(/^/gm, '        ');
export const say = (ok, what, more) => {
  if (!ok) bad++;
  console.log((ok ? 'ok    ' : 'NOT   ') + what + (more === undefined ? '' : '  [' + more + ']') + '  ' + Math.round((Date.now() - began) / 1000) + 's');
  if (!ok) try { console.log(lived()); } catch (e) { /* the phone has nothing to say */ }
};
export const picture = (name) => { try { fs.writeFileSync(path.join(OUT, name + '.png'), adb('exec-out', 'screencap', '-p')); } catch (e) { console.log('      no picture of ' + name); } };
setTimeout(() => { console.log('NOT   finished in fifteen minutes'); picture('0-stopped'); process.exit(1); }, 15 * 60000);

let socket = null, turn = 0, life = '', ready = false;
const alive = () => { try { return sh('pidof ' + APP); } catch (e) { return ''; } };
/* the system writes down why it ended a process: its own services, which an
   emulator just started brings up to date, take every app down that leans on
   them, and that is not the app's doing */
const whyGone = () => sh("logcat -d -b events | grep -E 'am_(kill|proc_died|crash|anr)' | grep " + APP + ' | tail -4 || true') || 'with no word of why';
const waiting = new Map();
/* The line to the page. A new language opens the page again, and with it a new
   line; the app itself is to live through the whole trial. */
async function connect() {
  let pid = alive();
  if (life && pid !== life) {
    const why = whyGone();
    say(/am_crash|am_anr/.test(why) ? false : !ready, 'the app was taken down' + (ready ? ' in the middle of the trial' : ' before the trial began, and is opened again'), why);
    if (!pid) { sh('am start -n ' + APP + '/.MainActivity'); await wait(8000); pid = alive(); }
  }
  /* or it never stood: opened in the phone's first minute, when the system is
     still bringing its own services up, an app can be gone before it is seen */
  if (!pid) {
    console.log('      the app was not running, and is opened again: ' + whyGone());
    sh('am start -n ' + APP + '/.MainActivity'); await wait(8000); pid = alive();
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
        socket.onmessage = (m) => {
          const d = JSON.parse(m.data);
          if (d.method === 'Fetch.requestPaused') hand(d.params);
          else if (waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); }
        };
        if (process.env.PAGE === 'here') await fromHere();
        return;
      }
    } catch (e) {
      if (i % 10 === 9) {
        console.log('      still waiting for the page: ' + e.message);
        /* taken down before it was ever asked, in the phone's first minutes */
        if (!ready && alive() !== pid) {
          if (!alive()) { sh('am start -n ' + APP + '/.MainActivity'); await wait(6000); }
          life = pid = alive();
          adb('forward', 'tcp:9333', 'localabstract:webview_devtools_remote_' + pid);
        }
      }
    }
    await wait(1000);
  }
  throw new Error('the page never answered');
}
const tell = (method, params) => socket && socket.send(JSON.stringify({ id: ++turn, method, params: params || {} }));
const DOCS = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../docs');
const KIND = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', svg: 'image/svg+xml', woff2: 'font/woff2', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', mp3: 'audio/mpeg', wasm: 'application/wasm' };
/* every request of the page for its own site is answered from docs/, and the
   worker that would answer from what it kept of the live one is passed over */
function hand(ask) {
  const name = decodeURIComponent(new URL(ask.request.url).pathname).replace(/\/$/, '/index.html');
  const file = path.join(DOCS, name);
  if (!file.startsWith(DOCS) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return tell('Fetch.continueRequest', { requestId: ask.requestId });
  tell('Fetch.fulfillRequest', { requestId: ask.requestId, responseCode: 200, body: fs.readFileSync(file).toString('base64'),
    responseHeaders: [{ name: 'content-type', value: KIND[file.split('.').pop()] || 'application/octet-stream' }] });
}
async function fromHere() {
  tell('Network.enable');
  tell('Network.setBypassServiceWorker', { bypass: true });
  tell('Network.setCacheDisabled', { cacheDisabled: true });
  tell('Fetch.enable', { patterns: [{ urlPattern: 'https://sunnati.3li.info/*' }] });
  tell('Page.reload', { ignoreCache: true });
  await wait(6000);
  console.log('      the page is the one in docs/');
}
export async function page(expression) {
  if (!socket) await connect();
  return new Promise((ok, no) => {
    const id = ++turn;
    waiting.set(id, (d) => (d.result && d.result.exceptionDetails ? no(new Error(JSON.stringify(d.result.exceptionDetails).slice(0, 300))) : ok(d.result.result.value)));
    socket.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true, userGesture: true } }));
    setTimeout(() => { if (waiting.has(id)) { waiting.delete(id); no(new Error('no answer: ' + expression.slice(0, 80))); } }, 15000);
  });
}
export async function until(expression, seconds) {
  for (const end = Date.now() + (seconds || 30) * 1000; Date.now() < end;) { try { if (await page(expression)) return true; } catch (e) { /* the page is still coming */ } await wait(500); }
  return false;
}

/* what the phone does in its own time: looked at until it is so, and how long
   that was is told with it. A slow machine is no fault of the app's, and what
   never comes is told as it stood at the end. */
export async function soon(look, seconds) {
  const from = Date.now();
  for (;;) {
    const seen = await look();
    const ms = Date.now() - from;
    if (seen.ok || ms > (seconds || 8) * 1000) return { ok: !!seen.ok, ms, told: (seen.told ? seen.told + ', ' : '') + ms + ' ms' };
    await wait(150);
  }
}

/* for a trial that takes the app down itself: the next line is to a new one */
export const begunAnew = () => { life = ''; socket = null; };

/* where the page stands, and since when it has been this page: one opened anew
   has another beginning */
export const stands = () => page('App.state.view + ", " + history.length + " steps, open since " + Math.round(performance.timeOrigin / 1000) % 10000 + ", " + (App.state.audio ? App.state.audio.paused ? "paused" : "sounding" : "silent")').catch((e) => 'no page: ' + e.message.slice(0, 120));
export const pinned = () => /mode=pinned|windowingMode=2\b/.test(sh('dumpsys activity activities'));
export function windowAt() {
  /* the task the system pinned, and where it stands */
  const all = sh('dumpsys activity activities');
  const at = all.split(/\n(?=\s*\* ?Task|\s*Task\{|\s*Stack #)/).find((t) => t.includes(APP) && /mode=pinned|mWindowingMode=pinned|mActivityType=standard.*pinned/.test(t)) || all;
  const m = /mBounds=Rect\((\d+), (\d+) - (\d+), (\d+)\)/.exec(at) || /bounds=\[(\d+),(\d+)\]\[(\d+),(\d+)\]/.exec(at);
  return m ? { x: (+m[1] + +m[3]) / 2, y: (+m[2] + +m[4]) / 2, w: m[3] - m[1], h: m[4] - m[2] } : null;
}
/* how much of the window is anything but its paper: a web view can hold the
   right page and draw none of it */
export function inked() {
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
export async function notEmpty() {
  const from = Date.now(); let much = inked();
  while (much <= 1 && Date.now() - from < 6000) { await wait(300); much = inked(); }
  say(much > 1, 'and it is not empty', much + '% of it, after ' + (Date.now() - from) + ' ms');
}
export const session = () => { const all = sh('dumpsys media_session'); const i = all.indexOf('sunnati ' + APP); return i === -1 ? '' : all.slice(i, i + 1600); };
export const key = (code) => sh('input keyevent ' + code);
export const home = () => key(3);
export const back = () => sh('am start -n ' + APP + '/.MainActivity');

export const api = +sh('getprop ro.build.version.sdk');
console.log('android ' + sh('getprop ro.build.version.release') + ', api ' + api + ', web view ' + (/versionName=(\S+)/.exec(sh('dumpsys package com.google.android.webview')) || [])[1]);
/* answered beforehand: a question of the phone's own over the app is in the way
   of everything after it. So is its word that some other app does not answer,
   which on this slow machine is often the first screen itself: it took the first
   presses of a trial. Whether ours ever hung is read at the end. */
sh('settings put global hide_error_dialogs 1');
/* and one that was up before that is told to wait */
for (let i = 0; i < 5 && /Application (Not Responding|Error)/.test(sh('dumpsys window windows | grep "Window #" || true')); i++) {
  const screen = sh('uiautomator dump /sdcard/screen.xml >/dev/null 2>&1; cat /sdcard/screen.xml || true');
  const m = /text="(?:Wait|Close app)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(screen.slice(Math.max(0, screen.indexOf('text="Wait"') - 1)));
  console.log('      the phone says that something does not answer' + (m ? ', and is told to wait' : ''));
  if (m) sh('input tap ' + Math.round((+m[1] + +m[3]) / 2) + ' ' + Math.round((+m[2] + +m[4]) / 2));
  await wait(2500);
}
for (const p of ['POST_NOTIFICATIONS', 'ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION']) {
  try { sh('pm grant ' + APP + ' android.permission.' + p); } catch (e) { /* before android 13 there is no leave to ask for notices */ }
}
/* and what no part of a trial looked for, a line that is cut above all, is told
   with the reason the system gives */
process.on('uncaughtException', (e) => {
  console.log('NOT   the trial could go on: ' + e.message + '  [' + whyGone() + ']  ' + Math.round((Date.now() - began) / 1000) + 's');
  try { console.log(sh('logcat -d -b crash -t 60').slice(0, 3000)); } catch (no) { /* the phone itself is gone */ }
  picture('0-stopped');
  process.exit(1);
});
/* a phone just started brings its own services up to date, and takes down with
   them whatever leans on them: it is given the time to finish */
for (let was = '', since = Date.now(), end = since + 240000; Date.now() < end; await wait(3000)) {
  const now = sh('pidof com.google.android.gms com.google.android.gms.persistent com.android.vending; for p in com.google.android.gms com.google.android.webview; do dumpsys package $p | grep versionName; done') || '';
  if (now !== was) { was = now; since = Date.now(); }
  if (Date.now() - since > 45000) break;
}
console.log('      the phone is quiet after ' + Math.round((Date.now() - began) / 1000) + 's');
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
    await page('window.__heard = []; addEventListener("popstate", function () { window.__heard.push([Math.round(performance.now()), App.state.view, history.state]); }, true); 1');
    console.log('      the page is ' + await page('document.readyState + ", loaded at " + Math.round((performance.getEntriesByType("navigation")[0] || {}).loadEventEnd) + " of " + Math.round(performance.now()) + ", waits for " + (performance.getEntriesByType("resource").filter(function (r) { return !r.responseEnd; }).map(function (r) { return r.name; }).join() || "nothing")'));
    console.log('      open over it: ' + await page('(function(){ var d = document.querySelector("dialog[open]"), t = App.helpers.tourState.open, s = document.getElementById("sheet").classList.contains("is-open"); if (d) d.close(); if (t) App.helpers.endTour(); App.kit.closeSheet(); return [d ? "a dialog" : "", t ? "the walkthrough, " + document.getElementById("tour-title").textContent : "", s ? "a sheet" : ""].filter(Boolean).join() || "nothing"; })()'));
    break;
  } catch (e) {
    if (i === 3) throw e;
    await wait(3000);
    await until('!!(window.App && App.state.view && Mushaf.ready())', 60);
  }
}
ready = true;
say(await page('SunnatiApp.canFloat()'), 'this phone has the small window');

export function over() {
  const crash = sh('logcat -d -b crash -t 200');
  say(crash.indexOf(APP) === -1, 'nothing crashed', crash.slice(0, 400));
  const hung = sh('logcat -d -b events | grep am_anr | grep ' + APP + ' || true');
  say(!hung, 'and nothing hung', hung.slice(0, 400));
  console.log(bad ? bad + ' not as they should be' : 'all as it should be');
  process.exit(bad ? 1 : 0);
}
