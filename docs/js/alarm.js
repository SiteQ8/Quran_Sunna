/* The alarm of the fajr on the iPhone. A notification stays quiet on a phone in
   silence and under the sleep focus, and from iOS 26 an app may set an alarm
   that rings over both until it is stopped. The phone keeps the alarms and
   rings them (FajrAlarm.swift), and the minutes are worked out here, for the
   days ahead, each time the times are. On android the adhan itself rings as an
   alarm does, and there is nothing to add. */
(function (window) {
  'use strict';

  var App = window.App;
  var Store = window.Store;
  var K = App && App.kit;
  if (!K) return;
  var $ = K.$;

  /* the reader who does not open the app for longer than this is woken no more,
     and a phone keeps only so many alarms for an app */
  var DAYS = 20;

  function can() {
    var app = K.bridge();
    try { return !!(app && app.setFajrAlarm && app.canAlarm && app.canAlarm()); } catch (e) { return false; }
  }

  /* '' for no alarm, or the minutes from the adhan, below nought before it */
  function choice() {
    var kept = Store.get('fajrAlarm');
    return kept === '' || kept === null || kept === undefined || !isFinite(+kept) ? null : +kept;
  }

  function times() {
    var by = choice(), out = [];
    if (by === null) return out;
    var today = new Date();
    for (var d = 0; d < DAYS; d++) {
      var day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + d);
      var fajr = App.computeTimes(day).fajr;
      if (typeof fajr !== 'number' || !isFinite(fajr)) continue;
      var at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, Math.round(fajr) + by).getTime();
      if (at > Date.now()) out.push(at);
    }
    return out;
  }

  function words(by) {
    return by < 0 ? 'بقي على أذان الفجر ' + K.minutesOf(-by, true) : 'حان وقت صلاة الفجر';
  }

  var sent = null;

  function hand() {
    if (!can()) return;
    var at = times();
    var line = JSON.stringify({ at: at, t: K.tongue(words(choice() || 0)), x: K.tongue('إيقاف') });
    if (line === sent) return;
    sent = line;
    try { K.bridge().setFajrAlarm(line); } catch (e) { /* the app will say */ }
  }

  function settings() {
    var list = $('settings-fajr-alarm');
    if (!list) return;
    list.closest('.setting').hidden = !can();
    list.value = choice() === null ? '' : String(choice());
  }

  K.bind('settings-fajr-alarm', 'change', function (e) {
    Store.set('fajrAlarm', e.target.value);
    if (e.target.value === '') {
      hand();
      K.toast('أوقف منبه الفجر');
      return;
    }
    /* the phone asks the reader once whether the app may set alarms, and its
       answer comes back to answered */
    try { K.bridge().askAlarm(); } catch (err) { /* the app will say */ }
  });

  /* the phone's answer: without its leave no alarm rings, and a list that went
     on showing one would let a sleeper trust it */
  App.helpers.alarmAnswered = function (allowed) {
    if (!allowed) {
      Store.set('fajrAlarm', '');
      settings();
      K.syncPickers();
      K.toast('اسمح لسنتي بالمنبهات من إعدادات الهاتف، ثم اختر الوقت من جديد');
      return;
    }
    hand();
    K.toast('يرن المنبه في كل فجر حتى توقفه');
  };

  window.FajrAlarm = { can: can, hand: hand, settings: settings, times: times };
})(window);
