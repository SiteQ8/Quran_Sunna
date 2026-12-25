/* Reciting from memory: the passage stands covered and opens as it is said. The
   engine itself is not here; what it says is said for it, as it said it of real
   recordings, and what the page makes of it is looked at. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const { boot, click, until, storage, DOCS } = require('./page.js');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const beat = (ms) => new Promise((r) => setTimeout(r, ms || 20));

/* a phone with a microphone, whose engine says only what the test says for it */
function ears(options) {
  const o = Object.assign({ files: true, allow: true }, options);
  const heard = { asked: [], shut: 0, workers: [], gone: 0, opened: 0, closed: 0 };
  let kept = o.files ? 4 : 0;
  o.before = function (win) {
    win.navigator.mediaDevices = {
      getUserMedia(want) {
        heard.asked.push(want);
        if (!o.allow) return Promise.reject(Object.assign(new Error('no'), { name: 'NotAllowedError' }));
        return Promise.resolve({ getTracks: () => [{ stop() { heard.shut++; } }] });
      }
    };
    win.AudioContext = function () {
      heard.opened++;
      return { sampleRate: 48000, audioWorklet: { addModule: () => Promise.resolve() }, resume: () => Promise.resolve(), close() { heard.closed++; },
        createMediaStreamSource: () => ({ connect() {} }) };
    };
    win.AudioWorkletNode = function () { heard.node = this; this.port = {}; };
    win.DecompressionStream = win.structuredClone = function () {};
    if (!win.crypto || !win.crypto.subtle) Object.defineProperty(win, 'crypto', { value: { subtle: {} }, configurable: true });
    win.caches = { open: () => Promise.resolve({ keys: () => Promise.resolve(new Array(kept)) }), delete: () => { kept = 0; return Promise.resolve(true); } };
    win.Worker = function (url) {
      const w = this; w.url = url; w.sent = []; heard.workers.push(w);
      w.terminate = () => { heard.gone++; w.over = true; };
      const back = (data) => setImmediate(() => { if (!w.over) w.onmessage({ data }); });
      w.postMessage = (m) => {
        w.sent.push(m);
        if (m.do === 'load') back({ say: 'ready' });
        if (m.do === 'end') back({ say: 'ended', turn: m.turn });
        if (m.do === 'fetch') { back({ say: 'progress', part: 0.5 }); kept = 4; back({ say: 'kept' }); }
      };
    };
  };
  const page = boot(o), win = page.win, T = win.Tasmee, st = () => T.trial.state();
  const api = Object.assign(page, {
    heard, st,
    /* «the voice is at this word, in a run that began at that one» */
    at: (from, to) => T.trial.hears({ say: 'place', turn: st().turn, state: 'locked', at: [st().at.s].concat(to), from: [st().at.s].concat(from) }),
    doubt: (id, state, what, at) => T.trial.hears({ say: 'doubt', turn: st().turn, id, state, what, at: [st().at.s].concat(at) }),
    async begin(ref) {
      win.App.actions['tasmee-open'](ref); await beat();
      win.App.actions['tasmee-start']();
      await until(() => st().mode === 'on');
      return api;
    },
    open: () => Array.from(st().words, (w, i) => (w.el.classList.contains('is-open') ? i : -1)).filter((i) => i !== -1)
  });
  return api;
}

test('a phone that cannot follow a voice is offered nothing of it', () => {
  const plain = boot({});
  assert.strictEqual(plain.win.Tasmee.able(), false, 'no microphone here');
  plain.win.App.go('hifz');
  assert.ok(plain.doc.getElementById('hifz-recite').hidden);
  assert.strictEqual(plain.doc.querySelector('[data-act="tasmee-open"]:not([hidden])'), null);
  /* the package in the stores before this one: to open the microphone there
     closes the app on an iPhone */
  const old = ears({ bridge: { platform: () => 'ios' } });
  assert.strictEqual(old.win.Tasmee.able(), false);
  const deaf = ears({ bridge: { platform: () => 'android', canHear: () => false } });
  assert.strictEqual(deaf.win.Tasmee.able(), false);
  const now = ears({ bridge: { platform: () => 'android', canHear: () => true } });
  assert.strictEqual(now.win.Tasmee.able(), true);
  /* its address, kept by a phone that had it or sent from one, still leads
     somewhere */
  assert.strictEqual(boot({ hash: '#tasmee' }).win.App.state.view, 'hifz');
  assert.strictEqual(ears({ hash: '#tasmee' }).win.App.state.view, 'tasmee');
});

