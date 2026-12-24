'use strict';
/* The Ramadan pages a search engine can read, and a family can print.

   Every year people look for the month's timetable by name. The app has it for
   the reader's own town, but only once it is open, so this writes the month as
   Kuwait keeps it, day by day, on a plain page of its own, with a page of the
   duas and the sunnah of the month beside it, and the timetable again in English.

   The times come from docs/data/ojeiri.js through the app's own engine, the
   days from the app's own calendar, and the words of every dua and hadith from
   docs/data/hisn.js and docs/data/content.js. Nothing is typed here twice.

   For another year change YEAR, and FIRST if the crescent moved the month, then
   run tools/seo/build.js and tools/seo/imsakiyah.mjs. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DOCS = path.join(__dirname, '..', '..', 'docs');
const YEAR = 1448;
const FIRST = [2027, 2, 8];
const DAYS = 30;

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEK = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const WEEK_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const PRAYERS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const NAMES = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
const NAMES_EN = { fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' };

function load(file, name) {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(DOCS, 'data', file), 'utf8') + ';this.OUT = ' + name + ';', ctx);
  return ctx.OUT;
}

/* the days of the month, each with its six times as minutes after midnight */
function month() {
  const engine = require(path.join(DOCS, 'js', 'prayer-engine.js'));
  const had = globalThis.OJEIRI;
  globalThis.OJEIRI = load('ojeiri.js', 'OJEIRI');
  const calc = new engine.Calculator({ lat: 29.3759, lng: 47.9774, method: 'Ojeiri' });
  const out = [];
  for (let i = 0; i < DAYS; i++) {
    const date = new Date(FIRST[0], FIRST[1] - 1, FIRST[2] + i);
    const t = calc.timesFor(date, 3);
    if (!t.published) throw new Error('يوم ليس في تقويم العجيري: ' + date.toDateString());
    out.push({ day: i + 1, date: date, t: PRAYERS.map(function (k) { return t[k]; }) });
  }
  if (had === undefined) delete globalThis.OJEIRI; else globalThis.OJEIRI = had;
  return out;
}

function two(n) { return (n < 10 ? '0' : '') + n; }
/* on a printed timetable the hour stands alone, and the column says which half of the day it is */
function clock(m) { const h = Math.floor(m / 60) % 12; return (h === 0 ? 12 : h) + ':' + two(m % 60); }
function iso(d) { return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); }
function dayMonth(d) { return d.getDate() + ' ' + MONTHS[d.getMonth()]; }
function dayMonthEn(d) { return d.getDate() + ' ' + MONTHS_EN[d.getMonth()]; }
function span(m) {
  const h = Math.floor(m / 60), r = m % 60;
  const hours = h + ' ساعة';
  if (!r) return hours;
  return hours + ' و' + (r >= 3 && r <= 10 ? r + ' دقائق' : r === 1 ? 'دقيقة' : r === 2 ? 'دقيقتان' : r + ' دقيقة');
}

