/* ==========================================================================
   WEB AUDIO MICRO-SFX + REAL THIRD-PARTY STREAMING MUSIC ENGINE
   - Tactile synthesized UI SFX (zero external files)
   - Race-safe HTML5 Streaming Audio Engine with drag-to-seek progress,
     live FFT beat analyser, and seamless non-CORS fallback
   ========================================================================== */

window.ZBlog = window.ZBlog || {};

(function () {
  var ctx = null;
  var sfxEnabled = true;
  var cachedPinkNoise = null;

  // Streaming music player state
  var audioEl = null;
  var fallbackEl = null;
  var usingFallback = false;
  var mediaSource = null;
  var analyser = null;
  var isPlaying = false;
  var currentUrl = "";
  var volume = 0.55;
  var playToken = 0; // Guards against stale events & AbortError races
  var stateListener = null;
  var endedListener = null;
  var timeListener = null;

  function ensureContext() {
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      ctx = new AudioCtx();
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function createPinkNoiseBuffer(ac) {
    if (cachedPinkNoise && cachedPinkNoise.sampleRate === ac.sampleRate) {
      return cachedPinkNoise;
    }
    var length = ac.sampleRate * 3;
    var buffer = ac.createBuffer(1, length, ac.sampleRate);
    var out = buffer.getChannelData(0);
    var b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (var i = 0; i < length; i++) {
      var white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
      b6 = white * 0.115926;
    }
    cachedPinkNoise = buffer;
    return buffer;
  }

  function playTone(opts) {
    if (!sfxEnabled) return;
    var ac = ensureContext();
    if (!ac) return;
    try {
      var now = ac.currentTime + (opts.delay || 0);
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = opts.type || "sine";
      osc.frequency.setValueAtTime(opts.freq || 440, now);
      if (opts.freqEnd) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), now + (opts.dur || 0.12));
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(opts.vol || 0.055, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (opts.dur || 0.12));

      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + (opts.dur || 0.12) + 0.02);
    } catch (e) {}
  }

  function playClick() {
    playTone({ type: "triangle", freq: 560, freqEnd: 320, dur: 0.065, vol: 0.045 });
  }

  function playTick() {
    playTone({ type: "sine", freq: 920, freqEnd: 680, dur: 0.032, vol: 0.022 });
  }

  function playThemeChime(toNight) {
    if (toNight) {
      playTone({ type: "sine", freq: 784, dur: 0.24, vol: 0.045, delay: 0 });
      playTone({ type: "sine", freq: 659.25, dur: 0.28, vol: 0.04, delay: 0.07 });
      playTone({ type: "sine", freq: 493.88, dur: 0.36, vol: 0.045, delay: 0.14 });
    } else {
      playTone({ type: "triangle", freq: 523.25, dur: 0.2, vol: 0.045, delay: 0 });
      playTone({ type: "triangle", freq: 659.25, dur: 0.24, vol: 0.045, delay: 0.06 });
      playTone({ type: "sine", freq: 880, dur: 0.32, vol: 0.045, delay: 0.12 });
    }
  }

  function playClap(combo) {
    var scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
    var f = scale[(combo || 0) % scale.length];
    playTone({ type: "triangle", freq: f, freqEnd: f * 1.03, dur: 0.18, vol: 0.055 });
  }

  function playPulse() {
    playTone({ type: "sine", freq: 320, freqEnd: 740, dur: 0.22, vol: 0.045 });
    playTone({ type: "sine", freq: 640, freqEnd: 960, dur: 0.18, vol: 0.028, delay: 0.06 });
  }

  function playPaperPlane() {
    playTone({ type: "sine", freq: 380, freqEnd: 1120, dur: 0.28, vol: 0.042 });
    playTone({ type: "triangle", freq: 880, dur: 0.16, vol: 0.03, delay: 0.14 });
  }

  // Cute mini-rocket launch (anime style)
  function playLaunch() {
    if (!sfxEnabled) return;
    playTone({ type: "sine", freq: 700, freqEnd: 180, dur: 0.09, vol: 0.09 });
    playTone({ type: "sine", freq: 900, freqEnd: 2100, dur: 0.47, vol: 0.07, delay: 0.08 });
    playTone({ type: "sine", freq: 1800, freqEnd: 4200, dur: 0.47, vol: 0.016, delay: 0.08 });
    var ac = ensureContext();
    if (ac) {
      try {
        var now = ac.currentTime + 0.08;
        var src = ac.createBufferSource();
        src.buffer = createPinkNoiseBuffer(ac);
        var filter = ac.createBiquadFilter();
        filter.type = "bandpass";
        filter.Q.value = 0.9;
        filter.frequency.setValueAtTime(600, now);
        filter.frequency.exponentialRampToValueAtTime(2400, now + 0.45);
        var g = ac.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.05, now + 0.22);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
        src.connect(filter);
        filter.connect(g);
        g.connect(ac.destination);
        src.start(now);
        src.stop(now + 0.6);
      } catch (e) {}
    }
    playTone({ type: "sine", freq: 2093, dur: 0.25, vol: 0.035, delay: 0.52 });
    playTone({ type: "sine", freq: 2637, dur: 0.25, vol: 0.03, delay: 0.62 });
    playTone({ type: "sine", freq: 3136, dur: 0.25, vol: 0.025, delay: 0.72 });
  }

  // Cute airy parachute canopy pop + celesta wind-chime cascade + soft cushion landing
  function playParachute() {
    if (!sfxEnabled) return;
    var ac = ensureContext();
    if (!ac) return;
    try {
      var now = ac.currentTime;
      // 1. Soft canopy bloom "pop!"
      playTone({ type: "sine", freq: 300, freqEnd: 620, dur: 0.085, vol: 0.05, delay: 0 });
      // 2. Silky airy breeze drifting down
      var src = ac.createBufferSource();
      src.buffer = createPinkNoiseBuffer(ac);
      var filter = ac.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 1.6;
      filter.frequency.setValueAtTime(1450, now + 0.03);
      filter.frequency.exponentialRampToValueAtTime(520, now + 0.44);
      var g = ac.createGain();
      g.gain.setValueAtTime(0.0001, now + 0.03);
      g.gain.linearRampToValueAtTime(0.036, now + 0.11);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
      src.connect(filter);
      filter.connect(g);
      g.connect(ac.destination);
      src.start(now + 0.03);
      src.stop(now + 0.5);
      // 3. Twinkling descending celesta pentatonic cascade (E6 -> C6 -> A5 -> G5)
      playTone({ type: "sine", freq: 1318.5, dur: 0.19, vol: 0.032, delay: 0.06 });
      playTone({ type: "sine", freq: 1046.5, dur: 0.21, vol: 0.030, delay: 0.13 });
      playTone({ type: "sine", freq: 880.0,  dur: 0.23, vol: 0.028, delay: 0.20 });
      playTone({ type: "sine", freq: 783.99, dur: 0.28, vol: 0.026, delay: 0.27 });
      // 4. Cozy soft-cushion touchdown chime (C5 + G5 harmonic bell)
      playTone({ type: "triangle", freq: 523.25, dur: 0.30, vol: 0.032, delay: 0.36 });
      playTone({ type: "sine",     freq: 783.99, dur: 0.34, vol: 0.022, delay: 0.38 });
    } catch (e) {}
  }

  function playSparkle() {
    var notes = [659.25, 783.99, 1046.5, 1318.5];
    notes.forEach(function (n, idx) {
      playTone({ type: "sine", freq: n, dur: 0.22, vol: 0.038, delay: idx * 0.055 });
    });
  }

  // Soft cosmic starburst scatter + dreamy distant harp return for optical starlight clock
  function playStarScatter() {
    if (!sfxEnabled) return;
    playTone({ type: "sine", freq: 340, freqEnd: 110, dur: 0.26, vol: 0.046, delay: 0 });
    playTone({ type: "sine", freq: 1318.5, freqEnd: 1975.5, dur: 0.22, vol: 0.018, delay: 0.02 });
    playTone({ type: "sine", freq: 1568.0, freqEnd: 1046.5, dur: 0.24, vol: 0.016, delay: 0.09 });
    playTone({ type: "sine", freq: 2093.0, freqEnd: 1318.5, dur: 0.28, vol: 0.014, delay: 0.16 });
    playTone({ type: "sine", freq: 523.25, dur: 0.34, vol: 0.015, delay: 1.05 });
    playTone({ type: "sine", freq: 659.25, dur: 0.36, vol: 0.015, delay: 1.20 });
    playTone({ type: "sine", freq: 783.99, dur: 0.40, vol: 0.015, delay: 1.35 });
    playTone({ type: "sine", freq: 1046.5, dur: 0.48, vol: 0.013, delay: 1.50 });
  }

  /* ---------- Real Third-Party HTTPS Music Stream Player ---------- */
  function getActiveEl() {
    return usingFallback ? fallbackEl : audioEl;
  }

  function notifyState(status) {
    if (typeof stateListener === "function") stateListener(status);
  }

  function emitTime(el) {
    if (typeof timeListener !== "function" || !el) return;
    var cur = Number(el.currentTime) || 0;
    var dur = Number(el.duration);
    var seekable = isFinite(dur) && dur > 0 && dur < 86400;
    timeListener(cur, seekable ? dur : 0, seekable);
  }

  function bindTimeEvents(el, isFb) {
    function onTick() {
      if (isFb !== usingFallback) return;
      emitTime(el);
    }
    el.addEventListener("timeupdate", onTick);
    el.addEventListener("loadedmetadata", onTick);
    el.addEventListener("durationchange", onTick);
    el.addEventListener("seeked", onTick);
  }

  function ensurePrimaryAudio() {
    if (audioEl) return audioEl;
    audioEl = new Audio();
    audioEl.crossOrigin = "anonymous";
    audioEl.preload = "metadata";
    audioEl.volume = volume;

    bindTimeEvents(audioEl, false);

    audioEl.addEventListener("playing", function () {
      if (usingFallback || audioEl._token !== playToken) return;
      isPlaying = true;
      notifyState("playing");
      emitTime(audioEl);
    });
    audioEl.addEventListener("waiting", function () {
      if (usingFallback || audioEl._token !== playToken) return;
      if (isPlaying) notifyState("loading");
    });
    audioEl.addEventListener("pause", function () {
      if (usingFallback || audioEl._token !== playToken) return;
      if (audioEl.ended) return;
      isPlaying = false;
      notifyState("paused");
    });
    audioEl.addEventListener("ended", function () {
      if (usingFallback || audioEl._token !== playToken) return;
      isPlaying = false;
      notifyState("ended");
      if (typeof endedListener === "function") endedListener();
    });
    audioEl.addEventListener("error", function () {
      if (usingFallback || !currentUrl || audioEl._token !== playToken) return;
      // Seamless retry without CORS header so audio still plays audibly
      startFallbackStream(currentUrl, playToken);
    });

    // Attach Web Audio Analyser for real beat-reactive wave bars
    var ac = ensureContext();
    if (ac && !mediaSource) {
      try {
        mediaSource = ac.createMediaElementSource(audioEl);
        analyser = ac.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.82;
        mediaSource.connect(analyser);
        analyser.connect(ac.destination);
      } catch (e) {
        analyser = null;
      }
    }
    return audioEl;
  }

  function ensureFallbackAudio() {
    if (fallbackEl) return fallbackEl;
    fallbackEl = new Audio();
    fallbackEl.preload = "metadata";
    fallbackEl.volume = volume;

    bindTimeEvents(fallbackEl, true);

    fallbackEl.addEventListener("playing", function () {
      if (!usingFallback || fallbackEl._token !== playToken) return;
      isPlaying = true;
      notifyState("playing");
      emitTime(fallbackEl);
    });
    fallbackEl.addEventListener("waiting", function () {
      if (!usingFallback || fallbackEl._token !== playToken) return;
      if (isPlaying) notifyState("loading");
    });
    fallbackEl.addEventListener("pause", function () {
      if (!usingFallback || fallbackEl._token !== playToken) return;
      if (fallbackEl.ended) return;
      isPlaying = false;
      notifyState("paused");
    });
    fallbackEl.addEventListener("ended", function () {
      if (!usingFallback || fallbackEl._token !== playToken) return;
      isPlaying = false;
      notifyState("ended");
      if (typeof endedListener === "function") endedListener();
    });
    fallbackEl.addEventListener("error", function () {
      if (!usingFallback || fallbackEl._token !== playToken) return;
      isPlaying = false;
      notifyState("error");
    });
    return fallbackEl;
  }

  function startFallbackStream(url, token) {
    if (token !== playToken || !url) return;
    usingFallback = true;
    if (audioEl) {
      try { audioEl.pause(); } catch (e) {}
    }
    var fb = ensureFallbackAudio();
    fb._token = token;
    fb.volume = volume;
    fb.src = url;
    fb.load();
    var p = fb.play();
    if (p && typeof p.catch === "function") {
      p.catch(function (err) {
        if (token !== playToken) return;
        if (err && err.name === "AbortError") return;
        isPlaying = false;
        notifyState("error");
      });
    }
  }

  function playStream(url) {
    if (!url) return;
    var token = ++playToken;
    currentUrl = url;
    usingFallback = false;
    isPlaying = false;

    if (fallbackEl) {
      fallbackEl._token = -1;
      try { fallbackEl.pause(); fallbackEl.removeAttribute("src"); fallbackEl.load(); } catch (e) {}
    }

    ensureContext();
    var el = ensurePrimaryAudio();
    el._token = token;
    el.volume = volume;
    notifyState("loading");
    if (typeof timeListener === "function") timeListener(0, 0, false);

    el.src = url;
    el.load();
    var p = el.play();
    if (p && typeof p.catch === "function") {
      p.catch(function (err) {
        if (token !== playToken) return;
        if (err && err.name === "AbortError") return;
        if (!usingFallback) startFallbackStream(url, token);
      });
    }
  }

  function pauseStream() {
    isPlaying = false;
    if (audioEl) { try { audioEl.pause(); } catch (e) {} }
    if (fallbackEl) { try { fallbackEl.pause(); } catch (e) {} }
    notifyState("paused");
  }

  function resumeOrPlay(defaultUrl) {
    var active = getActiveEl();
    if (active && currentUrl && (!defaultUrl || defaultUrl === currentUrl)) {
      ensureContext();
      var token = playToken;
      notifyState("loading");
      var p = active.play();
      if (p && typeof p.catch === "function") {
        p.catch(function (err) {
          if (token !== playToken) return;
          if (err && err.name === "AbortError") return;
          playStream(defaultUrl || currentUrl);
        });
      }
    } else if (defaultUrl) {
      playStream(defaultUrl);
    }
  }

  function seekTo(seconds) {
    var active = getActiveEl();
    if (!active) return false;
    var dur = Number(active.duration);
    if (!isFinite(dur) || dur <= 0 || dur >= 86400) return false;
    var target = Math.max(0, Math.min(dur - 0.1, Number(seconds) || 0));
    try {
      active.currentTime = target;
      emitTime(active);
      return true;
    } catch (e) {
      return false;
    }
  }

  function getTimeInfo() {
    var active = getActiveEl();
    if (!active) return { currentTime: 0, duration: 0, seekable: false };
    var cur = Number(active.currentTime) || 0;
    var dur = Number(active.duration);
    var seekable = isFinite(dur) && dur > 0 && dur < 86400;
    return { currentTime: cur, duration: seekable ? dur : 0, seekable: seekable };
  }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, v));
    if (audioEl) audioEl.volume = volume;
    if (fallbackEl) fallbackEl.volume = volume;
  }

  function getFrequencyData(targetArray) {
    if (analyser && isPlaying && !usingFallback) {
      analyser.getByteFrequencyData(targetArray);
      return true;
    }
    return false;
  }

  window.ZBlog.audio = {
    isSfxEnabled: function () { return sfxEnabled; },
    setSfxEnabled: function (val) { sfxEnabled = !!val; },
    isPlaying: function () { return isPlaying; },
    isUsingFallback: function () { return usingFallback; },
    playClick: playClick,
    playTick: playTick,
    playThemeChime: playThemeChime,
    playClap: playClap,
    playPulse: playPulse,
    playPaperPlane: playPaperPlane,
    playLaunch: playLaunch,
    playParachute: playParachute,
    playSparkle: playSparkle,
    playStarScatter: playStarScatter,
    playStream: playStream,
    pauseStream: pauseStream,
    resumeOrPlay: resumeOrPlay,
    seekTo: seekTo,
    getTimeInfo: getTimeInfo,
    setVolume: setVolume,
    getFrequencyData: getFrequencyData,
    onStateChange: function (fn) { stateListener = fn; },
    onEnded: function (fn) { endedListener = fn; },
    onTimeUpdate: function (fn) { timeListener = fn; }
  };
})();
