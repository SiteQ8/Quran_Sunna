/* The watches. The iPhone's app carries one of its own (ios/Watch), and beside
   the Android app stands another (android/watch), each with the coming prayer,
   the day's times, a tasbih, the adhkar and the qibla. Neither works anything
   out for itself: what it shows is worked out here and handed over whole, in
   the reader's own language, a month of days at a time, so a watch whose phone
   is not opened for weeks still knows the next prayer. What is counted on the
   wrist comes back here and is added to its day. */
(function (window) {
  'use strict';

  var App = window.App;
  var Store = window.Store;
  var K = App && App.kit;
  var H = App && App.helpers;
  if (!K || !H) return;

  var DAYS = 30;
  var FIVE = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  /* the lists the watch carries, in the order it shows them */
  var LISTS = ['morning', 'evening', 'afterprayer', 'sleep'];

  /* the names of the five as the widgets write them, where the dhuhr of a
     friday goes by its own */
  function names(widget) {
    var out = { friday: '' };
    widget.days.forEach(function (day) {
      var friday = new Date(day.date + 'T12:00:00').getDay() === 5;
      day.five.forEach(function (p) {
        if (friday && p.key === 'dhuhr') out.friday = p.label; else out[p.key] = p.label;
      });
    });
    return out;
  }

  function days() {
    var today = new Date(), out = [];
    for (var d = 0; d < DAYS; d++) {
      var day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + d);
      var times = App.computeTimes(day);
      var hijri = window.Hijri.toHijri(day, Store.get('hijriAdjust'));
      out.push({
        d: Store.dayKey(day), w: K.tongue(hijri.weekday), h: K.tongue(window.Hijri.format(hijri)),
        /* far north in summer a prayer can have no time at all, and is handed as nought */
        at: FIVE.map(function (k) {
          var m = times[k];
          return typeof m === 'number' && isFinite(m)
            ? new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, Math.round(m)).getTime() : 0;
        }),
        iq: FIVE.map(function (k) { return H.iqamaAfter(k, day) || 0; })
      });
    }
    return out;
  }

  function data() {
    var widget = H.widgetData(), named = names(widget), at = H.place();
    var known = at && isFinite(at.lat) && isFinite(at.lng);
    var titles = {};
    LISTS.forEach(function (key) {
      if (typeof AZKAR_DB !== 'undefined' && AZKAR_DB[key]) titles[key] = K.tongue(AZKAR_DB[key].title);
    });
    return {
      v: 1, lang: widget.lang, rtl: widget.dir !== 'ltr', digits: widget.digits,
      h24: Store.get('clock') === '24', am: widget.words.am, pm: widget.words.pm,
      place: widget.place,
      qibla: known ? +window.PrayerEngine.qibla(at.lat, at.lng).toFixed(1) : null,
      /* where the reader is, to a tenth of a degree: enough for a watch to know
         how far its needle stands from the true north there, with no leave
         asked for a place of its own */
      at: known ? [+(+at.lat).toFixed(1), +(+at.lng).toFixed(1)] : null,
      names: FIVE.map(function (k) { return named[k] || ''; }), friday: named.friday,
      days: days(),
      phrases: H.phraseList().map(function (p) { return { t: p.own ? p.t : K.tongue(p.t), n: p.target }; }),
      titles: titles,
      words: {
        next: widget.words.next, iqama: widget.words.iqama, times: K.tongue('مواقيت اليوم'),
        tasbih: widget.words.tasbih, target: widget.words.target, reached: widget.words.reached,
        adhkar: widget.words.adhkar, of: widget.words.of, done: K.tongue('أتممتها'), again: K.tongue('ابدأ من جديد'),
        qibla: K.tongue('القبلة'), facing: K.tongue('أنت الآن مواجه القبلة'),
        turn: K.tongue('أدر ساعتك حتى يستقيم السهم لأعلى'), tomorrow: widget.words.tomorrow
      }
    };
  }

  /* Nothing is worked out for a phone with no watch: the app asks for it once
     it knows of one, and again when the app is put on it. */
  var asked = false, sent = '';

  function hand() {
    var app = K.bridge();
    if (!asked || !app || !app.setWatchData || !window.Hijri) return;
    var line;
    try { line = JSON.stringify(data()); } catch (e) { return; }
    if (line === sent) return;
    sent = line;
    try { app.setWatchData(line); } catch (e) { /* the app will say */ }
  }

  H.handWatch = function () { asked = true; hand(); };

  /* What was done on the wrist: tasbihat, each lot with its moment, and lists
     of adhkar read to their end. Each goes to its own day, which need not be
     this one. */
  H.fromWatch = function (list) {
    var added = 0;
    (Array.isArray(list) ? list : []).forEach(function (one) {
      var day = new Date(+one.at || Date.now());
      var n = Math.min(10000, Math.max(0, Math.round(+one.n || 0)));
      if (n) {
        Store.updateDay(function (rec) { rec.tasbih = (rec.tasbih || 0) + n; }, day);
        added += n;
      }
      if (LISTS.indexOf(one.k) !== -1 && typeof AZKAR_DB !== 'undefined' && AZKAR_DB[one.k]) {
        AZKAR_DB[one.k].items.forEach(function (item, i) { Store.setAzkarCount(one.k, i, 0, day); });
      }
    });
    if (App.render[App.state.view]) App.render[App.state.view]();
    if (added) K.toast('أضيفت من ساعتك ' + K.tasbihat(added));
    H.handWidgetData();
    return true;
  };

  window.Watch = { hand: hand, data: data };
})(window);
