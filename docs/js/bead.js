/* The tasbih over other apps, on android. The small window (js/float.js) is the
   system's own, and its one button has to be called up before it can be
   pressed. This is a bead of the app's: it counts wherever it is pressed, and
   stands anywhere on the screen. The package draws it and counts on it
   (Bead.java) while the page sleeps; here it is told what to hold before the
   reader leaves, and what he counted is taken up when he comes back.

   The phone lets an app do this only if its owner says so, in a page of the
   phone's settings, so he is told what it is for before he is sent there. */
(function (window, document) {
  'use strict';

  var App = window.App;
  var Store = window.Store;
  var K = App && App.kit;
  if (!K) return;
  var $ = K.$, icon = K.icon, tongue = K.tongue, toast = K.toast;
  var S = App.state, H = App.helpers, A = App.actions;

  var able = null;      // whether this phone and this package have it at all
  var leave = null;     // whether the reader has allowed it
  var said = '';        // the tasbih the package was last told of
  var placed = '';      // and where its count stood
  var sent = false;     // he is on his way through the phone's settings

  function can() {
    if (able !== null) return able;
    var app = K.bridge();
    try { able = !!(app && app.beadWith && app.canBead && app.canBead()); } catch (e) { able = false; }
    return able;
  }

  function may() {
    if (!can()) return false;
    if (leave === null) {
      try { leave = !!K.bridge().mayBead(); } catch (e) { leave = false; }
    }
    return leave;
  }

  function on() { return Store.get('bead') === true && may(); }

  /* A colour of the page as the package reads one. It is asked of the browser,
     since a colour may be mixed from others or change with the hour. */
  function hex(name) {
    var probe = document.createElement('i');
    probe.style.color = 'var(' + name + ')';
    document.body.appendChild(probe);
    var text = window.getComputedStyle(probe).color || '';
    probe.remove();
    var n = (text.replace(/^[a-z]+\(\s*srgb/, '').match(/[\d.]+/g) || []).slice(0, 3).map(Number);
    if (n.length < 3) return '';
    if (text.indexOf('srgb') !== -1) n = n.map(function (v) { return v * 255; });
    return '#' + n.map(function (v) { return ('0' + Math.round(v).toString(16)).slice(-2); }).join('');
  }

  function face() {
    return {
      dir: document.documentElement.getAttribute('dir') === 'ltr' ? 'ltr' : 'rtl',
      digits: window.I18n && window.I18n.figures ? window.I18n.figures('0123456789') : '0123456789',
      buzz: !!Store.get('vibrate'),
      paper: hex('--raised'), text: hex('--ink'), ink: hex('--accent-ink'), soft: hex('--ink-2'),
      line: hex('--line-soft'), accent: hex('--accent-solid'),
      phrases: H.phraseList().map(function (p) { return { t: p.own ? p.t : tongue(p.t), n: p.target }; }),
      words: { next: tongue('التالي:'), open: tongue('افتح سنتي'), close: tongue('أغلق المسبحة'), reached: tongue('بلغت الهدف') }
    };
  }

  /* Said ahead of time, since a reader leaves when he likes. The words and the
     colours go once for a tasbih, and after them only where the count stands. */
  function hold(now) {
    if (!can()) return;
    var app = K.bridge();
    var which = now ? [window.I18n && window.I18n.lang, document.documentElement.getAttribute('data-theme'), H.phraseList().length].join() : '';
    try {
      if (which !== said) {
        said = which;
        placed = '';
        app.beadWith(now ? JSON.stringify(face()) : '');
      }
      var at = S.tasbih.index + ':' + S.tasbih.count;
      if (now && at !== placed) {
        placed = at;
        app.beadAt(S.tasbih.index, S.tasbih.count);
      }
    } catch (e) { /* the app is left as it always was */ }
  }

  function start() {
    Store.setMany({ bead: true, beadSeen: true });
    K.closeSheet();
    /* told anew, whatever it was told before: it may have been put away */
    said = '';
    hold(true);
    settings();
    try { K.bridge().beadOut(); } catch (e) { toast('هذا الهاتف لا يتيح المسبحة العائمة'); }
  }

  /* before the phone's own page, what it is for, and after it, how it is used */
  function explain() {
    var lines = may()
      ? [['beads', 'اضغط أي موضع منها، فكل ضغطة تسبيحة'],
         ['layers', 'اسحبها إلى المكان الذي يناسبك، وإلى علامة × أسفل الشاشة لتغلقها'],
         ['refresh', 'أطل الضغط عليها للذكر التالي أو للرجوع إلى سنتي']]
      : [['beads', 'تبقى فوق أي تطبيق تفتحه، وكل ضغطة عليها تسبيحة'],
         ['shield', 'لا تقرأ شيئا مما تحتها، وعددك محفوظ في هاتفك وحده'],
         ['settings', 'تحتاج إلى إذنك مرة واحدة، فاختر سنتي في الصفحة التي تفتح وشغل الإذن']];
    K.openSheet('المسبحة العائمة',
      '<ul class="tasmee-lines">' + lines.map(function (l) { return '<li>' + icon(l[0]) + '<span>' + l[1] + '</span></li>'; }).join('') + '</ul>' +
      (may()
        ? '<button class="btn btn-primary btn-block" data-act="bead-start">أظهرها الآن</button>'
        : '<button class="btn btn-primary btn-block" data-act="bead-ask">افتح صفحة الإذن</button>'));
  }

  A['bead-out'] = function () {
    if (may() && Store.get('beadSeen')) start(); else explain();
  };
  A['bead-start'] = start;
  A['bead-ask'] = function () {
    sent = true;
    try { K.bridge().askBead(); } catch (e) { sent = false; }
  };

  /* Called by the package whenever the app is in front again. An android 8 may
     take a moment to know of a leave just given, so it is asked more than once. */
  function back(none, again) {
    leave = null;
    settings();
    if (none === true) {
      sent = false;
      toast('هذا الهاتف لا يتيح المسبحة العائمة');
      return;
    }
    if (!sent) return;
    if (may()) {
      sent = false;
      Store.set('bead', true);
      settings();
      explain();
      if (window.Float) window.Float.tell();
      return;
    }
    if ((again || 0) < 3) window.setTimeout(function () { back(false, (again || 0) + 1); }, 500);
    else sent = false;
  }
  H.beadBack = back;

  /* What was counted outside, as the package kept it: the dhikr and the count as
     they stand on the bead, and each lot with the moment it began, since the
     day may have turned while it was out. */
  H.fromBead = function (row) {
    var added = 0;
    (row.lots || []).forEach(function (lot) {
      var n = Math.min(100000, Math.max(0, Math.round(+lot.n || 0)));
      if (!n) return;
      added += n;
      Store.updateDay(function (rec) { rec.tasbih = (rec.tasbih || 0) + n; }, new Date(+lot.at || Date.now()));
    });
    if (H.phraseList()[+row.i]) S.tasbih = { index: +row.i, count: Math.max(0, Math.round(+row.c || 0)) };
    H.keepTasbih();
    placed = S.tasbih.index + ':' + S.tasbih.count;
    /* not put away by him, so the tasbih is still in hand, and leaving the app
       again brings it out again */
    if (row.on && added && window.Float) window.Float.counted();
    if (App.render[S.view]) App.render[S.view]();
    H.handWidgetData();
    return true;
  };

  function settings() {
    if ($('tasbih-bead')) $('tasbih-bead').hidden = !can();
    var sw = $('settings-bead');
    if (!sw) return;
    sw.closest('.setting').hidden = !can();
    K.setSwitch(sw, on());
  }

  K.bind('settings-bead', 'click', function () {
    if (!may()) { explain(); return; }
    var yes = !on();
    Store.set('bead', yes);
    settings();
    toast(yes ? 'ستظهر إذا خرجت من التطبيق وأنت تسبح' : 'أوقفت المسبحة العائمة');
    if (window.Float) window.Float.tell();
  });

  /* shown once to whoever had the app before it came */
  function news() {
    if (!can()) return null;
    return { id: '1', steps: [
      { title: 'الجديد في سُنّتي',
        body: 'سبح الآن وأنت في أي تطبيق، فالمسبحة تبقى أمامك فوق ما تفتحه.', next: 'اعرضه' },
      { go: 'tasbih', at: '#tasbih-bead', round: 16, title: 'المسبحة العائمة',
        body: 'اضغط هنا لتظهر، ثم انقلها إلى المكان الذي يناسبك وسبح بها.', next: 'تم' }
    ] };
  }

  window.Bead = { can: can, on: on, hold: hold, settings: settings, news: news };
})(window, document);
