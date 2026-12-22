/* The note of a first visit. It waits until the opening painting has gone, so
   the two are never on the screen together, and it is remembered once closed.
   The walkthrough starts under it, and takes the keyboard when it closes. */
(function () {
  'use strict';
  var box = document.getElementById('sq-notice');
  if (!box || !box.showModal) return;

  box.addEventListener('close', function () {
    var next = document.getElementById('tour-next');
    if (next && next.getClientRects().length) next.focus({ preventScroll: true });
  });

  function open() {
    var s = document.createElement('script');
    s.src = 'about/guide.js';
    s.setAttribute('data-key', 'quran_sunna-notice');
    document.body.appendChild(s);
  }
  (function wait() {
    if (document.getElementById('boot-splash')) window.setTimeout(wait, 120);
    else open();
  }());
}());
