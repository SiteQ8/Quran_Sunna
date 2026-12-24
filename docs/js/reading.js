/* What the mushaf's reader can lay beside the text: the colours of tajweed
   with the key to them under the page, and the meanings of the uncommon words,
   with the verse and for the page. The rules themselves are in tajweed.js, and
   the meanings are a book's (tools/i18n/words.js), read as it is published. */
(function (window, document) {
  'use strict';

  var App = window.App;
  var Store = window.Store;
  var Tajweed = window.Tajweed;
  var K = App && App.kit;
  if (!K) return;
  var $ = K.$, esc = K.esc, ar = K.ar, icon = K.icon;

  /* ---------------- the colours ---------------- */

  /* each rule by the name it has under the page, and what it asks of the
     reciter, in the sheet the key opens */
  var COLOURS = [
    { k: 'long', n: 'مد ست حركات', t: 'المد اللازم، ويأتي بعده في الكلمة نفسها حرف مشدد أو ساكن، ومنه المد في الحروف التي تبدأ بها بعض السور' },
    { k: 'madd', n: 'مد أربع أو خمس', t: 'المد المتصل والمنفصل، ويأتي بعده همز في الكلمة نفسها أو في أول الكلمة التي تليها' },
    { k: 'stop', n: 'مد عند الوقف', t: 'مد يعرض إذا وقفت على آخر الآية، حركتان أو أربع أو ست' },
    { k: 'ghunnah', n: 'غنة', t: 'صوت يخرج من الأنف بمقدار حركتين، في النون والميم المشددتين، وعند الإخفاء والإقلاب والإدغام بغنة' },
    { k: 'qalqalah', n: 'قلقلة', t: 'نبرة خفيفة في القاف والطاء والباء والجيم والدال إذا سكنت، أو وقفت عليها في آخر الآية' },
    { k: 'silent', n: 'لا ينطق', t: 'يكتب ولا يلفظ عند الوصل، كهمزة الوصل واللام الشمسية، وكل حرف أدغم في الذي بعده' }
  ];

  function coloured() { return !!Store.get('tajweed') && Tajweed.able(); }

  function colour(view) {
    if (!coloured()) { Tajweed.clear(); return; }
    Tajweed.paint($(view === 'page' ? 'page-body' : 'reader-body'), window.Mushaf.ayah);
  }

  function drawKey(view) {
    var host = $(view + '-key');
    if (!host) return;
    host.hidden = !coloured();
    if (host.hidden || host.firstElementChild) return;
    host.innerHTML = COLOURS.map(function (c) {
      return '<span class="tj-name"><i class="tj-dot tj-' + c.k + '"></i>' + esc(c.n) + '</span>';
    }).join('');
  }

  App.actions['tajweed-key'] = function () {
    K.openSheet('ألوان التجويد', COLOURS.map(function (c) {
      return '<div class="row tj-row"><span class="row-mark"><i class="tj-dot tj-' + c.k + '"></i></span><span class="row-body">' +
        '<span class="row-title">' + esc(c.n) + '</span><span class="row-note">' + esc(c.t) + '</span></span></div>';
    }).join('') +
      '<p class="setting-note" style="margin-top:var(--s3)">الألوان تذكير بأحكام رواية حفص، ولا تغني عن السماع من معلم متقن</p>' +
      '<button class="btn btn-ghost btn-block" data-act="tajweed-off" style="margin-top:var(--s3)">أوقف الألوان</button>');
  };

  function setColours(on) {
    Store.set('tajweed', !!on);
    settings();
    if (App.state.view === 'page' || App.state.view === 'reader') drawn(App.state.view);
  }
  App.actions['tajweed-off'] = function () {
    K.closeSheet();
    setColours(false);
    K.toast('أوقفت ألوان التجويد، وتعيدها من الإعدادات');
  };
  K.bind('settings-tajweed', 'click', function () {
    setColours(!Store.get('tajweed'));
  });

  function settings() {
    var row = $('settings-tajweed-row');
    if (!row) return;
    row.hidden = !Tajweed.able();
    K.setSwitch($('settings-tajweed'), coloured());
  }

  /* ---------------- the meanings of the words ---------------- */

  var held = { book: null, loading: null };

  /* the book is in Arabic, and a reader of another language has the whole
     verse's meaning in his own */
  function inArabic() { return !window.I18n || !window.I18n.lang || window.I18n.lang === 'ar'; }

  /* fetched whole the first time a word is asked after, and kept by the worker
     as the tafsir is */
  function loadWords() {
    if (held.book) return Promise.resolve(held.book);
    if (held.loading) return held.loading;
    held.loading = window.fetch('data/words.json')
      .then(function (r) { if (!r.ok) throw new Error('words ' + r.status); return r.json(); })
      .then(function (book) { held.book = book; held.loading = null; return book; })
      .catch(function (e) { held.loading = null; throw e; });
    return held.loading;
  }

  /* «غِشَاوَةٌ: غِطَاءٌ.», a line to a word, the word before the first colon */
  function linesOf(s, a) {
    var text = held.book && held.book.a[s - 1] ? held.book.a[s - 1][a - 1] : '';
    return text ? text.split('\n').map(function (line) {
      var at = line.indexOf(':');
      return '<p class="word-line"><b>' + esc(line.slice(0, at)) + '</b>' + esc(line.slice(at)) + '</p>';
    }) : [];
  }

  function credit() {
    return '<p class="source">من كتاب ' + esc(held.book.book) + '، <span dir="ltr">' + esc(held.book.source + ' ' + held.book.version) + '</span></p>';
  }

  /* under the verse, in the sheet a verse opens */
  function words(s, a) {
    if (!inArabic()) return;
    loadWords().then(function () {
      var slot = $('words-slot');
      if (!slot || slot.getAttribute('data-ref') !== s + ':' + a) return;
      var lines = linesOf(s, a);
      slot.innerHTML = lines.length ? '<div class="verse-words" translate="no">' + lines.join('') + credit() + '</div>' : '';
    }, function () { /* no network and not kept: the verse stands without them */ });
  }

  /* and for the page, in a fold under it that the reader opens */
  var open = false;

  function pageWords() {
    var fold = $('page-words'), list = $('page-words-list');
    if (!fold || !list) return;
    fold.hidden = !inArabic();
    fold.classList.toggle('is-open', open);
    fold.querySelector('.fold-head').setAttribute('aria-expanded', open ? 'true' : 'false');
    if (!open || fold.hidden) { list.innerHTML = ''; return; }
    var asked = App.state.page;
    if (!held.book) list.innerHTML = '<p class="setting-note">المعاني تحمل مرة واحدة، ثم تقرؤها بلا إنترنت</p>';
    loadWords().then(function () {
      if (!open || App.state.page !== asked) return;
      var html = '', last = 0, surah = 0, surahs = {};
      var verses = document.querySelectorAll('#page-body .ayah[data-ayah]');
      [].forEach.call(verses, function (el) { surahs[el.getAttribute('data-ayah').split(':')[0]] = true; });
      var many = Object.keys(surahs).length > 1;
      [].forEach.call(verses, function (el) {
        var ref = el.getAttribute('data-ayah').split(':'), key = +ref[0] * 1000 + +ref[1];
        if (key <= last) return;
        last = key;
        var lines = linesOf(+ref[0], +ref[1]);
        if (lines.length) {
          /* a page that holds more than one surah names each before its words */
          if (many && surah !== +ref[0]) html += '<h3 class="setting-label page-words-surah">سورة ' + esc(K.surahMeta(+ref[0]).ar) + '</h3>';
          surah = +ref[0];
          html += '<div class="page-verse"><button class="page-verse-num" data-ayah="' + ref.join(':') + '" aria-label="آية ' + ar(+ref[1]) + '">' + ar(+ref[1]) + '</button>' +
            '<div>' + lines.join('') + '</div></div>';
        }
      });
      list.innerHTML = html ? '<div translate="no">' + html + '</div>' + credit()
        : '<p class="setting-note">ليس في هذه الصفحة كلمة يشرحها الكتاب</p>';
    }, function () {
      if (open) list.innerHTML = '<p class="setting-note">تحميل المعاني أول مرة يحتاج اتصالا بالإنترنت</p>';
    });
  }
  App.actions['page-words'] = function () { open = !open; pageWords(); };

  /* called once the page or the surah has been drawn */
  function drawn(view) {
    colour(view);
    drawKey(view);
    if (view === 'page') pageWords();
  }

  window.Reading = { drawn: drawn, words: words, settings: settings };
})(window, document);
