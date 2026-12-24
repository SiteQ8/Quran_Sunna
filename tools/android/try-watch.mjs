/* Puts the watch's app on an emulator of a watch and goes through it as a reader
   does: the prayer that is coming, the day's times with a turn of the crown, a
   tasbih, a dhikr read to its end, the qibla. No phone is paired with it, so it
   is given what a phone would hand it (tools/ios/watch-sample.mjs), and the
   screens are kept as pictures for a person to look at.

     node tools/android/try-watch.mjs <folder for the pictures>

   An emulator of a watch must be running and the debug package installed. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const APP = 'com.eworldq8.sunnati';
const HOME = APP + '/' + APP + '.watch.HomeActivity';
const OUT = process.argv[2] || 'try-watch';
fs.mkdirSync(OUT, { recursive: true });

const adb = (...a) => execFileSync('adb', a, { maxBuffer: 1 << 27, timeout: 90000 });
const sh = (cmd) => adb('shell', cmd).toString().trim();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const began = Date.now();
let bad = 0, n = 0;
const say = (ok, what, more) => { if (!ok) bad++; console.log((ok ? 'ok    ' : 'NOT   ') + what + (more === undefined ? '' : '  [' + more + ']') + '  ' + Math.round((Date.now() - began) / 1000) + 's'); };
const picture = (name) => { try { fs.writeFileSync(path.join(OUT, String(++n).padStart(2, '0') + '-' + name + '.png'), adb('exec-out', 'screencap', '-p')); } catch (e) { console.log('      no picture of ' + name); } };
setTimeout(() => { console.log('NOT   finished in fifteen minutes'); picture('stopped'); process.exit(1); }, 15 * 60000);

const api = +sh('getprop ro.build.version.sdk');
let [wide, tall] = [454, 454];

/* what is on the screen, by the names it gives a reader who cannot see it */
function seen() {
  for (let i = 0; i < 3; i++) {
    try {
      const xml = sh('uiautomator dump /sdcard/seen.xml >/dev/null 2>&1; cat /sdcard/seen.xml');
      const all = [...xml.matchAll(/<node [^>]*>/g)].map((m) => {
        const of = (k) => (new RegExp(' ' + k + '="([^"]*)"').exec(m[0]) || [])[1] || '';
        const at = /\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/.exec(of('bounds')) || [0, 0, 0, 0, 0];
        return { name: of('content-desc') || of('text'), click: of('clickable') === 'true', x: (+at[1] + +at[3]) / 2, y: (+at[2] + +at[4]) / 2 };
      }).filter((o) => o.name);
      if (all.length) return all;
    } catch (e) { /* the screen was moving */ }
  }
  return [];
}
const find = (name) => seen().find((o) => o.name.startsWith(name));

/* the crown, where the system lets it be turned from here, and a finger where not */
function scroll(down) {
  if (api >= 34) sh('input rotaryencoder scroll --axis SCROLL,' + (down ? -1 : 1));
  else sh('input swipe ' + wide / 2 + ' ' + tall * (down ? 0.7 : 0.3) + ' ' + wide / 2 + ' ' + tall * (down ? 0.35 : 0.65) + ' 400');
}
async function tap(name, what) {
  for (let i = 0; i < 14; i++) {
    const at = find(name);
    /* in the round of the glass, and not under its edge */
    if (at && at.y > tall * 0.16 && at.y < tall * 0.86) { sh('input tap ' + Math.round(at.x) + ' ' + Math.round(at.y)); await wait(1500); return true; }
    scroll(!at || at.y > tall / 2);
    await wait(700);
  }
  say(false, 'found ' + (what || name), seen().map((o) => o.name.slice(0, 24)).join(' / '));
  return false;
}
const back = async () => { sh('input keyevent KEYCODE_BACK'); await wait(1200); };

function sample(tongue) {
  const file = path.join(OUT, tongue + '.json');
  execFileSync('node', ['tools/ios/watch-sample.mjs', tongue, file], { stdio: 'inherit' });
  const json = fs.readFileSync(file, 'utf8');
  fs.unlinkSync(file);
  return JSON.parse(json);
}
async function open(d) {
  sh('am force-stop ' + APP);
  sh('am start -W -n ' + HOME + (d ? ' --es data ' + Buffer.from(JSON.stringify(d)).toString('base64') : '') + ' >/dev/null');
  await wait(2500);
}
const stands = (name) => { const f = seen(); return f.some((o) => o.name.includes(name)); };

