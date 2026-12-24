/* The adhkar the watch carries, copied word for word out of docs/data/azkar.js:
   the morning, the evening, after the prayer and before sleep. Run it whenever
   that file changes; test/watch.test.js says so if it was forgotten.

     node tools/ios/watch-adhkar.mjs */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const world = {};
vm.createContext(world);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'docs/data/azkar.js'), 'utf8') + '\nthis.AZKAR_DB = AZKAR_DB;', world);

const lists = ['morning', 'evening', 'afterprayer', 'sleep'].map((key) => ({
  key, title: world.AZKAR_DB[key].title, items: world.AZKAR_DB[key].items.map((i) => ({ t: i.t, c: i.c || 1 }))
}));
fs.writeFileSync(path.join(ROOT, 'ios/Watch/adhkar.json'), JSON.stringify(lists, null, 1) + '\n');
console.log(lists.map((l) => l.key + ' ' + l.items.length).join(', '));
