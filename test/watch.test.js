/* What a phone hands its watch, and what comes back from the wrist. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { boot } = require('./page.js');

const IOS = path.join(__dirname, '..', 'ios');
const DROID = path.join(__dirname, '..', 'android');
const WRIST = path.join(DROID, 'watch/src/main/java/com/eworldq8/sunnati/watch');

const now = new Date(2026, 11, 24, 18);
function watched(more) {
  const heard = [];
  return Object.assign({ heard: heard, platform: () => 'ios', setWatchData: (j) => heard.push(j) }, more);
}

test('nothing is worked out for a phone without a watch', () => {
  const app = watched();
  const { win } = boot({ bridge: app, now: now });
  win.App.helpers.handWidgetData();
  win.App.helpers.handTimesToApp();
  assert.strictEqual(app.heard.length, 0);
});

test('a phone with one hands it a month of days, as the page itself works them out', () => {
  const app = watched();
  const { win } = boot({ bridge: app, now: now });
  win.App.helpers.handWatch();
  assert.strictEqual(app.heard.length, 1);
  const w = JSON.parse(app.heard[0]);
  assert.strictEqual(w.days.length, 30);
  w.days.forEach(function (day, i) {
    const date = new Date(2026, 11, 24 + i);
    const t = win.App.computeTimes(date);
    assert.strictEqual(day.d, win.Store.dayKey(date));
    ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].forEach(function (k, p) {
      assert.strictEqual(day.at[p], new Date(2026, 11, 24 + i, 0, Math.round(t[k])).getTime(), day.d + ' ' + k);
      assert.strictEqual(day.iq[p], win.App.helpers.iqamaAfter(k, date) || 0);
    });
  });
  assert.deepStrictEqual(w.names, ['الفجر', 'الظهر', 'العصر', 'المغرب', 'العشاء']);
  assert.strictEqual(w.friday, 'الجمعة');
  assert.strictEqual(w.phrases[0].t, 'سبحان الله');
  assert.strictEqual(w.phrases[0].n, 33);
  assert.ok(w.qibla > 215 && w.qibla < 235, 'the qibla of Kuwait is south west, got ' + w.qibla);
  assert.deepStrictEqual(w.at, [29.4, 48], 'and the place no nearer than a tenth of a degree');
  Object.keys(w.words).forEach((k) => assert.ok(w.words[k], k + ' has its word'));
  assert.strictEqual(Object.keys(w.titles).length, 4);
  /* a watch takes no more than this from its phone at once */
  assert.ok(Buffer.byteLength(app.heard[0]) < 60000, 'got ' + Buffer.byteLength(app.heard[0]));
});

test('the same is not handed twice, and another place is', () => {
  const app = watched();
  const { win } = boot({ bridge: app, now: now });
  win.App.helpers.handWatch();
  win.App.helpers.handWatch();
  win.App.helpers.handWidgetData();
  assert.strictEqual(app.heard.length, 1);
  win.App.setPlace({ n: 'مكة المكرمة', lat: 21.4225, lng: 39.8262, tz: 3, z: 'Asia/Riyadh', method: 'Makkah' }, true);
  assert.ok(app.heard.length > 1);
  win.Store.set('ownDhikr', [{ t: 'رب زدني علما', n: 7 }]);
  win.App.helpers.handWidgetData();
  const w = JSON.parse(app.heard[app.heard.length - 1]);
  assert.deepStrictEqual(w.phrases[w.phrases.length - 1], { t: 'رب زدني علما', n: 7 });
});

test('what was counted on the wrist is added to its own day', () => {
  const app = watched();
  const { win, doc } = boot({ bridge: app, now: now });
  win.Store.updateDay((rec) => { rec.tasbih = 10; });
  win.App.helpers.fromWatch([
    { n: 33, at: new Date(2026, 11, 24, 17).getTime() },
    { n: 100, at: new Date(2026, 11, 23, 22).getTime() },
    { k: 'afterprayer', at: new Date(2026, 11, 24, 17).getTime() },
    { k: 'nothing', n: -5, at: 'x' }, {}
  ]);
  assert.strictEqual(win.Store.day().tasbih, 43);
  assert.strictEqual(win.Store.day(new Date(2026, 11, 23)).tasbih, 100);
  assert.match(doc.getElementById('toast').textContent, /أضيفت من ساعتك 133 تسبيحة/);
  const total = win.eval('AZKAR_DB').afterprayer.items.length;
  assert.strictEqual(win.Store.azkarProgress('afterprayer', total).done, total);
  assert.strictEqual(win.App.helpers.fromWatch(null), true, 'and nothing at all is no trouble');
});

