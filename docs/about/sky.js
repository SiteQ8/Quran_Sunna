// Puts today's times in Kuwait under the five skies, from the app's own calendar and its own engine. Without them the page keeps the day it was written on.
(function () {
  'use strict';
  var root = new URL('../', document.currentScript.src), ar = document.documentElement.lang === 'ar';
  function load(file) {
    return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = new URL(file, root); s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  }
  Promise.all([load('data/ojeiri.js'), load('js/prayer-engine.js')]).then(function () {
    var part = {};
    new Intl.DateTimeFormat(ar ? 'ar-u-nu-latn-ca-gregory' : 'en-GB', { timeZone: 'Asia/Kuwait', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(new Date()).forEach(function (p) { part[p.type] = p.value; });
    var on = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuwait' }).format(new Date()).split('-').map(Number);
    var E = window.PrayerEngine, t = new E.Calculator({ lat: 29.3759, lng: 47.9774, method: 'Ojeiri' }).timesFor(new Date(on[0], on[1] - 1, on[2]), 3);
    var row = [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha];
    if (row.some(isNaN)) return;
    document.querySelectorAll('[data-at]').forEach(function (el) {
      var m = row[+el.getAttribute('data-at')], h = Math.floor(m / 60);
      el.querySelector('b').textContent = (h % 12 || 12) + ':' + ('0' + m % 60).slice(-2);
      el.querySelector('i').textContent = ar ? (h < 12 ? 'ص' : 'م') : (h < 12 ? 'AM' : 'PM');
    });
    document.querySelector('[data-day]').textContent = [part.weekday, part.day, part.month, part.year].join(' ');
    document.querySelector('[data-printed]').hidden = !t.published;
    document.querySelector('[data-reckoned]').hidden = !!t.published;
  }).catch(function () { /* the day that is written stays */ });
})();
