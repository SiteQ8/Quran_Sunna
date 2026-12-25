/* Reciting from memory. The passage stands covered, and each word of it opens as
   the reader says it. One who stops is shown the next word after a while, or at
   once if he asks for it, and a verse passed over stays covered and is named.

   Nothing here judges a recitation. A word is known by its letters, and its
   vowels and its tajweed are for a teacher to hear, which the reader is told.

   What listens is tasmee-worker.js, in the phone itself. The sound is let go of
   as it is heard, and is neither kept nor sent. Its files are fetched the first
   time, once, and only when the reader asks. */
(function (window, document) {
  'use strict';

  var App = window.App;
  var Store = window.Store;
  var K = App && App.kit;
  if (!K) return;
  var $ = K.$, esc = K.esc, ar = K.ar, icon = K.icon, toast = K.toast;
  var H = App.helpers;

  var FILES = 'sunnati-tasmee-1';   // as tasmee-worker.js and sw.js name it
  var SIZE = ar(37) + ' م.ب';
  /* a longer passage is recited a part at a time */
  var PART = 10;
  var WAITS = [[4, 'بعد 4 ثوان'], [6, 'بعد 6 ثوان'], [10, 'بعد 10 ثوان'], [0, 'لا تظهر']];

  /* ---------------- what the phone can do ---------------- */

  var know = null;

  /* The smallest program that adds two vectors: a browser from before them
     cannot run the engine. */
  function vectors() {
    try {
      return window.WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]));
    } catch (e) { return false; }
  }

  function able() {
    if (know !== null) return know;
    var app = K.bridge();
    /* A package from before this one never asked for the microphone, and on the
       iPhone to open it there closes the app. */
    if (app) {
      try { if (!app.canHear || !app.canHear()) return (know = false); } catch (e) { return (know = false); }
    }
    var ears = window.navigator && window.navigator.mediaDevices;
    /* it takes some two hundred and fifty megabytes while it listens, which a
       phone of one gigabyte has not to give */
    if (window.navigator && window.navigator.deviceMemory < 2) return (know = false);
    know = !!(ears && ears.getUserMedia && (window.AudioContext || window.webkitAudioContext) && window.AudioWorkletNode &&
      window.Worker && window.caches && window.DecompressionStream && window.BigInt64Array && window.structuredClone &&
      window.crypto && window.crypto.subtle && window.WebAssembly && vectors());
    return know;
  }

  /* ---------------- the passage ---------------- */

  var at = null;        // { s, f, t }: the surah, and from which verse to which
  var mode = 'set';     // set, load, on, rest, end
  /* each { a: its verse, el } and what became of it: said, shown before it was
     said, left behind by the voice, or in doubt, not heard in its place or
     heard as another */
  var words = [];
  var place = {};       // the engine's own count, 'verse:word', to a place in words
  var here = -1, far = -1;

  function verses(s) { return (K.surahMeta(s) || { ay: 1 }).ay; }

  function whole(s) { return { s: s, f: 1, t: verses(s) <= PART * 3 ? verses(s) : PART }; }

  /* where the reader left off, or what is due for review, or the Fatihah */
  function passage() {
    if (at) return at;
    var kept = Store.get('tasmeeAt');
    var due = H.hifzDue && H.hifzDue();
    at = kept && kept.s >= 1 && kept.s <= 114 ? { s: kept.s, f: kept.f, t: kept.t } : whole(due ? due.n : 1);
    return at;
  }

  function choose(s, f, t) {
    var most = verses(s);
    f = Math.max(1, Math.min(most, f));
    at = { s: s, f: f, t: Math.max(f, Math.min(most, t)) };
    Store.set('tasmeeAt', at);
  }

  function name(s) { return 'سورة ' + (K.surahMeta(s) || {}).ar; }
  function span(of) {
    of = of || at;
    return of.f === of.t ? 'آية ' + ar(of.f) : 'من آية ' + ar(of.f) + ' إلى ' + ar(of.t);
  }

  /* a sign of pause stands apart in the text and belongs to the word before it */
  var SIGN = /^[\u06d6-\u06ed\u08d3-\u08ff\u0610-\u061a]+$/;
  /* one word in the mushaf that the engine counts as two, in three verses */
  var TWO = /^بَعْدَمَا$/;

  function draw() {
    var body = $('tasmee-body');
    if (!body) return;
    var M = window.Mushaf;
    words = []; place = {}; here = far = -1;
    if (!M || !M.ready()) { body.innerHTML = ''; return; }
    var html = '';
    for (var a = at.f; a <= at.t; a++) {
      var said = M.ayah(at.s, a).split(/\s+/).filter(Boolean).reduce(function (list, w) {
        if (SIGN.test(w) && list.length) list[list.length - 1] += ' ' + w; else list.push(w);
        return list;
      }, []);
      var n = 0;
      html += '<span class="ayah" data-a="' + a + '">' + said.map(function (w, i) {
        for (var k = TWO.test(w) ? 2 : 1; k; k--) place[a + ':' + (++n)] = words.length;
        words.push({ a: a });
        var word = '<span class="tw">' + esc(w) + '</span>';
        /* the number holds to the last word, as in the mushaf */
        return i < said.length - 1 ? word : '<span class="ayah-end">' + word + '\u00a0<span class="ayah-num" data-n="' + H.mushafDigits(a) + '" aria-label="آية ' + a + '"></span></span>';
      }).join(' ') + '</span> ';
    }
    body.innerHTML = '<div class="ayah-block"' + K.SAID + '>' + html + '</div>';
    [].forEach.call(body.querySelectorAll('.tw'), function (el, i) { words[i].el = el; });
  }

  function paint(i) {
    var w = words[i];
    if (!w || !w.el) return;
    w.el.className = 'tw' + (w.said || w.shown ? ' is-open' : '') + (w.shown ? ' is-shown' : '') +
      (w.left && !w.said ? ' is-left' : '') + (w.doubt ? ' is-doubt' : '') + (i === here && mode === 'on' ? ' is-now' : '');
  }

  /* ---------------- following ---------------- */

  var moved = 0;        // when a word last opened that was not open before
  var given = 0, done = 0;   // milliseconds of sound handed over, and how much of it was heard

  /* a slow phone is still at what was said a while ago */
  function behind() { return Math.max(0, given - done); }
  var begun = -1;       // where the run being followed began
  var skips = {};       // what the engine says was passed over, by its own number
  var told = {};        // the verses already named as left out
  var closing = null;

  /* The voice has reached the word at i, and all from the word at `from` has
     been said in one run. A run that begins further on than the farthest word
     left something out, and one that begins before it goes back for it. A gap
     of a word or two is more often the engine's than the reader's, and is left
     for it to make sure of (doubted). */
  function reached(from, i) {
    var was = here, news = i > far, first;
    if (from > i) from = i;
    first = from > far + 1 && from - far <= 3 ? far + 1 : from;
    if (from !== begun && first > far + 1) cover(far + 1, first - 1);
    begun = from;
    for (var k = first; k <= i; k++) {
      var w = words[k];
      if (w.said) continue;
      if (!w.shown) news = true;
      w.said = true; w.left = false;
      paint(k);
    }
    if (news) moved = Date.now();
    here = i;
    far = Math.max(far, i);
    paint(was); paint(i);
    passedOver();
    say();
    keepInSight();
    window.clearTimeout(closing); closing = null;
    /* The end is the last word, unless a good part was never said: a verse that
       comes again and again in a surah can be taken for its last. */
    if (i === words.length - 1) {
      var open = words.filter(function (w) { return w.said || w.shown; }).length;
      closing = window.setTimeout(finish, open > words.length * 0.7 ? 1200 : 8000);
    }
  }

  function cover(from, to) {
    for (var k = Math.max(0, from); k <= to; k++) {
      words[k].said = false; words[k].left = true;
      paint(k);
    }
  }

  function passedOver() {
    Object.keys(skips).forEach(function (id) {
      if (skips[id] < begun) { cover(skips[id], begun - 1); delete skips[id]; }
    });
    var fresh = versesLeft().filter(function (a) { return !told[a]; });
    if (!fresh.length) return;
    fresh.forEach(function (a) { told[a] = true; });
    K.buzz(30);
    notice(leftWords(fresh));
  }

  /* the verses of which nothing was said, short of the farthest word */
  function versesLeft() {
    var all = {}, some = {};
    words.forEach(function (w, i) {
      if (i > far) return;
      all[w.a] = true;
      if (!w.left || w.said) some[w.a] = true;
    });
    return Object.keys(all).filter(function (a) { return !some[a]; }).map(Number);
  }

  function leftWords(list) {
    return list.length === 1 ? 'تركت الآية ' + ar(list[0]) : 'آيات تركتها: ' + list.map(ar).join('، ');
  }

  /* What the engine doubts of what it heard. It lets go of most doubts by the
     next verse, so a word is marked once it is sure of it, and what was passed
     over is covered when the voice has gone on beyond it. */
  function doubted(m) {
    var i = m.at[0] === at.s ? place[m.at[1] + ':' + m.at[2]] : undefined;
    if (i === undefined) return;
    if (m.what === 'skipped_passage') {
      if (m.state === 'suspected') { skips[m.id] = i; passedOver(); }
    } else if (m.what !== 'added_word' && (m.state === 'confirmed' || words[i].doubt)) {
      words[i].doubt = m.state === 'confirmed';
      paint(i);
    }
  }

  /* the next word not yet open, after the last one said */
  function next() {
    for (var k = far + 1; k < words.length; k++) if (!words[k].shown) return k;
    return -1;
  }

  function showNext() {
    var k = next();
    moved = Date.now();
    if (k === -1) return;
    words[k].shown = true;
    paint(k);
    keepInSight(k);
  }

  function keepInSight(i) {
    var w = words[i === undefined ? here : i];
    if (!w || !w.el || !w.el.getBoundingClientRect) return;
    var box = w.el.getBoundingClientRect(), high = window.innerHeight;
    if (box.top > high * 0.18 && box.bottom < high * 0.62) return;
    window.scrollTo({ top: Math.max(0, window.pageYOffset + box.top - high * 0.32), behavior: document.documentElement.classList.contains('less-motion') ? 'auto' : 'smooth' });
  }

  /* ---------------- the bar ---------------- */

  var said = null;      // a word over the usual one, for a few seconds

  function notice(text) {
    said = { text: text, till: Date.now() + 5000 };
    say();
  }

  function say() {
    if (!$('voice-title')) return;
    /* written as the rest of the app says a surah and its verse, in one line,
       since a language may put the word for surah after its name */
    var sm = K.surahMeta(at.s) || {}, from = here === -1 ? at.f : words[here].a, to = here === -1 ? at.t : from;
    var now = said && said.till > Date.now() ? said.text
      : from === to ? 'سورة ' + sm.ar + '، آية ' + ar(from) : 'سورة ' + sm.ar + '، من آية ' + ar(from) + ' إلى ' + ar(to);
    var how = mode === 'rest' ? 'توقف التسميع'
      : behind() > 4000 ? 'هاتفك يتأخر عن قراءتك، اقرأ على مهل'
      : here === -1 ? 'ابدأ القراءة'
      : lost ? 'لم يتضح موضعك، أكمل القراءة' : 'التطبيق يتابعك';
    if ($('voice-title').textContent !== now) $('voice-title').textContent = now;
    if ($('voice-sub').textContent !== how) $('voice-sub').textContent = how;
  }

  function bar(open) {
    var el = $('voice');
    if (!el) return;
    el.classList.toggle('is-open', open);
    document.documentElement.style.setProperty('--player-room', open ? el.offsetHeight + 'px' : '0px');
    if (!open) return;
    $('voice-rest').innerHTML = icon(mode === 'rest' ? 'mic' : 'pause');
    $('voice-rest').setAttribute('aria-label', mode === 'rest' ? 'أكمل التسميع' : 'إيقاف مؤقت');
    level(0);
    say();
  }

  function level(x) {
    var el = $('voice-level');
    if (el) el.style.transform = 'scaleX(' + Math.max(0, Math.min(1, x)).toFixed(2) + ')';
  }

  /* ---------------- the microphone ---------------- */

  var mic = null;

  /* The voice as it is: a phone cleans a call for the ear of another, and takes
     some of the letters with the noise. */
  var PLAIN = { audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false } };

  /* what the sound comes through is opened in the tap itself, as the iPhone
     asks, before anything that has to be waited for */
  function newSound() {
    var Context = window.AudioContext || window.webkitAudioContext, ctx = new Context();
    if (ctx.resume) ctx.resume().catch(function () { /* asked again once there is a voice */ });
    return ctx;
  }

  function openMic(ctx) {
    var made = { ctx: ctx };
    return window.navigator.mediaDevices.getUserMedia(PLAIN).then(function (stream) {
      made.stream = stream;
      stream.getTracks().forEach(function (t) { t.onended = function () { if (mic === made) rest(); }; });
      return made.ctx.audioWorklet.addModule('js/tasmee-mic.js');
    }).then(function () {
      made.node = new window.AudioWorkletNode(made.ctx, 'tasmee-mic', { numberOfOutputs: 0 });
      made.node.port.onmessage = function (e) { if (mic === made) heard(e.data, made.ctx.sampleRate); };
      made.ctx.createMediaStreamSource(made.stream).connect(made.node);
      return made.ctx.resume ? made.ctx.resume() : null;
    }).then(function () { return made; }, function (e) { shut(made); throw e; });
  }

  function shut(one) {
    if (!one) return;
    if (one.stream) one.stream.getTracks().forEach(function (t) { t.onended = null; t.stop(); });
    try { one.ctx.close(); } catch (e) { /* closed already */ }
  }

  var room = 0, voice = 0;      // how loud the room is by itself, and when a voice was last over it

  function heard(sound, rate) {
    if (mode !== 'on') return;
    var sum = 0;
    for (var i = 0; i < sound.length; i += 4) sum += sound[i] * sound[i];
    var loud = Math.log(Math.sqrt(sum / (sound.length / 4)) + 1e-6) / Math.LN10 * 20;
    room = Math.min(loud, room + 0.05);
    if (loud > room + 12) voice = Date.now();
    /* from a whisper to a voice raised, on a scale the ear would draw */
    level((loud + 55) / 40);
    given += sound.length / rate * 1000;
    worker.postMessage({ do: 'sound', sound: sound, rate: rate }, [sound.buffer]);
  }

  /* ---------------- the engine ---------------- */

  var worker = null, ready = null, turn = 0, lost = false;

  function wake() {
    if (ready) return ready;
    ready = new Promise(function (ok, no) {
      worker = new window.Worker('js/tasmee-worker.js');
      worker.onmessage = function (e) {
        var m = e.data;
        if (m.say === 'ready') { ok(); return; }
        if (m.say === 'failed' && m.at === 'load') { no(new Error(m.why)); return; }
        hears(m);
      };
      worker.onerror = function () { no(new Error('the worker did not start')); };
      worker.postMessage({ do: 'load' });
    });
    ready.catch(function () { sleep(); });
    return ready;
  }

  function sleep() {
    if (worker) worker.terminate();
    worker = null; ready = null;
  }

  function hears(m) {
    if (m.turn !== undefined && m.turn !== turn) return;
    if (m.say === 'place') {
      var there = m.state === 'locked' && m.at && m.at[0] === at.s ? place[m.at[1] + ':' + m.at[2]] : undefined;
      if (there === undefined) { if (far !== -1) { lost = m.state !== 'locked'; say(); } return; }
      lost = false;
      var from = m.from && m.from[0] === at.s ? place[m.from[1] + ':' + m.from[2]] : undefined;
      reached(from === undefined ? (m.from && far === -1 ? 0 : there) : from, there);
    }
    if (m.say === 'doubt') doubted(m);
    if (m.say === 'heard') done = m.done;
    if (m.say === 'ended') show();
    if (m.say === 'failed') { quit(); render(); toast('توقف التسميع، ابدأه من جديد'); }
  }

  /* ---------------- a sitting ---------------- */

  var clock = null;

  function tick() {
    if (mode !== 'on') return;
    /* he may say the isti'adha and the basmala before the first word */
    if (far === -1 && Date.now() - voice < 2500) moved = Date.now();
    var wait = +Store.get('tasmeeWait') * 1000;
    var still = Date.now() - moved - behind();
    /* A word drawn out in a slow recitation may take longer than that by itself,
       so the next is shown once the voice has stopped. A room that is never
       quiet would keep it for ever, and there it comes later. */
    var quiet = Date.now() - voice > 1200;
    if (wait && still > (quiet ? wait : wait * 2.5)) showNext();
    say();
  }

  function start() {
    if (mode === 'load' || mode === 'on') return;
    H.stopRecite && H.stopRecite();
    K.stopAudio();
    var ctx = newSound();
    kept().then(function (have) { if (have) { begin(ctx); return; } shut({ ctx: ctx }); askForFiles(); });
  }

  function begin(ctx) {
    mode = 'load';
    $('tasmee-end').innerHTML = '';
    render();
    var ears = openMic(ctx);
    ears.catch(function () { /* told below */ });
    wake().then(function () { return ears; }).then(function (made) {
      if (mode !== 'load') { shut(made); return; }
      mic = made; mode = 'on'; turn++;
      given = done = 0; lost = false; begun = -1; said = null; skips = {}; told = {};
      moved = Date.now(); room = 0; voice = 0;
      draw();
      worker.postMessage({ do: 'start', turn: turn, surah: at.s, from: at.f, to: at.t });
      render();
      H.keepAwake();
      clock = window.setInterval(tick, 500);
      window.scrollTo(0, 0);
    }, function (e) {
      ears.then(shut, function () {});
      mode = 'set';
      render();
      toast(e && /NotAllowed|Permission|Security/i.test(e.name + e.message) ? 'اسمح للتطبيق باستعمال الميكروفون من إعدادات الهاتف' : 'تعذر بدء التسميع، حاول مرة أخرى');
    });
  }

  /* put off for a while, by the reader or by a call, and gone on with */
  function rest() {
    if (mode !== 'on') return;
    mode = 'rest';
    shut(mic); mic = null;
    H.releaseAwake();
    paint(here);
    bar(true);
  }

  function goOn() {
    if (mode !== 'rest') return;
    openMic(newSound()).then(function (made) {
      if (mode !== 'rest') { shut(made); return; }
      mic = made; mode = 'on'; moved = Date.now();
      H.keepAwake();
      paint(here);
      bar(true);
    }, function () { toast('تعذر فتح الميكروفون'); });
  }

  /* the last word was said, or the reader has had enough */
  function finish() {
    if (mode !== 'on' && mode !== 'rest') return;
    window.clearTimeout(closing); window.clearInterval(clock);
    closing = null;
    shut(mic); mic = null;
    H.releaseAwake();
    mode = 'end';
    bar(false);
    if (far === -1) { quit(); render(); return; }
    worker.postMessage({ do: 'end', turn: turn });
  }

  /* left in the middle: nothing is kept of it */
  function quit() {
    window.clearTimeout(closing); window.clearInterval(clock);
    closing = null;
    shut(mic); mic = null;
    if (mode === 'on' || mode === 'rest') H.releaseAwake();
    if (worker && mode !== 'set') worker.postMessage({ do: 'leave' });
    turn++;
    mode = 'set';
    bar(false);
  }

  /* ---------------- how it went ---------------- */

  function show() {
    if (mode !== 'end') return;
    /* the passage is read to where the voice reached, and what is after it was
       never begun */
    var upto = words.slice(0, far + 1);
    var gone = versesLeft();
    var read = upto.filter(function (w, i) { return !i || upto[i - 1].a !== w.a; }).length - gone.length;
    var helped = words.filter(function (w) { return w.shown; }).length;
    var unsure = upto.filter(function (w) { return w.doubt || (w.left && !w.said && gone.indexOf(w.a) === -1); }).length;

    var log = Object.assign({}, Store.get('tasmee') || {});
    log[at.s] = { d: Store.dayKey(), f: at.f, t: words[far].a, h: helped, l: gone.length };
    Store.set('tasmee', log);
    /* a surah he has memorised, read to its end, has had its review */
    var known = (Store.get('hifz') || {})[at.s];
    var marked = far === words.length - 1 && at.f === 1 && at.t === verses(at.s) && !!known && known.st === 2;
    if (marked) H.setHifz(at.s, 2, true);

    /* what is marked in the text stands beside its mark */
    var shown = '<i class="tasmee-key is-shown"></i>', line = '<i class="tasmee-key"></i>';
    var rows = [[icon('check'), 'قرأت من حفظك ' + K.ayat(read, true)]];
    if (gone.length) rows.push([line, leftWords(gone)]);
    if (unsure) rows.push([line, 'كلمات تحتاج إلى مراجعة: ' + ar(unsure)]);
    if (helped) rows.push([shown, 'كلمات ظهرت لك قبل أن تقرأها: ' + ar(helped)]);
    if (!gone.length && !helped && !unsure) rows.push([icon('star'), 'لم تحتج إلى مساعدة، بارك الله في حفظك']);
    if (marked) rows.push([icon('calendar'), 'سجل التطبيق أنك راجعت السورة اليوم']);
    $('tasmee-end').innerHTML = '<div class="card-head"><h2>' + icon('mic') + esc(name(at.s)) + '</h2><span class="badge">' + esc(span()) + '</span></div>' +
      '<ul class="tasmee-lines">' + rows.map(function (r) { return '<li>' + r[0] + '<span>' + esc(r[1]) + '</span></li>'; }).join('') + '</ul>' +
      '<div class="mark-choices"><button class="btn btn-primary" data-act="tasmee-again">' + icon('refresh') + 'أعد التسميع</button>' +
      (at.t < verses(at.s)
        ? '<button class="btn btn-ghost" data-act="tasmee-on">' + icon('book') + 'الآيات التالية</button>'
        : '<button class="btn btn-ghost" data-surah="' + at.s + '">' + icon('book') + 'افتحها في المصحف</button>') + '</div>' +
      '<p class="setting-note">يتابع التطبيق الكلمات ولا يحكم على التشكيل والتجويد، وقد يخطئ في سماعه، فاعرض حفظك على معلم متقن</p>';
    /* now a verse may be opened, as anywhere in the mushaf */
    [].forEach.call($('tasmee-body').querySelectorAll('.ayah'), function (el) {
      if (+el.getAttribute('data-a') <= words[far].a) el.setAttribute('data-ayah', at.s + ':' + el.getAttribute('data-a'));
    });
    words.forEach(function (w, i) { paint(i); if (i <= far) w.el.classList.add('is-open'); });
    render();
    window.scrollTo(0, 0);
  }

  /* ---------------- the files ---------------- */

  function kept() {
    return window.caches.open(FILES).then(function (store) { return store.keys(); })
      .then(function (list) { return list.length >= 4; }, function () { return false; });
  }

  function askForFiles() {
    K.openSheet('قبل أول تسميع',
      '<ul class="tasmee-lines">' +
      '<li>' + icon('shield') + '<span>يتابع التطبيق قراءتك داخل هاتفك، فلا يحفظ صوتك ولا يرسله إلى أحد</span></li>' +
      '<li>' + icon('info') + '<span>يعرف الكلمات ولا يحكم على التشكيل والتجويد، وهو مع الكبار أدق منه مع الأطفال</span></li>' +
      '<li>' + icon('download') + '<span>يحتاج إلى تحميل ملفاته مرة واحدة، وحجمها ' + esc(SIZE) + '</span></li></ul>' +
      '<div class="meter" id="tasmee-meter" hidden><span style="width:0"></span></div>' +
      '<button class="btn btn-primary btn-block" id="tasmee-fetch" data-act="tasmee-fetch">' + icon('download') + 'ابدأ التحميل</button>');
  }

  var fetching = null;

  function fetchFiles() {
    if (fetching) return;
    var btn = $('tasmee-fetch'), meter = $('tasmee-meter');
    if (btn) { btn.disabled = true; btn.textContent = 'يجري التحميل'; }
    if (meter) meter.hidden = false;
    fetching = new window.Worker('js/tasmee-worker.js');
    var over = function () { if (fetching) fetching.terminate(); fetching = null; };
    fetching.onmessage = function (e) {
      var m = e.data;
      if (m.say === 'progress' && $('tasmee-meter')) $('tasmee-meter').firstChild.style.width = Math.round(m.part * 100) + '%';
      if (m.say === 'kept') { over(); if ($('tasmee-fetch')) K.closeSheet(); toast('اكتمل التحميل، ابدأ التسميع متى شئت'); if (App.state.view === 'tasmee') wake().catch(function () {}); }
      if (m.say === 'failed') { over(); if ($('tasmee-fetch')) askForFiles(); toast('لم يكتمل التحميل، تأكد من الاتصال وأعد المحاولة'); }
    };
    fetching.postMessage({ do: 'fetch' });
  }

  /* among the recitations kept in the phone, where they can be let go of */
  function savedRow(host) {
    if (!able()) return;
    kept().then(function (have) {
      if (!have || !host.isConnected || host.querySelector('[data-act="tasmee-forget"]')) return;
      host.insertAdjacentHTML('beforeend', '<div class="row" style="margin-top:12px"><span class="row-mark">' + icon('mic') + '</span><span class="row-body">' +
        '<span class="row-title">ملفات التسميع</span><span class="row-note">' + esc(SIZE) + '</span></span>' +
        '<button class="btn btn-ghost" data-act="tasmee-forget" aria-label="احذف">' + icon('close') + '</button></div>');
    });
  }

  /* ---------------- the screen ---------------- */

  function options(from, to, on) {
    var out = '';
    for (var i = from; i <= to; i++) out += '<option value="' + i + '"' + (i === on ? ' selected' : '') + '>' + ar(i) + '</option>';
    return out;
  }

  function render() {
    if (!$('v-tasmee')) return;
    passage();
    if (mode === 'set' || mode === 'load') {
      $('tasmee-surah').innerHTML = window.SURAHS.map(function (m) {
        return '<option value="' + m.n + '"' + (m.n === at.s ? ' selected' : '') + '>' + esc(m.ar) + '</option>';
      }).join('');
      $('tasmee-from').innerHTML = options(1, verses(at.s), at.f);
      $('tasmee-to').innerHTML = options(at.f, verses(at.s), at.t);
      $('tasmee-wait').innerHTML = WAITS.map(function (w) {
        return '<option value="' + w[0] + '"' + (w[0] === +Store.get('tasmeeWait') ? ' selected' : '') + '>' + esc(w[1]) + '</option>';
      }).join('');
      K.enhance();
      /* its button says a surah's name, which some languages write otherwise
         than the same word elsewhere, الفجر and the prayer */
      $('tasmee-surah').parentNode.setAttribute('data-tr', 'surah');
      K.syncPickers();
      draw();
    }
    var last = (Store.get('tasmee') || {})[at.s];
    $('tasmee-last').hidden = !last;
    if (last) $('tasmee-last').textContent = 'آخر تسميع ' + H.whenItFalls(new Date(last.d + 'T12:00')) + '، ' + span(last);
    $('tasmee-start').disabled = mode === 'load';
    $('tasmee-start').innerHTML = mode === 'load' ? 'لحظات ويبدأ التسميع' : icon('mic') + 'ابدأ التسميع';
    $('tasmee-set').hidden = mode !== 'set' && mode !== 'load';
    $('tasmee-end').hidden = mode !== 'end' || !$('tasmee-end').firstChild;
    $('tasmee-body').classList.toggle('is-over', mode === 'end');
    bar(mode === 'on' || mode === 'rest');
  }
  App.render.tasmee = function () {
    if (mode === 'end') mode = 'set';
    render();
    /* made ready while the reader chooses, if its files are here */
    kept().then(function (have) { if (have && App.state.view === 'tasmee') wake().catch(function () {}); });
  };

  function open(ref) {
    var p = String(ref || '').split(':'), s = +p[0];
    if (s) {
      var a = +p[1] || 0, last = (Store.get('tasmee') || {})[s];
      /* from a verse, that part; from the surah, all of it, or the part after
         the one recited last */
      if (a) choose(s, a, a + PART - 1);
      else if (verses(s) <= PART * 3) choose(s, 1, verses(s));
      else if (last && last.t < verses(s)) choose(s, last.t + 1, last.t + PART);
      else choose(s, 1, PART);
    }
    K.closeSheet();
    quit();
    App.go('tasmee');
  }

  var A = App.actions;
  A['tasmee-open'] = open;
  A['tasmee-start'] = start;
  A['tasmee-again'] = function () { mode = 'set'; start(); };
  A['tasmee-on'] = function () { choose(at.s, at.t + 1, at.t + PART); mode = 'set'; render(); window.scrollTo(0, 0); };
  A['tasmee-next'] = showNext;
  A['tasmee-rest'] = function () { if (mode === 'rest') goOn(); else rest(); };
  A['tasmee-stop'] = finish;
  A['tasmee-fetch'] = fetchFiles;
  A['tasmee-forget'] = function () {
    K.confirmSheet('ملفات التسميع', 'تحذف من هاتفك، وتحتاج إلى تحميلها مرة أخرى إذا أردت التسميع', 'احذف الملفات', 'tasmee-forget-now');
  };
  A['tasmee-forget-now'] = function () {
    K.closeSheet();
    sleep();
    window.caches.delete(FILES).then(function () { toast('حذف التطبيق ملفات التسميع من هاتفك'); if (App.render[App.state.view]) App.render[App.state.view](); });
  };

  function changed(id, then) { K.bind(id, 'change', function () { then(+$(id).value); render(); }); }
  changed('tasmee-surah', function (n) { var p = whole(n); choose(n, p.f, p.t); });
  changed('tasmee-from', function (n) { choose(at.s, n, Math.max(n, at.t < n ? n + PART - 1 : at.t)); });
  changed('tasmee-to', function (n) { choose(at.s, at.f, n); });
  changed('tasmee-wait', function (n) { Store.set('tasmeeWait', n); });

  document.addEventListener('visibilitychange', function () { if (document.hidden) rest(); });

  window.Tasmee = {
    able: able, open: open, savedRow: savedRow,
    /* another screen was opened: the microphone is shut and the memory given back */
    left: function () { if (mode !== 'set') quit(); if (App.state.view === 'tasmee') return; sleep(); },
    /* for the tests, and for a trial on a phone that has no voice to give it */
    trial: { hears: hears, tick: tick, state: function () { return { mode: mode, here: here, far: far, words: words, turn: turn, at: at, given: given, done: done }; } }
  };
})(window, document);