test('the watch reads every part of what it is handed, by the names the page gives them', () => {
  const app = watched();
  const { win } = boot({ bridge: app, now: now });
  win.App.helpers.handWatch();
  const w = JSON.parse(app.heard[0]);
  const swift = fs.readFileSync(path.join(IOS, 'WatchShared/Handed.swift'), 'utf8');
  const fields = (of) => [...new RegExp('struct ' + of + ': Codable[^{]*\\{([\\s\\S]*?)\\n  ?\\}').exec(swift)[1]
    .matchAll(/^ {2,4}let (\w+): (\S.*)$/gm)].map((m) => [m[1], m[2]]);
  const whole = swift.slice(swift.indexOf('  let v: Int'), swift.indexOf('struct Prayer'));
  const names = [...whole.matchAll(/^  let (\w+): /gm)].map((m) => m[1]);
  /* the iPhone's watch is told the true north by its own system */
  assert.deepStrictEqual(names.concat('at').sort(), Object.keys(w).sort());
  assert.deepStrictEqual(fields('Day').map((f) => f[0]).sort(), Object.keys(w.days[0]).sort());
  assert.deepStrictEqual(fields('Phrase').map((f) => f[0]).sort(), Object.keys(w.phrases[0]).sort());
  /* and every word it asks for is one it is given */
  const screens = ['Watch/SunnatiWatch.swift', 'WatchWidget/WatchWidget.swift', 'WatchShared/Handed.swift']
    .map((f) => fs.readFileSync(path.join(IOS, f), 'utf8')).join('\n');
  const asked = [...screens.matchAll(/word\("(\w+)"\)/g)].map((m) => m[1]);
  assert.ok(asked.length > 8);
  asked.forEach((k) => assert.ok(w.words[k], 'the page never gives ' + k));
});

test('the watch leaves it where its complications can read it', () => {
  const read = (f) => fs.readFileSync(path.join(IOS, f), 'utf8');
  const all = ['Watch/WatchStore.swift', 'Watch/SunnatiWatch.swift', 'WatchWidget/WatchWidget.swift', 'WatchShared/Handed.swift', 'WatchShared/Shelf.swift'].map(read).join('\n');
  /* one item of the keychain, in the group both are signed with: a group of
     files would have to be ticked by hand in the account at Apple */
  assert.ok(!/suiteName|application-groups/.test(all + read('watch.yml')));
  const groups = [...read('watch.yml').matchAll(/keychain-access-groups:\n\s+- (\S+)/g)].map((m) => m[1]);
  assert.deepStrictEqual(groups, ['$(AppIdentifierPrefix)com.eworldq8.sunnati.watchkitapp', '$(AppIdentifierPrefix)com.eworldq8.sunnati.watchkitapp']);
  assert.ok(/Shelf\.keep\(raw\)\s+data = new\s+WidgetCenter\.shared\.reloadAllTimelines\(\)/.test(read('Watch/WatchStore.swift')), 'and they are told once it is there');
  assert.ok(/kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly/.test(read('WatchShared/Shelf.swift')), 'the face turns while the watch lies locked');
});

