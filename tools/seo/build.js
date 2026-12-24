'use strict';
/* The adhkar as pages a search engine can read.

   The app is one page drawn by script, so a search for «أذكار الصباح» or
   «دعاء دخول المسجد» never led to it. This writes each list of the adhkar
   screen and each chapter of حصن المسلم as a plain page of its own under
   docs/adhkar, with the words, the count and the source of every dhikr, a way
   into the app at that very list, and the two stores; and beside them the
   sitemap and robots.txt that name them all.

     node tools/seo/build.js            writes the pages
     node tools/seo/build.js --check    fails if what is written is not what the data says

   The pages are made from docs/data/azkar.js and docs/data/hisn.js and from
   nothing else, so a correction to a dhikr reaches its page by running this
   again, and a test holds the two together. The pages of Ramadan, under
   docs/ramadan, are written with them; ramadan.js says what is on them. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ramadan = require('./ramadan.js');

const ROOT = path.join(__dirname, '..', '..');
const DOCS = path.join(ROOT, 'docs');
const OUT = path.join(DOCS, 'adhkar');
const SITE = 'https://sunnati.3li.info';
const APPLE = 'https://apps.apple.com/app/id6814355836';
const PLAY = 'https://play.google.com/store/apps/details?id=com.eworldq8.sunnati';
const APPLE_ID = '6814355836';

function data() {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(DOCS, 'data', 'azkar.js'), 'utf8') + ';this.A = AZKAR_DB;', ctx);
  vm.runInContext(fs.readFileSync(path.join(DOCS, 'data', 'hisn.js'), 'utf8') + ';this.H = HISN; this.G = HISN_GROUPS;', ctx);
  return { azkar: ctx.A, hisn: ctx.H, groups: ctx.G };
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function times(n) {
  if (n === 1) return 'مرة واحدة';
  if (n === 2) return 'مرتان';
  if (n >= 3 && n <= 10) return n + ' مرات';
  return n + ' مرة';
}

function many(n) {
  if (n === 1) return 'ذكر واحد';
  if (n === 2) return 'ذكران';
  if (n >= 3 && n <= 10) return n + ' أذكار';
  return n + ' ذكرا';
}

/* without the marks, for the line a search engine shows under the title */
function bare(t) {
  return String(t).replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/\s+/g, ' ').trim();
}

function clip(t, n) {
  t = bare(t);
  if (t.length <= n) return t;
  const cut = t.slice(0, n);
  return cut.slice(0, cut.lastIndexOf(' ')) + '…';
}

function head(o) {
  const dir = o.dir || 'adhkar';
  const url = SITE + '/' + dir + '/' + o.file;
  const ld = [{
    '@context': 'https://schema.org', '@type': 'Article', inLanguage: o.lang || 'ar',
    headline: o.title, description: o.description, mainEntityOfPage: url,
    author: { '@type': 'Organization', name: 'سُنّتي', url: SITE + '/' },
    publisher: { '@type': 'Organization', name: 'سُنّتي', logo: { '@type': 'ImageObject', url: SITE + '/icons/icon-512.png' } }
  }, {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'سُنّتي', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: o.crumb || 'الأذكار', item: SITE + '/' + dir + '/' }
    ].concat(o.file ? [{ '@type': 'ListItem', position: 3, name: o.title, item: url }] : [])
  }];
  return '<!doctype html>\n<html lang="' + (o.lang || 'ar') + '" dir="' + (o.lang === 'en' ? 'ltr' : 'rtl') + '">\n<head>\n<meta charset="utf-8">\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' +
    '<title>' + esc(o.pageTitle) + '</title>\n' +
    '<meta name="description" content="' + esc(o.description) + '">\n' +
    '<link rel="canonical" href="' + url + '">\n' +
    '<meta name="apple-itunes-app" content="app-id=' + APPLE_ID + ', app-argument=' + SITE + '/' + o.hash + '">\n' +
    '<meta property="og:type" content="article">\n' +
    '<meta property="og:site_name" content="سُنّتي">\n' +
    '<meta property="og:title" content="' + esc(o.title) + '">\n' +
    '<meta property="og:description" content="' + esc(o.description) + '">\n' +
    '<meta property="og:url" content="' + url + '">\n' +
    '<meta property="og:image" content="' + SITE + (o.image || '/about/share.jpg') + '">\n' +
    '<meta name="twitter:card" content="summary_large_image">\n' +
    '<meta name="theme-color" content="#9c2b2b">\n' +
    '<link rel="icon" href="../icons/icon.svg" type="image/svg+xml">\n' +
    '<link rel="stylesheet" href="../css/fonts.css">\n' +
    (o.styles || ['page.css']).map(function (f) { return '<link rel="stylesheet" href="' + f + '">\n'; }).join('') +
    '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script>\n' +
    '</head>\n<body>\n<div class="wrap">\n';
}

