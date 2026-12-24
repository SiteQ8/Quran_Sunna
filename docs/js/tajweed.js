/* The rules of tajweed, read off the mushaf's own marks and shown as colours
   over it: what is lengthened and how far, where the ghunnah is, the qalqalah,
   and what is written and not pronounced.

   Nothing is stored for it. The Uthmani text already says every rule in the way
   it is vowelled: a noon with no mark on it is hidden or merged and one with a
   sukun is clear, a small meem over it is the iqlab, the wavy line is a madd
   longer than its nature. So the rules are read from the verse, letter by
   letter. What they give was set beside another marking of the whole mushaf,
   made apart from this one, and each of the few places where the two parted was
   read and settled; test/tajweed.test.js keeps the rules, the places that were
   settled, and the count of the whole.

   And the text is not touched: the colours are laid over it by the browser's
   own highlights, so no word is cut into pieces, the letters join as they do,
   the printed page keeps its lines, and a verse copied is the verse. */
(function (window, document) {
  'use strict';

  var FATHA = '\u064E', DAMMA = '\u064F', KASRA = '\u0650', SHADDA = '\u0651', SUKUN = '\u0652', MADDAH = '\u0653';
  var DAGGER = '\u0670', TATWEEL = '\u0640', WASLA = '\u0671';
  var SMALL_WAW = '\u06E5', SMALL_YEH = '\u06E6';
  /* a letter written and never read, and the alef of أنا, read on a stop alone */
  var UNREAD = /[\u06DF\u06E0]/;
  var TANWEEN = /[\u064B-\u064D]/, VOWEL = /[\u064B-\u0650]/;
  var MEEM_OVER = '\u06E2', MEEM_UNDER = '\u06ED';
  var QALQALAH = 'قطبجد', HIDES = 'تثجدذزسشصضطظفقك';

  function isMark(ch) {
    return (ch >= '\u064B' && ch <= '\u065F') || ch === '\u06DC' || (ch >= '\u06DF' && ch <= '\u06E4') || ch === '\u06E7' ||
      ch === '\u06E8' || (ch >= '\u06EA' && ch <= '\u06ED');
  }

  /* The verse as its letters, each with the marks on it and its place in the
     text. The dagger alef and the small waw and yeh are sounds of their own,
     so they are letters here; the pause marks, the sign of the quarter and that
     of the prostration are not. */
  function lettersOf(text) {
    var out = [], word = 0;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (/\s/.test(ch)) { word++; continue; }
      if ((ch >= '\u06D6' && ch <= '\u06DB') || ch === '\u06DE' || ch === '\u06E9') continue;
      var last = out[out.length - 1];
      if (isMark(ch)) { if (last) { last.m += ch; last.e = i + 1; } continue; }
      if (ch === TATWEEL) {
        /* it carries a hamza or a dagger alef that has no letter to stand on */
        out.push({ c: TATWEEL, m: '', s: i, e: i + 1, w: word });
        continue;
      }
      if (ch === DAGGER && last && last.c === TATWEEL && !last.m) { last.c = DAGGER; last.e = i + 1; continue; }
      out.push({ c: ch, m: '', s: i, e: i + 1, w: word });
    }
    return out;
  }

  function has(l, mark) { return !!l && l.m.indexOf(mark) !== -1; }
  /* no vowel, no sukun, nothing but what may name a rule */
  function bare(l) { return !!l && !VOWEL.test(l.m) && !has(l, SUKUN) && !has(l, SHADDA) && !has(l, MADDAH) && !UNREAD.test(l.m); }

  /* a long vowel at l, the letter before it being p */
  function isLong(l, p) {
    if (!l) return false;
    if (l.c === DAGGER || l.c === SMALL_WAW || l.c === SMALL_YEH) return true;
    if (VOWEL.test(l.m) || has(l, SUKUN) || has(l, SHADDA) || UNREAD.test(l.m)) return false;
    if (l.c === 'ا') return has(p, FATHA) || !p || p.c === 'ء';
    if (l.c === 'و') return has(p, DAMMA);
    if (l.c === 'ي' || l.c === 'ى') return has(p, KASRA);
    return false;
  }
  /* the soft و and ي after a fatha, lengthened before a stop as well */
  function isSoft(l, p) { return (l.c === 'و' || l.c === 'ي') && has(l, SUKUN) && has(p, FATHA); }

  /* The rules of one verse: [from, to, rule] in the order of the text, the
     places counted in it as it stands. */
  function rules(text) {
    var L = lettersOf(text), n = L.length;
    var got = [];
    function mark(i, rule) { if (L[i] && !got[i]) got[i] = rule; }

    for (var i = 0; i < n; i++) {
      var l = L[i], p = L[i - 1], q = L[i + 1], r = L[i + 2];
      /* the letters a surah opens with are each read by name, and the wavy
         line over one of them, which no vowel carries, holds it for six */
      if (has(l, MADDAH) && 'لمصقنسعك'.indexOf(l.c) !== -1) { mark(i, 'long'); continue; }

      /* ---- what is written and not read ---- */
      if (l.c === WASLA) { if (i > 0) mark(i, 'silent'); continue; }
      if (UNREAD.test(l.m) && !VOWEL.test(l.m)) {
        /* the alef read on a stop alone is read where its verse ends: الظنونا */
        if (i < n - 1 || l.m.indexOf('\u06E0') === -1) mark(i, 'silent');
        continue;
      }
      /* the waw that carries a dagger alef: الصلوٰة */
      if (l.c === 'و' && !l.m && q && q.c === DAGGER) { mark(i, 'silent'); continue; }

      /* ---- the ghunnah ---- */
      if ((l.c === 'ن' || l.c === 'م') && has(l, SHADDA)) { mark(i, 'ghunnah'); }
      var noon = l.c === 'ن' && bare(l);
      var tanween = TANWEEN.test(l.m);
      if (noon || tanween) {
        /* past the alef a tanween of fatha is written on */
        var next = i + 1;
        if (tanween && L[next] && L[next].w === l.w && (L[next].c === 'ا' || L[next].c === 'ى')) next++;
        var f = L[next];
        /* an open tanween, or a noon with no mark, is not read clear; a closed
           one is, and so is the tanween that ends its verse */
        var over = has(l, MEEM_OVER), under = has(l, MEEM_UNDER);
        var turned = noon ? over : (has(l, '\u064D') ? under : over);
        var open = noon ? !over : (has(l, '\u064D') ? over : under);
        if (f && turned) mark(i, 'ghunnah');
        else if (f && open) {
          if (HIDES.indexOf(f.c) !== -1) mark(i, 'ghunnah');
          else if ('ينمو'.indexOf(f.c) !== -1 && (f.w !== l.w || has(f, SHADDA))) { mark(i, 'ghunnah'); mark(next, 'ghunnah'); }
          else if (noon && (f.c === 'ل' || f.c === 'ر') && has(f, SHADDA)) mark(i, 'silent');
        }
      }
      if (l.c === 'م' && bare(l) && q) {
        if (q.c === 'ب') mark(i, 'ghunnah');
        else if (q.c === 'م' && has(q, SHADDA)) { mark(i, 'ghunnah'); mark(i + 1, 'ghunnah'); }
      }

      /* ---- a letter merged whole into the one after it: the lam of الشمس,
              the dal of قد تبين ---- */
      if (bare(l) && !l.m && q && has(q, SHADDA) && 'نماويى'.indexOf(l.c) === -1 && l.c !== DAGGER && l.c !== SMALL_WAW &&
          l.c !== SMALL_YEH && l.c !== TATWEEL) {
        /* the name of Allah keeps both its lams, where اللهو and اللهب merge
           the first as any noun does */
        var after = L[i + 3];
        var name = l.c === 'ل' && q.c === 'ل' && r && r.c === 'ه' &&
          (!after || after.w !== r.w || (after.c === 'م' && has(after, SHADDA)));
        if (!name) mark(i, 'silent');
        continue;
      }

      /* ---- the qalqalah: with a sukun, or on the stop at the verse's end ---- */
      if (QALQALAH.indexOf(l.c) !== -1 && (has(l, SUKUN) || i === n - 1)) mark(i, 'qalqalah');

      /* ---- the madd ---- */
      if (has(l, MADDAH)) {
        /* a letter that carries a dagger alef is lengthened with it */
        /* held for six before a sukun or a doubled letter in its own word,
           whether the first of the two is written or merged: الضالين, ءالذكرين */
        var held = q && q.w === l.w && (has(q, SHADDA) || has(q, SUKUN) || (bare(q) && r && r.w === l.w && has(r, SHADDA)));
        mark(i, held ? 'long' : 'madd');
        if (l.c === DAGGER && L[i].s === (p ? p.e : -1)) { got[i - 1] = got[i]; }
      }
    }

    /* the stop at the end of the verse, over a long vowel or a soft one before
       its last letter */
    var end = L[n - 1], before = L[n - 2], third = L[n - 3];
    if (end && before && !got[n - 2] && !/[\u064B]/.test(end.m) && end.w === before.w &&
        !isLong(end, before) && end.c !== DAGGER && !UNREAD.test(end.m) && (isLong(before, third) || isSoft(before, third))) {
      mark(n - 2, 'stop');
      if (before.c === DAGGER && third && before.s === third.e) got[n - 3] = 'stop';
    }

    var out = [];
    for (var k = 0; k < n; k++) {
      if (!got[k]) continue;
      var tail = out[out.length - 1];
      if (tail && tail[2] === got[k] && tail[1] === L[k].s) tail[1] = L[k].e;
      else out.push([L[k].s, L[k].e, got[k]]);
    }
    return out;
  }

  /* ---------------- laid over the page ---------------- */

  var RULES = ['long', 'madd', 'stop', 'ghunnah', 'qalqalah', 'silent'];

  /* Android's web view has had these highlights since 2022 and the iPhone's
     since iOS 17.2; on an older one there are no colours, and the page is as
     it was. */
  function able() {
    return !!(window.CSS && window.CSS.highlights && window.Highlight && window.StaticRange);
  }

  /* what is coloured now: a set of places to each rule, and the watch kept
     over a long surah */
  var sets = null, watch = null;

  function clear() {
    if (watch) { watch.disconnect(); watch = null; }
    sets = null;
    if (able()) RULES.forEach(function (r) { window.CSS.highlights.delete('tajweed-' + r); });
  }

  /* a space, wide or narrow, the joiner before a verse's number, and the sign
     of the prostration, which the page draws in its own way */
  function passed(ch) { return /\s/.test(ch) || ch === '\u2060' || ch === '\u06E9'; }

  /* how many signs of a verse a stretch of its words holds */
  function signs(text) {
    var n = 0;
    for (var i = 0; i < text.length; i++) if (!passed(text.charAt(i))) n++;
    return n;
  }

  function study(text) {
    var places = [];
    for (var i = 0; i < text.length; i++) if (!passed(text.charAt(i))) places.push(i);
    return { text: text, places: places, rules: rules(text) };
  }

  /* The places to colour in one verse of the page, or in one piece of it. A
     verse stands whole in the flowing text and in pieces on the printed page, a
     line to each, and a piece says how many of the verse's signs come before it
     (data-from). Each sign of the page is checked against the verse as it is
     passed: a page that reads otherwise, whatever the reason, is left without
     colours rather than wrongly coloured, and null says so. */
  function placesIn(el, verse) {
    var at = +el.getAttribute('data-from') || 0, first = at;
    var nodes = [], offsets = [], out = [];
    var walker = document.createTreeWalker(el, 4 /* text */, null);
    var node;
    while ((node = walker.nextNode())) {
      if (node.parentNode !== el && node.parentNode.closest('.ayah-num,.sajda-mark')) continue;
      for (var i = 0; i < node.data.length; i++) {
        var ch = node.data.charAt(i);
        if (passed(ch)) continue;
        if (verse.text.charAt(verse.places[at]) !== ch) return null;
        nodes.push(node); offsets.push(i); at++;
      }
    }
    if (!nodes.length) return null;
    var k = 0, last = nodes.length - 1;
    verse.rules.forEach(function (r) {
      while (k <= last && verse.places[first + k] < r[0]) k++;
      if (k > last || verse.places[first + k] >= r[1]) return;
      var from = k;
      while (k < last && verse.places[first + k + 1] < r[1]) k++;
      out.push([r[2], new window.StaticRange({ startContainer: nodes[from], startOffset: offsets[from],
        endContainer: nodes[k], endOffset: offsets[k] + 1 })]);
    });
    return out;
  }

  /* a page of the mushaf holds a hundred or two of these, and al-Baqara four
     thousand, which a phone drags behind the finger when all are drawn at once */
  var AT_ONCE = 60;

  /* Colours the verses under a root: all of them, or in a long surah those near
     the screen, as they come to it and until they leave it. Says how many
     places it coloured, and how many pieces it left alone. */
  function paint(root, verseOf) {
    var done = { marks: 0, left: 0 };
    clear();
    if (!able() || !root) return done;
    sets = {};
    RULES.forEach(function (r) { sets[r] = new window.Highlight(); window.CSS.highlights.set('tajweed-' + r, sets[r]); });
    var mine = sets, held = {};
    function colour(el) {
      var key = el.getAttribute('data-ayah');
      if (!held[key]) {
        var ref = key.split(':');
        held[key] = study(verseOf(+ref[0], +ref[1]) || '');
      }
      var places = placesIn(el, held[key]);
      if (!places) { done.left++; return []; }
      places.forEach(function (p) { mine[p[0]].add(p[1]); });
      done.marks += places.length;
      return places;
    }
    var verses = [].slice.call(root.querySelectorAll('.ayah[data-ayah]'));
    if (verses.length <= AT_ONCE || !window.IntersectionObserver) { verses.forEach(colour); return done; }
    var shown = new window.Map();
    watch = new window.IntersectionObserver(function (seen) {
      seen.forEach(function (e) {
        var on = shown.get(e.target);
        if (e.isIntersecting && !on) shown.set(e.target, colour(e.target));
        else if (!e.isIntersecting && on) {
          on.forEach(function (p) { mine[p[0]].delete(p[1]); });
          shown.delete(e.target);
        }
      });
    }, { rootMargin: '60% 0px' });
    verses.forEach(function (el) { watch.observe(el); });
    return done;
  }

  window.Tajweed = { rules: rules, letters: lettersOf, names: RULES, able: able, paint: paint, clear: clear, signs: signs };
})(typeof window !== 'undefined' ? window : globalThis, typeof document !== 'undefined' ? document : null);
