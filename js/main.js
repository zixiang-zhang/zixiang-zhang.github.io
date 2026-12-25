/* ==========================================================================
   MAIN ORCHESTRATOR — ZIXIANG.GITHUB.IO
   Drives Cartoon Day↔Night Sky Slider, 3D Cover Flow, Spotlight/Magnetic FX,
   Elastic Slider, Vinyl Visualizer, Article Reader, Terminal, Mascot & ⌘K.
   ========================================================================== */

(function () {
  "use strict";

  var Z = window.ZBlog || {};
  var POSTS = Z.POSTS || [];
  var MOTTOS = Z.MOTTOS || [];
  var SITE = Z.SITE_CONFIG || {};

  // Persistent local state helpers
  function loadJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }
  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  var state = {
    theme: document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark",
    skyT: document.documentElement.getAttribute("data-theme") === "light" ? 0 : 1,
    activeCategory: "全部",
    activeDate: "全部",
    sortBy: "date-desc",
    searchQuery: "",
    onlyBookmarks: false,
    viewMode: "coverflow",
    coverflowIdx: 0,
    bookmarks: loadJSON("zblog-bookmarks", []),
    claps: loadJSON("zblog-claps", {}),
    keycapClicks: Number(localStorage.getItem("zblog-keycaps") || 0),
    currentPostSlug: null,
    proseSize: Number(localStorage.getItem("zblog-prose-size") || 16.5),
    overdrive: false,
    mottoIdx: 0,
    clapCombo: 0
  };

  var bgController = null;
  var heroGraphController = null;
  var gnnController = null;
  var gnnEncoderController = null;
  var aiAssistantController = null;

  /* ========================================================================
     UTILITIES: TOASTS, PARTICLE BURSTS, CLIPBOARD & SCRAMBLE TEXT
     ======================================================================== */
  var toastContainer = document.getElementById("toast-container");

  function showToast(msg, icon) {
    if (!toastContainer) return;
    var el = document.createElement("div");
    el.className = "toast-pill";
    el.innerHTML = "<span>" + (icon || "✦") + "</span><span>" + msg + "</span>";
    toastContainer.appendChild(el);
    setTimeout(function () {
      el.classList.add("is-out");
      setTimeout(function () { el.remove(); }, 280);
    }, 2800);
  }

  function spawnBurst(x, y, count, glyphs) {
    var symbols = glyphs || ["✦", "★", "⚡", "❖", "●", "♥"];
    var colors = ["#38bdf8", "#818cf8", "#34d399", "#fbbf24", "#fb7185", "#f8fafc"];
    var n = count || 14;
    for (var i = 0; i < n; i++) {
      var p = document.createElement("span");
      p.className = "burst-particle";
      p.textContent = symbols[i % symbols.length];
      p.style.left = x + "px";
      p.style.top = y + "px";
      p.style.color = colors[i % colors.length];
      var angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.45;
      var dist = 48 + Math.random() * 88;
      p.style.setProperty("--dx", Math.cos(angle) * dist + "px");
      p.style.setProperty("--dy", Math.sin(angle) * dist - 24 + "px");
      p.style.setProperty("--rot", (Math.random() - 0.5) * 320 + "deg");
      document.body.appendChild(p);
      setTimeout((function (node) { return function () { node.remove(); }; })(p), 880);
    }
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { fallbackCopy(text); });
    }
    fallbackCopy(text);
    return Promise.resolve();
  }

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    ta.remove();
  }

  function runScramble(el) {
    var target = el.getAttribute("data-text") || el.textContent;
    var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/+#*";
    var frame = 0;
    var timer = setInterval(function () {
      var out = "";
      for (var i = 0; i < target.length; i++) {
        if (target[i] === " " || i < frame / 2) {
          out += target[i];
        } else {
          out += chars[Math.floor(Math.random() * chars.length)];
        }
      }
      el.textContent = out;
      frame++;
      if (frame > target.length * 2 + 2) {
        el.textContent = target;
        clearInterval(timer);
      }
    }, 34);
  }

  /* ========================================================================
     1. SNAPPY PRELOADER
     ======================================================================== */
  function initPreloader() {
    var pre = document.getElementById("preloader");
    var fill = document.getElementById("preloader-fill");
    var status = document.getElementById("preloader-status");
    var skip = document.getElementById("preloader-skip");
    if (!pre) return;

    function dismiss() {
      if (pre.classList.contains("is-done")) return;
      pre.classList.add("is-done");
      try { sessionStorage.setItem("zblog-booted", "1"); } catch (e) {}
      document.querySelectorAll(".scramble-text").forEach(runScramble);
    }

    var alreadyBooted = false;
    try { alreadyBooted = sessionStorage.getItem("zblog-booted") === "1"; } catch (e) {}
    if (alreadyBooted) {
      dismiss();
      return;
    }

    pre.addEventListener("click", dismiss);
    if (skip) skip.addEventListener("click", dismiss);

    setTimeout(function () {
      if (fill) fill.style.width = "48%";
      if (status) status.textContent = "SYNTHESIZING 3D KNOWLEDGE ATLAS...";
    }, 140);
    setTimeout(function () {
      if (fill) fill.style.width = "88%";
      if (status) status.textContent = "ALIGNING DAY / NIGHT HORIZON...";
    }, 440);
    setTimeout(function () {
      if (fill) fill.style.width = "100%";
      if (status) status.textContent = "WELCOME TO ZIXIANG.BLOG ✦";
    }, 680);
    setTimeout(dismiss, 880);
  }

  /* ========================================================================
     2. ★ SIGNATURE DRAGGABLE CARTOON DAY ↔ NIGHT SKY SLIDER (SYNCED!) ★
     ======================================================================== */
  var skySwitches = [];
  var skyPhaseLabel = document.getElementById("sky-phase-label");
  var skyDragHud = document.getElementById("sky-drag-hud");

  function phaseTextFor(t) {
    if (t < 0.28) return "☀️ 晴朗白昼";
    if (t <= 0.72) return "🌅 落日余晖";
    return "🌌 深夜星空";
  }

  function triggerThumbPop() {
    skySwitches.forEach(function (sw) {
      sw.classList.remove("is-popping");
      void sw.offsetWidth;
      sw.classList.add("is-popping");
    });
  }

  function setSkyProgress(t, liveThemePreview) {
    var clamped = Math.max(0, Math.min(1, t));
    state.skyT = clamped;
    var sunset = Math.sin(clamped * Math.PI);
    document.documentElement.style.setProperty("--sky-t", clamped.toFixed(4));
    document.documentElement.style.setProperty("--sunset-alpha", sunset.toFixed(4));

    var label = phaseTextFor(clamped);
    if (skyPhaseLabel) skyPhaseLabel.textContent = label;
    if (skyDragHud && !skyDragHud.hidden) {
      skyDragHud.textContent = label + " · " + Math.round(clamped * 100) + "%";
    }

    skySwitches.forEach(function (sw) {
      sw.setAttribute("aria-checked", clamped >= 0.5 ? "true" : "false");
      if (sw.getAttribute("role") === "slider") {
        sw.setAttribute("aria-valuenow", String(Math.round(clamped * 100)));
      }
    });

    if (liveThemePreview) {
      var targetTheme = clamped >= 0.5 ? "dark" : "light";
      if (targetTheme !== state.theme) {
        applyThemeCore(targetTheme, false);
      }
    }
  }

  function applyThemeCore(newTheme, announce) {
    state.theme = newTheme;
    document.documentElement.setAttribute("data-theme", newTheme);
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", newTheme === "dark" ? "#06080f" : "#f5f6fa");
    try { localStorage.setItem("zblog-theme", newTheme); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent("zblog:themechange", { detail: { theme: newTheme } })); } catch (e) {}

    if (Z.audio) Z.audio.playThemeChime(newTheme === "dark");
    if (announce) {
      if (newTheme === "light") {
        showToast("已切换到晴朗白昼模式 ☀️", "☀️");
        sayMascot("墨镜已戴好 😎 阳光白昼模式很护眼哦！");
      } else {
        showToast("已切换到深夜星图模式 🌙", "🌙");
        sayMascot("夜幕降临 ✨ 欢迎回到深空星图观测站！");
      }
    }
  }

  function commitThemeWithRipple(targetTheme, originX, originY) {
    var targetT = targetTheme === "dark" ? 1 : 0;
    var changed = targetTheme !== state.theme;

    var doSwitch = function () {
      setSkyProgress(targetT, false);
      applyThemeCore(targetTheme, true);
    };

    if (changed && document.startViewTransition && typeof originX === "number") {
      var maxR = Math.hypot(
        Math.max(originX, window.innerWidth - originX),
        Math.max(originY, window.innerHeight - originY)
      );
      skySwitches.forEach(function (sw) { sw.classList.add("is-instant"); });
      var vt = document.startViewTransition(doSwitch);
      vt.ready.then(function () {
        document.documentElement.animate(
          {
            clipPath: [
              "circle(0px at " + originX + "px " + originY + "px)",
              "circle(" + maxR + "px at " + originX + "px " + originY + "px)"
            ]
          },
          { duration: 580, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" }
        );
      }).catch(function () {}).finally(function () {
        skySwitches.forEach(function (sw) { sw.classList.remove("is-instant"); });
        triggerThumbPop();
      });
    } else {
      doSwitch();
      triggerThumbPop();
    }
  }

  function bindSkySwitch(el) {
    if (!el) return;
    skySwitches.push(el);

    var isDown = false;
    var hasDragged = false;
    var startX = 0;

    function progressFromClientX(clientX) {
      var rect = el.getBoundingClientRect();
      var pad = rect.height * 0.5;
      var usable = Math.max(10, rect.width - pad * 2);
      return Math.max(0, Math.min(1, (clientX - rect.left - pad) / usable));
    }

    el.addEventListener("pointerdown", function (e) {
      isDown = true;
      hasDragged = false;
      startX = e.clientX;
      el.classList.add("is-dragging");
      el.setPointerCapture(e.pointerId);
    });

    el.addEventListener("pointermove", function (e) {
      if (!isDown) return;
      if (Math.abs(e.clientX - startX) > 4) {
        hasDragged = true;
        if (skyDragHud) skyDragHud.hidden = false;
      }
      if (hasDragged) {
        var t = progressFromClientX(e.clientX);
        setSkyProgress(t, true);
      }
    });

    function finishDrag(e) {
      if (!isDown) return;
      isDown = false;
      el.classList.remove("is-dragging");
      if (skyDragHud) skyDragHud.hidden = true;
      var rect = el.getBoundingClientRect();
      var cx = e ? e.clientX : rect.left + rect.width / 2;
      var cy = e ? e.clientY : rect.top + rect.height / 2;

      if (!hasDragged) {
        // Click toggles cleanly with radial ripple!
        var next = state.theme === "dark" ? "light" : "dark";
        commitThemeWithRipple(next, cx, cy);
      } else {
        // Snap smoothly to Day (0) or Night (1) based on drag position
        var finalTheme = state.skyT >= 0.5 ? "dark" : "light";
        setSkyProgress(finalTheme === "dark" ? 1 : 0, false);
        applyThemeCore(finalTheme, true);
        triggerThumbPop();
        spawnBurst(cx, cy, 10, finalTheme === "dark" ? ["✦", "🌙", "★"] : ["☀️", "✨", "☁️"]);
      }
    }

    el.addEventListener("pointerup", finishDrag);
    el.addEventListener("pointercancel", finishDrag);

    el.addEventListener("keydown", function (e) {
      var rect = el.getBoundingClientRect();
      var cx = rect.left + rect.width / 2;
      var cy = rect.top + rect.height / 2;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        commitThemeWithRipple(state.theme === "dark" ? "light" : "dark", cx, cy);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        commitThemeWithRipple("light", cx, cy);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        commitThemeWithRipple("dark", cx, cy);
      }
    });
  }

  function initSkyThemeSwitches() {
    bindSkySwitch(document.getElementById("sky-theme-switch"));
    bindSkySwitch(document.getElementById("sky-theme-switch-xl"));
    setSkyProgress(state.theme === "dark" ? 1 : 0, false);
  }

  /* ========================================================================
     3. CUSTOM PHYSICS CURSOR, MAGNETIC BUTTONS & SPOTLIGHT TILT CARDS
     ======================================================================== */
  function initCursorAndInteractions() {
    var finePointer = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    var cursor = document.getElementById("custom-cursor");

    if (finePointer && cursor) {
      var dot = cursor.querySelector(".cursor-dot");
      var ring = cursor.querySelector(".cursor-ring");
      var labelEl = cursor.querySelector(".cursor-label");
      var mx = -100, my = -100, rx = -100, ry = -100;

      document.body.classList.add("has-custom-cursor");

      window.addEventListener("pointermove", function (e) {
        mx = e.clientX;
        my = e.clientY;
        var target = e.target.closest("[data-cursor]");
        if (target) {
          var txt = target.getAttribute("data-cursor");
          labelEl.textContent = txt;
          cursor.classList.add("is-labeled");
        } else {
          cursor.classList.remove("is-labeled");
        }
      });

      window.addEventListener("pointerdown", function () { cursor.classList.add("is-pressed"); });
      window.addEventListener("pointerup", function () { cursor.classList.remove("is-pressed"); });

      function animateCursor() {
        rx += (mx - rx) * 0.19;
        ry += (my - ry) * 0.19;
        dot.style.transform = "translate3d(" + mx + "px," + my + "px,0)";
        ring.style.transform = "translate3d(" + rx + "px," + ry + "px,0)";
        requestAnimationFrame(animateCursor);
      }
      requestAnimationFrame(animateCursor);
    }

    // Spotlight border sheen tracking
    document.addEventListener("pointermove", function (e) {
      var card = e.target.closest(".spotlight-card");
      if (!card) return;
      var rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", (e.clientX - rect.left) + "px");
      card.style.setProperty("--my", (e.clientY - rect.top) + "px");
    });

    // Subtle 3D tilt on desktop Bento cards
    if (finePointer) {
      document.querySelectorAll(".tilt-card").forEach(function (card) {
        card.addEventListener("pointermove", function (e) {
          var rect = card.getBoundingClientRect();
          var px = (e.clientX - rect.left) / rect.width - 0.5;
          var py = (e.clientY - rect.top) / rect.height - 0.5;
          card.style.transform = "perspective(900px) rotateX(" + (-py * 4.5).toFixed(2) + "deg) rotateY(" + (px * 4.5).toFixed(2) + "deg)";
        });
        card.addEventListener("pointerleave", function () {
          card.style.transform = "";
        });
      });

      // Magnetic button pull
      document.querySelectorAll(".magnetic").forEach(function (el) {
        el.addEventListener("pointermove", function (e) {
          var rect = el.getBoundingClientRect();
          var dx = (e.clientX - rect.left - rect.width / 2) * 0.22;
          var dy = (e.clientY - rect.top - rect.height / 2) * 0.22;
          el.style.transform = "translate3d(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px,0)";
        });
        el.addEventListener("pointerleave", function () {
          el.style.transform = "";
        });
      });
    }
  }

  /* ========================================================================
     4. FLOATING NAV ACTIVE PILL, SCROLL REVEAL & ROCKET SCROLL-TO-TOP
     ======================================================================== */
  function initNavigationAndScroll() {
    var dock = document.getElementById("nav-dock");
    var progressBar = document.getElementById("scroll-progress-bar");
    var scrollTopBtn = document.getElementById("scroll-top-btn");
    var scrollBottomBtn = document.getElementById("scroll-bottom-btn");
    var orbCircle = document.getElementById("orb-progress-circle");
    var navLinks = Array.prototype.slice.call(document.querySelectorAll(".nav-link"));
    var activePill = document.getElementById("nav-active-pill");
    var mobileBtn = document.getElementById("mobile-menu-btn");
    var mobileDrawer = document.getElementById("mobile-nav-drawer");

    function moveActivePill(link) {
      if (!activePill || !link) return;
      activePill.style.width = link.offsetWidth + "px";
      activePill.style.transform = "translateX(" + (link.offsetLeft - 4) + "px)";
    }

    var currentActive = document.querySelector(".nav-link.active");
    if (currentActive) setTimeout(function () { moveActivePill(currentActive); }, 60);
    window.addEventListener("resize", function () {
      var act = document.querySelector(".nav-link.active");
      if (act) moveActivePill(act);
    });

    navLinks.forEach(function (lnk) {
      lnk.addEventListener("click", function () {
        if (Z.audio) Z.audio.playTick();
      });
    });

    if (mobileBtn && mobileDrawer) {
      mobileBtn.addEventListener("click", function () {
        var expanded = mobileBtn.getAttribute("aria-expanded") === "true";
        mobileBtn.setAttribute("aria-expanded", String(!expanded));
        mobileDrawer.hidden = expanded;
      });
      mobileDrawer.querySelectorAll("a").forEach(function (a) {
        a.addEventListener("click", function () {
          mobileBtn.setAttribute("aria-expanded", "false");
          mobileDrawer.hidden = true;
        });
      });
    }

    var sections = ["hero", "about", "articles", "lab", "terminal-section"]
      .map(function (id) { return document.getElementById(id); })
      .filter(Boolean);

    function onScroll() {
      var scrollY = window.scrollY || window.pageYOffset;
      var maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      var pct = Math.max(0, Math.min(1, scrollY / maxScroll));

      if (progressBar) progressBar.style.width = (pct * 100).toFixed(2) + "%";
      if (dock) dock.classList.toggle("is-scrolled", scrollY > 40);
      if (scrollTopBtn) scrollTopBtn.classList.toggle("is-visible", scrollY > 340);
      if (scrollBottomBtn) {
        var distBottom = maxScroll - scrollY;
        scrollBottomBtn.classList.toggle("is-visible", maxScroll > 260 && distBottom > 180);
      }
      if (orbCircle) orbCircle.style.strokeDashoffset = (150.8 * (1 - pct)).toFixed(2);

      // Section scroll-spy
      var activeId = "hero";
      for (var i = 0; i < sections.length; i++) {
        if (sections[i].getBoundingClientRect().top <= 220) {
          activeId = sections[i].id;
        }
      }
      navLinks.forEach(function (lnk) {
        var isMatch = lnk.getAttribute("data-section") === activeId;
        if (isMatch && !lnk.classList.contains("active")) {
          navLinks.forEach(function (x) { x.classList.remove("active"); });
          lnk.classList.add("active");
          moveActivePill(lnk);
        }
      });
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    onScroll();

    // ★ CARTOON ROCKET LAUNCH BACK-TO-TOP ★
    function triggerRocketTop() {
      if (scrollTopBtn) {
        var rect = scrollTopBtn.getBoundingClientRect();
        scrollTopBtn.classList.add("is-launching");
        if (rect.width > 0 && rect.height > 0) {
          spawnBurst(rect.left + rect.width / 2, rect.bottom - 4, 14, ["🔥", "✦", "★", "💨"]);
        }
        setTimeout(function () {
          scrollTopBtn.classList.remove("is-launching");
        }, 760);
      }
      if (Z.audio) Z.audio.playLaunch();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    // ★ CARTOON PARACHUTE DROP POD JUMP-TO-BOTTOM ★
    function triggerParachuteBottom() {
      if (scrollBottomBtn) {
        var rect = scrollBottomBtn.getBoundingClientRect();
        scrollBottomBtn.classList.add("is-diving");
        if (rect.width > 0 && rect.height > 0) {
          spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 12, ["🪂", "✦", "💫", "✨"]);
        }
        setTimeout(function () {
          scrollBottomBtn.classList.remove("is-diving");
        }, 760);
      }
      if (Z.audio) Z.audio.playParachute();
      var targetY = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
      window.scrollTo({ top: targetY, behavior: "smooth" });
    }

    if (scrollTopBtn) scrollTopBtn.addEventListener("click", triggerRocketTop);
    if (scrollBottomBtn) scrollBottomBtn.addEventListener("click", triggerParachuteBottom);

    window.ZBlog._scrollToTop = triggerRocketTop;
    window.ZBlog._scrollToBottom = triggerParachuteBottom;

    // IntersectionObserver Reveal + Hero safety fallback
    var reveals = document.querySelectorAll(".reveal-up");
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08, rootMargin: "0px 0px -30px 0px" });
      reveals.forEach(function (el) { io.observe(el); });
      setTimeout(function () {
        document.querySelectorAll("#hero .reveal-up").forEach(function (el) {
          el.classList.add("is-visible");
        });
      }, 950);
    } else {
      reveals.forEach(function (el) { el.classList.add("is-visible"); });
    }
  }

  /* ========================================================================
     5. BENTO DIGITAL STUDIO: CLOCK, VINYL SYNTH, MOTTO DECK, TOYBOX, HEATMAP
     ======================================================================== */
  function initBentoStudio() {
    // 5.1 Live Beijing Clock
    var clockEl = document.getElementById("live-clock");
    function tickClock() {
      if (!clockEl) return;
      try {
        var now = new Date();
        clockEl.textContent = now.toLocaleTimeString("zh-CN", {
          timeZone: "Asia/Shanghai",
          hour12: false,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit"
        });
      } catch (e) {
        clockEl.textContent = new Date().toTimeString().slice(0, 8);
      }
    }
    tickClock();
    setInterval(tickClock, 1000);

    // 5.2 Flying Paper Airplane Email Buttons
    document.querySelectorAll(".copy-email-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var email = btn.getAttribute("data-email") || SITE.email;
        copyToClipboard(email);
        if (Z.audio) Z.audio.playPaperPlane();
        var rect = btn.getBoundingClientRect();
        spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 12, ["✈️", "✦", "★"]);

        btn.classList.remove("is-flying");
        void btn.offsetWidth; // trigger reflow
        btn.classList.add("is-flying", "is-sent");

        var lbl = btn.querySelector(".plane-label");
        var origText = lbl ? lbl.textContent : "";
        if (lbl) lbl.textContent = "纸飞机已起飞 · 邮箱已复制 ✓";
        showToast("已复制邮箱：" + email, "✈️");

        setTimeout(function () {
          btn.classList.remove("is-flying", "is-sent");
          if (lbl) lbl.textContent = origText;
        }, 2100);
      });
    });

    // Open About Post quick link
    var aboutBtn = document.getElementById("open-about-post");
    if (aboutBtn) {
      aboutBtn.addEventListener("click", function () { openArticleReader("about-zixiang"); });
    }

    // 5.3 SFX Toggle in Navbar
    var sfxBtn = document.getElementById("sfx-toggle");
    if (sfxBtn) {
      sfxBtn.addEventListener("click", function () {
        var next = !(Z.audio && Z.audio.isSfxEnabled());
        if (Z.audio) Z.audio.setSfxEnabled(next);
        sfxBtn.setAttribute("aria-pressed", String(next));
        if (next && Z.audio) Z.audio.playSparkle();
        showToast(next ? "交互微音效已开启 🎵" : "交互微音效已静音 🔇", next ? "🎵" : "🔇");
      });
    }

    // 5.4 Cartoon Spinning Vinyl — NetEase Chill Playlists + iTunes Global Search + 6 Verified 24h Radios + Draggable Seek Bar
    var playBtn = document.getElementById("ambient-play-btn");
    var prevBtn = document.getElementById("music-prev-btn");
    var nextBtn = document.getElementById("music-next-btn");
    var vinylDeck = document.getElementById("vinyl-deck");
    var vinylLabel = document.getElementById("vinyl-label");
    var statusTag = document.getElementById("synth-status-tag");
    var seekRow = document.getElementById("music-seek-row");
    var seekSlider = document.getElementById("music-seek");
    var timeCurEl = document.getElementById("music-time-cur");
    var timeDurEl = document.getElementById("music-time-dur");
    var volSlider = document.getElementById("ambient-volume");
    var volLabel = document.getElementById("ambient-vol-label");
    var vizCanvas = document.getElementById("synth-visualizer");

    var srcTabs = document.querySelectorAll("#music-source-tabs .music-src-tab");
    var playlistPanel = document.getElementById("music-playlist-panel");
    var jukeboxPanel = document.getElementById("music-jukebox-panel");
    var radioPanel = document.getElementById("music-radio-panel");

    var plTags = document.querySelectorAll("#playlist-tags .jb-tag");
    var plList = document.getElementById("playlist-list");

    var jbForm = document.getElementById("jukebox-search-form");
    var jbInput = document.getElementById("jukebox-search-input");
    var jbTags = document.querySelectorAll("#jukebox-tags .jb-tag");
    var jbList = document.getElementById("jukebox-list");

    var stationBtns = document.querySelectorAll("#radio-station-grid .synth-mode-btn");
    var npText = document.getElementById("np-text");

    // 6 live-verified ad-free major-CDN chill radios (Origin & Referer CORS-safe!)
    var STATIONS = [
      { id: "rp_mellow",    name: "🌿 轻柔民谣", desc: "Radio Paradise Mellow（无广告 24h 轻柔民谣与放松金曲）", url: "https://stream.radioparadise.com/mellow-192" },
      { id: "classic_calm", name: "🎹 舒缓钢琴", desc: "Classic FM Calm（英国经典轻缓钢琴与学习古典）", url: "https://media-ssl.musicradio.com/ClassicFMCalmMP3" },
      { id: "smooth_chill", name: "🌊 轻松律动", desc: "Smooth Chill（伦敦 24h 轻电音与驰放氛围台）", url: "https://media-ssl.musicradio.com/ChillMP3" },
      { id: "fip_jazz",     name: "🎷 巴黎爵士", desc: "Radio France FIP Jazz（法国国营无广告爵士咖啡）", url: "https://icecast.radiofrance.fr/fipjazz-midfi.mp3" },
      { id: "fip_electro",  name: "🎧 迷幻轻电", desc: "Radio France FIP Electro（法国无广告氛围电子节拍）", url: "https://icecast.radiofrance.fr/fipelectro-midfi.mp3" },
      { id: "smooth_relax", name: "☕ 慵懒放松", desc: "Smooth Relax（温暖人声与午后轻松歌单）", url: "https://media-ssl.musicradio.com/SmoothRelaxMP3" }
    ];

    var musicState = {
      activeTab: "playlist",   // playlist | search | radio (visible tab)
      activeKind: "playlist",  // playlist | search | radio (currently playing source)
      stationIdx: 0,
      playlistId: "3136952023",
      playlistTracks: [],
      playlistIdx: -1,
      playlistCache: {},
      searchTracks: [],
      searchIdx: -1,
      searchLoaded: false,
      nowPlayingTitle: "",
      isSeeking: false,
      lastDuration: 0,
      consecutiveErrors: 0
    };

    function formatDur(sec) {
      var s = Math.max(0, Math.floor(Number(sec) || 0));
      return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    }

    function setVinylArtwork(imgUrl) {
      if (!vinylLabel) return;
      if (imgUrl) {
        vinylLabel.style.backgroundImage = 'url("' + String(imgUrl).replace(/"/g, '\\"') + '")';
        vinylLabel.innerHTML = "";
      } else {
        vinylLabel.style.backgroundImage = "";
        vinylLabel.innerHTML = "<span>Z</span>";
      }
    }

    function updateSeekUI(cur, dur, seekable) {
      if (!seekSlider || !seekRow) return;
      var isLive = musicState.activeKind === "radio";
      seekRow.classList.toggle("is-live", isLive);
      if (isLive) {
        seekSlider.disabled = true;
        seekSlider.value = 1000;
        seekSlider.style.setProperty("--seek-pct", "100%");
        seekRow.title = "实时电台直播流不支持快进，切到「免费歌单」或「全网搜歌」即可自由拖动进度条";
        if (timeCurEl) timeCurEl.textContent = formatDur(cur);
        if (timeDurEl) timeDurEl.textContent = "LIVE";
        return;
      }

      seekRow.title = seekable ? "拖动或点击进度条可自由跳转播放位置" : "播放歌曲后可自由拖动进度条";
      musicState.lastDuration = seekable ? dur : 0;
      seekSlider.disabled = !seekable;
      if (musicState.isSeeking) return;

      var pct = seekable && dur > 0 ? Math.max(0, Math.min(100, (cur / dur) * 100)) : 0;
      seekSlider.value = String(Math.round(pct * 10));
      seekSlider.style.setProperty("--seek-pct", pct.toFixed(2) + "%");
      if (timeCurEl) timeCurEl.textContent = formatDur(cur);
      if (timeDurEl) timeDurEl.textContent = seekable ? formatDur(dur) : "0:00";
    }

    function renderTrackList(container, tracks, kind, activeIdx) {
      if (!container) return;
      if (!tracks.length) {
        container.innerHTML = '<div class="jb-empty mono-muted">没找到相关歌曲，换个歌名或标签试试 ✨</div>';
        return;
      }
      container.innerHTML = "";
      tracks.forEach(function (tr, i) {
        var btn = document.createElement("button");
        btn.type = "button";
        var isCur = musicState.activeKind === kind && activeIdx === i;
        btn.className = "jb-track" + (isCur ? " active" : "");
        btn.innerHTML =
          '<span class="jb-track-main">' +
            '<span class="jb-track-title">' + escapeText(tr.title) + "</span>" +
            '<span class="jb-track-artist">' + escapeText(tr.artist) + "</span>" +
          "</span>" +
          '<span class="jb-track-dur">' + escapeText(tr.badge || "完整") + "</span>";
        btn.addEventListener("click", function () {
          playTrack(kind, i);
        });
        container.appendChild(btn);
      });
    }

    function refreshAllLists() {
      renderTrackList(plList, musicState.playlistTracks, "playlist", musicState.playlistIdx);
      if (musicState.searchLoaded) {
        renderTrackList(jbList, musicState.searchTracks, "search", musicState.searchIdx);
      }
    }

    function playTrack(kind, idx) {
      var list = kind === "playlist" ? musicState.playlistTracks : musicState.searchTracks;
      if (!list.length) return;
      var safeIdx = (idx + list.length) % list.length;
      musicState.activeKind = kind;
      if (kind === "playlist") {
        musicState.playlistIdx = safeIdx;
      } else {
        musicState.searchIdx = safeIdx;
      }
      var tr = list[safeIdx];
      setVinylArtwork(tr.artwork || "");
      musicState.nowPlayingTitle = tr.title + " — " + tr.artist;
      updateSeekUI(0, 0, false);
      if (statusTag) statusTag.textContent = "加载中：" + tr.title;
      if (Z.audio) Z.audio.playStream(tr.streamUrl);
      refreshAllLists();
    }

    function playStation(idx) {
      musicState.activeKind = "radio";
      musicState.stationIdx = (idx + STATIONS.length) % STATIONS.length;
      var st = STATIONS[musicState.stationIdx];
      stationBtns.forEach(function (b) {
        b.classList.toggle("active", b.getAttribute("data-station") === st.id);
      });
      setVinylArtwork("");
      musicState.nowPlayingTitle = st.name + " · 24h 直播";
      updateSeekUI(0, 0, false);
      if (npText) npText.textContent = st.desc;
      if (statusTag) statusTag.textContent = "正在连接 " + st.name + "...";
      if (Z.audio) Z.audio.playStream(st.url);
      refreshAllLists();
    }

    function loadNeteasePlaylist(pid, autoPlayFirst) {
      if (!plList) return;
      musicState.playlistId = pid;
      if (musicState.playlistCache[pid]) {
        musicState.playlistTracks = musicState.playlistCache[pid];
        musicState.playlistIdx = -1;
        renderTrackList(plList, musicState.playlistTracks, "playlist", musicState.playlistIdx);
        if (autoPlayFirst && musicState.playlistTracks.length) playTrack("playlist", 0);
        return;
      }
      plList.innerHTML = '<div class="jb-empty mono-muted">正在加载精选免费歌单...</div>';
      fetch("https://api.injahow.cn/meting/?type=playlist&id=" + encodeURIComponent(pid))
        .then(function (r) { return r.json(); })
        .then(function (data) {
          var arr = Array.isArray(data) ? data : [];
          var tracks = arr
            .filter(function (t) { return t && t.url && t.name; })
            .slice(0, 28)
            .map(function (t, i) {
              return {
                title: t.name || "Untitled",
                artist: t.artist || "未知歌手",
                artwork: t.pic || "",
                streamUrl: t.url,
                badge: "#" + String(i + 1).padStart(2, "0")
              };
            });
          musicState.playlistCache[pid] = tracks;
          if (musicState.playlistId !== pid) return;
          musicState.playlistTracks = tracks;
          musicState.playlistIdx = -1;
          renderTrackList(plList, tracks, "playlist", musicState.playlistIdx);
          if (autoPlayFirst && tracks.length) playTrack("playlist", 0);
        })
        .catch(function () {
          if (musicState.playlistId !== pid) return;
          plList.innerHTML = '<div class="jb-empty mono-muted">歌单加载受限，可切到「🔍 全网搜歌」或「📻 24h 电台」收听 🎧</div>';
        });
    }

    function searchItunesTracks(query) {
      if (!jbList) return;
      jbList.innerHTML = '<div class="jb-empty mono-muted">正在从 Apple 全球曲库极速搜歌...</div>';
      var q = encodeURIComponent(query || "久石让 纯音乐");
      fetch("https://itunes.apple.com/search?term=" + q + "&media=music&limit=14")
        .then(function (r) { return r.json(); })
        .then(function (json) {
          var list = (json && json.results) || [];
          musicState.searchTracks = list
            .filter(function (t) { return t && t.previewUrl && t.trackName; })
            .slice(0, 12)
            .map(function (t) {
              return {
                title: t.trackName,
                artist: t.artistName || "Unknown Artist",
                artwork: (t.artworkUrl100 || "").replace("100x100bb", "200x200bb"),
                streamUrl: t.previewUrl,
                badge: "30s 试听"
              };
            });
          musicState.searchIdx = -1;
          musicState.searchLoaded = true;
          renderTrackList(jbList, musicState.searchTracks, "search", musicState.searchIdx);
        })
        .catch(function () {
          jbList.innerHTML = '<div class="jb-empty mono-muted">搜索暂时连接失败，请切换「🎵 免费歌单」或「📻 24h 电台」🎧</div>';
        });
    }

    if (Z.audio) {
      Z.audio.onStateChange(function (status) {
        var playing = status === "playing";
        if (playBtn) playBtn.classList.toggle("is-playing", playing || status === "loading");
        if (vinylDeck) vinylDeck.classList.toggle("is-playing", playing);
        if (playing) musicState.consecutiveErrors = 0;
        if (!statusTag) return;

        if (status === "loading") {
          statusTag.textContent = "缓冲中 · 正在连接音乐流...";
        } else if (status === "playing") {
          var st = STATIONS[musicState.stationIdx];
          statusTag.textContent = musicState.nowPlayingTitle || (st ? st.name : "正在播放");
        } else if (status === "error") {
          // Auto-skip restricted tracks in playlists so playback keeps flowing smoothly
          if (musicState.activeKind === "playlist" && musicState.playlistTracks.length > 1 && musicState.consecutiveErrors < 3) {
            musicState.consecutiveErrors++;
            statusTag.textContent = "该曲目受版权限制 · 自动切下一首...";
            setTimeout(function () { playTrack("playlist", musicState.playlistIdx + 1); }, 350);
          } else {
            musicState.consecutiveErrors = 0;
            statusTag.textContent = "当前源连接失败 · 请点下一首或换台";
            showToast("当前音频流连接失败，试试切换下一首或换个音源 🎵", "⚠️");
          }
        } else {
          statusTag.textContent = "已暂停 · 点播放落下唱针";
        }
      });

      Z.audio.onEnded(function () {
        if (musicState.activeKind === "playlist" && musicState.playlistTracks.length > 0) {
          playTrack("playlist", musicState.playlistIdx + 1);
        } else if (musicState.activeKind === "search" && musicState.searchTracks.length > 0) {
          playTrack("search", musicState.searchIdx + 1);
        }
      });

      Z.audio.onTimeUpdate(function (cur, dur, seekable) {
        updateSeekUI(cur, dur, seekable);
      });
    }

    // Draggable Seek / Progress Bar Events
    if (seekSlider) {
      function startSeek() {
        if (seekSlider.disabled) return;
        musicState.isSeeking = true;
      }
      function endSeek() {
        musicState.isSeeking = false;
      }
      seekSlider.addEventListener("pointerdown", startSeek);
      seekSlider.addEventListener("mousedown", startSeek);
      seekSlider.addEventListener("touchstart", startSeek, { passive: true });
      seekSlider.addEventListener("pointerup", endSeek);
      seekSlider.addEventListener("mouseup", endSeek);
      seekSlider.addEventListener("touchend", endSeek);
      seekSlider.addEventListener("input", function () {
        if (seekSlider.disabled) return;
        var ratio = Math.max(0, Math.min(1, Number(seekSlider.value) / 1000));
        seekSlider.style.setProperty("--seek-pct", (ratio * 100).toFixed(2) + "%");
        if (timeCurEl && musicState.lastDuration > 0) {
          timeCurEl.textContent = formatDur(ratio * musicState.lastDuration);
        }
      });
      seekSlider.addEventListener("change", function () {
        if (seekSlider.disabled) return;
        var ratio = Math.max(0, Math.min(1, Number(seekSlider.value) / 1000));
        if (Z.audio && musicState.lastDuration > 0) {
          Z.audio.seekTo(ratio * musicState.lastDuration);
        }
        musicState.isSeeking = false;
      });
    }

    if (playBtn) {
      playBtn.addEventListener("click", function () {
        if (!Z.audio) return;
        if (Z.audio.isPlaying()) {
          Z.audio.pauseStream();
          return;
        }
        // Resume existing paused track if any
        var info = Z.audio.getTimeInfo();
        if (musicState.activeKind === "playlist" && musicState.playlistIdx >= 0 && musicState.playlistTracks[musicState.playlistIdx]) {
          Z.audio.resumeOrPlay(musicState.playlistTracks[musicState.playlistIdx].streamUrl);
        } else if (musicState.activeKind === "search" && musicState.searchIdx >= 0 && musicState.searchTracks[musicState.searchIdx]) {
          Z.audio.resumeOrPlay(musicState.searchTracks[musicState.searchIdx].streamUrl);
        } else if (musicState.activeTab === "radio") {
          playStation(musicState.stationIdx);
          showToast("唱针落下 · 正在连线「" + STATIONS[musicState.stationIdx].name + "」", "📻");
        } else if (musicState.activeTab === "search" && musicState.searchTracks.length > 0) {
          playTrack("search", 0);
        } else if (musicState.playlistTracks.length > 0) {
          playTrack("playlist", 0);
          showToast("唱针落下 · 正在播放轻松歌单（支持拖动进度条）", "💿");
          if (info.currentTime === 0) sayMascot("黑胶已启动 🎧 现在支持拖动进度条、中英文搜歌和 6 个无广告电台哦！");
        } else {
          loadNeteasePlaylist(musicState.playlistId, true);
        }
      });
    }

    function stepTrack(delta) {
      if (musicState.activeKind === "playlist" && musicState.playlistTracks.length > 0) {
        playTrack("playlist", (musicState.playlistIdx < 0 ? 0 : musicState.playlistIdx) + delta);
      } else if (musicState.activeKind === "search" && musicState.searchTracks.length > 0) {
        playTrack("search", (musicState.searchIdx < 0 ? 0 : musicState.searchIdx) + delta);
      } else if (musicState.activeKind === "radio" || musicState.activeTab === "radio") {
        playStation(musicState.stationIdx + delta);
      } else if (musicState.playlistTracks.length > 0) {
        playTrack("playlist", 0);
      }
    }

    if (prevBtn) prevBtn.addEventListener("click", function () { stepTrack(-1); });
    if (nextBtn) nextBtn.addEventListener("click", function () { stepTrack(1); });

    stationBtns.forEach(function (sb) {
      sb.addEventListener("click", function () {
        var id = sb.getAttribute("data-station");
        var idx = STATIONS.findIndex(function (s) { return s.id === id; });
        if (idx !== -1) playStation(idx);
      });
    });

    plTags.forEach(function (tag) {
      tag.addEventListener("click", function () {
        plTags.forEach(function (t) { t.classList.remove("active"); });
        tag.classList.add("active");
        var pid = tag.getAttribute("data-pid") || "3136952023";
        loadNeteasePlaylist(pid, false);
        if (Z.audio) Z.audio.playTick();
      });
    });

    srcTabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        var src = tab.getAttribute("data-src");
        musicState.activeTab = src;
        srcTabs.forEach(function (t) {
          var act = t === tab;
          t.classList.toggle("active", act);
          t.setAttribute("aria-selected", String(act));
        });
        if (playlistPanel) playlistPanel.hidden = src !== "playlist";
        if (jukeboxPanel) jukeboxPanel.hidden = src !== "search";
        if (radioPanel) radioPanel.hidden = src !== "radio";
        if (src === "search" && !musicState.searchLoaded) {
          searchItunesTracks("久石让 纯音乐");
        }
        if (Z.audio) Z.audio.playTick();
      });
    });

    if (jbForm) {
      jbForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var q = jbInput ? jbInput.value.trim() : "";
        if (!q) return;
        jbTags.forEach(function (t) { t.classList.remove("active"); });
        searchItunesTracks(q);
      });
    }

    jbTags.forEach(function (tag) {
      tag.addEventListener("click", function () {
        jbTags.forEach(function (t) { t.classList.remove("active"); });
        tag.classList.add("active");
        var q = tag.getAttribute("data-q") || "久石让 纯音乐";
        if (jbInput) jbInput.value = "";
        searchItunesTracks(q);
        if (Z.audio) Z.audio.playTick();
      });
    });

    if (volSlider) {
      volSlider.addEventListener("input", function () {
        var v = Number(volSlider.value);
        if (volLabel) volLabel.textContent = v + "%";
        if (Z.audio) Z.audio.setVolume(v / 100);
      });
    }

    // Pre-populate default chill playlist so songs are immediately ready to pick
    loadNeteasePlaylist(musicState.playlistId, false);

    // Live Wave Bars Visualizer (real FFT beat response + lively fallback when streaming)
    if (vizCanvas) {
      var vctx = vizCanvas.getContext("2d");
      var freqBuf = new Uint8Array(32);
      var phase = 0;

      function drawViz() {
        if (document.hidden) {
          requestAnimationFrame(drawViz);
          return;
        }
        var vr = vizCanvas.getBoundingClientRect();
        if (vr.bottom < -60 || vr.top > window.innerHeight + 60) {
          requestAnimationFrame(drawViz);
          return;
        }
        var w = vizCanvas.width, h = vizCanvas.height;
        vctx.clearRect(0, 0, w, h);
        var hasFFT = Z.audio && Z.audio.getFrequencyData(freqBuf);
        var playing = Z.audio && Z.audio.isPlaying();
        phase += playing ? 0.11 : 0.045;
        var bars = 24;
        var barW = (w - 24) / bars;

        for (var i = 0; i < bars; i++) {
          var val;
          if (hasFFT) {
            val = freqBuf[i] / 255;
          } else if (playing) {
            val = 0.28 + Math.abs(Math.sin(phase + i * 0.42)) * 0.48 + Math.abs(Math.cos(phase * 1.3 - i * 0.27)) * 0.18;
          } else {
            val = 0.14 + Math.sin(phase + i * 0.45) * 0.08 + Math.cos(phase * 0.7 - i * 0.3) * 0.05;
          }
          var bh = Math.max(4, val * (h - 22));
          var x = 12 + i * barW;
          var y = (h - 14 - bh) * 0.5 + 4;
          var grad = vctx.createLinearGradient(0, y, 0, y + bh);
          grad.addColorStop(0, "#38bdf8");
          grad.addColorStop(0.55, "#818cf8");
          grad.addColorStop(1, "#34d399");
          vctx.fillStyle = grad;
          vctx.beginPath();
          if (vctx.roundRect) {
            vctx.roundRect(x + 1.5, y, Math.max(2.5, barW - 4), bh, 4);
          } else {
            vctx.rect(x + 1.5, y, Math.max(2.5, barW - 4), bh);
          }
          vctx.fill();
        }
        requestAnimationFrame(drawViz);
      }
      requestAnimationFrame(drawViz);
    }

    // 5.5 Interactive 3D Motto Card Stack
    var deckEl = document.getElementById("motto-deck");
    var nextMottoBtn = document.getElementById("next-motto-btn");
    var mottoCounter = document.getElementById("motto-counter");

    function renderMottoDeck() {
      if (!deckEl || MOTTOS.length === 0) return;
      deckEl.innerHTML = "";
      for (var offset = 2; offset >= 0; offset--) {
        var idx = (state.mottoIdx + offset) % MOTTOS.length;
        var item = MOTTOS[idx];
        var card = document.createElement("div");
        card.className = "motto-card-item";
        card.setAttribute("data-pos", String(offset));
        card.innerHTML =
          '<span class="motto-quote-mark">“</span>' +
          '<p class="motto-text">' + item.text + "</p>" +
          '<span class="motto-tag">' + item.tag + "</span>";
        deckEl.appendChild(card);
      }
      if (mottoCounter) {
        mottoCounter.textContent =
          String(state.mottoIdx + 1).padStart(2, "0") + " / " + String(MOTTOS.length).padStart(2, "0");
      }
    }

    function flipMottoCard() {
      if (!deckEl) return;
      var top = deckEl.querySelector('.motto-card-item[data-pos="0"]');
      if (top) top.classList.add("is-flinging");
      if (Z.audio) Z.audio.playTick();
      setTimeout(function () {
        state.mottoIdx = (state.mottoIdx + 1) % MOTTOS.length;
        renderMottoDeck();
      }, 220);
    }

    renderMottoDeck();
    if (deckEl) {
      deckEl.addEventListener("click", flipMottoCard);
      deckEl.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flipMottoCard(); }
      });
    }
    if (nextMottoBtn) nextMottoBtn.addEventListener("click", flipMottoCard);

    // 5.6 ★ 3D ARCADE WARP LEVER & OVERDRIVE MODE ★
    var arcadeSwitch = document.getElementById("warp-arcade-switch");
    var arcadeLabel = document.getElementById("warp-arcade-label");
    var overdriveBtn = document.getElementById("overdrive-btn");

    function setOverdrive(enabled, originEl) {
      state.overdrive = !!enabled;
      document.body.classList.toggle("overdrive-mode", state.overdrive);
      if (bgController) bgController.setOverdrive(state.overdrive);
      if (arcadeSwitch) arcadeSwitch.setAttribute("aria-checked", String(state.overdrive));
      if (arcadeLabel) arcadeLabel.textContent = state.overdrive ? "WARP ⚡" : "NORMAL";
      if (Z.audio) state.overdrive ? Z.audio.playSparkle() : Z.audio.playClick();

      if (state.overdrive) {
        var rect = (originEl || arcadeSwitch || document.body).getBoundingClientRect();
        spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 22, ["⚡", "✦", "★", "🌌"]);
        if (Z.stardustClock) Z.stardustClock.scatter({ silent: true });
        showToast("星海超频模式已激活 ⚡ 粒子引力加速！", "⚡");
        sayMascot("哇哦！超频引擎启动，满屏星图都在加速跃迁 🚀");
      } else {
        showToast("已恢复标准巡航速度", "◈");
      }
    }

    if (arcadeSwitch) {
      arcadeSwitch.addEventListener("click", function () { setOverdrive(!state.overdrive, arcadeSwitch); });
    }
    if (overdriveBtn) {
      overdriveBtn.addEventListener("click", function () { setOverdrive(!state.overdrive, overdriveBtn); });
    }

    // Expose globally for terminal & command palette
    window.ZBlog._setOverdrive = setOverdrive;

    // 5.7 ★ UI/UX STUDIO ELASTIC RUBBER-BAND SLIDER ★
    var elasticWrap = document.getElementById("elastic-slider-wrap");
    var elasticTrack = document.getElementById("elastic-track");
    var elasticFill = document.getElementById("elastic-fill");
    var elasticThumb = document.getElementById("elastic-thumb");
    var elasticLabel = document.getElementById("elastic-val-label");
    var leftIcon = elasticWrap ? elasticWrap.querySelector(".elastic-icon.left") : null;
    var rightIcon = elasticWrap ? elasticWrap.querySelector(".elastic-icon.right") : null;

    if (elasticTrack && elasticWrap) {
      var draggingElastic = false;
      var elasticPct = 35;

      function applyElastic(pct, overflow) {
        elasticPct = Math.max(0, Math.min(100, pct));
        var speed = 0.3 + (elasticPct / 100) * 3.2; // 0.3x to 3.5x
        if (elasticFill) elasticFill.style.width = elasticPct + "%";
        if (elasticThumb) elasticThumb.style.left = elasticPct + "%";
        if (elasticLabel) elasticLabel.textContent = speed.toFixed(1) + "x";
        elasticTrack.setAttribute("aria-valuenow", String(Math.round(elasticPct)));
        if (bgController) bgController.setSpeed(speed);

        // Rubber-band stretch past left/right boundaries!
        var stretch = Math.min(0.18, Math.abs(overflow) * 0.0022);
        var shift = Math.max(-14, Math.min(14, overflow * 0.16));
        elasticTrack.style.transform = "translateX(" + shift.toFixed(1) + "px) scaleX(" + (1 + stretch).toFixed(3) + ")";
        if (leftIcon) leftIcon.style.transform = overflow < -4 ? "scale(1.38) rotate(-14deg)" : "";
        if (rightIcon) rightIcon.style.transform = overflow > 4 ? "scale(1.38) rotate(14deg)" : "";
      }

      function handleElasticMove(clientX) {
        var rect = elasticTrack.getBoundingClientRect();
        var rawPx = clientX - rect.left;
        var overflow = rawPx < 0 ? rawPx : rawPx > rect.width ? rawPx - rect.width : 0;
        var pct = (rawPx / Math.max(1, rect.width)) * 100;
        applyElastic(pct, overflow);
      }

      elasticTrack.addEventListener("pointerdown", function (e) {
        draggingElastic = true;
        elasticWrap.classList.add("is-dragging");
        elasticTrack.setPointerCapture(e.pointerId);
        handleElasticMove(e.clientX);
        if (Z.audio) Z.audio.playTick();
      });

      elasticTrack.addEventListener("pointermove", function (e) {
        if (!draggingElastic) return;
        handleElasticMove(e.clientX);
      });

      function endElastic() {
        if (!draggingElastic) return;
        draggingElastic = false;
        elasticWrap.classList.remove("is-dragging");
        elasticTrack.style.transform = "";
        if (leftIcon) leftIcon.style.transform = "";
        if (rightIcon) rightIcon.style.transform = "";
      }

      elasticTrack.addEventListener("pointerup", endElastic);
      elasticTrack.addEventListener("pointercancel", endElastic);
    }

    // 5.8 ★ TACTILE 3D MECHANICAL KEYCAP CONFETTI BUTTON ★
    var keycapBtn = document.getElementById("confetti-keycap-btn");
    var keycapCount = document.getElementById("keycap-count");
    if (keycapCount) keycapCount.textContent = String(state.keycapClicks);

    if (keycapBtn) {
      keycapBtn.addEventListener("click", function () {
        state.keycapClicks++;
        if (keycapCount) keycapCount.textContent = String(state.keycapClicks);
        try { localStorage.setItem("zblog-keycaps", String(state.keycapClicks)); } catch (e) {}
        var rect = keycapBtn.getBoundingClientRect();
        spawnBurst(rect.left + rect.width / 2, rect.top + 8, 18, ["🎉", "✦", "★", "⚡", "♥", "❖"]);
        if (Z.audio) Z.audio.playClap(state.keycapClicks);
        if (state.keycapClicks % 10 === 0) {
          showToast("连击成就解锁：已发射 " + state.keycapClicks + " 次灵感烟花！🎉", "🏆");
        }
      });
    }

    // 5.9 Interactive 18-Week Activity Heatmap
    var hmGrid = document.getElementById("heatmap-grid");
    var hmTooltip = document.getElementById("heatmap-tooltip");
    var hmSummary = document.getElementById("heatmap-summary");
    var hmTabs = document.querySelectorAll("#heatmap-mode-tabs .seg-btn");
    var hmMode = "all";

    function seededLevel(dayIndex, mode) {
      var seed = (dayIndex * 37 + (mode === "papers" ? 13 : mode === "code" ? 29 : 7)) % 97;
      var boost = dayIndex > 100 ? 1 : 0; // more active recently!
      if (seed < 24) return Math.min(4, 0 + boost);
      if (seed < 48) return 1;
      if (seed < 72) return 2;
      if (seed < 88) return 3;
      return 4;
    }

    function renderHeatmap() {
      if (!hmGrid) return;
      hmGrid.innerHTML = "";
      var totalDays = 126; // 18 weeks
      var today = new Date();
      var totalScore = 0;
      var frag = document.createDocumentFragment();

      for (var d = totalDays - 1; d >= 0; d--) {
        var date = new Date(today.getTime() - d * 86400000);
        var dateStr = date.toISOString().slice(0, 10);
        var lv = seededLevel(totalDays - d, hmMode);
        totalScore += lv;

        var cell = document.createElement("div");
        cell.className = "hm-cell lv-" + lv;
        cell.setAttribute("data-date", dateStr);
        cell.setAttribute("data-lv", String(lv));
        frag.appendChild(cell);
      }
      hmGrid.appendChild(frag);

      if (hmSummary) {
        var desc = hmMode === "papers" ? "篇论文笔记脉冲" : hmMode === "code" ? "次实验提交脉冲" : "次综合学习记录";
        hmSummary.textContent = "过去 18 周累计 " + totalScore + " " + desc;
      }
    }

    // Single delegated listeners on hmGrid (eliminates 126+ duplicate listeners on tab switches!)
    if (hmGrid) {
      hmGrid.addEventListener("pointerover", function (ev) {
        if (!hmTooltip) return;
        var target = ev.target.closest(".hm-cell");
        if (!target) return;
        var dt = target.getAttribute("data-date");
        var l = Number(target.getAttribute("data-lv"));
        var unit = hmMode === "papers" ? " 篇论文精读" : hmMode === "code" ? " 次代码实验" : " 次学习输出";
        hmTooltip.textContent = dt + " · " + (l === 0 ? "休整充电" : l + unit);
        hmTooltip.hidden = false;
        hmTooltip.style.left = (target.offsetLeft + 7) + "px";
        hmTooltip.style.top = (target.offsetTop - 4) + "px";
      });
      hmGrid.addEventListener("pointerleave", function () {
        if (hmTooltip) hmTooltip.hidden = true;
      });
    }

    renderHeatmap();
    hmTabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        hmTabs.forEach(function (t) {
          t.classList.remove("active");
          t.setAttribute("aria-selected", "false");
        });
        tab.classList.add("active");
        tab.setAttribute("aria-selected", "true");
        hmMode = tab.getAttribute("data-mode") || "all";
        renderHeatmap();
        if (Z.audio) Z.audio.playTick();
      });
    });
  }

  /* ========================================================================
     6. ARTICLES ARCHIVE — 3D COVER FLOW, FOLDER-TAB GRID & TIMELINE
     ======================================================================== */
  var catPillsWrap = document.getElementById("category-pills");
  var datePillsWrap = document.getElementById("date-pills");
  var articlesWrap = document.getElementById("articles-container");
  var cfControls = document.getElementById("coverflow-controls");
  var cfDots = document.getElementById("cf-dots");
  var cfPrev = document.getElementById("cf-prev-btn");
  var cfNext = document.getElementById("cf-next-btn");
  var searchInput = document.getElementById("article-search-input");
  var searchClearBtn = document.getElementById("search-clear-btn");
  var sortSelect = document.getElementById("article-sort-select");
  var matchTextEl = document.getElementById("archive-match-text");
  var resetFilterBtn = document.getElementById("reset-filter-btn");
  var bookmarkFilterBtn = document.getElementById("bookmark-filter-btn");
  var bookmarkCountBadge = document.getElementById("bookmark-count-badge");
  var viewBtns = document.querySelectorAll(".view-btn");

  function getPostClaps(post) {
    return (post.initialClaps || 0) + (state.claps[post.slug] || 0);
  }

  function getPostTimestamp(post) {
    if (post.publishedAt) {
      var ts = Date.parse(post.publishedAt);
      if (!isNaN(ts)) return ts;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(post.date || "")) {
      var dt = Date.parse(post.date + "T12:00:00+08:00");
      if (!isNaN(dt)) return dt;
    }
    return 0;
  }

  function formatDateDisplay(dateStr, includeYear) {
    var m = String(dateStr || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return dateStr || "未标注日期";
    var y = m[1], mo = String(Number(m[2])), d = String(Number(m[3]));
    return includeYear ? (y + "年" + mo + "月" + d + "日") : (mo + "月" + d + "日");
  }

  function buildPostDateTokens(post) {
    var dStr = String(post.date || "");
    var tokens = [dStr];
    var m = dStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) {
      var y = m[1], mm = m[2], dd = m[3];
      var mNum = String(Number(mm)), dNum = String(Number(dd));
      tokens.push(
        y + "/" + mm + "/" + dd, y + "." + mm + "." + dd,
        y + "年" + mm + "月" + dd + "日", y + "年" + mm + "月" + dd + "号",
        y + "年" + mNum + "月" + dNum + "日", y + "年" + mNum + "月" + dNum + "号",
        mm + "-" + dd, mm + "/" + dd, mm + "." + dd,
        mNum + "-" + dNum, mNum + "/" + dNum, mNum + "." + dNum,
        mm + "月" + dd + "日", mm + "月" + dd + "号", mm + "月" + dd,
        mNum + "月" + dNum + "日", mNum + "月" + dNum + "号", mNum + "月" + dNum,
        mNum + "月", y + "年" + mNum + "月", y + "年"
      );
    }
    var numId = String(Number(post.id || 0));
    tokens.push(post.id || "", "#" + (post.id || ""), "第" + numId + "篇", "第" + (post.id || "") + "篇");
    return tokens.join(" ").toLowerCase();
  }

  function matchSmartQuery(post, rawQuery) {
    var q = String(rawQuery || "").trim().toLowerCase();
    if (!q) return { matched: true, bodyOnly: false, terms: [] };
    var terms = q.split(/\s+/).filter(Boolean);

    var metaHay = (
      post.title + " " +
      post.excerpt + " " +
      post.category + " " +
      (post.tags || []).join(" ") + " " +
      buildPostDateTokens(post)
    ).toLowerCase();
    var bodyHay = String(post.content || "").toLowerCase();
    var bodyHit = false;

    for (var i = 0; i < terms.length; i++) {
      var term = terms[i];
      var inMeta = metaHay.indexOf(term) !== -1;
      var inBody = !inMeta && bodyHay.indexOf(term) !== -1;
      if (!inMeta && !inBody) {
        return { matched: false, bodyOnly: false, terms: terms };
      }
      if (inBody) bodyHit = true;
    }
    return { matched: true, bodyOnly: bodyHit, terms: terms };
  }

  function escapeText(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function highlightTerms(text, terms) {
    var safe = escapeText(text);
    if (!terms || terms.length === 0) return safe;
    var uniq = [];
    terms.forEach(function (t) {
      if (t && t.length >= 1 && uniq.indexOf(t) === -1) uniq.push(t);
    });
    if (uniq.length === 0) return safe;
    uniq.sort(function (a, b) { return b.length - a.length; });
    var pattern = uniq.map(function (t) {
      return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }).join("|");
    return safe.replace(new RegExp("(" + pattern + ")", "gi"), '<mark class="search-hit">$1</mark>');
  }

  function sortPosts(list) {
    var mode = state.sortBy || "date-desc";
    return list.slice().sort(function (a, b) {
      if (mode === "date-asc") return getPostTimestamp(a) - getPostTimestamp(b);
      if (mode === "id-asc") return (Number(a.id) || 0) - (Number(b.id) || 0);
      if (mode === "id-desc") return (Number(b.id) || 0) - (Number(a.id) || 0);
      if (mode === "claps-desc") return getPostClaps(b) - getPostClaps(a);
      if (mode === "read-asc") return (a.readMinutes || 5) - (b.readMinutes || 5);
      return getPostTimestamp(b) - getPostTimestamp(a); // default date-desc
    });
  }

  function buildCoverArtSVG(motif) {
    if (motif === "network") {
      return '<svg class="card-cover-svg" viewBox="0 0 360 160" preserveAspectRatio="xMidYMid slice"><g stroke="rgba(255,255,255,0.55)" stroke-width="1.4" fill="none"><line x1="40" y1="120" x2="120" y2="55"/><line x1="120" y1="55" x2="210" y2="105"/><line x1="210" y1="105" x2="305" y2="42"/><line x1="120" y1="55" x2="245" y2="35"/><line x1="245" y1="35" x2="305" y2="42"/><line x1="210" y1="105" x2="290" y2="132"/></g><g fill="#ffffff"><circle cx="40" cy="120" r="5"/><circle cx="120" cy="55" r="7"/><circle cx="210" cy="105" r="6"/><circle cx="245" cy="35" r="4.5"/><circle cx="305" cy="42" r="7"/><circle cx="290" cy="132" r="4.5"/></g></svg>';
    }
    if (motif === "orbit") {
      return '<svg class="card-cover-svg" viewBox="0 0 360 160" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke="rgba(255,255,255,0.45)"><ellipse cx="220" cy="80" rx="110" ry="42" transform="rotate(-14 220 80)"/><ellipse cx="220" cy="80" rx="76" ry="28" transform="rotate(20 220 80)"/><circle cx="220" cy="80" r="14" fill="rgba(255,255,255,0.22)"/></g><circle cx="122" cy="96" r="5" fill="#ffffff"/><circle cx="292" cy="56" r="6" fill="#fde047"/></svg>';
    }
    if (motif === "prism") {
      return '<svg class="card-cover-svg" viewBox="0 0 360 160" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke="rgba(255,255,255,0.5)" stroke-width="1.5"><polygon points="220,22 295,132 145,132"/><polygon points="220,48 272,124 168,124" opacity="0.6"/><line x1="60" y1="90" x2="180" y2="90"/><line x1="255" y1="78" x2="345" y2="50"/><line x1="262" y1="94" x2="345" y2="108"/></g></svg>';
    }
    if (motif === "constellation") {
      return '<svg class="card-cover-svg" viewBox="0 0 360 160" preserveAspectRatio="xMidYMid slice"><g stroke="rgba(255,255,255,0.4)" stroke-dasharray="4 4" fill="none"><path d="M50 115 L125 65 L205 90 L285 38 L330 88"/></g><g fill="#ffffff"><circle cx="50" cy="115" r="4"/><circle cx="125" cy="65" r="6"/><circle cx="205" cy="90" r="5"/><circle cx="285" cy="38" r="7"/><circle cx="330" cy="88" r="4"/></g></svg>';
    }
    return '<svg class="card-cover-svg" viewBox="0 0 360 160" preserveAspectRatio="xMidYMid slice"><g fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1.6"><path d="M0 110 Q90 55 180 95 T360 72"/><path d="M0 132 Q90 80 180 118 T360 96" opacity="0.6"/><path d="M0 88 Q90 35 180 72 T360 48" opacity="0.35"/></g></svg>';
  }

  function getFilteredPosts() {
    var matched = POSTS.filter(function (p) {
      if (state.activeCategory !== "全部" && p.category !== state.activeCategory) return false;
      if (state.activeDate !== "全部" && p.date !== state.activeDate) return false;
      if (state.onlyBookmarks && state.bookmarks.indexOf(p.slug) === -1) return false;
      if (state.searchQuery.trim()) {
        if (!matchSmartQuery(p, state.searchQuery).matched) return false;
      }
      return true;
    });
    return sortPosts(matched);
  }

  function renderDatePills() {
    if (!datePillsWrap) return;
    var counts = {};
    var dates = [];
    var years = {};
    POSTS.forEach(function (p) {
      var d = p.date || "未标注";
      if (!counts[d]) {
        counts[d] = 0;
        dates.push(d);
      }
      counts[d]++;
      var ym = d.match(/^(\d{4})-/);
      if (ym) years[ym[1]] = true;
    });

    // Sort dated chips chronologically descending; keep non-ISO labels like "持续更新" at end
    dates.sort(function (a, b) {
      var isoA = /^\d{4}-\d{2}-\d{2}$/.test(a);
      var isoB = /^\d{4}-\d{2}-\d{2}$/.test(b);
      if (isoA && isoB) return b.localeCompare(a);
      if (isoA) return -1;
      if (isoB) return 1;
      return a.localeCompare(b);
    });

    var multiYear = Object.keys(years).length > 1;
    datePillsWrap.innerHTML = "";

    var allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "date-pill" + (state.activeDate === "全部" ? " active" : "");
    allBtn.innerHTML = '<span>🗓 全部日期</span><span class="d-cnt">' + POSTS.length + "</span>";
    allBtn.addEventListener("click", function () {
      state.activeDate = "全部";
      state.coverflowIdx = 0;
      renderDatePills();
      renderArticles();
      if (Z.audio) Z.audio.playTick();
    });
    datePillsWrap.appendChild(allBtn);

    dates.forEach(function (d) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "date-pill" + (state.activeDate === d ? " active" : "");
      var label = /^\d{4}-\d{2}-\d{2}$/.test(d) ? formatDateDisplay(d, multiYear) : "📌 " + d;
      btn.innerHTML = "<span>" + label + '</span><span class="d-cnt">' + counts[d] + "</span>";
      btn.addEventListener("click", function () {
        state.activeDate = state.activeDate === d ? "全部" : d;
        state.coverflowIdx = 0;
        renderDatePills();
        renderArticles();
        if (Z.audio) Z.audio.playTick();
      });
      datePillsWrap.appendChild(btn);
    });
  }

  function updateArchiveStatusBar(filteredCount) {
    var hasFilter =
      state.activeCategory !== "全部" ||
      state.activeDate !== "全部" ||
      state.onlyBookmarks ||
      state.searchQuery.trim() !== "";

    if (searchClearBtn) searchClearBtn.hidden = state.searchQuery.trim() === "";
    if (resetFilterBtn) resetFilterBtn.hidden = !hasFilter;

    if (matchTextEl) {
      if (!hasFilter) {
        matchTextEl.textContent = "共 " + filteredCount + " 篇文章";
      } else {
        var parts = [];
        if (state.activeCategory !== "全部") parts.push(state.activeCategory);
        if (state.activeDate !== "全部") parts.push(formatDateDisplay(state.activeDate, false));
        if (state.onlyBookmarks) parts.push("收藏夹");
        if (state.searchQuery.trim()) parts.push("“" + state.searchQuery.trim() + "”");
        matchTextEl.textContent = "找到 " + filteredCount + " 篇 · " + parts.join(" + ");
      }
    }
  }

  function renderCategoryPills() {
    if (!catPillsWrap) return;
    var counts = { "全部": POSTS.length };
    var cats = ["全部"];
    POSTS.forEach(function (p) {
      if (!counts[p.category]) {
        counts[p.category] = 0;
        cats.push(p.category);
      }
      counts[p.category]++;
    });

    catPillsWrap.innerHTML = "";
    cats.forEach(function (c) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cat-pill" + (state.activeCategory === c ? " active" : "");
      btn.innerHTML = "<span>" + c + '</span><span class="cnt">' + counts[c] + "</span>";
      btn.addEventListener("click", function () {
        state.activeCategory = c;
        state.coverflowIdx = 0;
        renderCategoryPills();
        renderArticles();
        if (Z.audio) Z.audio.playTick();
      });
      catPillsWrap.appendChild(btn);
    });
  }

  function updateCoverFlowLayout(filtered) {
    if (!articlesWrap) return;
    var cards = articlesWrap.querySelectorAll(".article-card");
    var len = filtered.length;
    if (len === 0) return;
    state.coverflowIdx = Math.max(0, Math.min(len - 1, state.coverflowIdx));

    cards.forEach(function (card, idx) {
      var offset = idx - state.coverflowIdx;
      var abs = Math.abs(offset);
      card.style.setProperty("--cf-offset", String(offset));
      card.style.setProperty("--cf-abs", String(abs));
      card.classList.toggle("is-center", offset === 0);
      card.classList.toggle("is-hidden-slot", abs > 2);
    });

    if (cfDots) {
      cfDots.innerHTML = "";
      filtered.forEach(function (_, idx) {
        var dot = document.createElement("button");
        dot.type = "button";
        dot.className = "cf-dot" + (idx === state.coverflowIdx ? " active" : "");
        dot.setAttribute("aria-label", "切换到第 " + (idx + 1) + " 篇");
        dot.addEventListener("click", function () {
          state.coverflowIdx = idx;
          updateCoverFlowLayout(filtered);
          if (Z.audio) Z.audio.playTick();
        });
        cfDots.appendChild(dot);
      });
    }
  }

  function createArticleCardElement(post, matchInfo) {
    var saved = state.bookmarks.indexOf(post.slug) !== -1;
    var terms = matchInfo ? matchInfo.terms : [];
    var card = document.createElement("article");
    card.className = "article-card spotlight-card";
    card.setAttribute("data-cursor", "READ");
    card.innerHTML =
      '<div class="card-folder-banner" style="--cover-bg:' + post.coverGradient + '">' +
        buildCoverArtSVG(post.coverMotif) +
        '<div class="folder-top-row">' +
          '<span class="folder-num-tab">' + post.id + "</span>" +
          '<button type="button" class="card-bookmark-mini' + (saved ? " is-saved" : "") + '" aria-label="收藏文章" title="收藏文章">' +
            '<svg width="14" height="14" viewBox="0 0 24 24" fill="' + (saved ? "currentColor" : "none") + '" stroke="currentColor" stroke-width="2"><path d="m19 21-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>' +
          "</button>" +
        "</div>" +
        '<span class="card-cat-badge">' + post.category + "</span>" +
      "</div>" +
      '<div class="article-body">' +
        '<div class="article-meta-line"><span>' + post.date + "</span><span>·</span><span>" + post.readTime + "</span></div>" +
        '<h3 class="article-card-title">' + highlightTerms(post.title, terms) + "</h3>" +
        '<p class="article-excerpt">' + highlightTerms(post.excerpt, terms) + "</p>" +
        (matchInfo && matchInfo.bodyOnly ? '<span class="body-match-badge">✦ 正文命中搜索词</span>' : "") +
        '<div class="article-tags">' +
          post.tags.map(function (t) { return '<span class="tag-chip">#' + highlightTerms(t, terms) + "</span>"; }).join("") +
        "</div>" +
        '<div class="article-foot">' +
          '<span class="article-claps">👏 ' + getPostClaps(post) + "</span>" +
          '<span class="read-more-link">阅读全文 <span>→</span></span>' +
        "</div>" +
      "</div>";

    var bmBtn = card.querySelector(".card-bookmark-mini");
    bmBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      toggleBookmark(post.slug);
    });

    card.addEventListener("click", function () {
      if (state.viewMode === "coverflow") return; // container handler below
      openArticleReader(post.slug);
    });

    return card;
  }

  function renderArticles() {
    if (!articlesWrap) return;
    var filtered = getFilteredPosts();
    if (bookmarkCountBadge) bookmarkCountBadge.textContent = String(state.bookmarks.length);
    updateArchiveStatusBar(filtered.length);

    articlesWrap.className = "articles-container view-" + state.viewMode;
    articlesWrap.innerHTML = "";

    if (cfControls) {
      cfControls.hidden = state.viewMode !== "coverflow" || filtered.length <= 1;
    }

    if (filtered.length === 0) {
      articlesWrap.innerHTML =
        '<div class="empty-state"><p>没有找到符合条件的文章，试试清空关键词（支持输入如「12月11号」「GNN」「DeepSeek」）或点击上方重置筛选 ✨</p></div>';
      return;
    }

    // In Timeline List View with Date Sorting, group articles cleanly by publication date!
    var groupByDate = state.viewMode === "list" && (state.sortBy === "date-desc" || state.sortBy === "date-asc");

    if (groupByDate) {
      var groups = [];
      var map = {};
      filtered.forEach(function (post) {
        var key = post.date || "未标注";
        if (!map[key]) {
          map[key] = { date: key, posts: [] };
          groups.push(map[key]);
        }
        map[key].posts.push(post);
      });

      groups.forEach(function (grp) {
        var sec = document.createElement("div");
        sec.className = "timeline-group";
        var head = document.createElement("div");
        head.className = "timeline-group-head";
        var niceDate = /^\d{4}-\d{2}-\d{2}$/.test(grp.date) ? formatDateDisplay(grp.date, true) : grp.date;
        head.innerHTML =
          '<span class="timeline-dot"></span>' +
          '<span class="timeline-date-label">' + niceDate + "</span>" +
          '<span class="timeline-date-count">' + grp.posts.length + " 篇</span>";
        sec.appendChild(head);

        grp.posts.forEach(function (post) {
          var mi = matchSmartQuery(post, state.searchQuery);
          sec.appendChild(createArticleCardElement(post, mi));
        });
        articlesWrap.appendChild(sec);
      });
    } else {
      filtered.forEach(function (post) {
        var mi = matchSmartQuery(post, state.searchQuery);
        articlesWrap.appendChild(createArticleCardElement(post, mi));
      });
    }

    if (state.viewMode === "coverflow") {
      updateCoverFlowLayout(filtered);
    }
  }

  function toggleBookmark(slug) {
    var i = state.bookmarks.indexOf(slug);
    if (i === -1) {
      state.bookmarks.push(slug);
      showToast("已加入本地收藏夹 ★", "★");
    } else {
      state.bookmarks.splice(i, 1);
      showToast("已从收藏夹移除", "☆");
    }
    saveJSON("zblog-bookmarks", state.bookmarks);
    if (Z.audio) Z.audio.playTick();
    renderArticles();
    syncReaderBookmarkBtn();
  }

  function initArticlesArchive() {
    renderCategoryPills();
    renderDatePills();
    renderArticles();

    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.searchQuery = searchInput.value;
        state.coverflowIdx = 0;
        renderArticles();
      });
    }

    if (searchClearBtn) {
      searchClearBtn.addEventListener("click", function () {
        state.searchQuery = "";
        if (searchInput) searchInput.value = "";
        state.coverflowIdx = 0;
        renderArticles();
        if (searchInput) searchInput.focus();
      });
    }

    if (sortSelect) {
      sortSelect.addEventListener("change", function () {
        state.sortBy = sortSelect.value || "date-desc";
        state.coverflowIdx = 0;
        renderArticles();
        if (Z.audio) Z.audio.playTick();
      });
    }

    if (resetFilterBtn) {
      resetFilterBtn.addEventListener("click", function () {
        state.activeCategory = "全部";
        state.activeDate = "全部";
        state.onlyBookmarks = false;
        state.searchQuery = "";
        state.coverflowIdx = 0;
        if (searchInput) searchInput.value = "";
        if (bookmarkFilterBtn) bookmarkFilterBtn.setAttribute("aria-pressed", "false");
        renderCategoryPills();
        renderDatePills();
        renderArticles();
        if (Z.audio) Z.audio.playTick();
      });
    }

    if (bookmarkFilterBtn) {
      bookmarkFilterBtn.addEventListener("click", function () {
        state.onlyBookmarks = !state.onlyBookmarks;
        bookmarkFilterBtn.setAttribute("aria-pressed", String(state.onlyBookmarks));
        state.coverflowIdx = 0;
        renderArticles();
        if (Z.audio) Z.audio.playTick();
      });
    }

    viewBtns.forEach(function (vb) {
      vb.addEventListener("click", function () {
        viewBtns.forEach(function (x) { x.classList.remove("active"); });
        vb.classList.add("active");
        state.viewMode = vb.getAttribute("data-view") || "coverflow";
        renderArticles();
        if (Z.audio) Z.audio.playClick();
      });
    });

    if (cfPrev) {
      cfPrev.addEventListener("click", function () {
        var f = getFilteredPosts();
        if (f.length === 0) return;
        state.coverflowIdx = (state.coverflowIdx - 1 + f.length) % f.length;
        updateCoverFlowLayout(f);
        if (Z.audio) Z.audio.playTick();
      });
    }
    if (cfNext) {
      cfNext.addEventListener("click", function () {
        var f = getFilteredPosts();
        if (f.length === 0) return;
        state.coverflowIdx = (state.coverflowIdx + 1) % f.length;
        updateCoverFlowLayout(f);
        if (Z.audio) Z.audio.playTick();
      });
    }

    // Cover Flow click: clicking a side card centers it, clicking the
    // center card opens the reader. Resolved by geometry at container
    // level because side cards under the 3D stack don't reliably
    // receive their own click events.
    if (articlesWrap) {
      articlesWrap.addEventListener("click", function (e) {
        if (state.viewMode !== "coverflow") return;
        if (articlesWrap._suppressClickUntil && Date.now() < articlesWrap._suppressClickUntil) return;
        if (e.target.closest && e.target.closest(".card-bookmark-mini")) return;
        var f = getFilteredPosts();
        if (f.length === 0) return;
        var cards = articlesWrap.querySelectorAll(".article-card");
        var bestIdx = -1;
        var bestAbs = Infinity;
        cards.forEach(function (card, idx) {
          var r = card.getBoundingClientRect();
          var inside = e.clientX >= r.left && e.clientX <= r.right &&
                       e.clientY >= r.top && e.clientY <= r.bottom;
          var abs = Math.abs(idx - state.coverflowIdx);
          if (inside && abs <= 2 && abs < bestAbs) {
            bestAbs = abs;
            bestIdx = idx;
          }
        });
        if (bestIdx === -1) return;
        if (bestIdx !== state.coverflowIdx) {
          state.coverflowIdx = bestIdx;
          updateCoverFlowLayout(f);
          if (Z.audio) Z.audio.playTick();
        } else {
          openArticleReader(f[bestIdx].slug);
        }
      });
    }

    // Swipe support on Cover Flow container
    if (articlesWrap) {
      var swipeStartX = 0;
      articlesWrap.addEventListener("pointerdown", function (e) {
        if (state.viewMode !== "coverflow") return;
        swipeStartX = e.clientX;
      });
      articlesWrap.addEventListener("pointerup", function (e) {
        if (state.viewMode !== "coverflow") return;
        var dx = e.clientX - swipeStartX;
        var f = getFilteredPosts();
        if (Math.abs(dx) > 48 && f.length > 1) {
          state.coverflowIdx = dx < 0
            ? Math.min(f.length - 1, state.coverflowIdx + 1)
            : Math.max(0, state.coverflowIdx - 1);
          updateCoverFlowLayout(f);
          articlesWrap._suppressClickUntil = Date.now() + 400;
          if (Z.audio) Z.audio.playTick();
        }
      });
    }

    // Metric counter sync
    var mPost = document.getElementById("metric-post-count");
    if (mPost) mPost.textContent = String(POSTS.length);
  }

  /* ========================================================================
     7. IMMERSIVE ARTICLE READER & MARKDOWN COMPOSER STUDIO
     ======================================================================== */
  var readerOverlay = document.getElementById("reader-overlay");
  var readerBackdrop = document.getElementById("reader-backdrop");
  var readerShell = document.getElementById("reader-shell");
  var readerCloseBtn = document.getElementById("reader-close-btn");
  var readerScroll = document.getElementById("reader-scroll-area");
  var readerProgress = document.getElementById("reader-progress-fill");
  var readerCrumb = document.getElementById("reader-crumb");
  var readerRemainBadge = document.getElementById("reader-remain-badge");
  var diagramLightbox = document.getElementById("diagram-lightbox");
  var diagramLightboxBackdrop = document.getElementById("diagram-lightbox-backdrop");
  var diagramLightboxClose = document.getElementById("diagram-lightbox-close");
  var diagramLightboxCaption = document.getElementById("diagram-lightbox-caption");
  var diagramLightboxBody = document.getElementById("diagram-lightbox-body");
  var currentPostReadMinutes = 5;

  function openDiagramLightbox(figureEl) {
    if (!diagramLightbox || !diagramLightboxBody) return;
    var svg = figureEl.querySelector("svg");
    var img = figureEl.querySelector("img");
    var cap = figureEl.querySelector("figcaption");
    if (!svg && !img) return;
    if (svg) {
      diagramLightboxBody.innerHTML = svg.outerHTML;
    } else {
      diagramLightboxBody.innerHTML = '<img src="' + escapeText(img.getAttribute("src") || "") + '" alt="' + escapeText(img.getAttribute("alt") || "") + '">';
    }
    if (diagramLightboxCaption) {
      diagramLightboxCaption.textContent = cap ? cap.textContent : "插图放大预览";
    }
    diagramLightbox.hidden = false;
    if (Z.audio) Z.audio.playTick();
  }

  function closeDiagramLightbox() {
    if (diagramLightbox) diagramLightbox.hidden = true;
  }
  var readerMeta = document.getElementById("reader-meta-row");
  var readerTitle = document.getElementById("reader-title");
  var readerExcerpt = document.getElementById("reader-excerpt");
  var readerTags = document.getElementById("reader-tags");
  var readerProse = document.getElementById("reader-prose");
  var readerToc = document.getElementById("reader-toc-list");
  var readerClapBtn = document.getElementById("reader-clap-btn");
  var readerClapCount = document.getElementById("reader-clap-count");
  var readerNavCards = document.getElementById("reader-nav-cards");
  var readerBookmarkBtn = document.getElementById("reader-bookmark-btn");
  var readerShareBtn = document.getElementById("reader-share-btn");
  var readerFocusBtn = document.getElementById("reader-focus-btn");

  function syncReaderBookmarkBtn() {
    if (!readerBookmarkBtn || !state.currentPostSlug) return;
    var saved = state.bookmarks.indexOf(state.currentPostSlug) !== -1;
    readerBookmarkBtn.classList.toggle("is-active", saved);
  }

  function openArticleReader(slug, skipHashPush) {
    var orderedPosts = sortPosts(POSTS);
    var postIdx = orderedPosts.findIndex(function (p) { return p.slug === slug; });
    if (postIdx === -1) return;
    var post = orderedPosts[postIdx];
    state.currentPostSlug = post.slug;
    state.clapCombo = 0;
    currentPostReadMinutes = post.readMinutes || 5;

    if (readerCrumb) readerCrumb.textContent = post.id + " // " + post.category;
    if (readerRemainBadge) {
      readerRemainBadge.textContent = "预计 " + currentPostReadMinutes + " 分钟";
      readerRemainBadge.hidden = false;
    }
    if (readerMeta) {
      readerMeta.innerHTML =
        "<span>" + post.category + "</span><span>·</span><span>" + post.date + "</span><span>·</span><span>" + post.readTime + "</span>";
    }
    if (readerTitle) readerTitle.textContent = post.title;
    if (readerExcerpt) readerExcerpt.textContent = post.excerpt;
    if (readerTags) {
      readerTags.innerHTML = post.tags.map(function (t) { return '<span class="tag-chip">#' + t + "</span>"; }).join("");
    }

    var parsed = Z.markdown ? Z.markdown.parse(post.content) : { html: post.content, toc: [] };
    if (readerProse) {
      readerProse.innerHTML = parsed.html;
      // Wire code copy buttons inside prose
      readerProse.querySelectorAll(".code-copy-btn").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var raw = decodeURIComponent(btn.getAttribute("data-copy") || "");
          copyToClipboard(raw);
          btn.textContent = "已复制 ✓";
          if (Z.audio) Z.audio.playTick();
          setTimeout(function () { btn.textContent = "复制代码"; }, 1800);
        });
      });
      // Wire click-to-zoom lightbox on SVG architecture diagrams
      readerProse.querySelectorAll(".md-diagram-figure").forEach(function (fig) {
        fig.addEventListener("click", function () { openDiagramLightbox(fig); });
      });
    }

    // Build TOC
    if (readerToc) {
      readerToc.innerHTML = "";
      parsed.toc.forEach(function (item) {
        var a = document.createElement("a");
        a.href = "#" + item.id;
        a.className = "toc-item level-" + item.level;
        a.textContent = item.text;
        a.addEventListener("click", function (ev) {
          ev.preventDefault();
          var heading = readerProse.querySelector("#" + item.id);
          if (heading) heading.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        readerToc.appendChild(a);
      });
    }

    if (readerClapCount) readerClapCount.textContent = String(getPostClaps(post));
    syncReaderBookmarkBtn();

    // Prev / Next Nav Cards synced with current sort order
    if (readerNavCards) {
      readerNavCards.innerHTML = "";
      var prevPost = orderedPosts[postIdx - 1];
      var nextPost = orderedPosts[postIdx + 1];
      if (prevPost) {
        var bPrev = document.createElement("button");
        bPrev.type = "button";
        bPrev.className = "reader-nav-card";
        bPrev.innerHTML = "<span>← 上一篇</span><strong>" + escapeText(prevPost.title) + "</strong>";
        bPrev.addEventListener("click", function () { openArticleReader(prevPost.slug); });
        readerNavCards.appendChild(bPrev);
      }
      if (nextPost) {
        var bNext = document.createElement("button");
        bNext.type = "button";
        bNext.className = "reader-nav-card";
        bNext.innerHTML = "<span>下一篇 →</span><strong>" + escapeText(nextPost.title) + "</strong>";
        bNext.addEventListener("click", function () { openArticleReader(nextPost.slug); });
        readerNavCards.appendChild(bNext);
      }
    }

    readerOverlay.hidden = false;
    document.body.classList.add("modal-open");
    if (readerScroll) readerScroll.scrollTop = 0;
    if (readerProgress) readerProgress.style.width = "0%";
    if (Z.audio) Z.audio.playClick();

    if (!skipHashPush && window.location.hash !== "#post/" + post.slug) {
      try { history.pushState(null, "", "#post/" + post.slug); } catch (e) {}
    }
  }

  function closeArticleReader(skipHashUpdate) {
    if (!readerOverlay || readerOverlay.hidden) return;
    readerOverlay.hidden = true;
    closeDiagramLightbox();
    document.body.classList.remove("modal-open");
    state.currentPostSlug = null;
    if (!skipHashUpdate && window.location.hash.indexOf("#post/") === 0) {
      try { history.replaceState(null, "", "#articles"); } catch (e) {}
    }
  }

  function initReaderAndComposer() {
    document.documentElement.style.setProperty("--prose-size", state.proseSize + "px");
    if (readerCloseBtn) readerCloseBtn.addEventListener("click", function () { closeArticleReader(false); });
    if (readerBackdrop) readerBackdrop.addEventListener("click", function () { closeArticleReader(false); });
    if (diagramLightboxClose) diagramLightboxClose.addEventListener("click", closeDiagramLightbox);
    if (diagramLightboxBackdrop) diagramLightboxBackdrop.addEventListener("click", closeDiagramLightbox);

    var readerJumpTop = document.getElementById("reader-jump-top");
    var readerJumpBottom = document.getElementById("reader-jump-bottom");
    if (readerJumpTop && readerScroll) {
      readerJumpTop.addEventListener("click", function () {
        readerScroll.scrollTo({ top: 0, behavior: "smooth" });
        if (Z.audio) Z.audio.playClick();
      });
    }
    if (readerJumpBottom && readerScroll) {
      readerJumpBottom.addEventListener("click", function () {
        readerScroll.scrollTo({ top: readerScroll.scrollHeight, behavior: "smooth" });
        if (Z.audio) Z.audio.playParachute();
      });
    }

    // Sync browser Back / Forward buttons cleanly with Article Reader!
    window.addEventListener("hashchange", function () {
      var h = window.location.hash || "";
      if (h.indexOf("#post/") === 0) {
        var slug = h.replace("#post/", "");
        if (state.currentPostSlug !== slug) openArticleReader(slug, true);
      } else if (readerOverlay && !readerOverlay.hidden) {
        closeArticleReader(true);
      }
    });

    if (readerScroll) {
      readerScroll.addEventListener("scroll", function () {
        var max = Math.max(1, readerScroll.scrollHeight - readerScroll.clientHeight);
        var ratio = Math.max(0, Math.min(1, readerScroll.scrollTop / max));
        if (readerProgress) readerProgress.style.width = (ratio * 100).toFixed(1) + "%";

        if (readerRemainBadge) {
          var rem = Math.ceil(currentPostReadMinutes * (1 - ratio));
          readerRemainBadge.textContent = ratio > 0.94 ? "已读完 ✓" : ("剩余约 " + Math.max(1, rem) + " 分钟");
        }

        // Accurate Active TOC highlight via getBoundingClientRect()
        var headings = readerProse ? readerProse.querySelectorAll("h2, h3") : [];
        var scrollTopRect = readerScroll.getBoundingClientRect().top;
        var activeId = headings.length > 0 ? headings[0].id : "";
        for (var i = 0; i < headings.length; i++) {
          if (headings[i].getBoundingClientRect().top - scrollTopRect < 130) {
            activeId = headings[i].id;
          }
        }
        if (readerToc) {
          readerToc.querySelectorAll(".toc-item").forEach(function (item) {
            item.classList.toggle("active", item.getAttribute("href") === "#" + activeId);
          });
        }
      }, { passive: true });
    }

    // Font Size controls (persisted to localStorage)
    var dec = document.getElementById("font-dec-btn");
    var rst = document.getElementById("font-reset-btn");
    var inc = document.getElementById("font-inc-btn");
    function setProseSize(sz) {
      state.proseSize = Math.max(14, Math.min(22, sz));
      document.documentElement.style.setProperty("--prose-size", state.proseSize + "px");
      try { localStorage.setItem("zblog-prose-size", String(state.proseSize)); } catch (e) {}
    }
    if (dec) dec.addEventListener("click", function () { setProseSize(state.proseSize - 1.5); });
    if (rst) rst.addEventListener("click", function () { setProseSize(16.5); });
    if (inc) inc.addEventListener("click", function () { setProseSize(state.proseSize + 1.5); });

    if (readerFocusBtn && readerShell) {
      readerFocusBtn.addEventListener("click", function () {
        var on = readerShell.classList.toggle("focus-mode");
        readerFocusBtn.classList.toggle("is-active", on);
        if (Z.audio) Z.audio.playTick();
      });
    }

    if (readerBookmarkBtn) {
      readerBookmarkBtn.addEventListener("click", function () {
        if (state.currentPostSlug) toggleBookmark(state.currentPostSlug);
      });
    }

    if (readerShareBtn) {
      readerShareBtn.addEventListener("click", function () {
        var url = window.location.href;
        copyToClipboard(url);
        showToast("已复制文章直达链接 🔗", "🔗");
        if (Z.audio) Z.audio.playTick();
      });
    }

    if (readerClapBtn) {
      readerClapBtn.addEventListener("click", function () {
        if (!state.currentPostSlug) return;
        state.claps[state.currentPostSlug] = (state.claps[state.currentPostSlug] || 0) + 1;
        state.clapCombo++;
        saveJSON("zblog-claps", state.claps);
        var post = POSTS.find(function (p) { return p.slug === state.currentPostSlug; });
        if (post && readerClapCount) readerClapCount.textContent = String(getPostClaps(post));
        var rect = readerClapBtn.getBoundingClientRect();
        spawnBurst(rect.left + rect.width / 2, rect.top, 12, ["👏", "✦", "★", "♥"]);
        if (Z.audio) Z.audio.playClap(state.clapCombo);
        renderArticles();
      });
    }

    // Markdown Composer Studio
    var compOverlay = document.getElementById("composer-overlay");
    var compBackdrop = document.getElementById("composer-backdrop");
    var openCompBtn = document.getElementById("open-composer-btn");
    var closeCompBtn = document.getElementById("composer-close-btn");
    var exportCompBtn = document.getElementById("composer-export-btn");
    var compTitle = document.getElementById("comp-title");
    var compCat = document.getElementById("comp-category");
    var compTags = document.getElementById("comp-tags");
    var compMd = document.getElementById("comp-markdown");
    var compPreview = document.getElementById("comp-preview");

    function updateComposerPreview() {
      if (!compPreview || !compMd) return;
      var parsed = Z.markdown ? Z.markdown.parse(compMd.value) : { html: "" };
      compPreview.innerHTML = parsed.html;
      compPreview.querySelectorAll(".code-copy-btn").forEach(function (btn) {
        btn.addEventListener("click", function () {
          copyToClipboard(decodeURIComponent(btn.getAttribute("data-copy") || ""));
          btn.textContent = "已复制 ✓";
          setTimeout(function () { btn.textContent = "复制代码"; }, 1600);
        });
      });
    }

    function openComposer() {
      if (!compOverlay) return;
      compOverlay.hidden = false;
      document.body.classList.add("modal-open");
      updateComposerPreview();
      if (Z.audio) Z.audio.playClick();
    }

    function closeComposer() {
      if (!compOverlay) return;
      compOverlay.hidden = true;
      document.body.classList.remove("modal-open");
    }

    if (openCompBtn) openCompBtn.addEventListener("click", openComposer);
    if (closeCompBtn) closeCompBtn.addEventListener("click", closeComposer);
    if (compBackdrop) compBackdrop.addEventListener("click", closeComposer);
    if (compMd) compMd.addEventListener("input", updateComposerPreview);

    if (exportCompBtn) {
      exportCompBtn.addEventListener("click", function () {
        var title = (compTitle && compTitle.value.trim()) || "新文章标题";
        var cat = (compCat && compCat.value.trim()) || "论文笔记";
        var tags = ((compTags && compTags.value) || "笔记").split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean);
        var slug = "post-" + Date.now().toString(36);
        var now = new Date();
        var today = now.toISOString().slice(0, 10);
        var mdText = compMd ? compMd.value : "";
        var estMins = Math.max(1, Math.round(mdText.replace(/\s+/g, "").length / 320));
        var obj = {
          id: String(POSTS.length + 1).padStart(2, "0"),
          slug: slug,
          title: title,
          date: today,
          publishedAt: now.toISOString(),
          category: cat,
          readTime: estMins + " 分钟阅读",
          readMinutes: estMins,
          tags: tags,
          coverGradient: "linear-gradient(135deg, #38bdf8 0%, #6366f1 55%, #0f172a 100%)",
          coverMotif: "network",
          initialClaps: 1,
          excerpt: title + " —— 写于 " + today + "。",
          content: mdText
        };
        copyToClipboard(JSON.stringify(obj, null, 2) + ",");
        showToast("已复制新文章 JSON！粘贴到 js/posts-data.js 即可发布 ✨", "📋");
        if (Z.audio) Z.audio.playSparkle();
      });
    }

    window.ZBlog._openComposer = openComposer;
    window.ZBlog._openPost = openArticleReader;
    window.ZBlog._toast = showToast;
    window.ZBlog._refreshArticles = function () {
      renderCategoryPills();
      renderDatePills();
      renderArticles();
      var heroCount = document.getElementById("metric-post-count");
      if (heroCount) heroCount.textContent = String(POSTS.length);
    };
  }

  /* ========================================================================
     8. INTERACTIVE HACKER TERMINAL
     ======================================================================== */
  function initTerminal() {
    var outEl = document.getElementById("terminal-output");
    var form = document.getElementById("terminal-form");
    var input = document.getElementById("terminal-input");
    var heroTermBtn = document.getElementById("hero-open-terminal");
    var chips = document.querySelectorAll(".term-chip");
    if (!outEl || !form || !input) return;

    var cmdHistory = [];
    var histIdx = -1;

    function printLine(html, cls) {
      var div = document.createElement("div");
      div.className = "term-line" + (cls ? " " + cls : "");
      div.innerHTML = html;
      outEl.appendChild(div);
      outEl.scrollTop = outEl.scrollHeight;
    }

    function bootBanner() {
      printLine("╭────────────────────────────────────────────────────────╮", "term-cyan");
      printLine("│  Welcome to Zixiang's Interactive Digital Garden v2.6  │", "term-cyan");
      printLine("│  Type <span class='term-amber'>help</span> to explore commands, or click chips above.  │", "term-cyan");
      printLine("╰────────────────────────────────────────────────────────╯", "term-cyan");
    }

    function execCommand(raw) {
      var trimmed = raw.trim();
      if (!trimmed) return;
      cmdHistory.unshift(trimmed);
      histIdx = -1;

      printLine('<span class="p-user">zixiang</span>@<span class="p-host">blog</span> ~ ❯ ' + escapeText(trimmed), "term-cmd-echo");
      var parts = trimmed.split(/\s+/);
      var cmd = parts[0].toLowerCase();
      var arg = parts.slice(1).join(" ");

      if (Z.audio) Z.audio.playTick();

      switch (cmd) {
        case "help":
          printLine("可用命令列表：", "term-amber");
          printLine("  <span class='term-cyan'>whoami</span>      查看博主简介与研究方向");
          printLine("  <span class='term-cyan'>neofetch</span>    展示博客系统信息卡片");
          printLine("  <span class='term-cyan'>ls</span>          按当前排序列出全部博客文章");
          printLine("  <span class='term-cyan'>open &lt;n&gt;</span>    直接打开第 n 篇文章阅读器，如 open 1");
          printLine("  <span class='term-cyan'>ai</span>          打开小图 DeepSeek 网页问答助手");
          printLine("  <span class='term-cyan'>papers</span>      查看当前在读论文方向清单");
          printLine("  <span class='term-cyan'>day / night</span> 切换晴朗白昼 / 深夜星图模式");
          printLine("  <span class='term-cyan'>music</span>       播放或暂停黑胶专注氛围合成器");
          printLine("  <span class='term-cyan'>gnn</span>         触发一次 GNN 编码器/沙盒步进");
          printLine("  <span class='term-cyan'>overdrive</span>   切换星海超频粒子特效 ✨");
          printLine("  <span class='term-cyan'>clear</span>       清空终端屏幕");
          break;

        case "whoami":
          printLine("Zixiang Zhang (@zixiang-zhang)", "term-emerald");
          printLine(SITE.bio || "在读学生，正在学 AI Agent、图神经网络和各种把论文读懂的方法。");
          printLine("Motto: 「" + (SITE.tagline || "") + "」", "term-violet");
          break;

        case "neofetch":
          printLine("   ╔═════════╗    <span class='term-cyan'>zixiang</span>@<span class='term-violet'>github.io</span>", "term-cyan");
          printLine("   ║  ●───●  ║    -------------------------");
          printLine("   ║    ╱    ║    <span class='term-amber'>Focus:</span>  AI Agent · GNN · GraphPrompt");
          printLine("   ║  ●───●  ║    <span class='term-amber'>Stack:</span>  Pure HTML5 / CSS3 / Canvas / WebAudio");
          printLine("   ╚═════════╝    <span class='term-amber'>Theme:</span>  " + (state.theme === "dark" ? "Obsidian Starry Night 🌙" : "Editorial Paper Day ☀️"));
          printLine("                  <span class='term-amber'>Posts:</span>  " + POSTS.length + " articles · Zero Build Step");
          break;

        case "ls":
          sortPosts(POSTS).forEach(function (p, i) {
            printLine("  [" + (i + 1) + "] <span class='term-cyan'>" + escapeText(p.title) + "</span>  <span class='term-cmd-echo'>(" + p.category + " · " + p.date + ")</span>");
          });
          printLine("提示：输入 <span class='term-amber'>open 1</span> 即可直接打开对应文章。", "term-emerald");
          break;

        case "open":
          var sortedList = sortPosts(POSTS);
          var idx = parseInt(arg, 10) - 1;
          if (!isNaN(idx) && sortedList[idx]) {
            printLine("正在打开：《" + escapeText(sortedList[idx].title) + "》...", "term-emerald");
            openArticleReader(sortedList[idx].slug);
          } else {
            printLine("请输入有效编号（1 ~ " + sortedList.length + "），例如：open 1", "term-rose");
          }
          break;

        case "papers":
          printLine("📚 当前聚焦论文脉络：", "term-amber");
          printLine("  • GraphPrompt: Unifying Pre-Training and Downstream Tasks for Graph Neural Networks");
          printLine("  • ReAct: Synergizing Reasoning and Acting in Language Models");
          printLine("  • Generative Agents & Memory-Augmented LLM Systems");
          printLine("  • How to Read a Paper (S. Keshav Three-Pass Method)");
          break;

        case "day":
          commitThemeWithRipple("light", window.innerWidth * 0.8, 36);
          printLine("☀️ 天亮了！已切换到晴朗白昼模式。", "term-amber");
          break;

        case "night":
          commitThemeWithRipple("dark", window.innerWidth * 0.8, 36);
          printLine("🌙 星图点亮！已切换到深夜黑夜模式。", "term-violet");
          break;

        case "theme":
          var nxt = state.theme === "dark" ? "light" : "dark";
          commitThemeWithRipple(nxt, window.innerWidth * 0.8, 36);
          printLine("已切换主题至：" + nxt, "term-cyan");
          break;

        case "music":
          var playBtn = document.getElementById("ambient-play-btn");
          if (playBtn) playBtn.click();
          printLine("💿 已切换黑胶专注氛围合成器状态。", "term-emerald");
          break;

        case "gnn":
          var encPanelEl = document.getElementById("gnn-encoder-panel");
          if (encPanelEl && !encPanelEl.hidden && gnnEncoderController) {
            gnnEncoderController.step();
            printLine("🔬 已向 GNN 编码器推进 1 层矩阵编码！", "term-cyan");
          } else if (gnnController) {
            gnnController.step();
            printLine("⚡ 已向 GNN 沙盒发送 1 层消息传递指令！", "term-cyan");
          }
          break;

        case "ai":
        case "chat":
          if (aiAssistantController) aiAssistantController.open();
          printLine("🤖 已为你打开左下角「小图 DeepSeek AI 助手」！", "term-emerald");
          break;

        case "overdrive":
          if (window.ZBlog._setOverdrive) window.ZBlog._setOverdrive(!state.overdrive);
          printLine(state.overdrive ? "🚀 OVERDRIVE ENGAGED!" : "已退出超频模式。", "term-amber");
          break;

        case "date":
          printLine(new Date().toString(), "term-violet");
          break;

        case "secret":
          spawnBurst(window.innerWidth / 2, window.innerHeight / 2, 26, ["✨", "🚀", "🌙", "☀️", "⚡", "🎉"]);
          if (Z.audio) Z.audio.playSparkle();
          printLine("🎉 恭喜发现彩蛋！把搞懂的写下来，把没搞懂的也写下来，一起成为更好的研究者。", "term-emerald");
          break;

        case "clear":
          outEl.innerHTML = "";
          break;

        default:
          printLine("zsh: command not found: " + escapeText(cmd) + " — 输入 <span class='term-amber'>help</span> 查看全部命令。", "term-rose");
      }
    }

    bootBanner();

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var val = input.value;
      input.value = "";
      execCommand(val);
    });

    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowUp" && cmdHistory.length > 0) {
        e.preventDefault();
        histIdx = Math.min(cmdHistory.length - 1, histIdx + 1);
        input.value = cmdHistory[histIdx];
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        histIdx = Math.max(-1, histIdx - 1);
        input.value = histIdx === -1 ? "" : cmdHistory[histIdx];
      }
    });

    chips.forEach(function (ch) {
      ch.addEventListener("click", function () {
        execCommand(ch.getAttribute("data-cmd") || "help");
      });
    });

    if (heroTermBtn) {
      heroTermBtn.addEventListener("click", function () {
        var sec = document.getElementById("terminal-section");
        if (sec) sec.scrollIntoView({ behavior: "smooth" });
        setTimeout(function () { input.focus(); }, 550);
      });
    }
  }

  /* ========================================================================
     9. COMMAND PALETTE (⌘K / Ctrl+K)
     ======================================================================== */
  function initCommandPalette() {
    var overlay = document.getElementById("cmd-overlay");
    var backdrop = document.getElementById("cmd-backdrop");
    var input = document.getElementById("cmd-input");
    var results = document.getElementById("cmd-results");
    var trigger = document.getElementById("cmd-trigger");
    if (!overlay || !input || !results) return;

    var selectedIdx = 0;
    var flatItems = [];

    function getCommands() {
      var list = sortPosts(POSTS).map(function (p) {
        return {
          group: "文章档案",
          label: "📖 [" + p.id + "] " + p.title,
          sub: p.category + " · " + p.date,
          keywords: p.title + " " + p.tags.join(" ") + " " + p.category + " " + buildPostDateTokens(p),
          post: p,
          action: function () { openArticleReader(p.slug); }
        };
      });

      list.push(
        { group: "快捷操作", label: "🤖 打开小图 DeepSeek AI 助手", sub: "AI Chat", keywords: "ai chat deepseek bot 问答 助手", action: function () { if (aiAssistantController) aiAssistantController.open(); } },
        { group: "快捷操作", label: "☀️ 切换到晴朗白昼模式", sub: "Light Theme", keywords: "day light theme 白天", action: function () { commitThemeWithRipple("light", window.innerWidth * 0.85, 36); } },
        { group: "快捷操作", label: "🌙 切换到深夜星图模式", sub: "Dark Theme", keywords: "night dark theme 黑夜", action: function () { commitThemeWithRipple("dark", window.innerWidth * 0.85, 36); } },
        { group: "快捷操作", label: "⚡ 切换星海超频特效 (Overdrive)", sub: "FX", keywords: "overdrive warp 特效", action: function () { if (window.ZBlog._setOverdrive) window.ZBlog._setOverdrive(!state.overdrive); } },
        { group: "快捷操作", label: "💿 播放 / 暂停黑胶专注音景", sub: "Web Audio", keywords: "music audio synth 音乐", action: function () { var b = document.getElementById("ambient-play-btn"); if (b) b.click(); } },
        { group: "快捷操作", label: "✍️ 打开 Markdown 写作预览工坊", sub: "Composer", keywords: "write markdown composer 写作", action: function () { if (window.ZBlog._openComposer) window.ZBlog._openComposer(); } },
        { group: "页面导航", label: "🌌 跳转：GNN 消息传递沙盒", sub: "#lab", keywords: "gnn lab sandbox 沙盒", action: function () { var s = document.getElementById("lab"); if (s) s.scrollIntoView({ behavior: "smooth" }); } },
        { group: "页面导航", label: "💻 跳转：极客交互终端", sub: "#terminal", keywords: "terminal cli 终端", action: function () { var s = document.getElementById("terminal-section"); if (s) s.scrollIntoView({ behavior: "smooth" }); } },
        { group: "页面导航", label: "🪂 展开降落伞 · 直达页面底部", sub: "Bottom", keywords: "bottom down footer parachute 到底 底部 降落伞", action: function () { if (window.ZBlog._scrollToBottom) window.ZBlog._scrollToBottom(); } },
        { group: "页面导航", label: "🚀 点火发射 · 返回页面顶部", sub: "Top", keywords: "top up rocket 顶部 回顶 火箭", action: function () { if (window.ZBlog._scrollToTop) window.ZBlog._scrollToTop(); } }
      );
      return list;
    }

    function renderList(q) {
      var query = (q || "").trim().toLowerCase();
      var all = getCommands();
      flatItems = all.filter(function (item) {
        if (!query) return true;
        if (item.post) return matchSmartQuery(item.post, query).matched;
        return (item.label + " " + item.sub + " " + item.keywords).toLowerCase().indexOf(query) !== -1;
      });
      selectedIdx = 0;
      results.innerHTML = "";

      if (flatItems.length === 0) {
        results.innerHTML = '<div class="cmd-group-label">没有匹配的命令或文章</div>';
        return;
      }

      var lastGroup = "";
      flatItems.forEach(function (item, idx) {
        if (item.group !== lastGroup) {
          var gl = document.createElement("div");
          gl.className = "cmd-group-label";
          gl.textContent = item.group;
          results.appendChild(gl);
          lastGroup = item.group;
        }
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "cmd-item" + (idx === 0 ? " is-selected" : "");
        btn.innerHTML = "<span>" + item.label + '</span><span class="cmd-item-sub">' + item.sub + "</span>";
        btn.addEventListener("click", function () {
          closePalette();
          item.action();
        });
        btn.addEventListener("pointerenter", function () {
          selectedIdx = idx;
          highlightSelected();
        });
        results.appendChild(btn);
      });
    }

    function highlightSelected() {
      var els = results.querySelectorAll(".cmd-item");
      els.forEach(function (el, i) { el.classList.toggle("is-selected", i === selectedIdx); });
      if (els[selectedIdx]) els[selectedIdx].scrollIntoView({ block: "nearest" });
    }

    function openPalette() {
      overlay.hidden = false;
      document.body.classList.add("modal-open");
      input.value = "";
      renderList("");
      setTimeout(function () { input.focus(); }, 20);
      if (Z.audio) Z.audio.playTick();
    }

    function closePalette() {
      overlay.hidden = true;
      document.body.classList.remove("modal-open");
    }

    if (trigger) trigger.addEventListener("click", openPalette);
    if (backdrop) backdrop.addEventListener("click", closePalette);
    input.addEventListener("input", function () { renderList(input.value); });

    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        selectedIdx = (selectedIdx + 1) % Math.max(1, flatItems.length);
        highlightSelected();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        selectedIdx = (selectedIdx - 1 + flatItems.length) % Math.max(1, flatItems.length);
        highlightSelected();
      } else if (e.key === "Enter" && flatItems[selectedIdx]) {
        e.preventDefault();
        var act = flatItems[selectedIdx].action;
        closePalette();
        act();
      }
    });

    // Global Keyboard Shortcuts (⌘K / Ctrl+K & Esc & Konami Code)
    var konamiSeq = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
    var konamiPos = 0;

    document.addEventListener("keydown", function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (overlay.hidden) openPalette();
        else closePalette();
        return;
      }

      if (e.key === "Escape") {
        if (diagramLightbox && !diagramLightbox.hidden) closeDiagramLightbox();
        else if (!overlay.hidden) closePalette();
        else if (readerOverlay && !readerOverlay.hidden) closeArticleReader(false);
        else if (aiAssistantController && aiAssistantController.isOpen()) aiAssistantController.close();
        else {
          var comp = document.getElementById("composer-overlay");
          if (comp && !comp.hidden) {
            comp.hidden = true;
            document.body.classList.remove("modal-open");
          }
        }
        return;
      }

      // Skip quick shortcuts while typing in inputs/textareas/selects
      var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
      var isTyping = tag === "input" || tag === "textarea" || tag === "select" || (e.target && e.target.isContentEditable);
      var anyModalOpen = !overlay.hidden || (readerOverlay && !readerOverlay.hidden) || (diagramLightbox && !diagramLightbox.hidden);

      if (!isTyping && !anyModalOpen && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === "/") {
          e.preventDefault();
          var artSec = document.getElementById("articles");
          if (artSec) artSec.scrollIntoView({ behavior: "smooth" });
          if (searchInput) setTimeout(function () { searchInput.focus(); }, 250);
          return;
        }
        if (e.key.toLowerCase() === "t") {
          commitThemeWithRipple(state.theme === "dark" ? "light" : "dark", window.innerWidth * 0.85, 36);
          return;
        }
        // Keyboard ← / → / Enter navigation for 3D Cover Flow when Articles section is visible
        if (state.viewMode === "coverflow" && articlesWrap) {
          var ar = articlesWrap.getBoundingClientRect();
          if (ar.top < window.innerHeight * 0.8 && ar.bottom > 120) {
            var filteredCF = getFilteredPosts();
            if (filteredCF.length > 0) {
              if (e.key === "ArrowLeft") {
                e.preventDefault();
                state.coverflowIdx = (state.coverflowIdx - 1 + filteredCF.length) % filteredCF.length;
                updateCoverFlowLayout(filteredCF);
                if (Z.audio) Z.audio.playTick();
                return;
              }
              if (e.key === "ArrowRight") {
                e.preventDefault();
                state.coverflowIdx = (state.coverflowIdx + 1) % filteredCF.length;
                updateCoverFlowLayout(filteredCF);
                if (Z.audio) Z.audio.playTick();
                return;
              }
            }
          }
        }
      }

      // Konami Easter Egg
      if (e.key.toLowerCase() === konamiSeq[konamiPos].toLowerCase()) {
        konamiPos++;
        if (konamiPos === konamiSeq.length) {
          konamiPos = 0;
          if (window.ZBlog._setOverdrive) window.ZBlog._setOverdrive(true);
          spawnBurst(window.innerWidth / 2, window.innerHeight / 2, 32, ["🚀", "⚡", "✨", "🎉", "★"]);
          showToast("🎮 KONAMI CODE UNLOCKED · 星海全开！", "🎮");
        }
      } else {
        konamiPos = 0;
      }
    });
  }

  /* ========================================================================
     10. ★ CARTOON EYE-TRACKING AI MASCOT ("GRAPHBOT") & SESSION TIMER ★
     ======================================================================== */
  var mascotBubble = document.getElementById("mascot-bubble");
  var mascotSpeech = document.getElementById("mascot-speech");
  var mascotTimer = null;

  function sayMascot(text) {
    if (!mascotBubble || !mascotSpeech) return;
    if (aiAssistantController && aiAssistantController.isOpen()) return;
    mascotSpeech.textContent = text;
    mascotBubble.hidden = false;
    clearTimeout(mascotTimer);
    mascotTimer = setTimeout(function () {
      mascotBubble.hidden = true;
    }, 4500);
  }

  function initMascotAndTimer() {
    var mascotBtn = document.getElementById("mascot-btn");
    var botEyes = document.getElementById("bot-eyes");

    // Eye tracking pointer
    window.addEventListener("pointermove", function (e) {
      if (!mascotBtn || !botEyes) return;
      var rect = mascotBtn.getBoundingClientRect();
      var cx = rect.left + rect.width / 2;
      var cy = rect.top + rect.height / 2;
      var angle = Math.atan2(e.clientY - cy, e.clientX - cx);
      var dist = Math.min(3.2, Math.hypot(e.clientX - cx, e.clientY - cy) / 90);
      var tx = Math.cos(angle) * dist;
      var ty = Math.sin(angle) * dist;
      botEyes.style.transform = "translate(" + tx.toFixed(2) + "px," + ty.toFixed(2) + "px)";
    });

    if (mascotBtn) {
      mascotBtn.addEventListener("click", function () {
        mascotBtn.classList.remove("is-bouncing");
        void mascotBtn.offsetWidth;
        mascotBtn.classList.add("is-bouncing");
        var rect = mascotBtn.getBoundingClientRect();
        spawnBurst(rect.left + rect.width / 2, rect.top + 8, 10, ["✨", "🤖", "✦", "⚡"]);
        if (aiAssistantController) {
          aiAssistantController.toggle();
        }
      });
    }

    // Friendly welcome bubble 3.2s after load
    setTimeout(function () {
      sayMascot("嗨！点我打开 DeepSeek AI 问答助手，还能让我帮你控制网页 ✨");
    }, 3200);

    // Session Uptime Counter
    var timerEl = document.getElementById("session-timer");
    var secs = 0;
    setInterval(function () {
      secs++;
      if (timerEl) {
        var m = String(Math.floor(secs / 60)).padStart(2, "0");
        var s = String(secs % 60).padStart(2, "0");
        timerEl.textContent = m + ":" + s;
      }
    }, 1000);
  }

  /* ========================================================================
     BOOTSTRAP EVERYTHING
     ======================================================================== */
  function boot() {
    initPreloader();
    initSkyThemeSwitches();
    initCursorAndInteractions();
    initNavigationAndScroll();

    if (Z.canvas) {
      bgController = Z.canvas.initBackgroundConstellation();
      heroGraphController = Z.canvas.initHero3DGraph(function (category) {
        state.activeCategory = category;
        state.coverflowIdx = 0;
        renderCategoryPills();
        renderArticles();
        var sec = document.getElementById("articles");
        if (sec) sec.scrollIntoView({ behavior: "smooth" });
        showToast("已按图谱节点筛选：「" + category + "」", "✦");
      });
      gnnController = Z.canvas.initGNNPlayground();
    }

    if (Z.gnnEncoder) {
      gnnEncoderController = Z.gnnEncoder.init();
    }

    // Wire Tri-Mode GNN Lab Tabs (Encoder X-Ray <-> GNN vs MLP Guide <-> Macro Diffusion Sandbox)
    var gnnModeTabs = document.querySelectorAll("#gnn-mode-tabs .gnn-mode-tab");
    var encoderPanel = document.getElementById("gnn-encoder-panel");
    var mlpPanel = document.getElementById("gnn-mlp-panel");
    var sandboxPanel = document.getElementById("gnn-sandbox-panel");
    var mlpIframe = document.getElementById("gnn-mlp-iframe");

    function syncMlpIframeTheme() {
      if (mlpIframe && mlpIframe.contentWindow) {
        mlpIframe.contentWindow.postMessage({ type: "zblog-theme", theme: state.theme }, "*");
      }
    }
    if (mlpIframe) {
      mlpIframe.addEventListener("load", syncMlpIframeTheme);
    }
    window.addEventListener("zblog:themechange", syncMlpIframeTheme);
    window.addEventListener("message", function (e) {
      if (mlpIframe && e.data && e.data.type === "gnn-mlp-height" && typeof e.data.height === "number") {
        mlpIframe.style.height = Math.max(820, Math.ceil(e.data.height)) + "px";
      }
    });

    gnnModeTabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        var target = tab.getAttribute("data-tab");
        gnnModeTabs.forEach(function (t) {
          var isAct = t === tab;
          t.classList.toggle("active", isAct);
          t.setAttribute("aria-selected", String(isAct));
        });
        if (encoderPanel) encoderPanel.hidden = target !== "encoder";
        if (mlpPanel) {
          mlpPanel.hidden = target !== "mlp-guide";
          if (target === "mlp-guide") mlpPanel.classList.add("is-visible");
        }
        if (sandboxPanel) {
          sandboxPanel.hidden = target !== "sandbox";
          if (target === "sandbox") sandboxPanel.classList.add("is-visible");
        }
        if (Z.audio) Z.audio.playClick();
        requestAnimationFrame(function () {
          if (target === "encoder" && gnnEncoderController && gnnEncoderController.resize) {
            gnnEncoderController.resize();
          } else if (target === "mlp-guide") {
            syncMlpIframeTheme();
          } else {
            window.dispatchEvent(new Event("resize"));
          }
        });
      });
    });

    initBentoStudio();
    initArticlesArchive();
    initReaderAndComposer();
    initTerminal();
    initCommandPalette();

    if (Z.aiAssistant) {
      aiAssistantController = Z.aiAssistant.init({
        setTheme: function (mode) {
          commitThemeWithRipple(mode === "light" ? "light" : "dark", window.innerWidth * 0.84, 36);
        },
        openPost: function (slug) {
          openArticleReader(slug);
        },
        scrollTo: function (target) {
          var map = { hero: "hero", about: "about", articles: "articles", lab: "lab", terminal: "terminal-section" };
          var el = document.getElementById(map[target] || target);
          if (el) el.scrollIntoView({ behavior: "smooth" });
        },
        toggleMusic: function () {
          var btn = document.getElementById("ambient-play-btn");
          if (btn) btn.click();
        },
        stepGnn: function () {
          var encPanel = document.getElementById("gnn-encoder-panel");
          if (encPanel && !encPanel.hidden && gnnEncoderController) gnnEncoderController.step();
          else if (gnnController) gnnController.step();
        },
        toggleOverdrive: function () {
          if (window.ZBlog._setOverdrive) window.ZBlog._setOverdrive(!state.overdrive);
        },
        copy: copyToClipboard,
        toast: showToast
      });
    }

    initMascotAndTimer();

    // Support direct permalink hash like #post/how-this-site-is-deployed
    if (window.location.hash && window.location.hash.indexOf("#post/") === 0) {
      var slug = window.location.hash.replace("#post/", "");
      setTimeout(function () { openArticleReader(slug); }, 180);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