function top(to, name, en) {
  return '<nav class="crumbs" aria-label="' + (en ? 'Where you are' : 'مكانك في الموقع') + '"><a class="brand" href="../"><img src="../icons/icon.svg" width="36" height="36" alt=""><span>' + (en ? 'Sunnati' : 'سُنّتي') + '</span></a>' +
    '<a href="' + (to || './') + '"' + (en ? ' lang="ar" dir="rtl"' : '') + '>' + (name || 'كل الأذكار') + '</a></nav>\n';
}

function invite(hash, what, open, en) {
  return '<aside class="invite">\n<p class="invite-line">' + what + '</p>\n' +
    '<div class="badges">' +
    '<a href="' + APPLE + '"><img src="../icons/badge-appstore.png" width="132" height="44" alt="' + (en ? 'Get Sunnati on the App Store' : 'حمل سُنّتي من متجر آبل') + '"></a>' +
    '<a href="' + PLAY + '"><img src="../icons/badge-googleplay.png" width="148" height="44" alt="' + (en ? 'Get Sunnati on Google Play' : 'حمل سُنّتي من Google Play') + '"></a>' +
    '</div>\n<a class="open" href="../' + hash + '">' + (open || 'أو افتحها الآن في المتصفح') + '</a>\n</aside>\n';
}

function foot(links) {
  return (links.length ? '<nav class="more" aria-label="أذكار أخرى"><h2>أذكار أخرى</h2><ul>' +
    links.map(function (l) { return '<li><a href="' + l.file + '">' + esc(l.title) + '</a></li>'; }).join('') + '</ul></nav>\n' : '') +
    '<footer><p>النص من كتاب حصن المسلم للشيخ سعيد بن علي بن وهف القحطاني رحمه الله، وهو في تطبيق <a href="../">سُنّتي</a> المجاني بلا إعلانات ولا حساب.</p>' +
    '<p><a href="../privacy.html">الخصوصية</a></p></footer>\n</div>\n</body>\n</html>\n';
}

function cards(items) {
  return '<ol class="list">\n' + items.map(function (it) {
    return '<li class="dhikr">' +
      (it.note ? '<p class="note">' + esc(it.note) + '</p>' : '') +
      '<p class="text">' + esc(it.text) + '</p>' +
      '<p class="meta"><span class="count">' + times(it.count) + '</span>' +
      (it.source ? '<span class="source">' + esc(it.source) + '</span>' : '') + '</p></li>';
  }).join('\n') + '\n</ol>\n';
}

/* the lists of the adhkar screen people look for by name come first */
const FIRST = ['morning', 'evening', 'sleep', 'wakeup', 'afterprayer'];
/* the chapters a fasting reader comes for, which lead on to the page of the month */
const FASTING = [32, 33, 67, 68, 73, 74, 75];