test('who had the app before is told of it once, at an opening of its own', async () => {
  const p = ears({ storage: storage({ 'sunnati.days': JSON.stringify({ '2026-10-01': {} }) }) }), h = p.win.App.helpers;
  h.dismissBootSplash(true);
  p.win.Store.set('newsSeen', h.newsSteps.id);
  assert.strictEqual(h.maybeStartTour(), 'news');
  const steps = h.tourState.steps;
  assert.deepStrictEqual(Array.from(steps, (s) => s.title), ['الجديد في سُنّتي', 'التسميع']);
  click(p.win, p.doc.getElementById('tour-next'));
  await until(() => p.doc.getElementById('tour-title').textContent === 'التسميع');
  assert.ok(p.doc.getElementById('v-hifz').contains(p.doc.querySelector(steps[1].at)), 'the row stands on its screen');
  h.endTour();
  await until(() => !(p.win.history.state && p.win.history.state.tour));
  assert.strictEqual(h.maybeStartTour(), false);
  steps.forEach((s) => assert.ok(/^[^.]+\.$/.test(s.body) && !/[\u064B-\u0652]/.test(s.body), s.title));
  /* and to one new to the app it is not news */
  const fresh = ears();
  fresh.win.App.helpers.dismissBootSplash(true);
  assert.strictEqual(fresh.win.App.helpers.maybeStartTour(), 'first');
  assert.strictEqual(fresh.win.Store.get('tasmeeNewsSeen'), '1');
});

test('it is reached from the page of what is memorized, from a surah, from the review of the day and from a verse', () => {
  const { win, doc } = ears();
  const door = doc.getElementById('hifz-recite');
  win.App.go('hifz');
  assert.ok(!door.hidden);
  click(win, door);
  assert.strictEqual(win.App.state.view, 'tasmee');
  assert.strictEqual(doc.getElementById('tasmee-surah').value, '1', 'the Fatihah, to one who has recited nothing yet');
  win.App.actions['tasmee-open']('18:20');
  win.App.go('hifz');
  click(win, door);
  assert.deepStrictEqual(['surah', 'from', 'to'].map((k) => doc.getElementById('tasmee-' + k).value), ['18', '20', '29'], 'and after that, where he was');
  win.App.helpers.setHifz(67, 2);
  win.App.go('hifz');
  assert.ok(doc.querySelector('#hifz-review [data-act="tasmee-open"][data-ref="67"]'));
  click(win, doc.querySelector('[data-hifz="112"]'));
  click(win, doc.querySelector('#sheet [data-act="tasmee-open"]'));
  assert.strictEqual(win.App.state.view, 'tasmee');
  assert.strictEqual(doc.getElementById('tasmee-surah').value, '112');
  assert.strictEqual(doc.getElementById('tasmee-to').value, '4', 'a short surah is taken whole');
  win.App.actions['tasmee-open']('2:255');
  assert.strictEqual(doc.getElementById('tasmee-from').value, '255', 'from the verse');
  assert.strictEqual(doc.getElementById('tasmee-to').value, '264', 'and ten of them');
});

test('the passage stands covered, its words counted as the engine counts them', async () => {
  const p = ears();
  p.win.App.actions['tasmee-open']('18:1');
  assert.strictEqual(p.doc.querySelectorAll('#tasmee-body .ayah').length, 10);
  assert.strictEqual(p.doc.querySelectorAll('#tasmee-body .tw.is-open').length, 0);
  assert.strictEqual(p.doc.querySelector('#tasmee-body [data-ayah]'), null, 'and no tap opens a verse yet');
  assert.strictEqual(p.doc.querySelector('#tasmee-body .ayah-block').getAttribute('translate'), 'no');
  /* a sign of pause belongs to the word before it, and in three verses the
     mushaf joins what the engine counts as two */
  for (const [ref, n, split] of [['2:181', 13, 3], ['8:6', 11, 4], ['13:37', 19, null]]) {
    p.win.App.actions['tasmee-open'](ref);
    const a = +ref.split(':')[1], mine = p.st().words.filter((w) => w.a === a);
    assert.strictEqual(mine.length, n, ref);
    if (split) { await p.begin(ref); p.at([a, 1], [a, split + 1]); assert.strictEqual(p.st().here, split - 1, ref + ', its two are one'); }
  }
});

