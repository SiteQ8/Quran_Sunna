/* Reciting from memory on a phone, with a recording standing for the reader: the
   phone's own question about the microphone, the words that open with the
   voice, the one shown to a reader who stops, and the verse he left out.

     node tools/android/recite.mjs <folder for the pictures>

   An emulator hears nothing, so its web view is told to take a file for its
   microphone, which it does in a package built for trials. All that comes before
   the file is as on any phone: the page asks the app, the app asks the phone and
   the phone asks the reader. Needs ffmpeg, to put the recording together. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/* six verses of an-Naba by the reciter the app opens on, with the tenth left out
   and a stop of seven seconds before the ninth */
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'recite-'));
const parts = ['078006', '078007', '078008', 7, '078009', '078011', 6];
const inputs = [], joined = [];
for (const [i, part] of parts.entries()) {
  if (typeof part === 'number') inputs.push('-f', 'lavfi', '-t', String(part), '-i', 'anullsrc=r=48000:cl=mono');
  else {
    const file = path.join(work, part + '.mp3');
    fs.writeFileSync(file, Buffer.from(await (await fetch('https://everyayah.com/data/Minshawy_Murattal_128kbps/' + part + '.mp3')).arrayBuffer()));
    inputs.push('-i', file);
  }
  joined.push(`[${i}:a]aresample=48000,aformat=sample_fmts=s16:channel_layouts=mono[p${i}]`);
}
const voice = path.join(work, 'voice.wav');
execFileSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', joined.join(';') + ';' + parts.map((p, i) => `[p${i}]`).join('') + `concat=n=${parts.length}:v=0:a=1[all]`, '-map', '[all]', '-c:a', 'pcm_s16le', voice]);

/* handed over before the app is opened, since it is read as its web view wakes */
const phone = (...a) => execFileSync('adb', a, { timeout: 60000 }).toString();
phone('push', voice, '/data/local/tmp/voice.wav');
fs.writeFileSync(path.join(work, 'flags'), '_ --use-fake-device-for-media-stream --use-file-for-fake-audio-capture=/data/local/tmp/voice.wav%noloop\n');
phone('push', path.join(work, 'flags'), '/data/local/tmp/webview-command-line');
phone('shell', 'chmod 644 /data/local/tmp/voice.wav /data/local/tmp/webview-command-line; am force-stop com.eworldq8.sunnati');

const { APP, sh, wait, say, picture, page, until, home, back, over } = await import('./phone.mjs');

const memory = () => (/TOTAL(?: PSS)?:?\s+(\d+)/.exec(sh('dumpsys meminfo ' + APP)) || [])[1] / 1024 | 0;
const mode = () => page('Tasmee.trial.state().mode');
/* what the phone itself shows over the app, and a tap on one of its buttons */
function press(id) {
  sh('uiautomator dump /sdcard/at.xml');
  const m = new RegExp('resource-id="[^"]*' + id + '"[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"').exec(sh('cat /sdcard/at.xml'));
  if (m) sh('input tap ' + (+m[1] + +m[3]) / 2 + ' ' + (+m[2] + +m[4]) / 2);
  return !!m;
}

const able = await page('SunnatiApp.canHear() && Tasmee.able()');
/* The web view of an image is as old as the image, where a phone brings its own
   up to date from Play. One from before 98 has not what the engine asks for, and
   then nothing of it may be offered. */
const view = +(/Chrome\/(\d+)/.exec(await page('navigator.userAgent')) || [])[1];
if (!able && view < 98) {
  await page(`App.go('hifz'); 1`);
  await wait(1500);
  say(await page(`!document.querySelector('[data-act="tasmee-open"]')`), 'a web view as old as ' + view + ' cannot follow a voice, and nothing of it is offered');
  picture('1-not-offered');
  over();
}
say(able, 'this phone can follow a voice');
console.log('      ' + memory() + ' MB before it');
await page(`Store.set('tasmeeWait', 4); App.actions['tasmee-open']('78:6'); var to = document.getElementById('tasmee-to'); to.value = '11'; to.dispatchEvent(new Event('change')); 1`);
await wait(1500);
picture('1-choices');

