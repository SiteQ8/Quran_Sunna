/* What is sounding, told to whatever shows it outside the app. The sound is the
   page's, and the lock screen, a headset's button, a car and a watch all speak
   to a player of the phone's own: on the iPhone and in a browser that is the
   page's media session, and in the android package, whose web view has none,
   it is one the app keeps (AudioService.java). What is pressed there comes
   back here. */
(function (window) {
  'use strict';

  var App = window.App;
  var K = App && App.kit;
  if (!K) return;
  var S = App.state, H = App.helpers, tongue = K.tongue;

  /* the name of the recording being heard and whose voice it is in, which the
     page keeps nowhere else */
  var recording = { title: '', sub: '' };

  function stations() { return window.RADIO_STATIONS || []; }

  function stationNow() {
    for (var i = 0; i < stations().length; i++) if (S.playing && S.playing.title === stations()[i].name) return i;
    return -1;
  }

  /* A walk through the verses, a run repeated for memorising, a surah in one
     recording, a station, a verse on its own, or a recording of the book's;
     null when nothing sounds. */
  function now() {
    var clip = S.audio, said = S.playing;
    if (clip && said) {
      var walk = S.recite, run = S.repeat, station = stationNow();
      var surah = walk ? walk.s : run ? run.surah : S.surahAudio || (said.verse ? said.verse.s : 0);
      return {
        kind: walk ? 'walk' : run ? 'run' : S.surahAudio ? 'surah' : station !== -1 ? 'station' : 'verse',
        clip: clip, playing: !clip.paused && !clip.silent,
        surah: surah, ayah: walk ? walk.a : run ? run.at : said.verse ? said.verse.a : 0,
        head: surah && !said.verse ? 'سورة ' + K.surahMeta(surah).ar : said.title,
        title: said.title, sub: said.sub || '', station: station,
        step: !!walk || !!S.surahAudio || station !== -1
      };
    }
    if (S.voiceClip && recording.title) {
      return {
        kind: 'recording', clip: S.voiceClip, playing: !S.voiceClip.paused, surah: 0, ayah: 0,
        head: recording.title, title: recording.title, sub: recording.sub, station: -1, step: false
      };
    }
    return null;
  }

  /* A surah in one recording has a place to show and to move. A walk is one
     verse of a few seconds after another, and a station has no end. */
  function placeIn(n) {
    var whole = n.clip.duration;
    if (n.kind === 'walk' || n.kind === 'run' || n.kind === 'station' || !whole || !isFinite(whole)) return { at: 0, of: 0 };
    return { at: Math.round((n.clip.currentTime || 0) * 1000), of: Math.round(whole * 1000) };
  }

  var sent = '', sentAt = 0, sentOn = 0;

  /* Told whenever a sound begins, pauses, goes on, moves or learns its length.
     The phone runs the clock on by itself, so it hears only what it could not
     know: another verse, a pause, or a place the reader moved to. */
  function told(title, sub) {
    if (title) recording = { title: title, sub: sub || '' };
    var n = now();
    /* the pause a clip reports as it ends is none of the reader's: the next
       verse follows at once, or the stop, which is told on its own */
    if (!n || n.clip.ended) return;
    var place = placeIn(n);
    var facts = {
      head: tongue(n.head), title: tongue(n.title), sub: tongue(n.sub),
      on: n.playing, step: n.step, of: place.of
    };
    var line = JSON.stringify(facts);
    var due = n.playing ? sentAt + Date.now() - sentOn : sentAt;
    if (line !== sent || (place.of && Math.abs(due - place.at) > 1500)) {
      sent = line;
      sentAt = place.at;
      sentOn = Date.now();
      facts.at = place.at;
      toApp(facts);
      toSession(n, facts);
    }
    if (window.Float) window.Float.tell();
  }

  function toApp(facts) {
    var app = K.bridge();
    if (!app || !app.showPlayer) return;
    try { app.showPlayer(JSON.stringify(facts)); } catch (e) { /* the sound goes on without it */ }
  }

  function session() {
    var ms = window.navigator && window.navigator.mediaSession;
    return ms && ms.setActionHandler ? ms : null;
  }

  function answer(ms, what, does) {
    try { ms.setActionHandler(what, does); } catch (e) { /* not one this browser knows */ }
  }

  function toSession(n, facts) {
    var ms = session();
    if (!ms) return;
    try {
      /* a recording has been named already, where it began (app.js) */
      if (n.kind !== 'recording' && window.MediaMetadata) {
        /* the icon that fills its square: the phone rounds the corners itself,
           and the other's own were seen through beside them */
        ms.metadata = new window.MediaMetadata({
          title: facts.title, artist: facts.sub, album: tongue('سُنّتي'),
          artwork: [{ src: 'icons/maskable-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png' }]
        });
      }
      ms.playbackState = facts.on ? 'playing' : 'paused';
      if (ms.setPositionState) {
        if (facts.of) ms.setPositionState({ duration: facts.of / 1000, position: Math.min(facts.at, facts.of) / 1000, playbackRate: 1 });
        else ms.setPositionState();
      }
    } catch (e) { /* an older phone */ }
    ['play', 'pause', 'stop'].forEach(function (what) { answer(ms, what, function () { key(what); }); });
    answer(ms, 'nexttrack', facts.step ? function () { key('next'); } : null);
    answer(ms, 'previoustrack', facts.step ? function () { key('prev'); } : null);
    answer(ms, 'seekto', facts.of ? function (e) { seek((e && e.seekTime || 0) * 1000); } : null);
  }

  /* The sound ended or was stopped. The page lets go of the clip just after
     saying so, so the small window is told once it has. */
  function over() {
    sent = '';
    var ms = session();
    if (ms) {
      try { ms.metadata = null; ms.playbackState = 'none'; if (ms.setPositionState) ms.setPositionState(); } catch (e) { /* an older phone */ }
      ['nexttrack', 'previoustrack', 'seekto'].forEach(function (what) { answer(ms, what, null); });
    }
    window.setTimeout(function () { if (window.Float) window.Float.tell(); }, 0);
  }

  function seek(at) {
    var n = now();
    if (!n || !placeIn(n).of) return;
    try { n.clip.currentTime = Math.max(0, at / 1000); } catch (e) { return; }
    told();
  }

  /* The next verse of a walk, the next surah of a listening, the next station.
     Back, as on any player, goes to the start of the surah first, and to the
     one before it only from there. */
  function step(by) {
    var n = now();
    if (!n || !n.step) return;
    if (n.kind === 'walk') { H.stepRecite(by); return; }
    if (n.kind === 'station') {
      H.playStation(stations()[(n.station + by + stations().length) % stations().length]);
      return;
    }
    if (by < 0 && n.clip.currentTime > 5) { seek(0); return; }
    if (n.surah + by >= 1 && n.surah + by <= 114) H.playWholeSurah(n.surah + by);
  }

  /* A button outside the app: the lock screen's, a headset's, a car's, or one
     on the small window. */
  function key(what) {
    if (what === 'add') { H.countTasbih(); return; }
    if (what === 'next' || what === 'prev') { step(what === 'next' ? 1 : -1); return; }
    if (what === 'stop') { H.stopRecite(); return; }
    var n = now();
    if (!n) return;
    if (what === 'toggle' || (what === 'play') === !n.playing) H.togglePlay();
  }

  H.mediaKey = key;
  H.mediaSeek = seek;

  window.Player = { now: now, told: told, over: over };
})(window);