test('each word opens as it is said, and the bar says where the reader is', async () => {
  const p = await ears().begin('112');
  assert.strictEqual(p.heard.asked.length, 1);
  assert.deepStrictEqual(Object.assign({}, p.heard.asked[0].audio), { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false }, 'the voice as it is');
  assert.ok(p.doc.getElementById('voice').classList.contains('is-open'));
  assert.strictEqual(p.doc.getElementById('voice-sub').textContent, 'ابدأ القراءة');
  assert.ok(p.doc.getElementById('tasmee-set').hidden, 'the choices make room for the text');
  p.at([1, 1], [1, 1]); assert.deepStrictEqual(p.open(), [0]);
  p.at([1, 1], [1, 4]); assert.deepStrictEqual(p.open(), [0, 1, 2, 3], 'and what came before it in the same breath');
  p.at([1, 1], [2, 1]);
  assert.strictEqual(p.doc.getElementById('voice-title').textContent, 'سورة الإخلاص، آية 2');
  /* a place outside the passage, and one not sure of itself, open nothing */
  p.win.Tasmee.trial.hears({ say: 'place', turn: p.st().turn, state: 'locked', at: [113, 1, 2], from: [113, 1, 1] });
  p.win.Tasmee.trial.hears({ say: 'place', turn: p.st().turn, state: 'lost', at: null, from: null });
  assert.strictEqual(p.open().length, 5);
  assert.strictEqual(p.doc.getElementById('voice-sub').textContent, 'لم يتضح موضعك، أكمل القراءة');
  /* and what is said of a sitting that is over is not heard */
  p.win.Tasmee.trial.hears({ say: 'place', turn: p.st().turn - 1, state: 'locked', at: [112, 4, 1], from: [112, 1, 1] });
  assert.strictEqual(p.open().length, 5);
});

test('a reader who stops is shown the next word, and not while he says the basmala', async () => {
  const now = new Date(2026, 11, 25, 9);
  const p = ears({ now });
  await p.begin('112');
  const later = (s) => { now.setTime(now.getTime() + s * 1000); p.win.__setNow(now); p.win.Tasmee.trial.tick(); };
  const sound = (loud) => p.heard.node.port.onmessage({ data: new Float32Array(4800).fill(loud) });
  sound(0.0005);
  for (let i = 0; i < 5; i++) { sound(0.1); later(2); }
  assert.deepStrictEqual(p.open(), [], 'ten seconds of a voice before the first word');
  p.at([1, 1], [1, 2]);
  later(5); assert.strictEqual(p.open().length, 2);
  later(2); assert.deepStrictEqual(p.open(), [0, 1, 2], 'six seconds without a new word');
  assert.ok(p.st().words[2].el.classList.contains('is-shown'));
  later(3); assert.strictEqual(p.open().length, 3, 'one at a time');
  click(p.win, p.doc.querySelector('[data-act="tasmee-next"]'));
  assert.strictEqual(p.open().length, 4, 'or at once, when he asks');
  p.at([1, 1], [1, 4]);
  p.win.Store.set('tasmeeWait', 0);
  later(60); assert.strictEqual(p.open().length, 4, 'and never, for one who chose that');
});

test('a word drawn out is not a reader who stopped, nor is a phone that is slow to hear', async () => {
  const now = new Date(2026, 11, 25, 9);
  const p = ears({ now });
  await p.begin('112');
  const later = (s) => { now.setTime(now.getTime() + s * 1000); p.win.__setNow(now); p.win.Tasmee.trial.tick(); };
  const sound = (loud, of) => p.heard.node.port.onmessage({ data: new Float32Array(of || 4800).fill(loud) });
  const heard = (done) => p.win.Tasmee.trial.hears({ say: 'heard', turn: p.st().turn, done });
  sound(0.0005); heard(100);
  p.at([1, 1], [1, 2]);
  for (let s = 1; s <= 10; s++) { later(1); sound(0.1); heard(100 + s * 100); }
  assert.strictEqual(p.open().length, 2, 'ten seconds, and the voice never stopped');
  for (let s = 0; s < 6; s++) { later(1); sound(0.1); heard(1200 + s * 100); }
  assert.strictEqual(p.open().length, 3, 'in a room that is never quiet it comes later, and comes');
  /* seven seconds of sound that the phone has not reached yet */
  p.at([1, 1], [1, 3]);
  sound(0.0005, 48000 * 7);
  later(7); assert.strictEqual(p.open().length, 3, 'he may have said the next word in them');
  assert.match(p.doc.getElementById('voice-sub').textContent, /هاتفك يتأخر/, 'and he is told, beside the verse he is at');
  assert.match(p.doc.getElementById('voice-title').textContent, /آية 1$/);
  heard(8800);
  later(1); assert.strictEqual(p.open().length, 4, 'and once they are heard, he had not');
});