test('and so does the watch of an Android phone', () => {
  const app = watched({ platform: () => 'android' });
  const { win } = boot({ bridge: app, now: now });
  win.App.helpers.handWatch();
  const w = JSON.parse(app.heard[0]);
  const java = fs.readFileSync(path.join(WRIST, 'Handed.java'), 'utf8');
  const read = (of) => [...new Set([...java.matchAll(new RegExp('\\b' + of + '\\.(?:opt|get|is)\\w*\\("(\\w+)"', 'g'))].map((m) => m[1]))];
  /* the first of these are read of the whole, and of each of its days */
  const known = Object.keys(w).concat(Object.keys(w.days[0]));
  read('o').forEach((k) => assert.ok(known.includes(k), 'the page never gives ' + k));
  Object.keys(w.days[0]).forEach((k) => assert.ok(read('o').includes(k), 'a day has ' + k + ' and it is not read'));
  /* what it has no use for: the number of the shape, the name of the language,
     and the name of the place, which the phone shows */
  assert.deepStrictEqual(Object.keys(w).filter((k) => !read('o').includes(k)).sort(), ['lang', 'place', 'v']);
  assert.deepStrictEqual(read('one').sort(), Object.keys(w.phrases[0]).sort());
  const screens = fs.readdirSync(WRIST).map((f) => fs.readFileSync(path.join(WRIST, f), 'utf8')).join('\n');
  const asked = [...screens.matchAll(/(?:word|said)\("(\w+)"/g)].map((m) => m[1]).concat('facing', 'turn');
  assert.ok(asked.length > 8);
  asked.forEach((k) => assert.ok(w.words[k], 'the page never gives ' + k));
});

test('the two ends of the Android line speak of the same things', () => {
  const read = (f) => fs.readFileSync(path.join(DROID, f), 'utf8');
  const link = read('watchlink/src/main/java/com/eworldq8/sunnati/WatchLink.java');
  const hears = read('watchlink/src/main/AndroidManifest.xml');
  const wrist = read('watch/src/main/java/com/eworldq8/sunnati/watch/HandedService.java');
  const takes = read('watch/src/main/AndroidManifest.xml');
  assert.ok(link.includes('DATA = "/watch"') && wrist.includes('DATA = "/watch"') && takes.includes('android:pathPrefix="/watch"'));
  assert.ok(link.includes('COUNTED = "/counted"') && wrist.includes('COUNTED = "/counted/"') && hears.includes('android:pathPrefix="/counted"'));
  /* each looks for the other by the name it goes by */
  const named = /WATCH = "(\w+)"/.exec(link)[1];
  assert.ok(read('watch/src/main/res/values/wear.xml').includes('<item>' + named + '</item>'));
  ['"n"', '"k"', '"at"'].forEach((k) => assert.ok(link.includes(k), k));
  const all = fs.readdirSync(WRIST).map((f) => fs.readFileSync(path.join(WRIST, f), 'utf8')).join('\n');
  assert.ok(all.includes('tell(this, "n", owed)') && all.includes('tell(this, "k", list.key)') && wrist.includes('.put("at", at)'));
  /* one name and one number for the two, the watch's a million on, as the store
     asks of two packages of one app */
  const of = (f, re) => re.exec(read(f))[1];
  const code = /versionCode (\d+)/, name = /versionName "([\d.]+)"/, id = /applicationId "([\w.]+)"/;
  assert.strictEqual(+of('watch/build.gradle', code), 1000000 + +of('app/build.gradle', code));
  assert.strictEqual(of('watch/build.gradle', name), of('app/build.gradle', name));
  assert.strictEqual(of('watch/build.gradle', id), of('app/build.gradle', id));
  /* its few words of its own, in every language the phone's has */
  const tongues = fs.readdirSync(path.join(DROID, 'app/src/main/res')).filter((d) => /^values-(?!night|v\d)/.test(d)).sort();
  const own = fs.readdirSync(path.join(DROID, 'watch/src/main/res')).filter((d) => /^values-(?!night|v\d)/.test(d)).sort();
  assert.deepStrictEqual(own, tongues);
  own.concat('values').forEach((d) => ['next', 'sample', 'empty'].forEach((k) =>
    assert.match(read('watch/src/main/res/' + d + '/strings.xml'), new RegExp('name="' + k + '">[^<]+<'), d + ' lacks ' + k)));
});

test('what comes together from a watch is handed over one lot at a time, and counted once', () => {
  const swift = fs.readFileSync(path.join(IOS, 'Sunnati/ReaderController.swift'), 'utf8');
  const java = fs.readFileSync(path.join(DROID, 'app/src/main/java/com/eworldq8/sunnati/MainActivity.java'), 'utf8');
  assert.match(swift, /guard loaded, !handing, let rows/);
  assert.match(java, /if \(handing \|\| rows\.length\(\) == 0/);
  [swift, java].forEach((s) => assert.ok(/handing = false[\s\S]{0,220}taken\([\s\S]{0,60}handCounted\(\)/.test(s), 'and what came meanwhile follows'));
});

test('a package without a watch is as it was, with nothing in it but the platform', () => {
  const gradle = fs.readFileSync(path.join(DROID, 'app/build.gradle'), 'utf8');
  const needs = [...gradle.slice(gradle.indexOf('dependencies {')).matchAll(/^ *(.*implementation.*)$/gm)].map((m) => m[1]);
  assert.deepStrictEqual(needs, ["if (project.hasProperty('wear')) implementation project(':watchlink')"]);
  /* and the class that says there is no watch answers to the same words */
  const words = (f) => [...fs.readFileSync(path.join(DROID, f, 'src/' + (f === 'app' ? 'alone' : 'main') + '/java/com/eworldq8/sunnati/WatchLink.java'), 'utf8')
    .matchAll(/public static (?:synchronized )?(\w+ \w+\([^)]*\))/g)].map((m) => m[1].replace(/ \w+([,)])/g, '$1').replace('Ears listening', 'Ears')).sort();
  assert.deepStrictEqual(words('app'), words('watchlink'));
  assert.strictEqual(words('app').length, 4);
});

test('the adhkar on the watch are the app\'s own, word for word', () => {
  const { win } = boot({});
  const own = win.eval('AZKAR_DB');
  const lists = JSON.parse(fs.readFileSync(path.join(IOS, 'Watch/adhkar.json'), 'utf8'));
  assert.deepStrictEqual(lists.map((l) => l.key), ['morning', 'evening', 'afterprayer', 'sleep']);
  lists.forEach(function (l) {
    assert.strictEqual(l.title, own[l.key].title);
    assert.strictEqual(JSON.stringify(l.items.map((i) => [i.t, i.c])), JSON.stringify(own[l.key].items.map((i) => [i.t, i.c || 1])),
      'run node tools/ios/watch-adhkar.mjs after a change to azkar.js');
  });
});

test('the phone and the watch agree on what passes between them, in every language', () => {
  const link = fs.readFileSync(path.join(IOS, 'Sunnati/WatchLink.swift'), 'utf8');
  const store = fs.readFileSync(path.join(IOS, 'Watch/WatchStore.swift'), 'utf8');
  assert.match(link, /updateApplicationContext\(\["watch": json\]\)/);
  assert.match(store, /context\["watch"\] as\? String/);
  ['"n"', '"k"', '"at"'].forEach((k) => assert.ok(link.includes(k) && store.includes(k), k));
  const reader = fs.readFileSync(path.join(IOS, 'Sunnati/ReaderController.swift'), 'utf8');
  assert.ok(reader.includes("setWatchData: call('setWatchData')") && reader.includes('case "setWatchData":'));
  const spec = fs.readFileSync(path.join(IOS, 'watch.yml'), 'utf8');
  assert.ok(spec.includes('com.eworldq8.sunnati.watchkitapp.widget'), 'the complications belong to the app of the watch');
  assert.match(fs.readFileSync(path.join(IOS, 'Watch/Info.plist'), 'utf8'), /WKCompanionAppBundleIdentifier<\/key><string>com\.eworldq8\.sunnati</);
  const tongues = fs.readdirSync(path.join(IOS, 'Widget')).filter((d) => /\.lproj$/.test(d)).sort();
  ['Watch', 'WatchWidget'].forEach((d) => assert.deepStrictEqual(fs.readdirSync(path.join(IOS, d)).filter((x) => /\.lproj$/.test(x)).sort(), tongues));
  tongues.forEach(function (l) {
    assert.match(fs.readFileSync(path.join(IOS, 'Watch', l, 'InfoPlist.strings'), 'utf8'), /NSLocationWhenInUseUsageDescription" = "[^"]+"/);
    const says = fs.readFileSync(path.join(IOS, 'WatchWidget', l, 'Localizable.strings'), 'utf8');
    [...fs.readFileSync(path.join(IOS, 'WatchWidget/WatchWidget.swift'), 'utf8').matchAll(/(?:configurationDisplayName|description)\("([^"]+)"\)/g)]
      .forEach((m) => assert.ok(says.includes('"' + m[1] + '" = "'), l + ' lacks ' + m[1]));
  });
});
