/* Puts the package on an emulator and does what a reader does with it away from
   the page: listens, leaves the app, presses the buttons of a headset and of the
   shade, taps the small window, counts a tasbih in it, turns the screen off, and
   comes back. What a test in jsdom cannot see is written out here line by line,
   and the screens are kept as pictures.

     node tools/android/try.mjs <folder for the pictures>

   What it needs of the phone is in phone.mjs. */
import { APP, sh, wait, say, soon, picture, page, until, stands, pinned, windowAt, notEmpty, session, key, home, back, over, api } from './phone.mjs';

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
/* and who heard it: the walkthrough and the sheets take a step of their own */
const walk = 'JSON.stringify([App.helpers.tourState.open, App.helpers.tourState.skipPop, history.state, window.__heard || []])';
await page('window.__heard = []; addEventListener("popstate", function () { window.__heard.push([App.state.view, App.helpers.tourState.open, App.helpers.tourState.skipPop, history.state]); }, true); 1');
console.log('      before it: ' + await page(walk));
key(4);
const stepped = await soon(async () => ({ ok: await page('App.state.view') === 'reader' }));
console.log('      after it: ' + await page(walk));
say(stepped.ok, 'a step back goes to the screen before', await stands() + ', ' + stepped.told);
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

/* a reader who reads or listens touches nothing for minutes, and the page asks
   that the screen stay lit: whether the web view gives it, and whether the phone
   holds it */
back();
await wait(3000);
const lit = await page("navigator.wakeLock ? navigator.wakeLock.request('screen').then(function (lock) { window.trialLock = lock; return 'given'; }, function (e) { return e.message; }) : 'this web view has none'");
await wait(1000);
/* the web view that android 10 and 11 came with is from before it, and there the
   app asks for nothing */
say(lit === 'given' || (api < 31 && /has none/.test(lit)), 'the screen can be kept lit', lit + ' | ' + sh("dumpsys window | grep -i 'holdScreen' | head -2 || true").replace(/\s+/g, ' ').slice(0, 160));

over();