function pages() {
  const d = data();
  const out = [];
  Object.keys(d.azkar).forEach(function (key) {
    const def = d.azkar[key];
    const isNames = key === 'names';
    out.push({
      file: key + '.html', hash: '#azkar/' + key, title: def.title, kind: 'list', key: key,
      pageTitle: def.title + (isNames ? ' مكتوبة كاملة' : ' مكتوبة كاملة بعددها ومصدرها') + ' | سُنّتي',
      description: def.title + ' مكتوبة كاملة، ' + (isNames ? def.items.length + ' اسما' : many(def.items.length) + ' لكل منها عدده ومصدره') +
        '، وأولها: ' + clip(def.items[0].t, 70),
      items: def.items.map(function (it) { return { text: it.t, count: it.c || 1, source: it.r || '', note: '' }; })
    });
  });
  d.hisn.forEach(function (c) {
    out.push({
      file: 'hisn-' + c.id + '.html', hash: '#hisn/' + c.id, title: c.t, kind: 'hisn', id: c.id,
      pageTitle: c.t + ' من حصن المسلم مكتوبا | سُنّتي',
      description: c.t + ' من حصن المسلم، ' + many(c.i.length) + ' بعدده، وأوله: ' + clip(c.i[0].t, 80),
      items: c.i.map(function (it) { return { text: it.t, count: it.r || 1, source: '', note: it.n || '' }; })
    });
  });
  return { pages: out, groups: d.groups, azkar: d.azkar };
}

function render() {
  const all = pages();
  const files = {};
  const lists = all.pages.filter(function (p) { return p.kind === 'list'; });
  const chapters = all.pages.filter(function (p) { return p.kind === 'hisn'; });
  const byId = {};
  chapters.forEach(function (p) { byId[p.id] = p; });

  all.pages.forEach(function (p) {
    let near;
    if (p.kind === 'list') {
      near = lists.filter(function (x) { return x !== p && FIRST.indexOf(x.key) !== -1; });
    } else {
      const group = all.groups.filter(function (g) { return g.ids.indexOf(p.id) !== -1; })[0];
      near = (group ? group.ids : []).filter(function (id) { return id !== p.id && byId[id]; }).map(function (id) { return byId[id]; });
      near = near.concat(lists.filter(function (x) { return x.key === 'morning' || x.key === 'evening'; }));
      if (FASTING.indexOf(p.id) !== -1) near.unshift({ file: '../ramadan/duas.html', title: 'أدعية رمضان وسننه' });
    }
    files[p.file] = head(p) + top() +
      '<header><h1>' + esc(p.title) + '</h1><p class="lead">' +
      (p.kind === 'hisn' ? 'من كتاب حصن المسلم، ' + many(p.items.length) : many(p.items.length) + ' من الكتاب والسنة') +
      '</p></header>\n' +
      invite(p.hash, 'في تطبيق سُنّتي عداد لكل ذكر وتنبيه في وقته، مجانا بلا إعلانات ويعمل بلا إنترنت') +
      cards(p.items) +
      invite(p.hash, 'اقرأها كل يوم من تطبيق سُنّتي، ومعها المصحف ومواقيت الصلاة والأذان والقبلة') +
      foot(near.slice(0, 14));
  });

  /* the page that names them all */
  const index = {
    file: '', hash: '#azkar', title: 'الأذكار وحصن المسلم',
    pageTitle: 'الأذكار مكتوبة كاملة: الصباح والمساء والنوم وحصن المسلم | سُنّتي',
    description: 'أذكار الصباح والمساء والنوم وبعد الصلاة وأبواب حصن المسلم كلها مكتوبة كاملة، لكل ذكر عدده ومصدره، من تطبيق سُنّتي المجاني.'
  };
  files['index.html'] = head(index) + top() +
    '<header><h1>الأذكار وحصن المسلم</h1><p class="lead">كل ذكر مكتوب كاملا بعدده ومصدره</p></header>\n' +
    invite('#azkar', 'في تطبيق سُنّتي عداد لكل ذكر وتنبيه في وقته، مجانا بلا إعلانات ويعمل بلا إنترنت') +
    '<section class="group"><h2>رمضان</h2><ul class="links"><li><a href="../ramadan/">إمساكية رمضان ' + ramadan.YEAR + ' في الكويت</a></li><li><a href="../ramadan/duas.html">أدعية رمضان وسننه</a></li></ul></section>\n' +
    '<section class="group"><h2>أذكار اليوم</h2><ul class="links">' +
    lists.slice().sort(function (a, b) {
      const x = FIRST.indexOf(a.key), y = FIRST.indexOf(b.key);
      return (x === -1 ? 99 : x) - (y === -1 ? 99 : y);
    }).map(function (p) { return '<li><a href="' + p.file + '">' + esc(p.title) + '</a></li>'; }).join('') + '</ul></section>\n' +
    all.groups.map(function (g) {
      return '<section class="group"><h2>' + esc(g.t) + '</h2><ul class="links">' +
        g.ids.filter(function (id) { return byId[id]; }).map(function (id) {
          return '<li><a href="' + byId[id].file + '">' + esc(byId[id].title) + '</a></li>';
        }).join('') + '</ul></section>';
    }).join('\n') + '\n' + foot([]);

  const month = ramadan.pages({ head: head, top: top, invite: invite, esc: esc, end: '</div>\n</body>\n</html>\n' });
  const urls = [SITE + '/', SITE + '/intro.html', SITE + '/about/', SITE + '/adhkar/']
    .concat(month.order.map(function (f) { return SITE + '/ramadan/' + f; }))
    .concat(all.pages.map(function (p) { return SITE + '/adhkar/' + p.file; }));
  const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(function (u) { return '  <url><loc>' + u + '</loc></url>'; }).join('\n') + '\n</urlset>\n';
  const robots = 'User-agent: *\nAllow: /\n\nSitemap: ' + SITE + '/sitemap.xml\n';
  return { files: files, ramadan: month.files, sitemap: sitemap, robots: robots, count: all.pages.length };
}

