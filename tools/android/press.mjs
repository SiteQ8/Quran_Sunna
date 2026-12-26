/* How long a press on the small window takes to be answered: from the finger to
   the app, from the app to the page, and from the page to the picture.

     node tools/android/press.mjs <folder for the pictures>

   The buttons of the window are the system's own. It hides them a moment after
   the last press, and one that comes later only calls them up again, so that is
   looked at too. */
import { adb, sh, wait, say, picture, page, pinned, windowAt, home, back, over, api } from './phone.mjs';

await page('App.go("tasbih"); App.state.tasbih.index = 0; App.state.tasbih.count = 0; for (let i = 0; i < 5; i++) App.helpers.countTasbih(); 1');
await wait(800); home(); await wait(6000);
say(pinned(), 'leaving in the middle of a tasbih opens the window');
picture('1-window');

/* the page writes down when it is told of a press, and when the frame that
   shows it has been handed over */
await page(`(function () { var was = App.helpers.mediaKey; window.presses = [];
  App.helpers.mediaKey = function (k) { var p = { told: Date.now() }; window.presses.push(p); was(k); p.done = Date.now(); requestAnimationFrame(function () { setTimeout(function () { p.drawn = Date.now(); }, 0); }); }; return 1; })()`);

/* A tap in the middle calls the buttons up, and with them up it is the one that
   goes back to the app: so they are left to hide first. */
let foot = '';
async function callUp() {
  await wait(5500);
  const at = windowAt();
  sh('input tap ' + Math.round(at.x) + ' ' + Math.round(at.y)); await wait(1200);
  const now = windowAt() || at;
  foot = [Math.round(now.x), Math.round(now.y + now.h * 0.33)].join(' ');
}
await callUp();
picture('2-buttons');
/* the phone's own clock, once the finger has left the glass */
const press = () => Math.round(+sh('input tap ' + foot + '; date +%s%N').split('\n').pop() / 1e6);
const list = (l) => { l = l.slice().sort((a, b) => a - b); return 'half within ' + l[l.length >> 1] + ' ms, the slowest ' + l[l.length - 1]; };

async function round(name, times, gap) {
  await page('window.presses.length = 0; 1');
  const from = await page('App.state.tasbih.count'), taps = [];
  for (let i = 0; i < times; i++) { taps.push(press()); await wait(gap); }
  await wait(1500);
  const got = JSON.parse(await page('JSON.stringify(window.presses)')), counted = await page('App.state.tasbih.count') - from;
  say(counted === times, name + ': each press counts', counted + ' of ' + times);
  if (got.length === times) {
    console.log('      finger to page: ' + list(got.map((p, i) => p.told - taps[i])));
    console.log('      page to picture: ' + list(got.map((p) => p.drawn - p.told)) + ', its own work ' + list(got.map((p) => p.done - p.told)));
    console.log('      finger to picture: ' + list(got.map((p, i) => p.drawn - taps[i])));
  }
}
await round('slowly', 10, 900);
picture('3-counted');
await callUp();
await round('quickly', 15, 60);
/* and with no button up when the first of them comes */
await wait(5500);
const before = await page('App.state.tasbih.count'), wide = (windowAt() || {}).w;
for (let i = 0; i < 6; i++) { press(); await wait(60); }
await wait(1500);
console.log('      six quick presses with the buttons hidden: ' + (await page('App.state.tasbih.count') - before) + ' counted, the window ' + wide + ' wide and then ' + (windowAt() || {}).w);
/* what the system wrote down of the word it carried */
console.log(sh("dumpsys activity broadcasts history | grep -A9 PlayerButtons | grep -E 'flg=|ClockTime|since enq|dispatch' | head -24 || true").split('\n').map((l) => '      ' + l.trim().slice(0, 190)).join('\n'));

await callUp();
for (const rest of [1500, 2500, 4000]) {
  sh('input tap ' + foot); await wait(700);
  const from = await page('App.state.tasbih.count');
  await wait(rest); picture('4-after-' + rest); press(); await wait(900);
  console.log('      a press ' + (rest + 700) / 1000 + ' s after another ' + (await page('App.state.tasbih.count') > from ? 'counts' : 'only calls the buttons up'));
  await callUp();
}
back(); await wait(2500);
say(await page('document.getElementById("tasbih-value").textContent === String(App.state.tasbih.count)'), 'and the page has the count when the window closes', await page('App.state.tasbih.count') + ', android api ' + api);
over();