sh('input keyevent KEYCODE_WAKEUP');
sh('settings put system screen_off_timeout 600000');
sh('svc power stayon true || true');
[wide, tall] = /(\d+)x(\d+)/.exec(sh('wm size').split('\n').pop()).slice(1).map(Number);
console.log('a watch of ' + wide + ' by ' + tall + ', android ' + api);

/* before a phone has said anything */
sh('pm clear ' + APP);
await open(null);
picture('empty');
say(seen().length > 0, 'an app no phone has spoken to says what to do', (seen()[0] || {}).name);

const ar = sample('ar'), en = sample('en');
await open(ar);
picture('next');
const next = seen()[0] || {};
say(ar.names.concat(ar.friday).some((k) => (next.name || '').includes(k)), 'the first look is the coming prayer', next.name);
scroll(true); await wait(900);
picture('scrolled');
scroll(true); await wait(900);
picture('times');
say(ar.names.some((k) => stands(k)), 'the crown brings the times of the day');

await tap(ar.words.tasbih, 'the tasbih');
for (let i = 0; i < 5; i++) sh('input tap ' + wide / 2 + ' ' + Math.round(tall * 0.42));
await wait(700);
picture('tasbih');
say(stands(ar.phrases[0].t + ' ٥') || stands(ar.phrases[0].t + ' 5'), 'five touches are five', (seen()[0] || {}).name);
await tap(ar.words.tasbih, 'the list of phrases');
picture('phrases');
await tap(ar.phrases[1].t, 'the second phrase');
await wait(500);
picture('second-phrase');
say(stands(ar.phrases[1].t), 'the second phrase is the one now');
sh('input tap ' + wide / 2 + ' ' + Math.round(tall * 0.42));
await wait(400);
await back();

await tap(ar.words.adhkar, 'the adhkar');
picture('adhkar');
await tap(ar.titles.afterprayer, 'the adhkar after the prayer');
picture('dhikr');
/* the whole list, touch by touch */
const list = JSON.parse(fs.readFileSync('ios/Watch/adhkar.json', 'utf8')).find((l) => l.key === 'afterprayer');
const touches = list.items.reduce((s, i) => s + i.c, 0);
const some = 40;
for (let done = 0; done < touches; done += some) {
  sh('i=0; while [ $i -lt ' + Math.min(some, touches - done) + ' ]; do input tap ' + wide / 2 + ' ' + Math.round(tall * 0.5) + '; i=$((i+1)); done');
  if (done === some) picture('dhikr-later');
}
await wait(900);
/* a touch now and then is lost to the picture that is taken under it */
for (let i = 0; i < 5 && !stands(ar.words.done); i++) { sh('input tap ' + wide / 2 + ' ' + Math.round(tall * 0.5)); await wait(700); }
picture('done');
say(stands(ar.words.done), 'a list read to its end says so', touches + ' touches');
sh('input tap ' + wide / 2 + ' ' + tall / 2); await wait(1200);
await tap(ar.titles.morning, 'the morning');
picture('long-dhikr');
for (let i = 0; i < 3; i++) { scroll(true); await wait(500); }
picture('long-dhikr-lower');
await back(); await back();

picture('lower');
await tap(ar.words.qibla, 'the qibla');
picture('qibla');
/* laid flat and turned to it: the needle of Kuwait is some three degrees off */
const h = (ar.qibla - 3.3) * Math.PI / 180;
try {
  adb('emu', 'sensor', 'set', 'acceleration', '0:0:9.81');
  adb('emu', 'sensor', 'set', 'magnetic-field', [-30 * Math.sin(h), 30 * Math.cos(h), -30].map((v) => v.toFixed(2)).join(':'));
} catch (e) { console.log('      the needle could not be turned: ' + e.message.split('\n')[0]); }
await wait(9000);
picture('qibla-facing');
say(stands(ar.words.facing), 'turned to the qibla, it says so', (seen()[0] || {}).name);
await back();

