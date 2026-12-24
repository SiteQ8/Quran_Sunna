/* What the phone would hand its watch at this moment, for the pictures of the
   watch, taken where no phone is paired (.github/workflows/ios-check.yml).

     node tools/ios/watch-sample.mjs <language> <file> */
import fs from 'node:fs';
import { createRequire } from 'node:module';
const { boot } = createRequire(import.meta.url)('../../test/page.js');

const [tongue, file] = process.argv.slice(2);
let handed = '';
const { win } = boot({ tongue, bridge: { platform: () => 'ios', setWatchData: (j) => { handed = j; } } });
win.App.helpers.handWatch();
fs.writeFileSync(file, handed);
process.exit(0);