test('a verse left out stays covered and is named, until it is said', async () => {
  const p = await ears().begin('36:9');
  /* as the engine said it of a verse cut out of a recording: a word of the next
     verse first taken for the beginning of the one that is missing */
  p.at([9, 1], [9, 12]);
  p.at([9, 1], [10, 1]);
  p.doubt('a', 'suspected', 'skipped_passage', [10, 1]);
  p.at([11, 1], [11, 1]);
  const ten = p.st().words.filter((w) => w.a === 10);
  assert.ok(ten.every((w) => w.left && !w.said && !w.el.classList.contains('is-open')), 'none of it is taken as said');
  assert.strictEqual(p.doc.getElementById('voice-title').textContent, 'تركت الآية 10');
  p.at([11, 1], [11, 5]);
  p.at([10, 1], [10, ten.length]);
  assert.ok(ten.every((w) => w.said && !w.left && w.el.classList.contains('is-open')), 'he went back for it');
});

test('a word passed over in haste is not held against him, and one the engine is sure of is marked', async () => {
  const p = await ears().begin('18:1');
  p.at([1, 1], [1, 3]);
  p.at([1, 5], [1, 5]);
  assert.strictEqual(p.open().length, 5, 'a gap of one is more often the engine\'s');
  p.doubt('w', 'suspected', 'omitted_word', [1, 4]);
  assert.ok(!p.st().words[3].el.classList.contains('is-doubt'), 'most doubts are let go of');
  p.doubt('w', 'confirmed', 'omitted_word', [1, 4]);
  assert.ok(p.st().words[3].el.classList.contains('is-doubt') && p.st().words[3].el.classList.contains('is-open'));
  p.doubt('x', 'confirmed', 'wrong_word', [1, 5]);
  p.doubt('x', 'resolved', 'wrong_word', [1, 5]);
  assert.ok(!p.st().words[4].el.classList.contains('is-doubt'), 'he said it again rightly');
  p.doubt('y', 'confirmed', 'added_word', [1, 2]);
  assert.ok(!p.st().words[1].el.classList.contains('is-doubt'));
});

test('at the last word it closes by itself and says how it went, and a memorised surah is dated', async () => {
  const p = ears();
  p.win.App.helpers.setHifz(112, 2);
  const all = p.win.Store.get('hifz'); all[112].r = '2026-01-01'; p.win.Store.set('hifz', all);
  await p.begin('112');
  p.at([1, 1], [2, 2]);
  click(p.win, p.doc.querySelector('[data-act="tasmee-next"]'));
  p.at([1, 1], [4, 5]);
  await until(() => p.st().mode === 'end' && !p.doc.getElementById('tasmee-end').hidden, 4000);
  assert.strictEqual(p.heard.shut, 1, 'the microphone is shut');
  assert.ok(!p.doc.getElementById('voice').classList.contains('is-open'));
  const text = p.doc.getElementById('tasmee-end').textContent;
  assert.match(text, /قرأت من حفظك 4 آيات/);
  assert.match(text, /كلمات ظهرت لك قبل أن تقرأها: 1/);
  assert.match(text, /سجل التطبيق أنك راجعت السورة اليوم/);
  assert.match(text, /ولا يحكم على التشكيل والتجويد/, 'and what it does not do');
  assert.strictEqual(p.win.Store.get('hifz')[112].r, p.win.Store.dayKey());
  assert.deepStrictEqual(Object.assign({}, p.win.Store.get('tasmee')[112]), { d: p.win.Store.dayKey(), f: 1, t: 4, h: 1, l: 0 });
  assert.strictEqual(p.doc.querySelectorAll('#tasmee-body [data-ayah]').length, 4, 'and now a verse may be opened');
});

