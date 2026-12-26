/* The tasbih over other apps (Bead.java), tried as a reader would use it: the
   leave it needs, coming out, counting slowly and quickly, being moved, the card
   of a long press, a screen turned on its side, the way back into the page, and
   being put away. It draws on no page, so what it counted is read where it keeps
   it, and where it stands is asked of the phone.

     node tools/android/bead.mjs <folder for the pictures> */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { adb, sh, own, KEEPS, wait, say, soon, lived, picture, page, until, pinned, home, back, key, over, api, begunAnew, APP } from './phone.mjs';

const OUT = process.argv[2] || 'try';
/* one of its windows, by its name: the bead, its card, or the mark it is
   dropped on */
function windowOf(name) {
  const one = sh('dumpsys window windows').split(/\n(?=\s*Window #\d+ Window\{)/).find((w) => new RegExp('Window\\{\\S+ \\S+ ' + name + '\\}:').test(w));
  if (!one || /mViewVisibility=0x[48]/.test(one)) return null;
  const m = /(?:^|\s)(?:mFrame=|frame=)\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/m.exec(one);
  return m ? { l: +m[1], t: +m[2], r: +m[3], b: +m[4], x: Math.round((+m[1] + +m[3]) / 2), y: Math.round((+m[2] + +m[4]) / 2) } : null;
}
const bead = () => windowOf('Sunnati tasbih');
const card = () => windowOf('Sunnati tasbih, card');
const kept = () => {
  const xml = own('cat ' + KEEPS + 'bead.xml 2>/dev/null || true');
  const n = (k) => +(new RegExp('name="' + k + '" value="(-?[\\d.]+)"').exec(xml) || [0, -1])[1];
  const lots = JSON.parse((/name="lots">([^<]*)</.exec(xml) || [0, '[]'])[1].replace(/&quot;/g, '"'));
  return { i: n('i'), c: n('c'), owed: lots.reduce((all, l) => all + l.n, 0) };
};
const tap = (at) => sh('input tap ' + at.x + ' ' + at.y);
/* a bare place on the phone's own first screen */
const NOWHERE = { x: 900, y: 950 };
/* a finger that stays on the glass, so that a picture can be taken under it */
const finger = (what, ...at) => sh(at.map((a) => 'input motionevent ' + what + ' ' + a.x + ' ' + a.y).join('; '));
const slide = (a, b, ms) => sh('input swipe ' + [a.x, a.y, b.x, b.y, ms].join(' '));
const front = () => (/(?:topResumedActivity|mResumedActivity|ResumedActivity)[:=]\s*ActivityRecord\{\S+ \S+ (\S+)/.exec(sh('dumpsys activity activities')) || [])[1] || '';
const click = (sel) => page('(function () { var el = document.querySelector(' + JSON.stringify(sel) + '); if (!el || el.hidden) return false; el.click(); return true; })()');
const total = () => page('Store.day().tasbih || 0');
/* the app left and come back to, and each of them waited for: a slow machine
   takes seconds over what a phone does at once */
async function leave(due = true) {
  home();
  await soon(async () => ({ ok: !front().includes(APP) && (!due || !!bead()) }), 10);
  await wait(due ? 900 : 2500);
  return bead();
}
/* and where it comes to rest: let go of, it glides to the side */
async function rest() {
  let was = bead();
  for (let i = 0; i < 12; i++) {
    await wait(300);
    const now = bead();
    if (was && now && was.l === now.l && was.t === now.t) return now;
    was = now;
  }
  return was;
}
async function enter() {
  back();
  await soon(async () => ({ ok: front().includes(APP) }), 10);
  await wait(1500);
}

/* ---- the leave ---- */
sh('appops set ' + APP + ' SYSTEM_ALERT_WINDOW deny');
say(await page('SunnatiApp.canBead() && !SunnatiApp.mayBead()'), 'this phone can have it, and the reader has not allowed it');
await page('App.go("tasbih"); App.helpers.beadBack(); 1'); await wait(1200);
say(await page('!document.getElementById("tasbih-bead").hidden'), 'its row stands on the page of the tasbih');
picture('1-row');
await click('#tasbih-bead'); await wait(900);
picture('2-why');
await click('[data-act="bead-ask"]'); await wait(3500);
say(/settings/i.test(front()), 'the phone opens its page for the leave', front());
picture('3-settings');
sh('appops set ' + APP + ' SYSTEM_ALERT_WINDOW allow');
await enter();
say(await page('!!document.querySelector("[data-act=bead-start]") && Bead.on()'), 'and back in the app it says how it is used');
picture('4-how');

/* ---- out ---- */
const before = await total();
await click('[data-act="bead-start"]');
await soon(async () => ({ ok: !!bead() && !front().includes(APP) }), 10); await wait(1200);
let at = bead();
say(!!at && !front().includes(APP), 'it comes out, and the app makes way', at && [at.l, at.t, at.r, at.b].join() + ', ' + front());
if (!at) over();
picture('5-out');
for (let i = 0; i < 10; i++) { tap(at); await wait(350); }
await wait(600);
say(kept().c === 10, 'ten slow presses are ten', JSON.stringify(kept()));
picture('6-ten');
for (let i = 0; i < 15; i++) tap(at);
await wait(800);
say(kept().c === 25, 'and fifteen quick ones fifteen', JSON.stringify(kept()));
/* from the finger to the count kept on the phone, which is written after the
   picture has begun to move */
const took = [];
for (let i = 0; i < 7; i++) {
  const from = +sh('input tap ' + at.x + ' ' + at.y + '; date +%s%N').split('\n').pop() / 1e6;
  await wait(400);
  const said = own("stat -c '%Y %y' " + KEEPS + 'bead.xml');
  took.push(Math.round((+said.split(' ')[0] + +('0.' + (/\.(\d+)/.exec(said) || [0, 0])[1])) * 1000 - from));
}
took.sort((a, b) => a - b);
console.log('      finger to count kept: half within ' + took[3] + ' ms, the slowest ' + took[6]);
say(kept().c === 32, 'thirty two', JSON.stringify(kept()));
tap(at); await wait(420);
picture('7-target');
await wait(2600);
picture('8-after-target');

/* ---- its card ---- */
slide(at, at, 900); await wait(700);
let c = card();
say(!!c && c.r <= at.l + 40 && kept().c === 33, 'a long press opens its card beside it, and counts nothing', c && [c.l, c.t, c.r, c.b].join());
picture('9-card');
tap(NOWHERE); await wait(500);
say(!card(), 'a touch elsewhere closes it');
slide(at, at, 900); await wait(700);
tap(at); await wait(500);
say(!card() && kept().c === 33, 'and so does a press on the bead, which is then no tasbiha', JSON.stringify(kept()));
/* a finger that has gone, its going told late by a phone that was busy. The
   second word is sent with a beginning of its own, so by its clock the finger
   was there for no time at all. */
finger('DOWN', at); await wait(900);
const came = !!card();
finger('UP', at); await wait(400);
say(!card() && kept().c === 34, 'a press whose end is told late is still a press', (came ? 'its card had come, ' : '') + JSON.stringify(kept()));
tap(at); await wait(400);
say(kept().c === 35, 'and the one after it counts as well', JSON.stringify(kept()));
slide(at, at, 900); await wait(700); c = card();
tap({ x: c.x, y: Math.round(c.t + (c.b - c.t) * 0.25) }); await wait(700);
say(kept().i === 1 && kept().c === 0, 'the next dhikr begins from nothing', JSON.stringify(kept()));
tap(at); tap(at); await wait(500);
picture('10-next');
slide(at, at, 900); await wait(700); c = card();
/* and how long the reader looks at the card before the app has his count, by
   the phone's own clock */
await page('window.__had = 0; (function (was) { App.helpers.fromBead = function (r) { window.__had = window.__had || Date.now(); return was(r); }; })(App.helpers.fromBead); 1');
const asked = +sh('date +%s%N; input tap ' + c.x + ' ' + c.y).split('\n')[0] / 1e6;
const opened = await soon(async () => {
  const app = front().includes(APP), gone = !bead(), at = await page('[App.state.view, App.state.tasbih.index, App.state.tasbih.count].join()').catch((e) => e.message.slice(0, 60));
  return { ok: app && gone && at === 'tasbih,1,2', told: [app ? 'the app in front' : 'not the app in front', gone ? 'no bead' : 'the bead still out', at].join(', ') };
});
say(opened.ok, 'its card opens the app where the tasbih is', opened.told);
console.log('      from the card to the count in the page: ' + Math.round(await page('window.__had') - asked) + ' ms');
await wait(1500);
at = await leave();
say(!!at && kept().c === 2, 'and leaving again brings it out as it was', JSON.stringify(kept()));

/* ---- moved ---- */
slide(at, { x: 260, y: 620 }, 700); await wait(600);
at = await rest();
/* a little past where the finger let go, by as much as it was thrown */
say(at && at.l < 10 && Math.abs(at.y - 620) < 140, 'carried to the other side it stays there', at && [at.l, at.t].join());
say(kept().c === 2, 'and a move counts nothing', JSON.stringify(kept()));
/* held first and then drawn, as an icon is moved on the phone's first screen */
finger('DOWN', at); await wait(900);
const first = !!card();
finger('MOVE', { x: at.x + 40, y: at.y + 160 }, { x: at.x + 60, y: at.y + 330 }); finger('UP', { x: at.x + 60, y: at.y + 330 }); await wait(600);
const then = await rest();
say(first && !card() && !!then && then.t - at.t > 120 && kept().c === 2, 'held first and then drawn, it is carried too', then && [then.l, then.t].join() + ' ' + JSON.stringify(kept()));
at = then;
slide(at, at, 900); await wait(700); c = card();
say(!!c && c.l >= at.r - 40, 'its card opens on the side that has room', c && [c.l, c.r].join());
picture('11-left');
tap(NOWHERE); await wait(400);
const notes = sh('dumpsys notification --noredact | grep -iE "displaying over|over other apps" | head -3 || true');
console.log('      what the phone itself says of it in the shade: ' + (notes.replace(/\s+/g, ' ').slice(0, 200) || 'nothing'));

/* over another app, and with the screen on its side. Not the phone's settings,
   which hide every window of this kind while they are open. */
sh('am start -a android.intent.action.SHOW_ALARMS'); await wait(3500);
console.log('      over ' + front());
sh('settings put system accelerometer_rotation 0; settings put system user_rotation 1'); await wait(3000);
at = await rest();
say(!!at && at.t >= 0 && at.b <= 1080 && at.r <= 2340, 'turned on its side the bead is still on the screen', at && [at.l, at.t, at.r, at.b].join());
tap(at); await wait(500);
picture('12-turned');
sh('settings put system user_rotation 0'); await wait(2500);
at = await rest();
say(!!at && at.l < 10 && kept().c === 3, 'and back again', at && [at.l, at.t].join() + ' ' + JSON.stringify(kept()));

/* the screen goes dark and is lit again */
key(26); await wait(1500); key(224); sh('wm dismiss-keyguard'); await wait(2000);
say(!!bead(), 'it is there after the screen was dark');

/* ---- back in the app ---- */
/* swiped away from the list of open apps, the tasbih is left as it is */
key(187); await wait(2500); picture('13-recents');
sh('input swipe 540 1300 540 150 180'); await wait(2500);
at = bead(); if (at) tap(at); await wait(600);
say(!!at && kept().c === 4, 'the app swiped away, it stays and counts', JSON.stringify(kept()));
home(); await wait(1200);
const owed = kept().owed;
begunAnew(); back(); await wait(9000);
await until('!!(window.App && App.state.view && window.Bead && Bead.can())', 60); await wait(2500);
say(!bead(), 'in the app it is gone');
say(await page('App.state.tasbih.index === 1 && App.state.tasbih.count === 4'), 'the page goes on from it', await page('JSON.stringify(App.state.tasbih)'));
say(await total() - before === 39 && owed === 2, 'and the day has all of it', before + ', then ' + owed + ' waited, is ' + await total());
say(kept().owed === 0, 'which the package keeps no more');
await page('App.go("tasbih"); 1'); await wait(700); picture('13b-page');

/* leaving in the middle of a tasbih brings it out by itself */
await page('App.helpers.countTasbih(); 1'); const was = await total();
at = await leave();
say(!!at && !pinned(), 'leaving in the middle of a tasbih brings it out, and no small window', at && [at.l, at.t].join());
tap(at); tap(at); await wait(500);
/* the phone takes the app down with it out: what was counted is not lost */
const pid = sh('pidof ' + APP);
try { own('kill -9 ' + pid); } catch (e) { /* its shell goes with it */ }
await wait(2500);
const gone = !sh('pidof ' + APP + ' || true').includes(pid);
say(kept().owed === 2 && (!gone || !bead()), gone ? 'taken down by the phone, it keeps what was counted' : 'this phone lets no one take the app down, and it goes on', JSON.stringify(kept()));
begunAnew(); back(); await wait(9000);
await until('!!(window.App && App.state.view && window.Bead && Bead.can())', 60); await wait(2500);
say(await total() === was + 2 && kept().owed === 0, 'and the page takes it up when it opens again', was + ' and 2 is ' + await total() + ', ' + await page('JSON.stringify(App.state.tasbih)'));

/* ---- put away ---- */
await page('App.go("tasbih"); for (let i = 0; i < 3; i++) App.helpers.countTasbih(); 1');
at = await leave();
sh('input motionevent DOWN ' + at.x + ' ' + at.y + '; input motionevent MOVE ' + (at.x + 90) + ' ' + (at.y + 90));
finger('MOVE', { x: 400, y: 900 }, { x: 480, y: 1300 }, { x: 500, y: 1500 }); await wait(500);
picture('14-carried');
finger('MOVE', { x: 520, y: 1900 }, { x: 560, y: 2130 }); await wait(500);
picture('15-on-the-mark');
finger('UP', { x: 560, y: 2130 }); await wait(900);
say(!bead() && !windowOf('Sunnati tasbih, put away'), 'dropped on the mark it is put away, and the mark with it');
picture('16-away');
await enter(); await leave(false);
say(!bead() && !pinned(), 'and does not come back by itself');
await enter(); await page('App.helpers.countTasbih(); 1');
say(!!await leave(), 'until another tasbiha is counted in the app');
await enter();

/* whoever leaves in the middle of a tasbih is to find it there every time, so
   the ways out are taken again and again: the button, and the gesture, which
   android 10 and 11 say nothing of */
async function leaving(way, go) {
  const took = [];
  let still = 0;
  for (let i = 0; took.length < 8 && still < 12; i++) {
    back(); await soon(async () => ({ ok: front().includes(APP) && !bead() })); await wait(600 + 200 * (i % 4));
    /* never the last one of its target, after which the tasbih is done and
       leaving is only leaving */
    await page('App.go("tasbih"); App.state.tasbih = { index: 1, count: 3 }; App.helpers.countTasbih(); 1'); await wait(100 + 250 * (i % 3));
    go();
    const out = await soon(async () => ({ ok: !!bead() && !front().includes(APP) }), 10);
    if (out.ok) took.push(out.ms);
    /* a swipe that this slow machine took for another: the phone gave the app
       back, or is showing the list of open apps with ours the first of them.
       It was never told that it is left, and so nothing was due. */
    else if (!/stop/.test(sh("logcat -d -b events | grep -oE 'wm_on_(resume|stop)_called.*' | grep sunnati | tail -1"))) { still++; key(3); await wait(2500); }
    else { took.push('never'); console.log(lived()); picture('16-left-by-' + way.split(' ').pop() + '-' + i); }
  }
  say(took.length >= (still ? 4 : 8) && !took.includes('never'), 'each time he leaves by ' + way + ' it comes out', took.join(' ') + ' ms' + (still ? ', and ' + still + ' swipes the phone did not take for leaving' : ''));
}
await leaving('the button', home);
await leaving('opening another app', () => sh('am start -a android.intent.action.SHOW_ALARMS'));
if (api >= 29) {
  sh('cmd overlay enable com.android.internal.systemui.navbar.gestural'); await wait(4000);
  await leaving('the gesture', () => sh('input swipe 540 2334 540 700 300'));
}
await enter();

/* a call has the screen to itself, a dark screen needs no bead, and with its
   switch off the tasbih has the small window it had before */
await page('App.go("tasbih"); App.helpers.countTasbih(); 1'); key(26); await wait(1800);
say(!bead(), 'the screen going dark brings nothing out');
key(224); sh('wm dismiss-keyguard'); await wait(1500); await enter();
await page('App.go("settings"); document.getElementById("settings-bead").scrollIntoView({ block: "center" }); 1'); await wait(700); picture('17-setting');
await page('document.getElementById("settings-bead").click(); App.go("tasbih"); App.helpers.countTasbih(); 1'); await wait(500); await leave(false);
say(!bead() && pinned(), 'with its switch off the tasbih has the small window');
await enter();

/* in the dark, and in a language read from the left */
await page('document.getElementById("settings-bead").click(); 1');
sh('cmd uimode night yes'); await wait(2500);
await page('Store.set("theme", "dark"); localStorage.setItem("sunnati.lang", "en"); setTimeout(function () { location.reload(); }, 50); 1').catch(() => {});
await wait(4000); await until('!!(App.state.view && window.Bead && Bead.can() && document.documentElement.lang === "en")', 60); await wait(3000);
await page('(function(){ var d = document.querySelector("dialog[open]"); if (d) d.close(); if (App.helpers.tourState.open) App.helpers.endTour(); App.kit.closeSheet(); App.go("tasbih"); App.state.tasbih = { index: 3, count: 0 }; for (var i = 0; i < 21; i++) App.helpers.countTasbih(); return 1; })()');
await wait(800); picture('18-page-dark'); at = await leave();
say(!!at, 'it comes out in the dark theme and in English');
tap(at); await wait(500); slide(at, at, 900); await wait(800); picture('19-dark');
tap(NOWHERE); await wait(500);

/* ---- a film of it ----
   For whoever has no phone at hand. An emulator draws some six frames in a
   second, so the phone's own movements are made eight times slower, and whoever
   cuts the film makes them as much faster. The phone films only what changes, so
   each thing done here is one run of frames in it, and bead.json says which. */
sh('cmd uimode night no');
await enter();
await page('Store.setMany({ theme: "light", accent: "blue" }); localStorage.setItem("sunnati.lang", "ar"); setTimeout(function () { location.reload(); }, 50); 1').catch(() => {});
await wait(4000); await until('!!(App.state.view && window.Bead && Bead.can() && document.documentElement.lang === "ar")', 60); await wait(3000);
await page('(function(){ var d = document.querySelector("dialog[open]"); if (d) d.close(); if (App.helpers.tourState.open) App.helpers.endTour(); App.kit.closeSheet(); App.go("tasbih"); App.state.tasbih = { index: 0, count: 0 }; for (var i = 0; i < 26; i++) App.helpers.countTasbih(); return 1; })()');
at = await leave();
if (at) slide(at, { x: 960, y: 1180 }, 700);
await wait(1200); await enter();
const slow = (n) => ['animator_duration_scale', 'transition_animation_scale', 'window_animation_scale'].forEach((k) => sh('settings put global ' + k + ' ' + n));
slow(8); await wait(1500);
const film = spawn('adb', ['shell', 'screenrecord', '--bit-rate', '24000000', '--time-limit', '180', '/sdcard/bead.mp4']);
const filmed = new Promise((ok) => { film.on('exit', ok); film.on('error', ok); });
await wait(2500);
const acts = [];
const act = async (what, rest, from, to, ms) => {
  acts.push({ what, from, to, ms, at: Date.now() });
  if (what === 'home') home();
  else if (what === 'open') sh('am start -a android.intent.action.SHOW_ALARMS');
  else if (what === 'tap') tap(from);
  else slide(from, to || from, ms);
  await wait(rest);
};
const press = (rest) => act('press', rest || 4400, at, at, 440);
const circle = { x: 540, y: 1050 };
for (let i = 0; i < 3; i++) await act('page', 1600, circle, circle, 90);
await act('home', 8000); at = bead();
if (at) {
  for (let i = 0; i < 3; i++) await press();
  await press(7500);
  await act('hold', 3000, at, at, 900); c = card();
  if (c) await act('tap', 3500, { x: c.x, y: Math.round(c.t + (c.b - c.t) * 0.25) });
  await press(); await press();
  await act('drag', 3500, at, { x: 170, y: 700 }, 5000); at = bead();
  await act('open', 9000);
  await press(); await press(); await press();
  await act('drag', 4000, at, { x: 540, y: 2130 }, 8000);
}
adb('shell', 'pkill -INT screenrecord || true'); await Promise.race([filmed, wait(8000)]); await wait(1500);
slow(1);
fs.writeFileSync(path.join(OUT, 'bead.json'), JSON.stringify(acts));
try { adb('pull', '/sdcard/bead.mp4', path.join(OUT, 'bead.mp4')); console.log('      filmed, ' + acts.length + ' things done'); } catch (e) { console.log('      no film: ' + e.message.slice(0, 120)); }
over();
