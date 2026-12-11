/* ==========================================================================
   PURE WEB AUDIO API ENGINE — TACTILE MICRO-SFX & GENERATIVE AMBIENT SYNTH
   Zero external audio files; 100% real-time browser synthesis + FFT visualizer.
   ========================================================================== */

window.ZBlog = window.ZBlog || {};

(function () {
  var ctx = null;
  var sfxEnabled = true;
  var cachedPinkNoise = null;

  // Ambient synth state
  var isAmbientPlaying = false;
  var currentMood = "rain";
  var ambientVolume = 0.42;
  var ambientMaster = null;
  var analyser = null;
  var activeNodes = [];
  var chordTimer = null;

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
      // Cozy descending starry celesta chord
      playTone({ type: "sine", freq: 784, dur: 0.24, vol: 0.045, delay: 0 });
      playTone({ type: "sine", freq: 659.25, dur: 0.28, vol: 0.04, delay: 0.07 });
      playTone({ type: "sine", freq: 493.88, dur: 0.36, vol: 0.045, delay: 0.14 });
    } else {
      // Bright ascending morning sunrise arpeggio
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

  // Cute mini-rocket launch (anime style): ignition pop, quick chirp up,
  // soft whoosh, then star twinkles at the top. ~0.95s total.
  function playLaunch() {
    if (!sfxEnabled) return;
    // Ignition pop
    playTone({ type: "sine", freq: 700, freqEnd: 180, dur: 0.09, vol: 0.09 });
    // Quick chirp up + faint harmonic sheen
    playTone({ type: "sine", freq: 900, freqEnd: 2100, dur: 0.47, vol: 0.07, delay: 0.08 });
    playTone({ type: "sine", freq: 1800, freqEnd: 4200, dur: 0.47, vol: 0.016, delay: 0.08 });
    // Soft whoosh: filtered noise sweeping upward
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
    // Star twinkles
    playTone({ type: "sine", freq: 2093, dur: 0.25, vol: 0.035, delay: 0.52 });
    playTone({ type: "sine", freq: 2637, dur: 0.25, vol: 0.03, delay: 0.62 });
    playTone({ type: "sine", freq: 3136, dur: 0.25, vol: 0.025, delay: 0.72 });
  }

  function playSparkle() {
    var notes = [659.25, 783.99, 1046.5, 1318.5];
    notes.forEach(function (n, idx) {
      playTone({ type: "sine", freq: n, dur: 0.22, vol: 0.038, delay: idx * 0.055 });
    });
  }

  /* ---------- Generative Ambient Study Soundscape ---------- */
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

  function teardownAmbientNodes() {
    if (chordTimer) {
      clearInterval(chordTimer);
      chordTimer = null;
    }
    activeNodes.forEach(function (n) {
      try {
        if (n.stop) n.stop();
        if (n.disconnect) n.disconnect();
      } catch (e) {}
    });
    activeNodes = [];
  }

  function buildMoodGraph(ac, mood) {
    teardownAmbientNodes();
    if (!ambientMaster) return;

    // Gentle filtered noise layer (stronger for rain, ethereal for cosmos)
    var noiseSrc = ac.createBufferSource();
    noiseSrc.buffer = createPinkNoiseBuffer(ac);
    noiseSrc.loop = true;

    var filter = ac.createBiquadFilter();
    filter.type = mood === "rain" ? "bandpass" : "lowpass";
    filter.frequency.value = mood === "rain" ? 900 : mood === "cyber" ? 420 : 560;
    filter.Q.value = mood === "rain" ? 0.65 : 1.0;

    var noiseGain = ac.createGain();
    noiseGain.gain.value = mood === "rain" ? 0.65 : mood === "cyber" ? 0.18 : 0.25;

    noiseSrc.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ambientMaster);
    noiseSrc.start();
    activeNodes.push(noiseSrc, filter, noiseGain);

    // Warm Pad Chords
    var chordSets = {
      rain: [
        [220, 261.63, 329.63, 392.0],
        [174.61, 220, 261.63, 329.63],
        [196.0, 246.94, 293.66, 392.0]
      ],
      cyber: [
        [146.83, 220.0, 293.66, 349.23],
        [130.81, 196.0, 261.63, 329.63],
        [164.81, 246.94, 329.63, 392.0]
      ],
      cosmos: [
        [196.0, 293.66, 369.99, 440.0],
        [164.81, 246.94, 329.63, 493.88],
        [220.0, 329.63, 440.0, 554.37]
      ]
    };

    var chords = chordSets[mood] || chordSets.rain;
    var step = 0;

    function triggerPadChord() {
      if (!isAmbientPlaying || !ambientMaster) return;
      var now = ac.currentTime;
      var notes = chords[step % chords.length];
      step++;

      notes.forEach(function (freq, idx) {
        var osc = ac.createOscillator();
        var g = ac.createGain();
        osc.type = mood === "cyber" && idx === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(mood === "rain" ? 0.055 : 0.065, now + 1.4);
        g.gain.linearRampToValueAtTime(0.04, now + 3.4);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 4.8);

        osc.connect(g);
        g.connect(ambientMaster);
        osc.start(now);
        osc.stop(now + 4.9);
      });
    }

    triggerPadChord();
    chordTimer = setInterval(triggerPadChord, 4200);
  }

  function startAmbient() {
    var ac = ensureContext();
    if (!ac) return false;
    if (!ambientMaster) {
      ambientMaster = ac.createGain();
      analyser = ac.createAnalyser();
      analyser.fftSize = 64;
      ambientMaster.gain.value = ambientVolume;
      ambientMaster.connect(analyser);
      analyser.connect(ac.destination);
    }
    isAmbientPlaying = true;
    ambientMaster.gain.setTargetAtTime(ambientVolume, ac.currentTime, 0.15);
    buildMoodGraph(ac, currentMood);
    return true;
  }

  function stopAmbient() {
    isAmbientPlaying = false;
    if (ctx && ambientMaster) {
      ambientMaster.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12);
    }
    setTimeout(function () {
      if (!isAmbientPlaying) teardownAmbientNodes();
    }, 220);
  }

  function toggleAmbient() {
    if (isAmbientPlaying) {
      stopAmbient();
      return false;
    }
    return startAmbient();
  }

  function setMood(mood) {
    currentMood = mood;
    if (isAmbientPlaying && ctx) {
      buildMoodGraph(ctx, mood);
    }
  }

  function setVolume(v) {
    ambientVolume = Math.max(0, Math.min(1, v));
    if (ctx && ambientMaster && isAmbientPlaying) {
      ambientMaster.gain.setTargetAtTime(ambientVolume, ctx.currentTime, 0.08);
    }
  }

  function getFrequencyData(targetArray) {
    if (analyser && isAmbientPlaying) {
      analyser.getByteFrequencyData(targetArray);
      return true;
    }
    return false;
  }

  window.ZBlog.audio = {
    isSfxEnabled: function () { return sfxEnabled; },
    setSfxEnabled: function (val) { sfxEnabled = !!val; },
    isAmbientPlaying: function () { return isAmbientPlaying; },
    playClick: playClick,
    playTick: playTick,
    playThemeChime: playThemeChime,
    playClap: playClap,
    playPulse: playPulse,
    playPaperPlane: playPaperPlane,
    playLaunch: playLaunch,
    playSparkle: playSparkle,
    toggleAmbient: toggleAmbient,
    setMood: setMood,
    setVolume: setVolume,
    getFrequencyData: getFrequencyData
  };
})();