test('a verse that comes again and again is not taken for the last of the surah', async () => {
  const p = await ears().begin('55:67');
  p.at([67, 1], [67, 4]);
  p.at([76, 1], [76, 4]);
  await beat(1600);
  assert.strictEqual(p.st().mode, 'on');
});

test('stopped early it speaks of what was read alone, and stopped at once of nothing', async () => {
  const p = await ears().begin('36:1');
  p.at([1, 1], [3, 3]);
  click(p.win, p.doc.querySelector('[data-act="tasmee-stop"]'));
  await until(() => !p.doc.getElementById('tasmee-end').hidden);
  assert.match(p.doc.getElementById('tasmee-end').textContent, /قرأت من حفظك 3 آيات.*لم تحتج إلى مساعدة/s);
  assert.ok(p.st().words.slice(p.st().far + 1).every((w) => !w.el.classList.contains('is-open')), 'the rest is still his to recite');
  assert.strictEqual(p.win.Store.get('tasmee')[36].t, 3);
  click(p.win, p.doc.querySelector('[data-act="tasmee-on"]'));
  assert.strictEqual(p.doc.getElementById('tasmee-from').value, '11');
  await p.begin('36:1');
  click(p.win, p.doc.querySelector('[data-act="tasmee-stop"]'));
  assert.strictEqual(p.st().mode, 'set');
});

test('leaving the screen shuts the microphone and gives the memory back, and leaving the app rests it', async () => {
  const p = await ears().begin('112');
  p.at([1, 1], [1, 2]);
  Object.defineProperty(p.doc, 'hidden', { value: true, configurable: true });
  p.doc.dispatchEvent(new p.win.Event('visibilitychange'));
  assert.strictEqual(p.st().mode, 'rest');
  assert.strictEqual(p.heard.shut, 1);
  assert.strictEqual(p.doc.getElementById('voice-sub').textContent, 'توقف التسميع');
  Object.defineProperty(p.doc, 'hidden', { value: false, configurable: true });
  click(p.win, p.doc.getElementById('voice-rest'));
  await until(() => p.st().mode === 'on');
  assert.strictEqual(p.open().length, 2, 'and it goes on from where it was');
  p.win.App.go('home');
  assert.strictEqual(p.st().mode, 'set');
  assert.strictEqual(p.heard.shut, 2);
  assert.ok(p.heard.workers.every((w) => w.over));
  assert.ok(!p.doc.getElementById('voice').classList.contains('is-open'));
});

test('every word of it is said in the reader\'s language, and the Quran as it is', async () => {
  for (const tongue of ['en', 'fr', 'tr', 'id', 'ms', 'ur', 'fa', 'bn', 'ru', 'ha']) {
    const p = ears({ tongue }), table = {};
    const src = read('docs/i18n/' + tongue + '.js');
    Object.assign(table, JSON.parse(src.slice(src.indexOf('I18n.add(') + 9, src.lastIndexOf(');'))));
    p.win.Store.set('tasmee', { 36: { d: '2026-12-24', f: 1, t: 10, h: 0, l: 0 } });
    /* what of the page is still in Arabic words the tables hold, whatever letters the language is written in */
    const left = (id) => {
      const out = [], walk = p.doc.createTreeWalker(p.doc.getElementById(id), 4);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const t = n.textContent.trim();
        if (/[\u0600-\u06FF]/.test(t) && !n.parentElement.closest('[translate="no"]') && (!/^(ur|fa)$/.test(tongue) || (table[t] && table[t] !== t && !table['surah:' + t]))) out.push(t);
      }
      return out;
    };
    p.win.App.actions['tasmee-open']('36:9'); await beat(60);
    assert.deepStrictEqual(left('v-tasmee'), [], tongue + ', the choices');
    await p.begin('36:9');
    p.at([9, 1], [9, 12]); p.doubt('a', 'suspected', 'skipped_passage', [10, 1]); p.at([11, 1], [11, 2]);
    await beat(40);
    assert.deepStrictEqual(left('voice'), [], tongue + ', a verse left out');
    click(p.win, p.doc.querySelector('[data-act="tasmee-next"]'));
    click(p.win, p.doc.querySelector('[data-act="tasmee-stop"]'));
    await until(() => !p.doc.getElementById('tasmee-end').hidden); await beat(60);
    assert.deepStrictEqual(left('v-tasmee'), [], tongue + ', how it went');
    assert.ok(p.doc.querySelector('#tasmee-body .tw.is-open').textContent === 'وَجَعَلْنَا', tongue + ', the mushaf is left as it is');
  }
});

