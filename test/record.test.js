/* The record on a new phone: the copy the android app keeps for the phone's
   backup, and how a page with nothing recorded takes it back. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { boot, storage } = require('./page.js');

const APP = path.join(__dirname, '..', 'android', 'app', 'src', 'main');

function phone(kept) {
  return {
    copies: [],
    version: () => '8.88.0',
    keepRecord(json) { this.copies.push(json); return true; },
    keptRecord: () => kept || ''
  };
}

function hide(win) {
  Object.defineProperty(win.document, 'hidden', { value: true, configurable: true });
  win.document.dispatchEvent(new win.Event('visibilitychange'));
}

test('leaving the app hands it a copy of the record, and only when something changed', () => {
  const app = phone();
  const { win } = boot({ bridge: app });
  win.Store.setPrayer('fajr', 'jamaah', new Date());
  hide(win);
  assert.strictEqual(app.copies.length, 1);
  assert.match(app.copies[0], /"app": "sunnati"/);
  assert.match(app.copies[0], /jamaah/);
  hide(win);
  assert.strictEqual(app.copies.length, 1, 'nothing new, nothing handed');
  win.Store.set('method', 'Makkah');
  hide(win);
  assert.strictEqual(app.copies.length, 2);
});

test('a phone with nothing recorded takes the record of the phone before it', () => {
  const old = boot({ bridge: phone() });
  old.win.Store.setMany({ method: 'Makkah', khatmaStart: '2026-12-01', audioSaved: { 'ar.husary': { 67: { v: 30, k: 128 } } }, tour: true });
  old.win.Store.setPrayer('asr', 'ontime', new Date());
  old.win.Store.toggleBookmark(18, 10, 'memo');
  const record = old.win.Store.exportAll();

  const kept = storage();
  const session = storage();
  boot({ bridge: phone(record), storage: kept, session: session });
  /* the page opens again with it, which a test does by opening it again */
  const { win, doc } = boot({ bridge: phone(record), storage: kept, session: session });
  assert.strictEqual(win.Store.get('method'), 'Makkah');
  assert.strictEqual(win.Store.get('khatmaStart'), '2026-12-01');
  assert.strictEqual(win.Store.prayersOf(new Date()).asr, 'ontime');
  assert.strictEqual(win.Store.bookmarkKind(18, 10), 'memo');
  assert.strictEqual(Object.keys(win.Store.get('audioSaved')).length, 0, 'the audio stayed on the old phone');
  assert.strictEqual(win.App.helpers.sayRecordBack(), true);
  assert.match(doc.getElementById('banner-text').textContent, /عاد سجلك إليك/);
  assert.strictEqual(win.App.helpers.sayRecordBack(), false, 'and it is said once');
});

test('a phone in use is never written over by an old copy', () => {
  const old = boot({ bridge: phone() });
  old.win.Store.set('method', 'Makkah');
  const record = old.win.Store.exportAll();
  const kept = storage({ 'sunnati.settings': JSON.stringify({ method: 'Egypt', tour: true }) });
  const { win } = boot({ bridge: phone(record), storage: kept });
  assert.strictEqual(win.Store.get('method'), 'Egypt');
});

test('a copy that cannot be read leaves the app to open as new', () => {
  const kept = storage();
  const { win, doc } = boot({ bridge: phone('{"app":"other"}'), storage: kept });
  assert.strictEqual(win.App.state.view, 'home');
  assert.ok(doc.getElementById('v-home').classList.contains('is-open'));
});

test('deleting everything deletes the copy with it', () => {
  const app = phone();
  const { win } = boot({ bridge: app });
  win.App.actions['clear-everything']();
  assert.strictEqual(app.copies[app.copies.length - 1], '');
});

test('the file the app writes is the one both backup rules name', () => {
  const java = fs.readFileSync(path.join(APP, 'java/com/eworldq8/sunnati/RecordCopy.java'), 'utf8');
  const name = /NAME = "([^"]+)"/.exec(java)[1];
  const rule = '<include domain="file" path="' + name + '"/>';
  const older = fs.readFileSync(path.join(APP, 'res/xml/backup_rules.xml'), 'utf8');
  const newer = fs.readFileSync(path.join(APP, 'res/xml/data_extraction_rules.xml'), 'utf8');
  assert.strictEqual(older.split(rule).length - 1, 1);
  assert.strictEqual(newer.split(rule).length - 1, 2, 'in the backup and in the copying of one phone to another');
  assert.match(java, /getFilesDir\(\), NAME/);
});