function main() {
  const made = render();
  const check = process.argv.indexOf('--check') !== -1;
  const wanted = {};
  Object.keys(made.files).forEach(function (f) { wanted[path.join(OUT, f)] = made.files[f]; });
  Object.keys(made.ramadan).forEach(function (f) { wanted[path.join(DOCS, 'ramadan', f)] = made.ramadan[f]; });
  wanted[path.join(DOCS, 'sitemap.xml')] = made.sitemap;
  wanted[path.join(DOCS, 'robots.txt')] = made.robots;
  if (check) {
    const stale = Object.keys(wanted).filter(function (f) {
      return !fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== wanted[f];
    });
    const extra = fs.existsSync(OUT) ? fs.readdirSync(OUT).filter(function (f) {
      return /\.html$/.test(f) && !made.files[f];
    }) : [];
    if (stale.length || extra.length) {
      console.error('صفحات الأذكار ورمضان ليست على ما في البيانات، فشغّل node tools/seo/build.js: ' +
        stale.concat(extra).slice(0, 5).map(function (f) { return path.basename(f); }).join('، '));
      process.exit(1);
    }
    return;
  }
  fs.mkdirSync(OUT, { recursive: true });
  fs.mkdirSync(path.join(DOCS, 'ramadan'), { recursive: true });
  fs.readdirSync(OUT).forEach(function (f) {
    if (/\.html$/.test(f) && !made.files[f]) fs.unlinkSync(path.join(OUT, f));
  });
  Object.keys(wanted).forEach(function (f) { fs.writeFileSync(f, wanted[f]); });
  console.log('كتبت ' + (made.count + 1 + Object.keys(made.ramadan).length) + ' صفحة مع خريطة الموقع');
}

if (require.main === module) main();
module.exports = { render: render };