/* another language, read from the left */
await open(en);
picture('english');
scroll(true); await wait(500); scroll(true); await wait(900);
picture('english-times');
await tap(en.words.tasbih, 'the tasbih in English');
picture('english-tasbih');
await back();
await tap(en.words.qibla, 'the qibla in English');
picture('english-qibla');
await back();

/* the largest letters a reader can ask for, then the smallest watch */
sh('settings put system font_scale 1.24');
await open(ar);
picture('large-letters');
scroll(true); await wait(500); scroll(true); await wait(900);
picture('large-letters-times');
await tap(ar.words.tasbih, 'the tasbih in large letters');
picture('large-letters-tasbih');
sh('settings put system font_scale 1.0');
sh('wm size 384x384');
await wait(3000);
[wide, tall] = [384, 384];
await open(ar);
picture('small');
scroll(true); await wait(500); scroll(true); await wait(900);
picture('small-times');
await tap(ar.words.tasbih, 'the tasbih on a small watch');
picture('small-tasbih');
await back();
await tap(ar.words.adhkar, 'the adhkar on a small watch');
await tap(ar.titles.evening, 'the evening');
picture('small-dhikr');
sh('wm size reset');
await wait(2000);

/* The coming prayer on the face of the watch: a developer's way in, which not
   every image has. The faces that came with the watch are gone through until one
   has an open place for it. */
const surface = 'am broadcast -a com.google.android.wearable.app.DEBUG_SURFACE --es operation ';
const told = (cmd) => { try { return sh(cmd + ' 2>&1 || true').split('\n').pop(); } catch (e) { return e.message; } };
const now = (/watch face=\[([^\]]+)\]/.exec(told(surface + 'current-watchface')) || [])[1];
const faces = sh("cmd package query-services --components -a android.service.wallpaper.WallpaperService -c com.google.android.wearable.watchface.category.WATCH_FACE 2>/dev/null || true")
  .split('\n').map((l) => l.trim()).filter((l) => /^[\w.]+\/[\w.$]+$/.test(l));
console.log('      the face now: ' + (now || 'not told') + ', and ' + faces.length + ' more');
let placed = '';
for (const face of [now, ...faces.filter((f) => f !== now)].filter(Boolean).slice(0, 14)) {
  if (placed) break;
  if (face !== now) { const said = told(surface + "set-watchface --ecn component '" + face + "'"); if (!/result=1/.test(said)) { console.log('      ' + face + ': ' + said.slice(0, 140)); continue; } await wait(2500); }
  /* a place takes the last thing it is given, so none is given it twice: the
     short text in the small ones, and the long only if there is no other */
  for (const [slot, type] of [[0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [0, 4], [1, 4], [2, 4], [3, 4], [4, 4]]) {
    if (type === 4 && placed) break;
    const said = told(surface + "set-complication --ecn component '" + APP + '/' + APP + ".watch.NextFace' --ecn watchface '" + face + "' --ei slot " + slot + ' --ei type ' + type);
    if (/result=1/.test(said)) { placed += (placed ? ', ' : '') + slot + ':' + type; } else if (!placed && slot === 0) console.log('      ' + face.split('.').pop() + ' ' + slot + ': ' + said.slice(0, 170));
  }
  if (placed) console.log('      on ' + face + ', places ' + placed);
}
sh('input keyevent KEYCODE_HOME');
await wait(7000);
picture('face');
if (now) say(!!placed, 'the coming prayer stands on a face');
if (placed) {
  /* and once more with the light of the watch full on it */
  sh('input keyevent KEYCODE_WAKEUP');
  await wait(3000);
  picture('face-awake');
  console.log(sh("logcat -d | grep -iE 'NextFace|sunnati.*omplication|omplication.*sunnati' | tail -8 || true"));
}

const fell = sh("logcat -d -b crash | grep -A 12 'Process: " + APP + "' || true");
say(!fell, 'nothing fell', fell ? fell.slice(0, 1500) : undefined);
console.log(bad ? bad + ' not as they should be' : 'all as it should be');
process.exit(bad ? 1 : 0);