function table(rows, en) {
  const names = en ? NAMES_EN : NAMES;
  const sub = en ? { fajr: 'suhoor', maghrib: 'iftar' } : { fajr: 'آخر السحور', maghrib: 'الإفطار' };
  let html = '<table class="month">\n<caption class="hidden">' + (en ? 'Prayer times in Kuwait for every day of Ramadan ' + YEAR : 'مواقيت الكويت لكل يوم من رمضان ' + YEAR) + '</caption>\n' +
    '<thead><tr><th scope="col">' + (en ? 'Ramadan' : 'رمضان') + '</th>' +
    PRAYERS.map(function (k) {
      return '<th scope="col"' + (sub[k] ? ' class="key"' : '') + '>' + names[k] + (sub[k] ? '<small>' + sub[k] + '</small>' : '') + '</th>';
    }).join('') + '</tr></thead>\n';
  [[1, 10], [11, 20], [21, DAYS]].forEach(function (part, i) {
    html += '<tbody' + (i === 2 ? ' class="last-ten"' : '') + '>\n';
    if (i === 2) html += '<tr class="part"><th scope="rowgroup" colspan="7">' + (en ? 'The last ten nights' : 'العشر الأواخر') + '</th></tr>\n';
    rows.slice(part[0] - 1, part[1]).forEach(function (r) {
      html += '<tr data-day="' + iso(r.date) + '"' + (r.date.getDay() === 5 ? ' class="friday"' : '') + '><th scope="row"><b>' + r.day + '</b><span>' +
        (en ? WEEK_EN[r.date.getDay()].slice(0, 3) + ' ' + r.date.getDate() + ' ' + MONTHS_EN[r.date.getMonth()].slice(0, 3) : WEEK[r.date.getDay()] + ' ' + dayMonth(r.date)) + '</span></th>' +
        r.t.map(function (m, k) { return '<td' + (k === 0 || k === 4 ? ' class="key"' : '') + '>' + clock(m) + '</td>'; }).join('') + '</tr>\n';
    });
    html += '</tbody>\n';
  });
  return html + '</table>\n';
}

/* the day the reader is on, how long is left before the month, and the picture to send */
function script(en, picture) {
  const words = en
    ? { left: '{n} days to Ramadan', one: 'Ramadan begins tomorrow', today: 'Today is day {d} of Ramadan, the fast begins at {f} and iftar is at {m}', copied: 'Link copied' }
    : { left: 'بقي على رمضان {n}', one: 'رمضان غدا', today: 'اليوم {d} رمضان، آخر السحور {f} والإفطار {m}', copied: 'نسخ الرابط' };
  return '<script>\n(function () {\n' +
    "  var W = " + JSON.stringify(words) + ", EN = " + (en ? 'true' : 'false') + ";\n" +
    "  var now = new Date(), line = document.getElementById('now');\n" +
    "  function two(n) { return (n < 10 ? '0' : '') + n; }\n" +
    "  var today = now.getFullYear() + '-' + two(now.getMonth() + 1) + '-' + two(now.getDate());\n" +
    "  var row = document.querySelector('tr[data-day=\"' + today + '\"]');\n" +
    "  var first = document.querySelector('tr[data-day]').getAttribute('data-day').split('-');\n" +
    "  if (row) {\n" +
    "    row.setAttribute('aria-current', 'date');\n" +
    "    var key = row.querySelectorAll('td.key');\n" +
    "    line.textContent = W.today.replace('{d}', row.querySelector('b').textContent).replace('{f}', key[0].textContent).replace('{m}', key[1].textContent);\n" +
    "  } else {\n" +
    "    var n = Math.round((new Date(+first[0], first[1] - 1, +first[2]) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);\n" +
    "    if (n === 1) line.textContent = W.one;\n" +
    "    else if (n > 1) line.textContent = W.left.replace('{n}', EN ? n : n === 2 ? 'يومان' : n + (n <= 10 ? ' أيام' : ' يوما'));\n" +
    "  }\n" +
    "  line.hidden = !line.textContent;\n" +
    "  var send = document.getElementById('send');\n" +
    "  send.addEventListener('click', function () {\n" +
    "    var link = { title: document.title, url: location.href.split('#')[0] };\n" +
    "    function plain() {\n" +
    "      if (navigator.share) return navigator.share(link).catch(function () {});\n" +
    "      if (navigator.clipboard) navigator.clipboard.writeText(link.url).then(function () { send.textContent = W.copied; });\n" +
    "    }\n" +
    "    if (!navigator.canShare || !window.File) return plain();\n" +
    "    fetch('" + picture + "').then(function (r) { return r.blob(); }).then(function (b) {\n" +
    "      var with_ = { files: [new File([b], '" + picture + "', { type: 'image/jpeg' })], title: link.title, text: link.title + '\\n' + link.url };\n" +
    "      if (!navigator.canShare(with_)) return plain();\n" +
    "      return navigator.share(with_).catch(function () {});\n" +
    "    }).catch(plain);\n" +
    "  });\n" +
    "})();\n</script>\n";
}

