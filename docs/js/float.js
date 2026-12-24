/* The small window of the android package. Leaving the app while a recitation is
   sounding, or in the middle of a tasbih, keeps it in sight over whatever is
   opened next. The system opens the window and draws its buttons, the package
   carries word between the two (MainActivity.java), and what stands in the
   window is drawn here, over the page: the page itself keeps its size and its
   place under it. */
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

  var able = null;      // whether this phone and this package have the window
  var open = false;
  var holds = '';       // what it was opened over: a count, or a sound
  var touched = 0;      // when the last tasbiha was counted
  var asked = null;     // what the package was last told
  var drawn = '';       // which verse, dhikr or station stands in it
  var clock = null, rest = null, hint = null;

  function can() {
    if (able !== null) return able;
    var app = K.bridge();
    try { able = !!(app && app.floatWith && app.canFloat && app.canFloat()); } catch (e) { able = false; }
    return able;
  }

  function dhikr() {
    var list = H.phraseList();
    return list[S.tasbih.index] || list[0];
  }

  /* The tasbih while it is being counted, and otherwise what is sounding. A
     count that has just reached its target is done. Once the window is open it
     keeps what it was opened over, whatever pauses. */
  function kind() {
    if (Store.get('float') === false) return '';
    if (S.view === 'tasbih' && S.tasbih.count &&
        (open ? holds === 'count' : Date.now() - touched < LIVE && S.tasbih.count % dhikr().target)) return 'count';
    var n = window.Player && window.Player.now();
    return n && (n.playing || open) ? 'sound' : '';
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

  /* The package is told ahead of time what the window would hold, since from
     android 12 the system opens it by itself the moment the reader leaves. */
  function tell() {
    draw();
    if (!can()) return;
    var what = kind();
    var line = what ? JSON.stringify({ w: WIDE, h: HIGH, acts: buttons(what) }) : '';
    if (line === asked) return;
    asked = line;
    try { K.bridge().floatWith(line); } catch (e) { /* the app is left as it always was */ }
  }

  function counted() {
    touched = Date.now();
    window.clearTimeout(rest);
    rest = window.setTimeout(tell, LIVE + 500);
    tell();
  }

  /* called by the package as the window opens and as it closes */
  function floating(on) {
    if (on && !open) holds = kind() || 'sound';
    open = !!on;
    window.clearInterval(clock);
    window.clearTimeout(hint);
    if (open) {
      if (!$('float')) {
        var box = document.createElement('div');
        box.id = 'float';
        document.body.appendChild(box);
      }
      drawn = '';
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

  function drawCount() {
    var d = dhikr(), done = S.tasbih.count;
    var key = 'count:' + S.tasbih.index;
    if (drawn !== key) {
      build(key, '<span' + (d.own ? ' translate="no"' : '') + '>' + esc(d.t) + '</span>', '', '<b class="float-num"></b><span class="float-sub"></span>', 'is-count');
    }
    var box = $('float');
    box.querySelector('.float-num').textContent = ar(done);
    box.querySelector('.float-sub').textContent = 'الهدف ' + ar(d.target) + (done >= d.target ? '، بلغت الهدف' : '');
    /* a second round begins the line again, as the thumb does on the beads */
    part(done && done % d.target === 0 ? 1 : (done % d.target) / d.target);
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
    sw.closest('.setting').hidden = !can();
    K.setSwitch(sw, Store.get('float') !== false);
  }
  K.bind('settings-float', 'click', function () {
    var on = Store.get('float') === false;
    Store.set('float', on);
    K.setSwitch($('settings-float'), on);
    K.toast(on ? 'ستبقى التلاوة أو المسبحة أمامك إذا خرجت من التطبيق' : 'أوقفت النافذة العائمة');
    tell();
  });

  H.floating = floating;

  window.Float = { tell: tell, counted: counted, settings: settings };
})(window, document);
