/* The voice of a reader who recites from memory, followed word by word, off the
   page's own thread so that the words open smoothly (tasmee.js).

   The engine is Tilawa, as its makers publish it, and it runs in the phone: the
   sound handed over here is turned into a place in the passage and let go of,
   kept nowhere and sent to no one. The count of its use, which it would send to
   its makers, is off. What it is made of is fetched once, packed, and kept apart
   from the app's own cache, so an update of the app does not throw it away
   (sw.js), and its licences are beside it in tasmee/NOTICE.txt. */
'use strict';

var STORE = 'sunnati-tasmee-1';
var HOME = '../tasmee/';
var FILES = {
  follow: { f: 'follow.onnx.gz', size: 20966715, sum: '8a24f6fc15b479f38181cad142481c109bb063ec2ad0f96167d1d2239746c191' },
  check: { f: 'check.onnx.gz', size: 11368364, sum: '1302d480fb2193dbab0435a4d0002a2af9096201afada4709fc5f699194e6130' },
  words: { f: 'words.json.gz', size: 585234, sum: 'f0a8412eff6fe8d3fce23d19685baf21b4210c8f852f703de0a1e7700e0cc952' },
  run: { f: 'ort.wasm.gz', size: 3659927, sum: 'bf933930bc90cf4f613f36cdc41616b54cfd2e9930478b574aed6ed4ef9ff8ca' }
};
var KIND = { float32: Float32Array, int64: self.BigInt64Array };

function say(what, more) { self.postMessage(Object.assign({ say: what }, more)); }

/* ---------- the files ---------- */

function hex(buffer) {
  return Array.prototype.map.call(new Uint8Array(buffer), function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join('');
}

/* fetched one after the other, each checked whole before it is kept, so a line
   cut in the middle goes on from the file it was cut in */
function fetchAll() {
  var names = Object.keys(FILES), whole = names.reduce(function (n, k) { return n + FILES[k].size; }, 0), before = 0;
  return caches.open(STORE).then(function (store) {
    return names.reduce(function (line, k) {
      var file = FILES[k];
      return line.then(function () { return store.match(HOME + file.f); }).then(function (hit) {
        if (hit) { before += file.size; say('progress', { part: before / whole }); return null; }
        return fetch(HOME + file.f).then(function (r) {
          if (!r.ok || !r.body) throw new Error(file.f + ' ' + r.status);
          var reader = r.body.getReader(), parts = [], got = 0;
          return (function more() {
            return reader.read().then(function (step) {
              if (step.done) return new Blob(parts);
              parts.push(step.value); got += step.value.length;
              say('progress', { part: Math.min(1, (before + got) / whole) });
              return more();
            });
          })();
        }).then(function (blob) {
          return blob.arrayBuffer().then(function (body) { return crypto.subtle.digest('SHA-256', body); }).then(function (sum) {
            if (hex(sum) !== file.sum) throw new Error(file.f + ' is not whole');
            return store.put(HOME + file.f, new Response(blob, { headers: { 'content-type': 'application/gzip', 'content-length': String(blob.size) } }));
          });
        }).then(function () { before += file.size; });
      });
    }, Promise.resolve());
  });
}

function unpacked(k) {
  return caches.open(STORE).then(function (store) { return store.match(HOME + FILES[k].f); }).then(function (hit) {
    if (!hit) throw new Error(FILES[k].f + ' is not kept');
    return new Response(hit.body.pipeThrough(new DecompressionStream('gzip')));
  });
}

/* ---------- the engine ---------- */

var engine = null, loading = null;

function load() {
  if (engine) return Promise.resolve(engine);
  if (loading) return loading;
  loading = unpacked('run').then(function (r) { return r.arrayBuffer(); }).then(function (wasm) {
    importScripts(HOME + 'ort.js', HOME + 'engine.js');
    var ort = self.ort;
    /* one thread: more would need headers this host does not send */
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmBinary = wasm;
    ort.env.wasm.wasmPaths = { mjs: new URL(HOME + 'ort.mjs', self.location.href).href };
    return self.Tilawa.create({ telemetry: false }, {
      platform: 'web',
      backend: 'wasm',
      loadText: function () { return unpacked('words').then(function (r) { return r.text(); }); },
      loadModel: function (file) {
        return unpacked(/verifier/.test(file.key) ? 'check' : 'follow').then(function (r) { return r.arrayBuffer(); })
          .then(function (body) { return ort.InferenceSession.create(body, { executionProviders: ['wasm'] }); });
      },
      run: function (model, feeds) {
        var given = {};
        feeds.forEach(function (t) { given[t.name] = new ort.Tensor(t.type, new KIND[t.type](t.data), t.dims); });
        return model.run(given).then(function (out) {
          return model.outputNames.map(function (name) {
            var t = out[name], d = t.data;
            return { name: name, type: t.type, dims: t.dims.slice(), data: d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) };
          });
        });
      },
      release: function (model) { return model.release(); }
    });
  }).then(function (made) { engine = made; loading = null; return made; }, function (e) { loading = null; throw e; });
  return loading;
}

/* ---------- a sitting ---------- */

var sitting = null, turn = 0;
var waiting = 0;        // milliseconds of sound handed over and not yet heard

function hear(event) {
  if (event.type === 'position') {
    /* the word it has come to, and the one its run began from */
    var best = event.observed[0], from = best && best.span.start;
    say('place', {
      turn: turn, state: event.state,
      at: best ? [best.word.surah, best.word.ayah, best.word.word] : null,
      from: from ? [from.surah, from.ayah, from.word] : null
    });
  } else if (event.type === 'checker') {
    say('doubt', { turn: turn, id: event.id, state: event.state, what: event.errorClass, at: [event.location.surah, event.location.ayah, event.location.word] });
  }
}

function failed(at) { return function (e) { say('failed', { at: at, turn: turn, why: String(e && e.message || e) }); }; }

self.onmessage = function (e) {
  var m = e.data;
  if (m.do === 'fetch') fetchAll().then(function () { say('kept'); }, failed('fetch'));
  if (m.do === 'load') load().then(function () { say('ready'); }, failed('load'));
  if (m.do === 'start') {
    if (sitting) sitting.dispose();
    turn = m.turn; waiting = 0;
    sitting = engine.startMemorization({ surah: m.surah, fromAyah: m.from, toAyah: m.to });
    sitting.subscribe(hear);
  }
  if (m.do === 'sound' && sitting) {
    var ms = m.sound.length / m.rate * 1000, mine = sitting;
    waiting += ms;
    mine.pushAudio(m.sound, m.rate).then(function () {
      if (mine !== sitting) return;
      waiting -= ms;
      say('heard', { turn: turn, behind: Math.round(waiting) });
    }, function (err) { if (mine === sitting) failed('hear')(err); });
  }
  if (m.do === 'end' && sitting) {
    var last = sitting;
    last.end().then(function () { say('ended', { turn: m.turn }); last.dispose(); if (last === sitting) sitting = null; }, failed('end'));
  }
  if (m.do === 'leave' && sitting) { sitting.dispose(); sitting = null; }
};
