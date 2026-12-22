// Звук: короткие эффекты и тихая лира фоном. Всё лежит в snd/, наружу ничего не ходит.
// Если звук на устройстве недоступен, игра работает молча.
window.SND = (function () {
  "use strict";
  var KEY = "sud.snd", DIR = "snd/", VER = "?v=1", LOOP = 2228211 / 44100, PAD = 0.05, MUSIC = 0.26;
  var FX = ["tap", "drop", "ok", "bad", "laurel", "stamp", "paper", "duck1", "duck2", "drake1", "drake2", "hare1", "hare2", "hareF1", "hareF2", "kid1", "kid2", "birds", "fan", "meh"];
  var VOL = { tap: 0.55, paper: 0.9, birds: 0.6, ok: 0.85, bad: 0.8, laurel: 0.8 };
  var AC = window.AudioContext || window.webkitAudioContext, OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  var on = { s: true, m: true }, last = null, buf = {}, ctx = null, sfx, mus, loop = null, wait = [], asked = false, asleep = false;
  try { var o = JSON.parse(localStorage.getItem(KEY)); if (o) { on.s = o.s !== false; on.m = o.m !== false; last = o.last || null; } } catch (e) { /* приватный режим */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ s: on.s, m: on.m, last: last })); } catch (e) { /* не страшно */ } }

  function load(name, then) {
    if (!OC || !window.fetch) return;
    fetch(DIR + name + ".mp3" + VER).then(function (r) { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(function (a) {
      // старый Safari умеет только вариант с обратными вызовами
      return new Promise(function (ok, no) { var p = new OC(1, 1, 44100).decodeAudioData(a, ok, no); if (p && p.catch) p.catch(no); });
    }).then(function (b) { buf[name] = b; if (then) then(); }).catch(function () { /* без этого звука */ });
  }
  function needMusic() { if (asked || !on.m) return; asked = true; load("lyre", music); }

  // Телефон разрешает звук только после нажатия
  function wake() {
    if (!AC) return;
    try {
      if (!ctx) {
        try { if (navigator.audioSession) navigator.audioSession.type = "ambient"; } catch (e) { /* только iPhone */ } // не глушит её музыку и слушается беззвучного режима
        ctx = new AC(); sfx = ctx.createGain(); mus = ctx.createGain(); mus.gain.value = 0;
        var c = ctx.createDynamicsCompressor(); c.threshold.value = -9; c.ratio.value = 6; c.attack.value = 0.003; c.release.value = 0.2;
        sfx.connect(c); mus.connect(c); c.connect(ctx.destination);
      }
      if (ctx.state !== "running" && !document.hidden) ctx.resume();
      music();
    } catch (e) { ctx = null; }
  }
  function glide(v, t) { var g = mus.gain, n = ctx.currentTime; g.cancelScheduledValues(n); g.setValueAtTime(g.value, n); g.linearRampToValueAtTime(v, n + t); }
  function music() {
    if (!ctx) return; needMusic();
    if (on.m && !loop && buf.lyre) {
      loop = ctx.createBufferSource(); loop.buffer = buf.lyre; loop.loop = true; loop.loopStart = PAD; loop.loopEnd = PAD + LOOP; loop.connect(mus); loop.start(0, PAD); glide(MUSIC, 2.5);
    } else if (!on.m && loop) { var l = loop; loop = null; glide(0, 0.3); l.stop(ctx.currentTime + 0.35); }
  }
  // лира замолкает на время фанфар
  function dip(sec) { if (!ctx || !loop) return; glide(0.02, 0.15); var g = mus.gain, n = ctx.currentTime + 0.15; g.setValueAtTime(0.02, n + sec); g.linearRampToValueAtTime(MUSIC, n + sec + 2); }

  // delay в секундах, rate меняет высоту
  function play(name, delay, rate, vol) {
    if (!on.s || !ctx || !buf[name] || document.hidden) return;
    try {
      var s = ctx.createBufferSource(), g = ctx.createGain(), at = ctx.currentTime + (delay || 0);
      s.buffer = buf[name]; s.playbackRate.value = rate || 1; g.gain.value = (VOL[name] || 1) * (vol || 1); s.connect(g); g.connect(sfx); s.start(at);
      if (delay) { var w = { s: s, at: at }; wait.push(w); s.onended = function () { var i = wait.indexOf(w); if (i >= 0) wait.splice(i, 1); }; }
      if (name === "fan") dip(3);
    } catch (e) { /* не страшно */ }
  }
  // экран сменился: то, что ещё не прозвучало, уже не нужно
  function hush() { if (!ctx) return; var n = ctx.currentTime; wait = wait.filter(function (w) { if (w.at > n) { try { w.s.onended = null; w.s.stop(); } catch (e) { /* ok */ } return false; } return true; }); }
  // голос героя: каждый раз чуть другой
  function voice(who, delay, vol) {
    var r = 0.94 + Math.random() * 0.12, d = delay || 0, long = Math.random() < 0.5;
    if (long) { play(who + "1", d, r, vol); play(who + "2", d + 0.24, r * 0.97, vol); }
    else { play(who + "2", d, r, vol); play(who + "1", d + 0.34, r * 0.95, vol); }
  }
  function sleep(v) { asleep = v; if (!ctx) return; try { if (v) ctx.suspend(); else ctx.resume(); } catch (e) { /* ok */ } }

  if (AC) {
    ["click", "touchend", "keydown"].forEach(function (t) { document.addEventListener(t, function () { if ((on.s || on.m) && (!ctx || ctx.state !== "running")) wake(); }, true); });
    document.addEventListener("visibilitychange", function () { sleep(document.hidden); });
    window.addEventListener("pagehide", function () { sleep(true); });
    FX.forEach(function (n) { load(n); });
    window.addEventListener("load", needMusic);
  }
  return {
    ok: !!AC, play: play, voice: voice, hush: hush, sleep: sleep,
    on: function (k) { return k ? on[k] : on.s || on.m; },
    set: function (k, v) { on[k] = v; last = null; save(); if (k === "s" && !v) hush(); wake(); },
    // одна кнопка внутри дела: выключить всё и вернуть как было
    all: function () { if (on.s || on.m) { last = { s: on.s, m: on.m }; on.s = on.m = false; hush(); } else { var l = last || { s: true, m: true }; on.s = l.s; on.m = l.m; last = null; } save(); wake(); },
    state: function () { return { ctx: ctx && ctx.state, music: !!loop, gain: mus && mus.gain.value, buf: Object.keys(buf).length, wait: wait.length, asleep: asleep }; }
  };
})();
