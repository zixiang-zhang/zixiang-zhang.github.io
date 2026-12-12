/* ==========================================================================
   OPTICAL STARLIGHT CLOCK (ASTRONOMICAL MICRO-GLOW EDITION)
   - Pre-rendered offscreen Gaussian pinpoint & telescope diffraction flares
   - Per-digit independent slot pools (zero jumping on unchanged digits)
   - 8-cohort alternating starlight twinkle + Night additive bloom / Day crystal mode
   - Click-to-scatter reaching all 4 borders with staggered smoothstep firefly return
   - Zero-waste idle sleep when footer is offscreen or tab/modal is inactive
   ========================================================================== */

window.ZBlog = window.ZBlog || {};

(function () {
  var canvas = document.getElementById("stardust-clock-canvas");
  if (!canvas) return;
  var ctx = canvas.getContext("2d");
  if (!ctx) return;

  var box = document.getElementById("stardust-clock-box");
  var boomBtn = document.getElementById("stardust-boom-btn");
  var secBar = document.getElementById("stardust-sec-fill");
  var dateEl = document.getElementById("sd-date");
  var yearPctEl = document.getElementById("sd-yr-pct");
  var newYearEl = document.getElementById("sd-newyear");
  var footerNyEl = document.getElementById("footer-ny-short");

  var WEEKDAYS = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];

  // Astronomical spectral RGB palettes (Night: additive luminous starlight; Day: sapphire/indigo/amber crystal)
  var SPECTRA_NIGHT = {
    hour: [[224, 244, 255], [125, 211, 252], [56, 189, 248], [254, 249, 195]],
    min:  [[232, 236, 255], [165, 180, 252], [192, 132, 252], [186, 230, 253]],
    sec:  [[254, 243, 199], [253, 224, 71],  [110, 231, 183], [248, 250, 252]],
    sep:  [[186, 230, 253], [254, 240, 138], [196, 181, 253], [110, 231, 183]]
  };
  var SPECTRA_DAY = {
    hour: [[3, 105, 161],   [2, 132, 199],   [37, 99, 235],   [14, 165, 233]],
    min:  [[67, 56, 202],   [99, 102, 241],  [124, 58, 237],  [2, 132, 199]],
    sec:  [[194, 65, 12],   [217, 119, 6],   [5, 150, 105],   [234, 88, 12]],
    sep:  [[2, 132, 199],   [79, 70, 229],   [217, 119, 6],   [5, 150, 105]]
  };

  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var W = 760;
  var H = 196;
  var currentFontSize = 108;

  var spriteCache = {};
  var glyphCanvas = document.createElement("canvas");
  var glyphCtx = glyphCanvas.getContext("2d", { willReadFrequently: true });
  var glyphCache = {};

  var slots = [];
  var bgStars = [];
  var waves = [];
  var sparks = [];
  var mouse = { x: -999, y: -999, active: false };
  var lastFrameMs = performance.now();
  var lastSecondKey = "";
  var blastTimer = null;

  var isInView = true;
  var rafId = 0;
  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  function rgba(c, a) {
    return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")";
  }

  function isLightTheme() {
    return document.documentElement.getAttribute("data-theme") === "light";
  }

  function seededRand(seed) {
    var x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  /* ---------- Pre-rendered High-Craft Optical Sprites ---------- */

  function getPinpointSprite(rgb, isLight) {
    var key = "pin_" + (isLight ? "d_" : "n_") + rgb.join("_");
    if (spriteCache[key]) return spriteCache[key];

    var s = 64, half = 32;
    var c = document.createElement("canvas");
    c.width = s; c.height = s;
    var g = c.getContext("2d");

    var grad = g.createRadialGradient(half, half, 0, half, half, half);
    if (!isLight) {
      grad.addColorStop(0.00, "rgba(255,255,255,1)");
      grad.addColorStop(0.11, "rgba(255,255,255,0.92)");
      grad.addColorStop(0.22, rgba(rgb, 0.72));
      grad.addColorStop(0.42, rgba(rgb, 0.24));
      grad.addColorStop(0.70, rgba(rgb, 0.055));
      grad.addColorStop(1.00, rgba(rgb, 0));
    } else {
      grad.addColorStop(0.00, rgba(rgb, 1));
      grad.addColorStop(0.25, rgba(rgb, 0.96));
      grad.addColorStop(0.44, rgba(rgb, 0.44));
      grad.addColorStop(0.72, rgba(rgb, 0.11));
      grad.addColorStop(1.00, rgba(rgb, 0));
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);

    if (isLight) {
      var spec = g.createRadialGradient(half - 1.5, half - 1.5, 0, half - 1.5, half - 1.5, 6);
      spec.addColorStop(0, "rgba(255,255,255,0.85)");
      spec.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = spec;
      g.beginPath();
      g.arc(half - 1.5, half - 1.5, 6, 0, Math.PI * 2);
      g.fill();
    }

    spriteCache[key] = c;
    return c;
  }

  function getFlareSprite(rgb, isLight) {
    var key = "flare_" + (isLight ? "d_" : "n_") + rgb.join("_");
    if (spriteCache[key]) return spriteCache[key];

    var s = 128, half = 64;
    var c = document.createElement("canvas");
    c.width = s; c.height = s;
    var g = c.getContext("2d");

    var halo = g.createRadialGradient(half, half, 0, half, half, half * 0.72);
    if (!isLight) {
      halo.addColorStop(0.00, "rgba(255,255,255,1)");
      halo.addColorStop(0.09, "rgba(255,255,255,0.88)");
      halo.addColorStop(0.20, rgba(rgb, 0.50));
      halo.addColorStop(0.45, rgba(rgb, 0.12));
      halo.addColorStop(1.00, rgba(rgb, 0));
    } else {
      halo.addColorStop(0.00, rgba(rgb, 0.98));
      halo.addColorStop(0.14, rgba(rgb, 0.62));
      halo.addColorStop(0.42, rgba(rgb, 0.16));
      halo.addColorStop(1.00, rgba(rgb, 0));
    }
    g.fillStyle = halo;
    g.fillRect(0, 0, s, s);

    function drawSpike(angle, len, thick, peakAlpha) {
      g.save();
      g.translate(half, half);
      g.rotate(angle);
      var lg = g.createLinearGradient(-len, 0, len, 0);
      var tipCol = rgba(rgb, 0);
      var midCol = isLight ? rgba(rgb, peakAlpha * 0.55) : rgba(rgb, peakAlpha * 0.65);
      var coreCol = isLight ? rgba(rgb, peakAlpha) : "rgba(255,255,255," + peakAlpha + ")";
      lg.addColorStop(0.00, tipCol);
      lg.addColorStop(0.32, midCol);
      lg.addColorStop(0.50, coreCol);
      lg.addColorStop(0.68, midCol);
      lg.addColorStop(1.00, tipCol);

      g.fillStyle = lg;
      g.beginPath();
      g.moveTo(-len, 0);
      g.quadraticCurveTo(0, -thick, len, 0);
      g.quadraticCurveTo(0, thick, -len, 0);
      g.closePath();
      g.fill();
      g.restore();
    }

    drawSpike(0, half * 0.96, 2.5, 0.98);
    drawSpike(Math.PI / 2, half * 0.96, 2.5, 0.98);
    drawSpike(Math.PI / 4, half * 0.46, 1.35, 0.55);
    drawSpike(-Math.PI / 4, half * 0.46, 1.35, 0.55);

    spriteCache[key] = c;
    return c;
  }

  /* ---------- Organic Sub-Pixel Glyph Sampling ---------- */

  function sampleGlyph(ch, fontSize, maxPts) {
    var key = ch + "_" + fontSize + "_" + maxPts;
    if (glyphCache[key]) return glyphCache[key];

    var gw = Math.ceil(fontSize * 0.88);
    var gh = Math.ceil(fontSize * 1.24);
    glyphCanvas.width = gw;
    glyphCanvas.height = gh;
    glyphCtx.clearRect(0, 0, gw, gh);
    glyphCtx.font = "600 " + fontSize + "px 'Plus Jakarta Sans', 'Space Grotesk', 'Segoe UI', system-ui, -apple-system, sans-serif";
    glyphCtx.textAlign = "center";
    glyphCtx.textBaseline = "middle";
    glyphCtx.fillStyle = "#ffffff";
    glyphCtx.fillText(ch, gw / 2, gh / 2);

    var img = glyphCtx.getImageData(0, 0, gw, gh).data;
    var step = fontSize < 64 ? 2 : 3;
    var raw = [];

    for (var y = 2; y < gh - 2; y += step) {
      for (var x = 2; x < gw - 2; x += step) {
        if (img[(y * gw + x) * 4 + 3] > 110) {
          var leftA = img[(y * gw + Math.max(0, x - step)) * 4 + 3];
          var rightA = img[(y * gw + Math.min(gw - 1, x + step)) * 4 + 3];
          var topA = img[(Math.max(0, y - step) * gw + x) * 4 + 3];
          var botA = img[(Math.min(gh - 1, y + step) * gw + x) * 4 + 3];
          var isEdge = (leftA < 110 || rightA < 110 || topA < 110 || botA < 110);

          var s = x * 73 + y * 151 + ch.charCodeAt(0) * 19;
          var jx = (seededRand(s) - 0.5) * (isEdge ? 2.1 : 1.5);
          var jy = (seededRand(s + 17) - 0.5) * (isEdge ? 2.1 : 1.5);

          raw.push({
            lx: (x - gw / 2) + jx,
            ly: (y - gh / 2) + jy,
            edge: isEdge
          });
        }
      }
    }

    var pts = [];
    if (raw.length > 0) {
      var stride = raw.length / maxPts;
      for (var i = 0; i < maxPts; i++) {
        var idx = Math.min(raw.length - 1, Math.floor((i + 0.5) * stride));
        pts.push(raw[idx]);
      }
    }
    pts.sort(function (a, b) {
      var aa = Math.atan2(a.ly, a.lx), ba = Math.atan2(b.ly, b.lx);
      if (Math.abs(aa - ba) > 0.14) return aa - ba;
      return (a.lx * a.lx + a.ly * a.ly) - (b.lx * b.lx + b.ly * b.ly);
    });
    glyphCache[key] = pts;
    return pts;
  }

  /* ---------- Ambient Background Stars & Slot Pool Layout ---------- */

  for (var bi = 0; bi < 64; bi++) {
    bgStars.push({
      x: Math.random(),
      y: Math.random(),
      size: 3.2 + Math.random() * 5.0,
      spd: 0.7 + Math.random() * 1.4,
      p: Math.random() * 6.28,
      ci: bi % 4,
      isFlare: bi % 11 === 0
    });
  }

  function spawnWallSparks(x, y, rgb) {
    if (sparks.length > 90) return;
    for (var i = 0; i < 2; i++) {
      sparks.push({
        x: x, y: y,
        vx: (Math.random() - 0.5) * 3.0,
        vy: (Math.random() - 0.5) * 3.0,
        life: 0.9,
        decay: 0.032 + Math.random() * 0.022,
        size: 5 + Math.random() * 6,
        rgb: rgb
      });
    }
  }

  function layoutSlots() {
    var parent = canvas.parentElement;
    var r = parent ? parent.getBoundingClientRect() : { width: 760, height: 196 };
    W = Math.max(280, Math.round(r.width || 760));
    H = Math.max(150, Math.round(r.height || (W < 520 ? 156 : 196)));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    currentFontSize = Math.min(114, Math.max(46, Math.floor(W / 6.3)));
    var digitAdv = currentFontSize * 0.65;
    var sepAdv = currentFontSize * 0.34;
    var kinds = ["hour", "hour", "sep", "min", "min", "sep", "sec", "sec"];

    var totalW = 0;
    var widths = kinds.map(function (k) {
      var w = k === "sep" ? sepAdv : digitAdv;
      totalW += w;
      return w;
    });

    var cursorX = (W - totalW) / 2;
    var cy = H / 2 + 2;
    var ptsPerDigit = W < 520 ? 86 : 148;
    var ptsPerSep = W < 520 ? 18 : 28;

    slots = kinds.map(function (kind, idx) {
      var cx = cursorX + widths[idx] / 2;
      cursorX += widths[idx];
      var cap = kind === "sep" ? ptsPerSep : ptsPerDigit;
      var particles = [];
      for (var i = 0; i < cap; i++) {
        var isFlareHero = (i % 11 === 0);
        var cohortPhase = (i % 8) * (Math.PI / 4) + idx * 0.65 + seededRand(i * 31 + idx) * 0.55;
        particles.push({
          x: cx, y: cy,
          tx: cx, ty: cy,
          vx: 0, vy: 0,
          edge: false,
          flareHero: isFlareHero,
          ci: i % 4,
          mag: isFlareHero ? (1.15 + seededRand(i + 3) * 0.35) : (0.68 + seededRand(i + 7) * 0.52),
          twSpeed: isFlareHero ? (1.35 + (i % 4) * 0.22) : (0.95 + (i % 5) * 0.22),
          twPhase: cohortPhase,
          driftAngle: seededRand(i * 13 + idx) * Math.PI * 2,
          driftAmp: 0.45 + seededRand(i * 29) * 0.75,
          scatterAge: -1,
          recallDelay: 900,
          recallRamp: 1150,
          curlSign: (i % 2 === 0 ? 1 : -1)
        });
      }
      return { kind: kind, cx: cx, cy: cy, cap: cap, char: "", particles: particles, initialized: false };
    });
    lastSecondKey = "";
  }

  function syncTimeToSlots(str) {
    for (var i = 0; i < slots.length; i++) {
      var sl = slots[i];
      var ch = str[i] || "0";
      if (sl.char === ch) continue;
      sl.char = ch;
      var pts = sampleGlyph(ch, currentFontSize, sl.cap);
      for (var j = 0; j < sl.particles.length; j++) {
        var p = sl.particles[j];
        var pt = pts[j % pts.length] || { lx: 0, ly: 0, edge: false };
        p.tx = sl.cx + pt.lx;
        p.ty = sl.cy + pt.ly;
        p.edge = pt.edge;
        if (!sl.initialized || reduceMotion) {
          p.x = p.tx; p.y = p.ty; p.vx = 0; p.vy = 0;
        }
      }
      sl.initialized = true;
    }
  }

  function triggerStarScatter(cx, cy, opts) {
    if (reduceMotion) return;
    var ox = typeof cx === "number" ? cx : W / 2;
    var oy = typeof cy === "number" ? cy : H / 2;

    if (box) {
      box.classList.add("is-blasting");
      clearTimeout(blastTimer);
      blastTimer = setTimeout(function () { box.classList.remove("is-blasting"); }, 700);
    }
    if ((!opts || !opts.silent) && window.ZBlog.audio && window.ZBlog.audio.playStarScatter) {
      window.ZBlog.audio.playStarScatter();
    }

    waves.push({ x: ox, y: oy, r: 8, a: 0.75, col: "#fde047", spd: 11.2, lw: 1.8 });
    waves.push({ x: ox, y: oy, r: 4, a: 0.65, col: "#38bdf8", spd: 7.4, lw: 1.2 });

    var emberPal = isLightTheme() ? SPECTRA_DAY.sep : SPECTRA_NIGHT.sep;
    for (var e = 0; e < 32; e++) {
      var ang = (Math.PI * 2 * e) / 32 + (Math.random() - 0.5) * 0.25;
      var spd = 4.0 + Math.random() * 10.5;
      sparks.push({
        x: ox, y: oy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 1.0,
        decay: 0.015 + Math.random() * 0.016,
        size: 6 + Math.random() * 8,
        rgb: emberPal[e % emberPal.length]
      });
    }

    for (var s = 0; s < slots.length; s++) {
      var pts = slots[s].particles;
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        var dx = p.x - ox, dy = p.y - oy;
        var dist = Math.max(14, Math.hypot(dx, dy));
        var randAng = Math.random() * Math.PI * 2;
        var rx = (dx / dist) * 0.7 + Math.cos(randAng) * 0.3;
        var ry = (dy / dist) * 0.7 + Math.sin(randAng) * 0.3;
        var rlen = Math.max(0.1, Math.hypot(rx, ry));
        var power = 10.8 + Math.random() * 13.8;

        p.vx = (rx / rlen) * power;
        p.vy = (ry / rlen) * power * 0.72;
        p.scatterAge = 0;
        p.recallDelay = 700 + s * 95 + Math.random() * 450;
        p.recallRamp = 1080 + Math.random() * 440;
      }
    }
  }

  /* ---------- Telemetry Updates (Date, Year %, Live New Year Countdown) ---------- */

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function updateTelemetry(d) {
    var yr = d.getFullYear(), mo = d.getMonth() + 1, da = d.getDate();
    var hr = d.getHours(), mi = d.getMinutes(), se = d.getSeconds();
    var secKey = yr + "-" + mo + "-" + da + "-" + hr + "-" + mi + "-" + se;
    if (secKey === lastSecondKey) return;
    lastSecondKey = secKey;

    var str = pad2(hr) + ":" + pad2(mi) + ":" + pad2(se);
    syncTimeToSlots(str);

    var nextYear = yr + 1;
    var diffSec = Math.max(0, Math.floor((new Date(nextYear, 0, 1, 0, 0, 0).getTime() - d.getTime()) / 1000));
    var cdDays = Math.floor(diffSec / 86400);
    var cdHrs = Math.floor((diffSec % 86400) / 3600);
    var cdMin = Math.floor((diffSec % 3600) / 60);
    var cdSec = diffSec % 60;

    var totalDays = ((yr % 4 === 0 && yr % 100 !== 0) || yr % 400 === 0) ? 366 : 365;
    var doy = Math.floor((d - new Date(yr, 0, 0)) / 86400000);
    var yearPct = ((doy - 1 + (hr * 3600 + mi * 60 + se) / 86400) / totalDays) * 100;

    if (dateEl) dateEl.textContent = yr + "年" + mo + "月" + da + "日 · " + WEEKDAYS[d.getDay()];
    if (yearPctEl) yearPctEl.textContent = yr + " 已度过 " + yearPct.toFixed(1) + "%";
    if (newYearEl) {
      newYearEl.textContent = "🎆 距 " + nextYear + " 新年 " + cdDays + "天 " + pad2(cdHrs) + ":" + pad2(cdMin) + ":" + pad2(cdSec);
    }
    if (footerNyEl) {
      footerNyEl.textContent = "✨ 距 " + nextYear + " 新年还有 " + cdDays + " 天";
    }
  }

  /* ---------- Main Optical Render Frame ---------- */

  function drawFrame(nowMs) {
    var dt = Math.min(40, Math.max(8, nowMs - lastFrameMs));
    lastFrameMs = nowMs;

    var d = new Date();
    updateTelemetry(d);

    if (secBar) {
      var secPct = ((d.getSeconds() + d.getMilliseconds() / 1000) / 60) * 100;
      secBar.style.width = secPct.toFixed(2) + "%";
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    var isLight = isLightTheme();
    var spectra = isLight ? SPECTRA_DAY : SPECTRA_NIGHT;
    var t = reduceMotion ? 0 : (nowMs / 1000);

    ctx.globalCompositeOperation = isLight ? "source-over" : "lighter";

    // 1) Deep-space background optical starfield
    for (var b = 0; b < bgStars.length; b++) {
      var bs = bgStars[b];
      var btw = Math.pow(0.5 + 0.5 * Math.sin(t * bs.spd + bs.p), 2.4);
      var ba = (0.14 + btw * 0.72) * (isLight ? 0.34 : 0.72);
      var bRgb = spectra.hour[bs.ci];
      var bx = bs.x * W, by = bs.y * H;

      ctx.globalAlpha = ba;
      if (bs.isFlare && btw > 0.35) {
        var fs = bs.size * (2.6 + btw * 2.2);
        ctx.drawImage(getFlareSprite(bRgb, isLight), bx - fs / 2, by - fs / 2, fs, fs);
      } else {
        var ps = bs.size * (0.9 + btw * 0.55);
        ctx.drawImage(getPinpointSprite(bRgb, isLight), bx - ps / 2, by - ps / 2, ps, ps);
      }
    }

    // 2) Soft expanding optical shockwave rings
    if (waves.length > 0) {
      ctx.globalCompositeOperation = "source-over";
      for (var w = waves.length - 1; w >= 0; w--) {
        var sw = waves[w];
        sw.r += sw.spd;
        sw.a *= 0.92;
        ctx.save();
        ctx.globalAlpha = sw.a;
        ctx.strokeStyle = isLight && sw.col === "#fde047" ? "#ea580c" : sw.col;
        ctx.lineWidth = sw.lw;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        if (sw.a < 0.025) waves.splice(w, 1);
      }
      ctx.globalCompositeOperation = isLight ? "source-over" : "lighter";
    }

    // 3) Wall-impact & starburst sparks
    for (var e = sparks.length - 1; e >= 0; e--) {
      var sp = sparks[e];
      sp.x += sp.vx; sp.y += sp.vy;
      sp.vx *= 0.955; sp.vy *= 0.955;
      sp.life -= sp.decay;
      if (sp.life <= 0) { sparks.splice(e, 1); continue; }
      ctx.globalAlpha = sp.life * (isLight ? 0.85 : 0.95);
      var ss = sp.size * (0.7 + sp.life * 0.7);
      ctx.drawImage(getPinpointSprite(sp.rgb, isLight), sp.x - ss / 2, sp.y - ss / 2, ss, ss);
    }

    // 4) Astronomical Optical Starlight Time Slots
    var wallSparkRgb = isLight ? [2, 132, 199] : [254, 240, 138];

    for (var sIdx = 0; sIdx < slots.length; sIdx++) {
      var sl = slots[sIdx];
      var pts = sl.particles;
      var pal = spectra[sl.kind];

      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        var dxT = p.tx - p.x;
        var dyT = p.ty - p.y;

        if (!reduceMotion) {
          if (p.scatterAge >= 0) {
            p.scatterAge += dt;

            if (p.scatterAge < p.recallDelay) {
              var drag = p.scatterAge < 540 ? 0.986 : 0.954;
              p.vx *= drag;
              p.vy *= drag;
              p.x += p.vx;
              p.y += p.vy;

              if (p.x <= 6) {
                p.x = 6; p.vx = Math.abs(p.vx) * 0.68;
                if (Math.abs(p.vx) > 2.4 && i % 2 === 0) spawnWallSparks(6, p.y, wallSparkRgb);
              } else if (p.x >= W - 6) {
                p.x = W - 6; p.vx = -Math.abs(p.vx) * 0.68;
                if (Math.abs(p.vx) > 2.4 && i % 2 === 0) spawnWallSparks(W - 6, p.y, wallSparkRgb);
              }
              if (p.y <= 6) {
                p.y = 6; p.vy = Math.abs(p.vy) * 0.68;
                if (Math.abs(p.vy) > 2.2 && i % 2 === 0) spawnWallSparks(p.x, 6, wallSparkRgb);
              } else if (p.y >= H - 6) {
                p.y = H - 6; p.vy = -Math.abs(p.vy) * 0.68;
                if (Math.abs(p.vy) > 2.2 && i % 2 === 0) spawnWallSparks(p.x, H - 6, wallSparkRgb);
              }
            } else {
              var u = Math.min(1, (p.scatterAge - p.recallDelay) / p.recallRamp);
              var ease = u * u * (3 - 2 * u); // Hermite smoothstep 0 -> 1
              var dist = Math.max(0.5, Math.hypot(dxT, dyT));

              var desiredSpeed = Math.min(9.5, dist * (0.04 + ease * 0.135));
              var nx = dxT / dist, ny = dyT / dist;
              var arc = (1 - ease) * Math.sin(u * Math.PI) * 0.36 * p.curlSign;
              var desVx = (nx - ny * arc) * desiredSpeed;
              var desVy = (ny + nx * arc) * desiredSpeed;

              var blend = 0.036 + ease * 0.14;
              p.vx += (desVx - p.vx) * blend;
              p.vy += (desVy - p.vy) * blend;
              p.x += p.vx;
              p.y += p.vy;

              if (u >= 1 && dist < 1.1 && Math.hypot(p.vx, p.vy) < 0.55) {
                p.scatterAge = -1;
              }
            }
          } else {
            p.vx = (p.vx + dxT * 0.15) * 0.72;
            p.vy = (p.vy + dyT * 0.15) * 0.72;

            if (mouse.active) {
              var mdx = p.x - mouse.x, mdy = p.y - mouse.y;
              var md = Math.hypot(mdx, mdy);
              if (md < 82 && md > 0.5) {
                var push = (1 - md / 82) * 2.5;
                p.vx += (mdx / md) * push - (mdy / md) * push * 0.32;
                p.vy += (mdy / md) * push + (mdx / md) * push * 0.32;
              }
            }

            if (Math.abs(dxT) < 0.12 && Math.abs(dyT) < 0.12 && Math.abs(p.vx) < 0.07 && Math.abs(p.vy) < 0.07) {
              p.x = p.tx; p.y = p.ty; p.vx = 0; p.vy = 0;
            } else {
              p.x += p.vx; p.y += p.vy;
            }
          }
        }

        var driftScale = (reduceMotion || p.scatterAge >= 0) ? 0 : (p.edge ? 0.85 : 0.38);
        var rx = p.x + Math.cos(t * 1.1 + p.driftAngle) * p.driftAmp * driftScale;
        var ry = p.y + Math.sin(t * 1.3 + p.driftAngle) * p.driftAmp * driftScale;

        var wave = reduceMotion ? 0.75 : (0.5 + 0.5 * Math.sin(t * p.twSpeed + p.twPhase));
        var peak = wave * wave * wave;
        var rgb = pal[p.ci];

        // Silky tapered shooting-star tail during fast scatter or homecoming flight
        var spd = Math.hypot(p.vx, p.vy);
        if (spd > 2.2) {
          var tailLen = Math.min(26, spd * 2.6);
          var tx2 = rx - (p.vx / spd) * tailLen;
          var ty2 = ry - (p.vy / spd) * tailLen;
          var tGrad = ctx.createLinearGradient(rx, ry, tx2, ty2);
          tGrad.addColorStop(0, rgba(rgb, Math.min(0.62, spd * 0.05)));
          tGrad.addColorStop(1, rgba(rgb, 0));
          ctx.globalAlpha = 1;
          ctx.strokeStyle = tGrad;
          ctx.lineWidth = 1.1;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(tx2, ty2);
          ctx.stroke();
        }

        var sepMod = 1;
        if (sl.kind === "sep") {
          sepMod = reduceMotion ? 0.9 : (0.42 + 0.58 * Math.sin(t * Math.PI + (i % 2) * 0.7));
        }

        var baseSize = (isLight ? 8.8 : 9.8) * p.mag;
        var drawSize = baseSize * (0.76 + wave * 0.44);
        var alpha = (isLight ? 0.62 : 0.36) + wave * (isLight ? 0.36 : 0.54);
        alpha *= sepMod;

        ctx.globalAlpha = Math.min(1, alpha);
        ctx.drawImage(getPinpointSprite(rgb, isLight), rx - drawSize / 2, ry - drawSize / 2, drawSize, drawSize);

        // ~9% hero stars blossom hairline telescope diffraction spikes at alternating twinkle peaks
        if (p.flareHero && peak > 0.30) {
          var flareAlpha = ((peak - 0.30) / 0.70) * (isLight ? 0.88 : 0.98) * sepMod;
          var flareSize = (isLight ? 24 : 32) * p.mag * (0.68 + peak * 0.68);
          ctx.globalAlpha = Math.min(1, flareAlpha);
          ctx.drawImage(getFlareSprite(rgb, isLight), rx - flareSize / 2, ry - flareSize / 2, flareSize, flareSize);
        }
      }
    }

    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }

  /* ---------- Zero-Waste Visibility & Lifecycle Control ---------- */

  function shouldAnimate() {
    return isInView && !document.hidden && !document.body.classList.contains("modal-open");
  }

  function tick(nowMs) {
    rafId = 0;
    if (!shouldAnimate()) return;
    drawFrame(nowMs);
    if (!reduceMotion) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function startLoop() {
    if (reduceMotion) {
      drawFrame(performance.now());
      return;
    }
    if (!rafId && shouldAnimate()) {
      lastFrameMs = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  // Pointer interactions
  canvas.addEventListener("pointermove", function (e) {
    var r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
    mouse.active = true;
  });
  canvas.addEventListener("pointerleave", function () {
    mouse.active = false;
  });
  canvas.addEventListener("pointerdown", function (e) {
    var r = canvas.getBoundingClientRect();
    triggerStarScatter(e.clientX - r.left, e.clientY - r.top);
  });
  if (boomBtn) {
    boomBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      triggerStarScatter(W / 2, H / 2);
    });
  }

  // Pause automatically when off-screen so top-of-page scrolling stays 60fps
  if ("IntersectionObserver" in window && box) {
    var io = new IntersectionObserver(function (entries) {
      isInView = !!(entries[0] && entries[0].isIntersecting);
      if (isInView) startLoop();
      else stopLoop();
    }, { rootMargin: "180px 0px" });
    io.observe(box);
  }

  // Pause when browser tab hidden or modal opened
  document.addEventListener("visibilitychange", function () {
    if (shouldAnimate()) startLoop();
    else stopLoop();
  });

  if ("MutationObserver" in window) {
    var bodyObs = new MutationObserver(function () {
      if (shouldAnimate()) startLoop();
      else stopLoop();
    });
    bodyObs.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  }

  // Debounced resize handler
  var resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      layoutSlots();
      drawFrame(performance.now());
    }, 120);
  });

  // Reduced-motion 1Hz fallback ticker
  if (reduceMotion) {
    setInterval(function () {
      if (shouldAnimate()) drawFrame(performance.now());
    }, 1000);
  }

  // Refresh glyph cache cleanly once Google webfont finishes loading
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      glyphCache = {};
      for (var i = 0; i < slots.length; i++) {
        slots[i].char = "";
      }
      lastSecondKey = "";
      updateTelemetry(new Date());
      if (shouldAnimate()) drawFrame(performance.now());
    }).catch(function () {});
  }

  // Initial mount
  layoutSlots();
  updateTelemetry(new Date());
  drawFrame(performance.now());
  startLoop();

  // Public API (for overdrive button synergy)
  window.ZBlog.stardustClock = {
    scatter: function (opts) {
      triggerStarScatter(W / 2, H / 2, opts);
    }
  };
})();
