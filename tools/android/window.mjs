/* The small window opened again and again, each way there is into it, and what
   it shows looked at from outside: the page can say that the window holds the
   right thing while the phone goes on showing what stood there before.

     node tools/android/window.mjs <folder for the pictures>

   The window is painted here in a green the app has nowhere, so what shows it
   can be told from what does not. */
import { APP, adb, sh, wait, say, picture, page, until, pinned, windowAt, home, back, key, over } from './phone.mjs';

const GREEN = [11, 209, 90];
const paint = () => page(`(function () { var s = document.getElementById('trial-green') || document.head.appendChild(document.createElement('style')); s.id = 'trial-green'; s.textContent = '.float{background:rgb(${GREEN})!important}'; return 1; })()`);

/* the shares of the window that are the green, and neither it nor one other colour */
function look() {
  const box = windowAt();
  if (!box) return null;
  const raw = adb('exec-out', 'screencap'), w = raw.readUInt32LE(0), h = raw.readUInt32LE(4), head = raw.length - w * h * 4;
  let green = 0, all = 0; const rest = new Map();
  for (let y = Math.round(box.y - box.h / 2) + 16; y < box.y + box.h / 2 - 16; y += 3) {
    for (let x = Math.round(box.x - box.w / 2) + 16; x < box.x + box.w / 2 - 16; x += 3) {
      const i = head + (y * w + x) * 4; all++;
      if (Math.abs(raw[i] - GREEN[0]) + Math.abs(raw[i + 1] - GREEN[1]) + Math.abs(raw[i + 2] - GREEN[2]) < 14) green++;
      else { const c = raw.readUInt32LE(i); rest.set(c, (rest.get(c) || 0) + 1); }
    }
  }
  return { green: Math.round(green / all * 100), rest: rest.size };
}

/* where the page believes it stands, and how many frames it is given in a third
   of a second */
const inside = () => page(`new Promise(function (ok) { var n = 0, on = true; (function f() { n++; if (on) requestAnimationFrame(f); })(); setTimeout(function () { on = false; var b = document.getElementById('float');
  ok(document.visibilityState + ', ' + (b ? 'window drawn' : 'no window') + ', ' + n + ' frames, ' + innerWidth + 'x' + innerHeight + ', scrolled ' + Math.round(scrollY)); }, 330); })`).catch((e) => 'no answer: ' + e.message.slice(0, 80));

/* what the phone itself wrote down since the last opening: how often the web
   view was short of something to draw with, and whether the app stood still */
function wrote() {
  const short = +sh("logcat -d | grep -c 'tile memory limits' || true");
  const still = sh('logcat -d -b events | grep am_anr | grep eworldq8 || true');
  if (still) {
    /* where the app was, and how much of the phone it was left with */
    try { adb('root'); } catch (e) { /* a phone that is not opened up keeps it to itself */ }
    console.log(sh("sleep 3; for f in $(ls -t /data/anr/anr_* 2>/dev/null | head -1); do grep -E -A14 '^\"(main|RenderThread|Chrome_InProcGpuThread|VizWebView|hwuiTask0)\" ' $f; done; dumpsys activity lastanr | grep -E 'Reason|Load|CPU usage|TOTAL|^ +[0-9.]+% ' | head -24 || true").split('\n').map((l) => '         ' + l.slice(0, 170)).join('\n'));
  }
  return { short, still };
}
const forget = () => { sh('logcat -b main,system -c'); sh('logcat -b events -c'); };

let turn = 0;
async function watch(name) {
  turn++;
  const from = Date.now(); let shown = 0, last = null;
  for (const at of [700, 1500, 3000, 6000]) {
    await wait(Math.max(0, at - (Date.now() - from)));
    last = look();
    console.log('      ' + turn + ' ' + name + ', ' + ((Date.now() - from) / 1000).toFixed(1) + 's: ' + (last ? last.green + '% of it is the window, ' + last.rest + ' other colours' : 'no window on the screen') + ' | ' + await inside());
    if (last && last.green > 40 && !shown) shown = Date.now() - from;
  }
  picture(String(turn).padStart(2, '0') + '-' + name.replace(/ /g, '-'));
  const log = wrote();
  say(pinned() && last && last.green > 40 && last.rest > 5, turn + ' ' + name + ': the window shows what it holds', (shown ? 'first seen by ' + (shown / 1000).toFixed(1) + 's' : 'never seen') + ', short of room to draw ' + log.short + ' times');
  if (log.still) say(false, turn + ' ' + name + ': the app stood still', log.still.slice(0, 160));
}

for (let round = 0; round < 3; round++) {
  await paint();
  await page('App.go("tasbih"); App.state.tasbih.index = 0; App.state.tasbih.count = 0; for (let i = 0; i < 5; i++) App.helpers.countTasbih(); 1');
  await wait(900); forget(); home(); await watch('a tasbih by home');
  back(); await wait(3000);

  await page('App.state.surah = 18; App.go("reader"); App.helpers.reciteFrom(18, 10); 1');
  await until('App.state.audio && !App.state.audio.paused && App.state.audio.currentTime > 0.5', 30);
  await wait(900); forget(); home(); await watch('a verse by home');
  back(); await wait(3000);

  await page('App.go("home"); 1'); await wait(700); forget();
  for (let i = 0; i < 8 && !pinned() && /mResumedActivity.*sunnati|topResumedActivity=.*sunnati/.test(sh('dumpsys activity activities')); i++) { key(4); await wait(700); }
  await watch('a verse by back');
  back(); await wait(3000);

  await page('App.helpers.stopRecite(); App.helpers.playWholeSurah(36); 1');
  await until('App.state.audio && App.state.audio.duration > 60 && App.state.audio.currentTime > 0.3', 40);
  await wait(600); forget(); home(); await watch('a surah by home');
  back(); await wait(3000);
  await page('App.helpers.stopRecite(); 1'); await wait(600);
}
over();