function tools(en, picture, pdf) {
  return '<div class="do">' +
    '<button type="button" id="send">' + (en ? 'Share' : 'أرسل الإمساكية') + '</button>' +
    '<a href="' + pdf + '">' + (en ? 'Print (PDF)' : 'للطباعة (PDF)') + '</a>' +
    '<a href="' + picture + '" download>' + (en ? 'Save the picture' : 'احفظ الصورة') + '</a></div>\n';
}

/* h is what tools/seo/build.js shares: the head, the stores, the escaping */
function pages(h) {
  const rows = month();
  const first = rows[0], last = rows[DAYS - 1];
  const files = {};
  const kuwait = {
    dir: 'ramadan', file: '', hash: '#ramadan', crumb: 'رمضان', styles: ['../adhkar/page.css', 'ramadan.css'], image: '/ramadan/share.jpg',
    title: 'إمساكية رمضان ' + YEAR + ' في الكويت',
    pageTitle: 'إمساكية رمضان ' + YEAR + ' الكويت ' + FIRST[0] + ' بتقويم العجيري | سُنّتي',
    description: 'إمساكية رمضان ' + FIRST[0] + ' في الكويت بتقويم العجيري، الفجر والمغرب وسائر المواقيت لكل يوم من ' + dayMonth(first.date) + ' إلى ' + dayMonth(last.date) + '، ومعها صورة للمشاركة ونسخة للطباعة.'
  };
  const night21 = new Date(FIRST[0], FIRST[1] - 1, FIRST[2] + 19);
  const eid = [new Date(FIRST[0], FIRST[1] - 1, FIRST[2] + 29), new Date(FIRST[0], FIRST[1] - 1, FIRST[2] + 30)];
  const ask = [
    ['متى يبدأ رمضان ' + FIRST[0] + '؟', 'يبدأ رمضان ' + YEAR + ' يوم ' + WEEK[first.date.getDay()] + ' ' + dayMonth(first.date) + ' ' + FIRST[0] + ' بحسب التقويم، ويثبت دخوله برؤية الهلال.'],
    ['كم ساعة الصيام في الكويت؟', span(first.t[4] - first.t[0]) + ' في أول يوم، و' + span(last.t[4] - last.t[0]) + ' في آخره.'],
    ['متى تبدأ العشر الأواخر؟', 'بمغرب ' + WEEK[night21.getDay()] + ' ' + dayMonth(night21) + '، وهو ليلة 21 رمضان.'],
    ['متى عيد الفطر؟', WEEK[eid[0].getDay()] + ' ' + dayMonth(eid[0]) + ' إن كان الشهر 29 يوما، أو ' + WEEK[eid[1].getDay()] + ' ' + dayMonth(eid[1]) + ' إن أتم ثلاثين.']
  ];
  files['index.html'] = h.head(kuwait) + h.top('./duas.html', 'أدعية رمضان') +
    '<header><h1>' + kuwait.title + '</h1><p class="lead">بمواقيت تقويم العجيري لمدينة الكويت، من ' + dayMonth(first.date) + ' إلى <span class="keep">' + dayMonth(last.date) + ' ' + FIRST[0] + '</span></p>' +
    '<p class="now" id="now" hidden></p></header>\n' +
    tools(false, 'imsakiyah-kuwait-' + YEAR + '.jpg', 'imsakiyah-kuwait-' + YEAR + '.pdf') +
    table(rows, false) +
    '<p class="note-line">ينتهي السحور بأذان الفجر، والشهر هنا على أن أوله ' + WEEK[first.date.getDay()] + ' ' + dayMonth(first.date) + '، فإن أعلن غير ذلك تحرك رقم اليوم وحده، لأن المواقيت مع التاريخ الميلادي.</p>\n' +
    h.invite('#ramadan', 'مدينتك غير الكويت؟ في تطبيق سُنّتي مواقيت مدينتك وتنبيه السحور والإفطار وصيامك وختمتك في رمضان، مجانا وبلا إعلانات', 'أو افتح صفحة رمضان الآن في المتصفح') +
    '<section class="ask"><h2>أسئلة عن رمضان ' + YEAR + '</h2>\n<dl>' + ask.map(function (q) { return '<dt>' + q[0] + '</dt><dd>' + q[1] + '</dd>'; }).join('\n') + '</dl></section>\n' +
    more([['duas.html', 'أدعية رمضان وسننه'], ['en.html', 'Ramadan timetable in English', 'en'], ['../adhkar/hisn-68.html', 'الدعاء عند إفطار الصائم'], ['../adhkar/hisn-32.html', 'دعاء قنوت الوتر'], ['../adhkar/morning.html', 'أذكار الصباح'], ['../adhkar/evening.html', 'أذكار المساء']]) +
    foot('المواقيت من تقويم العجيري كما يعرضها تطبيق <a href="../">سُنّتي</a>، وهو عمل مستقل لا يمثل جهة رسمية.') + script(false, 'imsakiyah-kuwait-' + YEAR + '.jpg') + h.end;

  const english = {
    dir: 'ramadan', file: 'en.html', hash: '#ramadan', crumb: 'Ramadan', lang: 'en', styles: ['../adhkar/page.css', 'ramadan.css'], image: '/ramadan/share.jpg',
    title: 'Ramadan ' + FIRST[0] + ' timetable for Kuwait',
    pageTitle: 'Ramadan ' + FIRST[0] + ' Kuwait timetable: fajr and iftar times | Sunnati',
    description: 'Ramadan ' + FIRST[0] + ' (' + YEAR + ' AH) in Kuwait by the Ojeiri calendar: fajr, iftar and every prayer time from ' + dayMonthEn(first.date) + ' to ' + dayMonthEn(last.date) + ', with a picture to share and a page to print.'
  };
  files['en.html'] = h.head(english) + h.top('./', 'العربية', true) +
    '<header><h1>' + english.title + '</h1><p class="lead">Kuwait City, by the Ojeiri calendar, ' + dayMonthEn(first.date) + ' to <span class="keep">' + dayMonthEn(last.date) + ' ' + FIRST[0] + '</span> (' + YEAR + ' AH)</p>' +
    '<p class="now" id="now" hidden></p></header>\n' +
    tools(true, 'ramadan-kuwait-' + FIRST[0] + '.jpg', 'ramadan-kuwait-' + FIRST[0] + '.pdf') +
    table(rows, true) +
    '<p class="note-line">Suhoor ends at the fajr adhan. The first day here is ' + WEEK_EN[first.date.getDay()] + ' ' + dayMonthEn(first.date) + ', and the sighting of the crescent confirms it. If another day is announced, only the number of the day moves, because the times belong to the date.</p>\n' +
    h.invite('#ramadan', 'Somewhere else? The Sunnati app has the times of your own town, reminders for suhoor and iftar, and a record of your fast, free and with no ads', 'or open it now in the browser', true) +
    foot('Times from the Ojeiri calendar, as the <a href="../">Sunnati</a> app shows them. Sunnati is an independent work and speaks for no official body.', true) + script(true, 'ramadan-kuwait-' + FIRST[0] + '.jpg') + h.end;

  files['duas.html'] = duas(h);
  return { files: files, order: ['', 'duas.html', 'en.html'] };
}

