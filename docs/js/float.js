/* Leaving the app while a recitation is sounding, or in the middle of a tasbih,
   keeps it in sight.

   On android it is a small window over whatever is opened next. The system
   opens it and draws its buttons, the package carries word between the two
   (MainActivity.java), and what stands in the window is drawn here, over the
   page: the page itself keeps its size and its place under it. A tasbih has a
   way of its own once the reader has allowed it (js/bead.js), and the window is
   then for what sounds.

   On the iPhone it is a card on the lock screen and in the island. The phone
   draws it (SittingWidget.swift) from the words handed over here. A surah in one
   recording, a station and a dhikr have the phone's own player there, so the
   card is for what that player cannot show: the verse, and the count. */
(function (window, document) {
  'use strict';

  var App = window.App;
  var Store = window.Store;
  var K = App && App.kit;
  if (!K) return;
  var $ = K.$, esc = K.esc, ar = K.ar, icon = K.icon, tongue = K.tongue;
  var S = App.state, H = App.helpers;

  /* sixteen to nine, which leaves a verse the room of three or four lines */
  var WIDE = 16, HIGH = 9;
  /* a tasbih left alone this long is over, and leaving the app after it is only
     leaving the app */
  var LIVE = 5 * 60 * 1000;

  var able = null;      // 'window', 'card', or '' for a phone or a package with neither
  var open = false;
  var holds = '';       // what it was opened over: a count, or a sound
  var touched = 0;      // when the last tasbiha was counted
  var asked = null;     // what the package was last told
  var drawn = '';       // which verse, dhikr or station stands in it
  var was = null;       // the count that stands in it
  var clock = null, rest = null, hint = null;

  function can() {
    if (able !== null) return able;
    var app = K.bridge();
    try {
      able = app && app.floatWith && app.canFloat && app.canFloat() ? 'window'
        : app && app.holdSitting && app.canStay && app.canStay() ? 'card' : '';
    } catch (e) { able = ''; }
    return able;
  }

  function dhikr() {
    var list = H.phraseList();
    return list[S.tasbih.index] || list[0];
  }

  function beads() { return !!window.Bead && window.Bead.on(); }

  /* The tasbih while it is being counted, and otherwise what is sounding. A
     count that has just reached its target is done. Once the reader is out it
     keeps what it was opened over, whatever pauses. */
  function kind() {
    var off = Store.get('float') === false;
    if (off && !beads()) return '';
    if (S.view === 'tasbih' && S.tasbih.count &&
        (open ? holds === 'count' : Date.now() - touched < LIVE && S.tasbih.count % dhikr().target)) return 'count';
    if (off) return '';
    var n = window.Player && window.Player.now();
    return n && (n.playing || open || (can() === 'card' && document.hidden)) ? 'sound' : '';
  }

  /* No more than three, which is what the window has room for. The one that
     counts asks to stand there always, where the phone's android allows it: a
     button that has to be called up before every tasbiha is no tasbih. */
  function buttons(what) {
    if (what === 'count') return [{ k: 'add', i: 'add', n: tongue('تسبيحة'), over: true }];
    var n = window.Player.now();
    var play = { k: 'toggle', i: n.playing ? 'pause' : 'play', n: tongue(n.playing ? 'إيقاف مؤقت' : 'تشغيل') };
    if (!n.step) return [play];
    return [{ k: 'prev', i: 'prev', n: tongue('السابق') }, play, { k: 'next', i: 'next', n: tongue('التالي') }];
  }

  /* The app is told ahead of time what would stay, since from android 12 the
     system opens the window by itself the moment the reader leaves, and the
     iPhone lets a card be put up only while the app is still in front. */
  function tell() {
    draw();
    var what = kind();
    var ours = what === 'count' && beads();
    if (window.Bead) window.Bead.hold(ours);
    if (ours) what = '';
    var way = can();
    if (!way) return;
    var line = !what ? '' : JSON.stringify(way === 'window' ? { w: WIDE, h: HIGH, acts: buttons(what) } : card(what) || {});
    if (line === '{}') line = '';
    if (line === asked) return;
    asked = line;
    try {
      if (way === 'window') K.bridge().floatWith(line); else K.bridge().holdSitting(line);
    } catch (e) { /* the app is left as it always was */ }
  }

  /* ---------- the card on the iPhone ---------- */

  /* A card holds three lines, so a long verse stands on it a part at a time,
     cut between two words and turned as the voice reaches it. */
  var ROOM = 95;

  function partsOf(text) {
    var out = [''];
    String(text).trim().split(/\s+/).forEach(function (word) {
      var last = out[out.length - 1];
      if (last && last.length + word.length + 1 > ROOM) out.push(word);
      else out[out.length - 1] = last ? last + ' ' + word : word;
    });
    return out;
  }

  function partNow(parts, clip) {
    if (parts.length < 2 || !clip.duration) return parts[0];
    var whole = parts.join(' ').length, at = clip.currentTime / clip.duration * whole, sum = 0;
    for (var i = 0; i < parts.length; i++) {
      sum += parts[i].length + 1;
      if (at < sum) return parts[i];
    }
    return parts[parts.length - 1];
  }

  var figures = null;

  function card(what) {
    if (figures === null) figures = H.widgetData().digits || '';
    var row = { rtl: document.documentElement.getAttribute('dir') !== 'ltr', digits: figures };
    window.clearInterval(turning);
    if (what === 'count') {
      var d = dhikr(), done = S.tasbih.count;
      row.kind = 'count';
      row.top = d.own ? d.t : tongue(d.t);
      row.note = tongue('الهدف ' + ar(d.target));
      row.reached = tongue('الهدف ' + ar(d.target) + '، بلغت الهدف');
      row.count = done;
      row.target = d.target;
      row.part = (done % d.target) / d.target;
      row.on = true;
      return row;
    }
    var n = window.Player.now();
    if ((n.kind !== 'walk' && n.kind !== 'run') || !window.Mushaf.ready()) return null;
    var parts = partsOf(window.Mushaf.ayah(n.surah, n.ayah));
    row.kind = 'verse';
    row.top = tongue('سورة ' + K.surahMeta(n.surah).ar);
    row.side = tongue('آية ' + ar(n.ayah));
    row.words = partNow(parts, n.clip);
    row.count = n.ayah;
    row.part = +(n.ayah / K.surahMeta(n.surah).ay).toFixed(3);
    row.on = n.playing;
    if (parts.length > 1 && n.playing) turning = window.setInterval(tell, 1000);
    return row;
  }
  var turning = null;
  document.addEventListener('visibilitychange', function () { if (can() === 'card') tell(); });

  /* what was counted on the lock screen while the page slept */
  H.tasbihAdd = function (n) {
    for (var i = 0; i < Math.min(+n || 0, 5000); i++) H.countTasbih();
  };

  /* Says whether the count stands in the window. The page under it is not seen
     then, and is written anew when the window closes. */
  function counted() {
    touched = Date.now();
    window.clearTimeout(rest);
    rest = window.setTimeout(tell, LIVE + 500);
    tell();
    return open && holds === 'count';
  }

  /* called by the package as the window opens and as it closes */
  function floating(on) {
    if (on && !open) holds = kind() || 'sound';
    open = !!on;
    document.documentElement.classList.toggle('is-floating', open);
    window.clearInterval(clock);
    window.clearTimeout(hint);
    if (open) {
      if (!$('float')) {
        var box = document.createElement('div');
        box.id = 'float';
        document.body.appendChild(box);
      }
      drawn = '';
      was = null;
      /* The first few times, how its buttons are reached: nothing on the
         window itself says that it answers to a tap. */
      if ((+Store.get('floatSeen') || 0) < 3) {
        Store.set('floatSeen', (+Store.get('floatSeen') || 0) + 1);
        $('float').classList.add('has-hint');
        hint = window.setTimeout(function () { if ($('float')) $('float').classList.remove('has-hint'); }, 8000);
      }
      draw();
      clock = window.setInterval(draw, 500);
      /* the walk keeps the screen lit for a reader who follows it, and must not
         for one who has left it in a corner */
      H.releaseAwake();
    } else {
      if ($('float')) $('float').remove();
      if (holds === 'count') H.renderTasbih();
      if (S.recite || S.repeat) H.keepAwake();
    }
  }

  function line(part) {
    return '<div class="float-line"><i style="inline-size:' + Math.max(0, Math.min(100, part * 100)).toFixed(1) + '%"></i></div>';
  }

  function build(key, name, side, main, cls) {
    var box = $('float');
    var hinted = box.classList.contains('has-hint') ? ' has-hint' : '';
    drawn = key;
    box.className = 'float ' + cls + hinted;
    box.innerHTML = (name ? '<div class="float-top"><span class="float-name">' + name + '</span><span class="float-side">' + side + '</span></div>' : '') +
      '<div class="float-main">' + main + '</div>' +
      '<div class="float-hint">اضغط النافذة لتظهر الأزرار</div>' + line(0);
  }

  function part(p) {
    $('float').querySelector('.float-line i').style.inlineSize = (Math.max(0, Math.min(1, p)) * 100).toFixed(1) + '%';
  }

  /* A tap on the window calls up the buttons of the system, and they are laid
     over what is drawn here: the one that counts in the middle, or at the foot
     on some phones, and others along the top. The count stood in the middle, so
     it was hidden by the very press that changed it. Now the middle holds only
     the ring that fills with the count, which goes round that button, and the
     count and the words stand on either side of it. */
  var RING = 276.5;     // once round, at a radius of 44

  function buildCount(d) {
    build('count:' + S.tasbih.index, '', '', '', 'is-count');
    $('float').querySelector('.float-main').innerHTML =
      '<div class="float-tally"><b class="float-num"></b><span class="float-sub"></span></div>' +
      '<div class="float-mid"><svg class="float-ring" viewBox="0 0 100 100" aria-hidden="true">' +
        '<circle class="float-rail" cx="50" cy="50" r="44"/>' +
        '<circle class="float-arc" cx="50" cy="50" r="44" stroke-dasharray="' + RING + '" stroke-dashoffset="' + RING + '"/>' +
        '<path class="float-tick" d="M34 51l11 11 21-23"/></svg></div>' +
      '<div class="float-name" translate="no"><span>' + esc(d.own ? d.t : tongue(d.t)) + '</span></div>';
    fitName();
  }

  /* The words at the largest size that keeps them in their column with no word
     of them broken, and a long dhikr of the reader's own ends in its fourth line. */
  function fitName() {
    var name = $('float').querySelector('.float-name');
    for (var size = 7.6; size >= 4; size -= .6) {
      name.style.fontSize = size.toFixed(1) + 'vw';
      if (name.firstChild.scrollWidth <= name.clientWidth && name.firstChild.offsetHeight <= name.clientHeight) return;
    }
    name.classList.add('is-long');
  }

  function drawCount() {
    var d = dhikr(), done = S.tasbih.count;
    if (drawn !== 'count:' + S.tasbih.index) { buildCount(d); was = null; }
    if (done === was) return;
    var box = $('float'), num = box.querySelector('.float-num'), arc = box.querySelector('.float-arc');
    var said = ar(done), more = was !== null && done > was;
    /* made anew with each press, which is what sets its movement going again */
    num.className = 'float-num' + (said.length > 3 ? ' is-long' : said.length > 2 ? ' is-three' : '');
    num.innerHTML = '<i' + (more ? ' class="is-new"' : '') + '>' + said + '</i>';
    var sub = 'الهدف ' + ar(d.target) + (done >= d.target ? '، بلغت الهدف' : '');
    if (was === null || (was >= d.target) !== (done >= d.target)) box.querySelector('.float-sub').textContent = sub;
    /* a second round begins the ring again, as the thumb does on the beads */
    var round = done && done % d.target === 0 ? 1 : (done % d.target) / d.target;
    arc.style.transition = more && round > 1 / d.target ? '' : 'none';
    arc.style.strokeDashoffset = (RING * (1 - round)).toFixed(1);
    box.classList.toggle('is-full', round === 1);
    if (more) {
      var mid = box.querySelector('.float-mid'), wave = mid.querySelector('.float-wave');
      if (wave) wave.remove();
      wave = document.createElement('i');
      wave.className = 'float-wave';
      mid.appendChild(wave);
    }
    was = done;
  }

  /* The verse at the largest of three sizes that lets it stand whole, and at
     the smallest one a longer verse moves up with the voice reading it. */
  function fitVerse() {
    var text = $('float').querySelector('.float-verse');
    if (!text) return;
    ['', 'is-less', 'is-least'].some(function (size) {
      text.classList.remove('is-less', 'is-least');
      if (size) text.classList.add(size);
      return text.scrollHeight <= text.parentNode.clientHeight;
    });
  }

  function moveVerse(n) {
    var text = $('float').querySelector('.float-verse');
    if (!text) return;
    var room = text.parentNode.clientHeight, whole = text.scrollHeight;
    var at = n.clip.duration ? n.clip.currentTime / n.clip.duration : 0;
    var up = Math.max(0, Math.min(whole - room, at * whole - room / 2));
    text.style.transform = up > 0 ? 'translateY(-' + Math.round(up) + 'px)' : '';
    text.parentNode.classList.toggle('is-long', whole > room);
    text.parentNode.classList.toggle('is-moved', up > 0);
  }

  function drawSound() {
    var n = window.Player.now();
    if (!n) {
      if (drawn !== 'over') build('over', '', '', '<b class="float-title">سُنّتي</b><span class="float-sub">اضغط النافذة للرجوع إلى التطبيق</span>', 'is-over');
      return;
    }
    var said = n.ayah && window.Mushaf && window.Mushaf.ready() ? window.Mushaf.ayah(n.surah, n.ayah) : '';
    var key = n.kind + ':' + n.title;
    if (drawn !== key) {
      if (said) {
        build(key, 'سورة ' + esc(K.surahMeta(n.surah).ar), 'آية ' + ar(n.ayah),
          '<p class="float-verse" lang="ar" dir="rtl" translate="no">' + esc(said) + '</p>', 'is-verse');
        fitVerse();
      } else {
        build(key, '', '', '<b class="float-title">' + esc(n.head) + '</b><span class="float-sub">' + esc(n.sub) + '</span>', 'is-title');
      }
    }
    if (said) moveVerse(n);
    $('float').classList.toggle('is-paused', !n.playing);
    /* how far into the surah, by its verses on a walk and by the clock in one
       recording, and nothing for a station, which has no end */
    var of = n.clip.duration;
    part(n.kind === 'walk' || n.kind === 'run' ? n.ayah / K.surahMeta(n.surah).ay
      : n.kind !== 'station' && of && isFinite(of) ? n.clip.currentTime / of : 0);
  }

  function draw() {
    if (!open || !$('float')) return;
    if (holds === 'count') drawCount(); else drawSound();
  }

  function settings() {
    var sw = $('settings-float');
    if (!sw) return;
    var row = sw.closest('.setting');
    row.hidden = !can();
    if (window.Bead) window.Bead.settings();
    K.setSwitch(sw, Store.get('float') !== false);
    if (can() !== 'card') return;
    row.querySelector('.setting-label').textContent = 'على شاشة القفل';
    row.querySelector('.setting-note').textContent = 'إذا خرجت من التطبيق وأنت تتبع الآيات أو تسبح، بقيت الآية أو العدد على شاشة القفل';
    sw.setAttribute('aria-label', 'على شاشة القفل');
  }
  K.bind('settings-float', 'click', function () {
    var on = Store.get('float') === false;
    Store.set('float', on);
    K.setSwitch($('settings-float'), on);
    K.toast(on ? 'ستبقى التلاوة أو المسبحة أمامك إذا خرجت من التطبيق'
      : can() === 'card' ? 'لن يبقى شيء على شاشة القفل بعد خروجك' : 'أوقفت النافذة العائمة');
    tell();
  });

  H.floating = floating;

  window.Float = { can: can, tell: tell, counted: counted, settings: settings };
})(window, document);