await page(`document.getElementById('tasmee-start').click(); 1`);
say(await until(`!!document.getElementById('tasmee-fetch')`, 15), 'the first time it says what it is and what it fetches');
await wait(800);
picture('2-files');
let at = Date.now();
await page(`document.getElementById('tasmee-fetch').click(); 1`);
say(await until(`!document.getElementById('sheet').classList.contains('is-open')`, 240), 'its files are here', Math.round((Date.now() - at) / 1000) + ' s');
await wait(6000);

at = Date.now();
await page(`document.getElementById('tasmee-start').click(); 1`);
let asked = false;
for (let i = 0; i < 12 && !asked; i++) {
  await wait(1000);
  if (i === 1) picture('3-the-phone-asks');
  asked = press('permission_allow_foreground_only_button');
}
say(asked, 'the phone asks the reader for the microphone');
say(await until(`Tasmee.trial.state().mode === 'on'`, 40), 'and then it listens', Math.round((Date.now() - at) / 1000) + ' s');

at = Date.now();
let last = '', most = 0, slow = 0, from = null, best = 0;
while (Date.now() - at < 75000) {
  const [now, given, done] = await page(`(function () { var s = Tasmee.trial.state(), n = function (k) { return s.words.filter(function (w) { return w[k]; }).length; }; return [s.mode + ', ' + n('said') + ' of ' + s.words.length + ' said, ' + n('shown') + ' shown | ' + document.getElementById('voice-title').textContent + ' | ' + document.getElementById('voice-sub').textContent, s.given, s.done]; })()`);
  /* how far it is behind the voice, and how fast it hears while it has some
     waiting, which is as fast as this phone goes */
  slow = Math.max(slow, given - done);
  if (given - done < 1500) from = null;
  else if (!from) from = [Date.now(), done];
  else if (Date.now() - from[0] > 4000) { best = Math.max(best, (done - from[1]) / (Date.now() - from[0])); from = [Date.now(), done]; }
  if (now !== last) console.log('      ' + ((Date.now() - at) / 1000).toFixed(1) + 's ' + now + ' | ' + ((given - done) / 1000).toFixed(1) + ' s behind');
  if (/1 shown/.test(now) && !/1 shown/.test(last)) picture('4-the-next-word');
  if (/تركت/.test(now) && !/تركت/.test(last)) picture('5-a-verse-left-out');
  if (now !== last && !(most % 4)) console.log('      ' + memory() + ' MB');
  most++;
  last = now;
  if (/^end/.test(now)) break;
  await wait(400);
}
say(await until(`!document.getElementById('tasmee-end').hidden`, 20), 'at the last word it closes by itself');
console.log('      at most ' + (slow / 1000).toFixed(1) + ' s behind the voice' + (best ? ', hearing ' + best.toFixed(1) + ' seconds of it in each when it was' : ''));
await wait(800);
picture('6-how-it-went');
const told = await page(`document.getElementById('tasmee-end').innerText`);
say(/قرأت من حفظك 5 آيات/.test(told) && /تركت الآية 10/.test(told), 'five verses recited and the tenth left out', told.split('\n').slice(2, 6).join(' | '));

/* and a reader who leaves the app in the middle takes his voice with him */
await page(`App.actions['tasmee-again'](); 1`);
say(await until(`Tasmee.trial.state().mode === 'on' && Tasmee.trial.state().far > 0`, 40), 'and again, with nothing asked');
home();
await wait(3000);
const recording = sh("dumpsys audio | grep -A12 'RecordActivityMonitor' | grep -c " + APP + ' || true');
back();
await wait(2500);
say(await mode() === 'rest', 'out of the app the microphone is shut', recording + ' lines of the phone name it');
picture('7-back-again');
over();