function more(links) {
  return '<nav class="more" aria-label="صفحات أخرى"><h2>صفحات أخرى</h2><ul>' + links.map(function (l) {
    return '<li><a href="' + l[0] + '"' + (l[2] ? ' lang="' + l[2] + '" dir="ltr" hreflang="' + l[2] + '"' : '') + '>' + l[1] + '</a></li>';
  }).join('') + '</ul></nav>\n';
}

function foot(line, en) {
  return '<footer><p>' + line + '</p><p><a href="../' + (en ? 'privacy-en.html' : 'privacy.html') + '">' + (en ? 'Privacy' : 'الخصوصية') + '</a></p></footer>\n';
}

function duas(h) {
  const hisn = {};
  load('hisn.js', 'HISN').forEach(function (c) { hisn[c.id] = c; });
  const sunan = load('content.js', 'RAMADAN_SUNAN');
  const qadr = sunan[2].i.filter(function (x) { return x.k === 'afw'; })[0];
  const page = {
    dir: 'ramadan', file: 'duas.html', hash: '#ramadan', crumb: 'رمضان', styles: ['../adhkar/page.css', 'ramadan.css'], image: '/ramadan/share.jpg',
    title: 'أدعية رمضان وسننه',
    pageTitle: 'أدعية رمضان مكتوبة: الإفطار ورؤية الهلال وليلة القدر | سُنّتي',
    description: 'دعاء الإفطار ودعاء رؤية هلال رمضان ودعاء ليلة القدر وما يقوله الصائم، ومعها سنن رمضان والعشر الأواخر، كل نص بمصدره.'
  };
  const card = function (title, text, source) {
    return '<li class="dhikr"><p class="note">' + h.esc(title) + '</p><p class="text">' + h.esc(text) + '</p><p class="meta"><span class="source">' + h.esc(source) + '</span></p></li>';
  };
  const from = 'من حصن المسلم';
  const said = [];
  [67, 68, 73, 74, 75].forEach(function (id) {
    hisn[id].i.forEach(function (it) { said.push(card(hisn[id].t, it.t, from)); });
    if (id === 68) said.push(card(qadr.h, qadr.t, qadr.r));
  });
  return h.head(page) + h.top('./', 'إمساكية رمضان') +
    '<header><h1>' + page.title + '</h1><p class="lead">كل نص بمصدره كما هو في تطبيق سُنّتي</p></header>\n' +
    '<section class="group"><h2>أدعية الصائم</h2>\n<ul class="list">\n' + said.join('\n') + '\n</ul></section>\n' +
    h.invite('#ramadan', 'في تطبيق سُنّتي تنبيه السحور والإفطار، وصيامك يوما بيوم، وختمة رمضان، مجانا وبلا إعلانات', 'أو افتح صفحة رمضان الآن في المتصفح') +
    sunan.map(function (g) {
      const items = g.i.filter(function (x) { return x !== qadr && x.h !== 'دعاء الإفطار'; });
      return '<section class="group"><h2>' + h.esc(g.g) + '</h2>\n<ul class="list">\n' + items.map(function (x) { return card(x.h, x.t, x.r); }).join('\n') + '\n</ul></section>';
    }).join('\n') + '\n' +
    more([['./', 'إمساكية رمضان ' + YEAR + ' في الكويت'], ['../adhkar/hisn-32.html', 'دعاء قنوت الوتر'], ['../adhkar/hisn-33.html', 'الذكر عقب السلام من الوتر'], ['../adhkar/', 'كل الأذكار وحصن المسلم']]) +
    foot('نصوص الأدعية من كتاب حصن المسلم للشيخ سعيد بن علي بن وهف القحطاني رحمه الله، والأحاديث من صفحة رمضان في تطبيق <a href="../">سُنّتي</a>.') + h.end;
}

module.exports = { pages: pages, month: month, clock: clock, YEAR: YEAR, FIRST: FIRST, DAYS: DAYS, PRAYERS: PRAYERS, NAMES: NAMES, NAMES_EN: NAMES_EN, WEEK: WEEK, WEEK_EN: WEEK_EN, dayMonth: dayMonth, dayMonthEn: dayMonthEn };