test('its files are asked for before the first time, and can be let go of', async () => {
  const p = ears({ files: false });
  p.win.App.actions['tasmee-open']('112');
  click(p.win, p.doc.getElementById('tasmee-start'));
  assert.strictEqual(p.heard.opened, 1, 'the sound is opened in the tap itself, or the iPhone keeps it shut');
  await until(() => p.doc.getElementById('tasmee-fetch'));
  assert.strictEqual(p.heard.asked.length, 0, 'the microphone is not asked for yet');
  assert.strictEqual(p.heard.closed, 1, 'and nothing is left open');
  assert.match(p.doc.getElementById('sheet').textContent, /فلا يحفظ صوتك ولا يرسله إلى أحد/);
  click(p.win, p.doc.getElementById('tasmee-fetch'));
  await until(() => !p.doc.getElementById('sheet').classList.contains('is-open'));
  p.win.App.go('settings');
  await until(() => p.doc.querySelector('#saved-audio [data-act="tasmee-forget"]'));
  click(p.win, p.doc.querySelector('[data-act="tasmee-forget"]'));
  click(p.win, p.doc.querySelector('[data-act="tasmee-forget-now"]'));
  await until(() => !p.doc.querySelector('#saved-audio [data-act="tasmee-forget"]'));
});

test('a reader who does not allow the microphone is told where to', async () => {
  const p = ears({ allow: false });
  p.win.App.actions['tasmee-open']('112');
  click(p.win, p.doc.getElementById('tasmee-start'));
  await until(() => /الميكروفون/.test(p.doc.getElementById('toast').textContent));
  assert.strictEqual(p.st().mode, 'set');
  assert.ok(!p.doc.getElementById('tasmee-start').disabled);
});

test('the engine is whole, keeps no count of its use, and is kept apart from the app', () => {
  const worker = read('docs/js/tasmee-worker.js'), sw = read('docs/sw.js'), page = read('docs/js/tasmee.js');
  const files = Array.from(worker.matchAll(/f: '([^']+)', size: (\d+), sum: '([0-9a-f]{64})'/g));
  assert.strictEqual(files.length, 4);
  let all = 0;
  files.forEach(function ([, name, size, sum]) {
    const body = fs.readFileSync(path.join(DOCS, 'tasmee', name));
    assert.strictEqual(body.length, +size, name);
    assert.strictEqual(crypto.createHash('sha256').update(body).digest('hex'), sum, name);
    all += body.length;
  });
  assert.strictEqual(Math.round(all / 1e6), +/SIZE = ar\((\d+)\)/.exec(page)[1], 'and as large as the reader is told');
  assert.ok(/telemetry: false/.test(worker), 'the count its makers keep is off');
  const store = /STORE = '([^']+)'/.exec(worker)[1];
  assert.ok(page.indexOf("'" + store + "'") !== -1 && sw.indexOf("TASMEE_STORE = '" + store + "'") !== -1 && /name === TASMEE_STORE/.test(sw));
  ['js/tasmee.js', 'js/tasmee-worker.js', 'js/tasmee-mic.js'].forEach((f) => assert.ok(sw.indexOf("'./" + f + "'") !== -1, f));
  const notice = read('docs/tasmee/NOTICE.txt');
  ['Tilawa', 'yazinsai', 'Tanzil', 'Microsoft Corporation'].forEach((n) => assert.ok(notice.indexOf(n) !== -1, n));
  assert.ok(read('docs/index.html').indexOf('https://github.com/yazinsai/tilawa') !== -1, 'and it is named among the sources');
});

