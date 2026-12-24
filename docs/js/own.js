/* What the reader writes himself: reminders in his own words, tied to a prayer
   or to an hour of the day, and adhkar of his own on the tasbih. Both are kept
   in the phone with the rest of his settings, and leave it only in a backup he
   asks for. */
(function (window, document) {
  'use strict';

  var App = window.App;
  var Store = window.Store;
  var K = App && App.kit;
  if (!K) return;
  var $ = K.$, esc = K.esc, ar = K.ar, icon = K.icon, toast = K.toast;

  function id() { return Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); }

  /* one line of plain words, without the line breaks a paste brings */
  function plain(text, most) {
    return String(text || '').replace(/\s+/g, ' ').trim().slice(0, most);
  }

  /* ---------------- reminders ---------------- */

  var PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  /* minutes from the adhan, below nought before it */
  var STEPS = [-60, -30, -20, -15, -10, -5, 0, 5, 10, 15, 20, 30, 45, 60, 90];
  /* An iPhone keeps sixty four notices at once for an app, the adhan's among
     them, and each of these takes one a day. */
  var MOST = 10;

  function all() { return Store.get('ownReminds') || []; }
  function byId(ref) { return all().filter(function (r) { return r.id === ref; })[0] || null; }

  function everyDay(r) { return !r.d || !r.d.length || r.d.length === 7; }

  function hourOf(r) {
    var p = String(r.at || '20:00').split(':');
    return +p[0] * 60 + +p[1];
  }

  /* «بعد أذان العصر بـ10 دقائق», «عند أذان الفجر», «الساعة 8:00 م» */
  function whenWords(r) {
    if (r.p === 'hour') return 'الساعة ' + K.clockText(hourOf(r));
    var name = K.prayerNames[r.p];
    var m = +r.m || 0;
    if (!m) return 'عند أذان ' + name;
    return (m > 0 ? 'بعد أذان ' : 'قبل أذان ') + name + ' بـ' + K.minutesOf(Math.abs(m), true);
  }

  function dayWords(r) {
    if (everyDay(r)) return 'كل يوم';
    return r.d.slice().sort().map(function (d) { return window.Hijri.WEEKDAYS[d]; }).join('، ');
  }

  /* The reminders of one day, for the list the app rings from (reminderList
     in app.js). The day's times are handed in, since the list has them. */
  function due(day, times) {
    var out = [];
    all().forEach(function (r) {
      if (!r.on || (!everyDay(r) && r.d.indexOf(day.getDay()) === -1)) return;
      var minute = r.p === 'hour' ? hourOf(r) : times[r.p] + (+r.m || 0);
      if (typeof minute !== 'number' || !isFinite(minute)) return;
      var at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minute, 0, 0).getTime();
      if (at > Date.now()) out.push({ at: at, t: r.t, b: whenWords(r), s: r.s || 'device', k: 'own' });
    });
    return out;
  }

  function render() {
    var host = $('own-reminds');
    if (!host) return;
    var list = all();
    host.innerHTML = (list.length
      ? list.map(function (r) {
        return '<div class="setting"><button class="own-words" data-act="own-remind" data-ref="' + esc(r.id) + '">' +
          '<span class="setting-label" translate="no">' + esc(r.t) + '</span>' +
          '<span class="setting-note">' + esc(dayWords(r)) + '، <span data-tr="prayer">' + esc(whenWords(r)) + '</span></span></button>' +
          '<button class="switch" role="switch" data-act="own-remind-on" data-ref="' + esc(r.id) + '" aria-checked="' + (r.on ? 'true' : 'false') +
          '" aria-label="' + esc(r.t) + '" translate="no"></button></div>';
      }).join('')
      : '<p class="setting-note" style="margin-bottom:var(--s3)">اكتب ما تريد أن تذكر به، واختر متى يصلك: مع صلاة أو في ساعة تحددها</p>') +
      (list.length < MOST
        ? '<button class="btn btn-ghost btn-block own-add" data-act="own-remind">' + icon('plus') + 'أضف تذكيرا</button>' : '');
  }

  function save(list) {
    Store.set('ownReminds', list);
    App.helpers.handRemindersToApp();
    render();
  }

  function option(value, words, chosen) {
    return '<option value="' + esc(value) + '"' + (chosen ? ' selected' : '') + '>' + esc(words) + '</option>';
  }

  /* the reminder being written, held apart until it is saved */
  var draft = null;

  function sheet(ref) {
    var r = byId(ref);
    draft = r ? JSON.parse(JSON.stringify(r)) : { id: '', t: '', p: 'asr', m: 10, at: '20:00', d: [], s: 'device', on: true };
    K.openSheet(r ? 'تذكيرك' : 'تذكير جديد',
      '<input class="field" id="own-text" type="text" maxlength="80" placeholder="ما الذي نذكرك به؟" aria-label="نص التذكير" value="' + esc(draft.t) + '">' +
      '<div class="setting"><span class="setting-label">الموعد</span><select class="select" id="own-when" aria-label="الموعد" data-tr="prayer">' +
        PRAYERS.map(function (k) { return option(k, 'أذان ' + K.prayerNames[k], draft.p === k); }).join('') +
        option('hour', 'ساعة محددة', draft.p === 'hour') + '</select></div>' +
      '<div class="setting" id="own-step-row"><span class="setting-label">كم دقيقة</span><select class="select" id="own-step" aria-label="كم دقيقة">' +
        STEPS.map(function (m) {
          return option(m, m === 0 ? 'عند الأذان' : (m > 0 ? 'بعده بـ' : 'قبله بـ') + K.minutesOf(Math.abs(m), true), (+draft.m || 0) === m);
        }).join('') + '</select></div>' +
      '<div class="setting" id="own-hour-row"><span class="setting-label">الساعة</span>' +
        '<input class="select" type="time" id="own-hour" aria-label="الساعة" value="' + esc(draft.at || '20:00') + '"></div>' +
      '<div class="setting"><span class="setting-label">الصوت</span><select class="select" id="own-sound" aria-label="صوت التذكير">' +
        option('device', 'صوت الجهاز', draft.s === 'device') + option('chime', 'نغمة هادئة', draft.s === 'chime') +
        option('silent', 'صامت', draft.s === 'silent') + '</select></div>' +
      '<h3 class="setting-label own-days-head">الأيام</h3>' +
      '<div class="chip-grid is-tight" id="own-days" style="--cols:4"></div>' +
      '<button class="btn btn-primary btn-block" data-act="own-remind-save" style="margin-top:14px">احفظ التذكير</button>' +
      (r ? '<button class="btn btn-ghost btn-block" data-act="own-remind-drop" data-ref="' + esc(r.id) + '" style="margin-top:8px">احذف التذكير</button>' : ''));
    drawDays();
    drawWhen();
    K.enhance();
    [['own-when', 'p'], ['own-step', 'm'], ['own-hour', 'at'], ['own-sound', 's']].forEach(function (pair) {
      $(pair[0]).addEventListener('change', function (e) {
        draft[pair[1]] = pair[1] === 'm' ? +e.target.value : e.target.value;
        drawWhen();
      });
    });
    $('own-text').addEventListener('input', function (e) { draft.t = e.target.value; });
  }

  /* the minutes belong to a prayer and the clock to an hour, so one shows */
  function drawWhen() {
    $('own-step-row').hidden = draft.p === 'hour';
    $('own-hour-row').hidden = draft.p !== 'hour';
  }

  function drawDays() {
    var every = everyDay(draft);
    $('own-days').innerHTML = '<button class="chip' + (every ? ' is-on' : '') + '" data-act="own-day" data-ref="all" aria-pressed="' + every + '">كل يوم</button>' +
      window.Hijri.WEEKDAYS.map(function (name, d) {
        var on = !every && draft.d.indexOf(d) !== -1;
        return '<button class="chip' + (on ? ' is-on' : '') + '" data-act="own-day" data-ref="' + d + '" aria-pressed="' + on + '">' + esc(name) + '</button>';
      }).join('');
  }

  App.actions['own-remind'] = function (ref) { sheet(ref); };
  App.actions['own-day'] = function (ref) {
    if (ref === 'all') draft.d = [];
    else {
      if (everyDay(draft)) draft.d = [];
      var at = draft.d.indexOf(+ref);
      if (at === -1) draft.d.push(+ref); else draft.d.splice(at, 1);
      if (draft.d.length === 7) draft.d = [];
    }
    drawDays();
  };
  App.actions['own-remind-save'] = function () {
    draft.t = plain(draft.t, 80);
    if (!draft.t) { toast('اكتب نص التذكير أولا'); $('own-text').focus(); return; }
    var list = all().slice();
    var at = -1;
    list.forEach(function (r, i) { if (r.id === draft.id) at = i; });
    draft.on = true;
    if (at === -1) { draft.id = id(); list.push(draft); } else list[at] = draft;
    K.closeSheet();
    save(list);
    toast('حفظت تذكيرك، ويصلك ' + whenWords(draft));
    App.helpers.askToRemind();
  };
  App.actions['own-remind-drop'] = function (ref) {
    K.closeSheet();
    save(all().filter(function (r) { return r.id !== ref; }));
    toast('حذفت التذكير');
  };
  App.actions['own-remind-on'] = function (ref) {
    var list = all().slice();
    var on = false;
    list.forEach(function (r) { if (r.id === ref) { r.on = !r.on; on = r.on; } });
    save(list);
    if (on) App.helpers.askToRemind();
  };

  /* ---------------- adhkar of his own ---------------- */

  var TARGETS = [1, 3, 7, 10, 33, 34, 100, 1000];
  var MOST_DHIKR = 20;

  function dhikr() { return Store.get('ownDhikr') || []; }

  function dhikrSheet() {
    var list = dhikr();
    K.openSheet('أضف ذكرا',
      (list.length < MOST_DHIKR
        ? /* the page's translator leaves a field for longer words alone */
          '<textarea class="field" id="own-dhikr" rows="2" maxlength="160" placeholder="' + esc(K.tongue('اكتب الذكر كما ورد')) +
          '" aria-label="' + esc(K.tongue('نص الذكر')) + '"></textarea>' +
          '<div class="setting"><span class="setting-label">العدد</span><select class="select" id="own-target" aria-label="العدد">' +
          TARGETS.map(function (n) { return option(n, K.count(n, 'مرة واحدة', 'مرتان', 'مرات', 'مرة'), n === 33); }).join('') + '</select></div>' +
          '<button class="btn btn-primary btn-block own-add" data-act="own-dhikr-save">أضفه إلى المسبحة</button>' : '') +
      (list.length
        ? '<h3 class="setting-label own-days-head">ما أضفته</h3>' + list.map(function (d, i) {
          return '<div class="setting"><span class="setting-label" translate="no">' + esc(d.t) + '</span>' +
            '<button class="btn btn-ghost btn-icon" data-act="own-dhikr-drop" data-ref="' + i + '" aria-label="احذف هذا الذكر">' + icon('close') + '</button></div>';
        }).join('') : ''));
    K.enhance();
  }

  function builtIn() { return typeof window.TASBIH_PHRASES !== 'undefined' ? window.TASBIH_PHRASES.length : 1; }

  /* the phrase being counted is remembered by its place in the list, so a
     place that moves or goes takes the count with it */
  function countOn(index, fresh) {
    App.state.tasbih.index = index;
    if (fresh) App.state.tasbih.count = 0;
    Store.set('tasbihNow', { i: App.state.tasbih.index, c: App.state.tasbih.count, d: Store.dayKey() });
    App.render.tasbih();
    App.helpers.handWidgetData();
  }

  App.actions['own-dhikr'] = function () { dhikrSheet(); };
  App.actions['own-dhikr-save'] = function () {
    var text = plain($('own-dhikr').value, 160);
    if (!text) { toast('اكتب الذكر أولا'); $('own-dhikr').focus(); return; }
    var list = dhikr().concat([{ t: text, n: +$('own-target').value || 33 }]);
    Store.set('ownDhikr', list);
    K.closeSheet();
    countOn(builtIn() + list.length - 1, true);
    toast('أضفته إلى مسبحتك');
  };
  App.actions['own-dhikr-drop'] = function (ref) {
    var gone = builtIn() + +ref;
    Store.set('ownDhikr', dhikr().filter(function (d, i) { return i !== +ref; }));
    var now = App.state.tasbih.index;
    if (now === gone) countOn(0, true);
    else countOn(now > gone ? now - 1 : now, false);
    dhikrSheet();
  };

  window.Own = { due: due, render: render, whenWords: whenWords, dayWords: dayWords };
}(window, document));
