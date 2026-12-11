/* 《懿旨·一局七夜》 SFX — pure Web Audio synthesis, no files.
 * Classic script. window.SFX: unlock() open() done() expire() click() page() tick()
 * stat(up) ending(good) bell() break(); SFX.muted (persisted in localStorage 'yz_muted').
 * Every call is a safe no-op before unlock(), when muted, or without Web Audio.
 */
(function () {
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, master = null, revIn = null, noiseBuf = null, ksCache = {};
  var muted = false;
  try { muted = localStorage.getItem('yz_muted') === '1'; } catch (e) {}

  function rnd(a, b) { return a + Math.random() * (b - a); }

  function build() {
    ctx = new AC();
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4;
    comp.attack.value = 0.004; comp.release.value = 0.2;
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(comp); comp.connect(ctx.destination);

    // small hall: generated noise impulse, decaying, darkened over time
    var sr = ctx.sampleRate, len = Math.floor(sr * 1.9), ir = ctx.createBuffer(2, len, sr);
    for (var c = 0; c < 2; c++) {
      var d = ir.getChannelData(c), lp = 0;
      for (var i = 0; i < len; i++) {
        var t = i / len, k = 0.15 + 0.8 * t;      // progressively stronger smoothing = HF damping
        lp += (Math.random() * 2 - 1 - lp) * (1 - k);
        d[i] = lp * Math.pow(1 - t, 2.6) * (i < sr * 0.012 ? i / (sr * 0.012) : 1);
      }
    }
    var conv = ctx.createConvolver(); conv.buffer = ir;
    var revOut = ctx.createGain(); revOut.gain.value = 0.55;
    var revLp = ctx.createBiquadFilter(); revLp.type = 'lowpass'; revLp.frequency.value = 4200;
    revIn = ctx.createGain(); revIn.gain.value = 1;
    revIn.connect(conv); conv.connect(revLp); revLp.connect(revOut); revOut.connect(master);

    noiseBuf = ctx.createBuffer(1, sr * 2, sr);
    var nd = noiseBuf.getChannelData(0);
    for (var j = 0; j < nd.length; j++) nd[j] = Math.random() * 2 - 1;
  }

  /* --- voice plumbing --- */
  // src -> [filter] -> [lp] -> gain(env) -> master (+ send -> reverb). All nodes freed on end.
  function voice(src, t, dur, o) {
    o = o || {};
    var nodes = [src], head = src;
    if (o.filter) {
      var f = ctx.createBiquadFilter();
      f.type = o.filter; f.frequency.setValueAtTime(o.freq || 1000, t);
      if (o.freqEnd) f.frequency.exponentialRampToValueAtTime(o.freqEnd, t + (o.sweep || dur));
      f.Q.value = o.Q != null ? o.Q : 1;
      head.connect(f); head = f; nodes.push(f);
    }
    if (o.lp) {
      var l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = o.lp; l.Q.value = 0.5;
      head.connect(l); head = l; nodes.push(l);
    }
    var g = ctx.createGain(), peak = o.gain != null ? o.gain : 0.3, a = o.attack || 0.004;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    if (o.hold) g.gain.setValueAtTime(peak, t + a + o.hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    head.connect(g); nodes.push(g);
    if (o.pan && ctx.createStereoPanner) {
      var p = ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); p.connect(master); nodes.push(p);
    } else g.connect(master);
    if (o.rev) {
      var s = ctx.createGain(); s.gain.value = o.rev; g.connect(s); s.connect(revIn); nodes.push(s);
    }
    src.onended = function () { for (var i = 0; i < nodes.length; i++) { try { nodes[i].disconnect(); } catch (e) {} } };
    src.start(t, o.offset || 0);
    src.stop(t + dur + 0.05);
  }

  function tone(freq, t, dur, o) {
    o = o || {};
    var osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide || dur));
    if (o.detune) osc.detune.value = o.detune;
    voice(osc, t, dur, o);
  }

  function noise(t, dur, o) {
    o = o || {};
    var src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    if (o.rate) src.playbackRate.value = o.rate;
    o.offset = rnd(0, 1.5);
    voice(src, t, dur, o);
  }

  // inharmonic bell: partial ratios, each partial decays faster than the fundamental
  function bellTone(f0, t, dur, o) {
    o = o || {};
    var ratios = o.ratios || [1, 2.76, 5.4, 8.93], amps = o.amps || [1, 0.45, 0.22, 0.08];
    for (var i = 0; i < ratios.length; i++) {
      tone(f0 * ratios[i], t, dur / (1 + i * (o.damp || 0.7)), {
        gain: (o.gain || 0.2) * amps[i], attack: o.attack || 0.003, rev: o.rev, lp: o.lp,
        detune: o.detune ? o.detune * (i % 2 ? 1 : -1) : 0, f2: o.droop ? f0 * ratios[i] * o.droop : 0, pan: o.pan
      });
    }
  }

  // Karplus-Strong pluck (古琴-ish), buffers cached by pitch/brightness
  function ksBuffer(freq, dur, bright) {
    var key = freq.toFixed(1) + '|' + dur + '|' + bright;
    if (ksCache[key]) return ksCache[key];
    var sr = ctx.sampleRate, N = Math.max(2, Math.round(sr / freq)), len = Math.floor(sr * dur);
    var buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0), ring = new Float32Array(N), prev = 0;
    for (var i = 0; i < N; i++) { var w = Math.random() * 2 - 1; prev = prev + (w - prev) * bright; ring[i] = prev; }
    var decay = 0.996; // the amplitude envelope shapes the audible length
    for (var n = 0, p = 0; n < len; n++) {
      var q = p + 1 === N ? 0 : p + 1;
      d[n] = ring[p];
      ring[p] = decay * 0.5 * (ring[p] + ring[q]);
      p = q;
    }
    ksCache[key] = buf;
    return buf;
  }

  function pluck(freq, t, o) {
    o = o || {};
    var dur = o.dur || 1.2, src = ctx.createBufferSource();
    src.buffer = ksBuffer(freq, Math.min(3, dur + 0.1), o.bright || 0.5);
    if (o.vib) { // 吟: slow pitch waver near the end of the note
      src.playbackRate.setValueAtTime(1, t + dur * 0.35);
      src.playbackRate.linearRampToValueAtTime(1.012, t + dur * 0.5);
      src.playbackRate.linearRampToValueAtTime(0.992, t + dur * 0.68);
      src.playbackRate.linearRampToValueAtTime(1.004, t + dur * 0.85);
    }
    if (o.slide) { // 上/下滑音 into the note
      src.playbackRate.setValueAtTime(o.slide, t);
      src.playbackRate.exponentialRampToValueAtTime(1, t + 0.09);
    }
    voice(src, t, dur, { gain: o.gain || 0.5, attack: 0.002, lp: o.lp || 3200, rev: o.rev != null ? o.rev : 0.35, pan: o.pan });
  }

  function drum(t, o) {
    o = o || {};
    tone(o.f || 95, t, o.dur || 0.45, { f2: o.f2 || 52, glide: 0.18, gain: o.gain || 0.85, attack: 0.002, rev: o.rev != null ? o.rev : 0.25 });
    noise(t, 0.08, { filter: 'lowpass', freq: 380, gain: (o.gain || 0.85) * 0.45, attack: 0.001 });
  }

  /* --- public API --- */
  function ready() {
    if (!ctx || muted) return false;
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    return true;
  }
  function safe(fn) {
    return function () {
      if (!ready()) return;
      try { fn.apply(null, arguments); } catch (e) { if (SFX.debug) console.error('SFX', e); } // audio must never break the game
    };
  }
  function now() { return ctx.currentTime + 0.012; }

  var SFX = {
    unlock: function () {
      if (!AC) return;
      try {
        if (!ctx) build();
        if (ctx.state === 'suspended') ctx.resume();
        // iOS: play one silent frame inside the gesture
        var b = ctx.createBufferSource(); b.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        b.connect(ctx.destination); b.onended = function () { b.disconnect(); }; b.start(0);
      } catch (e) { ctx = null; }
    },

    // 拆懿旨: 纸帛撕裂窸窣 → 木磬一叩 → 低钟余音
    open: safe(function () {
      var t = now();
      noise(t, 0.3, { filter: 'bandpass', freq: 1600, freqEnd: 4600, Q: 0.9, gain: 0.2, attack: 0.012 });
      for (var i = 0; i < 11; i++) {
        noise(t + i * 0.024 + rnd(0, 0.012), rnd(0.025, 0.06), {
          filter: 'bandpass', freq: rnd(2200, 5200), freqEnd: rnd(3000, 7000), Q: rnd(1.5, 3), gain: rnd(0.08, 0.22), attack: 0.002, pan: rnd(-0.3, 0.3)
        });
      }
      var k = t + 0.34;
      tone(780, k, 0.14, { type: 'triangle', f2: 720, gain: 0.42, attack: 0.001, rev: 0.25 });
      tone(1930, k, 0.06, { gain: 0.12, attack: 0.001 });
      noise(k, 0.025, { filter: 'bandpass', freq: 2400, Q: 2, gain: 0.25, attack: 0.001 });
      bellTone(196, k + 0.03, 1.1, { gain: 0.11, rev: 0.6, attack: 0.02, ratios: [1, 2, 2.76, 5.4], amps: [1, 0.35, 0.3, 0.08], lp: 2000 });
    }),

    // 懿旨办成: 朱印一落 → 编钟清和
    done: safe(function () {
      var t = now();
      tone(120, t, 0.32, { f2: 45, glide: 0.16, gain: 0.95, attack: 0.002 });
      noise(t, 0.045, { filter: 'lowpass', freq: 1400, gain: 0.45, attack: 0.001 });
      noise(t, 0.12, { filter: 'bandpass', freq: 260, Q: 1.2, gain: 0.4, attack: 0.002 });
      var c = t + 0.2, notes = [392, 523.25, 659.25, 880]; // 徵 宫 角 羽
      for (var i = 0; i < notes.length; i++) {
        bellTone(notes[i], c + i * 0.035, 1.55, { gain: 0.11, rev: 0.5, damp: 0.9, pan: (i - 1.5) * 0.2 });
      }
    }),

    // 懿旨过期: 裂钟 + 下行小二度，闷，纸团揉皱
    expire: safe(function () {
      var t = now();
      for (var i = 0; i < 14; i++) {
        noise(t + rnd(0, 0.38), rnd(0.012, 0.04), { filter: 'bandpass', freq: rnd(900, 3200), Q: rnd(2, 5), gain: rnd(0.06, 0.18), attack: 0.001, pan: rnd(-0.4, 0.4) });
      }
      var b = t + 0.08, cr = { ratios: [1, 2.1, 2.93, 4.3], amps: [1, 0.5, 0.35, 0.15], lp: 900, rev: 0.4, damp: 0.5, droop: 0.985 };
      bellTone(110, b, 1.1, Object.assign({ gain: 0.2 }, cr));
      bellTone(113.6, b, 1.0, Object.assign({ gain: 0.15, detune: 9 }, cr));
      tone(233.1, t + 0.32, 0.36, { type: 'triangle', gain: 0.16, lp: 700, attack: 0.01, rev: 0.3 });
      tone(220, t + 0.62, 0.55, { type: 'triangle', gain: 0.16, lp: 650, attack: 0.01, rev: 0.4, f2: 214, glide: 0.5 });
    }),

    click: safe(function () {
      var t = now();
      noise(t, 0.018, { filter: 'bandpass', freq: 3200, Q: 4, gain: 0.22, attack: 0.001 });
      tone(1700, t, 0.035, { type: 'triangle', f2: 1500, gain: 0.08, attack: 0.001 });
    }),

    page: safe(function () {
      var t = now();
      noise(t, 0.2, { filter: 'bandpass', freq: 900, freqEnd: 2600, Q: 0.7, gain: 0.11, attack: 0.05 });
      noise(t + 0.02, 0.14, { filter: 'highpass', freq: 5000, gain: 0.03, attack: 0.04 });
    }),

    // 漏刻滴水
    tick: safe(function () {
      var t = now();
      tone(1100, t, 0.07, { f2: 2300, glide: 0.04, gain: 0.16, attack: 0.002, rev: 0.4 });
      tone(2600, t + 0.004, 0.025, { gain: 0.03, attack: 0.001 });
    }),

    stat: safe(function (up) {
      var t = now();
      if (up) { pluck(392, t, { dur: 0.5, gain: 0.38, bright: 0.6 }); pluck(587.3, t + 0.1, { dur: 0.7, gain: 0.36, bright: 0.6 }); }
      else { pluck(392, t, { dur: 0.5, gain: 0.38, bright: 0.4, lp: 2200 }); pluck(329.6, t + 0.11, { dur: 0.7, gain: 0.36, bright: 0.35, lp: 1800, slide: 1.03 }); }
    }),

    // 更鼓: 鼓两声，小锣一击
    bell: safe(function () {
      var t = now();
      drum(t, { gain: 0.75 });
      drum(t + 0.34, { gain: 0.6, f: 88 });
      bellTone(420, t + 0.62, 1.6, { ratios: [1, 1.47, 2.09, 2.56, 3.12], amps: [1, 0.6, 0.4, 0.25, 0.12], gain: 0.09, droop: 0.97, rev: 0.5, damp: 0.5 });
    }),

    // 破防: 断弦
    break: safe(function () {
      var t = now();
      pluck(1318.5, t, { dur: 0.35, gain: 0.5, bright: 0.95, lp: 7000, rev: 0.9 });
      noise(t, 0.03, { filter: 'highpass', freq: 3000, gain: 0.45, attack: 0.001, rev: 0.8 });
      tone(1900, t + 0.005, 0.12, { type: 'sawtooth', f2: 260, glide: 0.1, gain: 0.07, lp: 3500, attack: 0.001, rev: 0.9 });
    }),

    ending: safe(function (good) {
      var t = now() + 0.05;
      if (good) {
        var seq = [[293.66, 0, 0.9], [329.63, 0.5, 0.9], [392, 1.0, 1.1], [440, 1.65, 1.0], [392, 2.15, 0.9], [329.63, 2.6, 1.0], [293.66, 3.2, 2.4]];
        seq.forEach(function (n, i) {
          pluck(n[0], t + n[1], { dur: n[2], gain: 0.42, bright: 0.45, lp: 2600, rev: 0.45, vib: i === seq.length - 1, slide: i === 3 ? 0.94 : 0 });
        });
        pluck(146.83, t + 3.2, { dur: 2.4, gain: 0.25, bright: 0.3, lp: 1200, rev: 0.5 });
      } else {
        drum(t, { f: 80, f2: 42, gain: 0.85, dur: 0.6 });
        drum(t + 0.7, { f: 74, f2: 40, gain: 0.8, dur: 0.8 });
        var fall = [[220, 1.1, 0.8], [196, 1.55, 0.8], [174.61, 2.0, 0.8], [164.81, 2.45, 1.8]];
        fall.forEach(function (n, i) {
          pluck(n[0], t + n[1], { dur: n[2], gain: 0.45, bright: 0.3, lp: 1400, rev: 0.45, vib: i === fall.length - 1 });
        });
        bellTone(82.4, t + 2.45, 2.2, { gain: 0.14, lp: 700, rev: 0.6, ratios: [1, 2.1, 2.93], amps: [1, 0.4, 0.2] });
      }
    })
  };

  Object.defineProperty(SFX, 'muted', {
    get: function () { return muted; },
    set: function (v) {
      muted = !!v;
      try { localStorage.setItem('yz_muted', muted ? '1' : '0'); } catch (e) {}
      if (ctx && master) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.02);
    },
    enumerable: true
  });

  window.SFX = SFX;
})();