test('its files are kept once each and only whole, and a line cut off goes on from where it was', async () => {
  const kept = new Map(), said = [], asked = [];
  let cut = 'check.onnx.gz';
  const self = { postMessage: (m) => said.push(m), BigInt64Array, location: { href: 'https://sunnati.3li.info/js/tasmee-worker.js' } };
  vm.runInNewContext(read('docs/js/tasmee-worker.js'), {
    self, crypto: globalThis.crypto, Response, Blob, URL, Promise, Uint8Array, ArrayBuffer,
    caches: { open: () => Promise.resolve({ match: (k) => Promise.resolve(kept.get(k)), put: (k, r) => { kept.set(k, r); return Promise.resolve(); } }) },
    fetch: (url) => {
      const name = url.split('/').pop(), body = fs.readFileSync(path.join(DOCS, 'tasmee', name));
      asked.push(name);
      return Promise.resolve(new Response(name === cut ? body.subarray(0, body.length - 9) : body));
    }
  });
  const over = async () => { said.length = 0; self.onmessage({ data: { do: 'fetch' } }); await until(() => said.some((m) => m.say === 'kept' || m.say === 'failed'), 20000); return said[said.length - 1]; };
  const first = await over();
  assert.strictEqual(first.say, 'failed');
  assert.match(first.why, /check\.onnx\.gz is not whole/);
  assert.deepStrictEqual([...kept.keys()], ['../tasmee/follow.onnx.gz'], 'nothing is kept of the one that was cut');
  cut = '';
  assert.strictEqual((await over()).say, 'kept');
  assert.deepStrictEqual(asked, ['follow.onnx.gz', 'check.onnx.gz', 'check.onnx.gz', 'words.json.gz', 'ort.wasm.gz'], 'the first is not asked for again');
  const parts = said.filter((m) => m.say === 'progress').map((m) => m.part);
  assert.ok(parts.length >= 4 && parts.every((x, i) => !i || x >= parts[i - 1]) && parts[parts.length - 1] === 1, 'and the meter only goes forward');
});

test('the worker of the page keeps no second copy of them', () => {
  const listeners = {}, nothing = () => Promise.resolve();
  const ctx = { location: new URL('https://sunnati.3li.info/sw.js'), Request, Response, URL, Promise, setTimeout, fetch: () => new Promise(() => {}),
    caches: { open: () => new Promise(() => {}), match: nothing, keys: () => Promise.resolve([]), delete: nothing } };
  ctx.self = { addEventListener: (t, fn) => { listeners[t] = fn; }, location: ctx.location, clients: { claim: nothing }, skipWaiting() {} };
  vm.runInNewContext(read('docs/sw.js'), ctx);
  const answers = (url) => { let got = false; listeners.fetch({ request: new Request(url), respondWith: () => { got = true; } }); return got; };
  fs.readdirSync(path.join(DOCS, 'tasmee')).forEach(function (f) {
    assert.strictEqual(answers('https://sunnati.3li.info/tasmee/' + f), !/\.gz$/.test(f), f);
  });
});

test('the microphone is asked for by the packages for this alone, and both policies say so', () => {
  const java = read('android/app/src/main/java/com/eworldq8/sunnati/MainActivity.java');
  assert.match(java, /RESOURCE_AUDIO_CAPTURE\.equals\(asked\[0\]\)/);
  assert.match(java, /asked\.length != 1/, 'never the camera with it');
  assert.ok(java.indexOf('"sunnati.3li.info".equals(request.getOrigin().getHost())') !== -1);
  assert.match(read('android/app/src/main/java/com/eworldq8/sunnati/Bridge.java'), /public boolean canHear\(\)/);
  const swift = read('ios/Sunnati/ReaderController.swift');
  assert.match(swift, /requestMediaCapturePermissionFor[\s\S]*?type == \.microphone \? \.grant : \.deny/);
  assert.ok(swift.indexOf('canHear: function () { return true; }') !== -1);
  const plist = read('ios/Sunnati/Info.plist');
  assert.ok(plist.indexOf('NSMicrophoneUsageDescription') !== -1 && plist.indexOf('NSCameraUsageDescription') === -1);
  ['ar', 'bn', 'en', 'fa', 'fr', 'ha', 'id', 'ms', 'ru', 'tr', 'ur'].forEach((l) =>
    assert.match(read('ios/Sunnati/' + l + '.lproj/InfoPlist.strings'), /"NSMicrophoneUsageDescription" = "[^"]{30,}";/, l));
  assert.match(read('docs/privacy.html'), /<b>الميكروفون<\/b>[\s\S]*<b>الميكروفون<\/b>/);
  assert.match(read('docs/privacy-en.html'), /<b>Microphone<\/b>[\s\S]*<b>Microphone<\/b>/);
});
