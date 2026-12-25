/* The page booted inside jsdom, for the tests written since 8.88: every script
   index.html loads, in its order, read from index.html itself, so a file added
   to the page is in the tests the day it is added. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { afterEach } = require('node:test');

const { JSDOM, VirtualConsole } = (function () {
  for (const where of ['jsdom', '/tmp/node_modules/jsdom']) {
    try { return require(where); } catch (e) { /* try the next */ }
  }
  throw new Error('jsdom is missing: run  npm install jsdom');
}());

const DOCS = path.join(__dirname, '..', 'docs');
const HTML = fs.readFileSync(path.join(DOCS, 'index.html'), 'utf8');
/* boot.js runs before the page is there and notice.js only guides a visitor */
const SCRIPTS = Array.from(HTML.matchAll(/<script src="([^"]+)"/g), (m) => m[1])
  .filter((src) => src !== 'js/boot.js' && src !== 'js/notice.js');
const MUSHAF = JSON.parse(fs.readFileSync(path.join(DOCS, 'data', 'mushaf.json'), 'utf8'));

function storage(from) {
  const map = Object.assign({}, from);
  return {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null),
    setItem: (k, v) => { map[k] = String(v); },
    removeItem: (k) => { delete map[k]; },
    key: (i) => Object.keys(map)[i],
    get length() { return Object.keys(map).length; },
    clear: () => { Object.keys(map).forEach((k) => delete map[k]); },
    map: map
  };
}

/* every window is closed once its test is over, or their clocks pile up */
const opened = [];
afterEach(function () {
  while (opened.length) {
    const dom = opened.pop();
    try { dom.window.close(); } catch (e) { /* already gone */ }
  }
});

/* options: storage and session (stores that outlive the window), now (a fixed
   date), bridge (the app's own calls), hash (the address the page opens on),
   tongue (a language other than Arabic, with its table read as the page does),
   fetch, before (called with the window before any script runs, to give it what
   a phone has and jsdom has not), and withMushaf: false for a page whose text
   has not arrived */
function boot(options) {
  const opts = options || {};
  /* a page that opens itself again cannot do it here, and jsdom says so at
     length each time; anything else it has to say is still heard */
  const quiet = new VirtualConsole();
  quiet.on('jsdomError', (e) => { if (!/Not implemented/.test(e.message)) console.error(e); });
  const dom = new JSDOM(HTML, {
    virtualConsole: quiet,
    url: 'https://sunnati.3li.info/' + (opts.hash || ''),
    pretendToBeVisual: true,
    runScripts: 'outside-only'
  });
  const win = dom.window;
  const store = opts.storage || storage();
  if (opts.tongue) store.setItem('sunnati.lang', opts.tongue);
  Object.defineProperty(win, 'localStorage', { value: store, configurable: true });
  Object.defineProperty(win, 'sessionStorage', { value: opts.session || storage(), configurable: true });
  if (opts.now) {
    let fixed = opts.now.getTime();
    const Real = win.Date;
    win.__setNow = function (d) { fixed = d.getTime(); };
    const Fixed = function (...args) { return args.length ? new Real(...args) : new Real(fixed); };
    Fixed.prototype = Real.prototype;
    Fixed.now = () => fixed;
    Fixed.parse = Real.parse;
    Fixed.UTC = Real.UTC;
    win.Date = Fixed;
  }
  win.matchMedia = function () { return { matches: false, addEventListener() {}, removeEventListener() {} }; };
  win.fetch = opts.fetch || function (url) {
    if (String(url).indexOf('mushaf.json') !== -1) return Promise.resolve({ ok: true, json: () => Promise.resolve(MUSHAF) });
    const own = /^(?:\.\/)?(data\/[^?]+\.json)/.exec(String(url));
    if (own && fs.existsSync(path.join(DOCS, own[1]))) {
      return Promise.resolve({ ok: true, json: () => Promise.resolve(JSON.parse(fs.readFileSync(path.join(DOCS, own[1]), 'utf8'))) });
    }
    return Promise.reject(new Error('offline in tests'));
  };
  win.Audio = opts.Audio || function () {
    return { play: () => Promise.resolve(), pause() { this.paused = true; }, paused: false, src: '', removeAttribute() {}, load() {} };
  };
  win.navigator.vibrate = function () { return true; };
  win.scrollTo = function () {};
  if (opts.bridge) win.SunnatiApp = opts.bridge;
  if (opts.before) opts.before(win);
  SCRIPTS.forEach(function (rel) {
    vm.runInContext(fs.readFileSync(path.join(DOCS, rel), 'utf8'), dom.getInternalVMContext(), { filename: rel });
    if (rel === 'js/i18n.js' && opts.tongue && opts.tongue !== 'ar') {
      const table = 'i18n/' + opts.tongue + '.js';
      vm.runInContext(fs.readFileSync(path.join(DOCS, table), 'utf8'), dom.getInternalVMContext(), { filename: table });
    }
  });
  if (opts.withMushaf !== false) win.Mushaf.init(MUSHAF);
  win.document.dispatchEvent(new win.Event('DOMContentLoaded'));
  opened.push(dom);
  return { dom, win, doc: win.document };
}

function click(win, el) {
  if (!el) throw new Error('tried to click an element that is not there');
  el.dispatchEvent(new win.Event('click', { bubbles: true }));
}

/* waits for a thing to become true rather than for a number of milliseconds */
function until(check, deadline) {
  const end = Date.now() + (deadline || 3000);
  return new Promise(function (done, fail) {
    (function look() {
      let ok = false;
      try { ok = check(); } catch (e) { ok = false; }
      if (ok) return done();
      if (Date.now() > end) return fail(new Error('waited and it never became true'));
      setTimeout(look, 10);
    })();
  });
}

module.exports = { DOCS, HTML, SCRIPTS, MUSHAF, JSDOM, boot, click, until, storage };
