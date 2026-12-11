/* ==========================================================================
   THREE INTERACTIVE CANVAS ENGINES:
   1. Ambient Background Neural Constellation (cursor gravity + speed + overdrive)
   2. Hero 3D Interactive Knowledge Graph Sphere (drag rotate + click propagation)
   3. Playable GNN Message-Passing Sandbox (real neighborhood aggregation + Dirichlet Energy)
   ========================================================================== */

window.ZBlog = window.ZBlog || {};

(function () {
  function isLightTheme() {
    return document.documentElement.getAttribute("data-theme") === "light";
  }

  function isElementOnScreen(el) {
    if (document.hidden || !el || el.offsetParent === null) return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > -80 && r.top < window.innerHeight + 80;
  }

  /* ========================================================================
     1. AMBIENT BACKGROUND NEURAL CONSTELLATION
     ======================================================================== */
  function initBackgroundConstellation() {
    var canvas = document.getElementById("bg-constellation");
    if (!canvas) return { setSpeed: function () {}, setOverdrive: function () {} };
    var ctx = canvas.getContext("2d");

    var width = 0, height = 0, dpr = 1;
    var nodes = [];
    var ripples = [];
    var stars = [];
    var meteors = [];
    var nightAlpha = isLightTheme() ? 0 : 1;
    var nextMeteorAt = 900;
    var moonSprite = null;
    var moonSpriteR = 0;
    var mouse = { x: -9999, y: -9999, active: false };
    var speedMultiplier = 1.0;
    var overdrive = false;
    var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Pre-render razor-sharp crescent moon on an offscreen sprite so carving
    // NEVER punches a dark cutout hole into the sky gradient or moonlight halo!
    function getMoonSprite(r) {
      var quantized = Math.round(r);
      if (moonSprite && moonSpriteR === quantized) return moonSprite;
      moonSpriteR = quantized;
      var size = quantized * 3;
      var off = document.createElement("canvas");
      off.width = size;
      off.height = size;
      var octx = off.getContext("2d");
      var cx = size / 2;
      var cy = size / 2;

      var mg = octx.createRadialGradient(cx - quantized * 0.25, cy - quantized * 0.2, quantized * 0.1, cx, cy, quantized * 1.05);
      mg.addColorStop(0, "#fffef0");
      mg.addColorStop(0.55, "#fef08a");
      mg.addColorStop(1, "#facc15");
      octx.fillStyle = mg;
      octx.beginPath();
      octx.arc(cx, cy, quantized, 0, Math.PI * 2);
      octx.fill();

      // Cleanly carve crescent opening toward upper-right (matching reference!)
      octx.globalCompositeOperation = "destination-out";
      octx.beginPath();
      octx.arc(cx + quantized * 0.44, cy - quantized * 0.28, quantized * 0.84, 0, Math.PI * 2);
      octx.fill();
      moonSprite = off;
      return off;
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Rich layered starfield: pinprick dust stars + 4-point cross sparkle stars
      var starCount = Math.min(260, Math.max(120, Math.floor((width * height) / 6200)));
      if (stars.length !== starCount) {
        stars = [];
        var starPalette = [
          "255,255,255",
          "224,242,254",
          "186,230,253",
          "254,243,199",
          "253,230,138"
        ];
        for (var si = 0; si < starCount; si++) {
          var isSparkle = si % 7 === 0;
          stars.push({
            x: Math.random() * width,
            y: Math.random() * height,
            r: isSparkle ? (1.1 + Math.random() * 0.9) : (0.45 + Math.random() * 1.15),
            sparkle: isSparkle,
            arm: isSparkle ? (4.5 + Math.random() * 4.5) : 0,
            color: starPalette[si % starPalette.length],
            phase: Math.random() * Math.PI * 2,
            twinkle: 0.7 + Math.random() * 1.7
          });
        }
      }

      var count = Math.min(68, Math.max(28, Math.floor((width * height) / 24000)));
      if (nodes.length !== count) {
        nodes = [];
        var palette = ["#38bdf8", "#818cf8", "#34d399", "#fbbf24"];
        for (var i = 0; i < count; i++) {
          nodes.push({
            x: Math.random() * width,
            y: Math.random() * height,
            vx: (Math.random() - 0.5) * 0.36,
            vy: (Math.random() - 0.5) * 0.36,
            r: 1.35 + Math.random() * 1.8,
            color: palette[i % palette.length]
          });
        }
      }
    }

    function drawMidnightSky(now) {
      if (nightAlpha <= 0.01) return;
      var t = (now || 0) / 1000;

      // 1. Deep Midnight Teal-Navy Sky Gradient (never pure flat black!)
      ctx.save();
      ctx.globalAlpha = nightAlpha;
      var skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, "#0e1d2e");
      skyGrad.addColorStop(0.36, "#0c192b");
      skyGrad.addColorStop(0.72, "#091122");
      skyGrad.addColorStop(1, "#060914");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Soft Arctic-Teal Aurora Atmosphere near top-center (exact reference tone!)
      var auroraR = Math.max(width * 0.52, 460);
      var aurora = ctx.createRadialGradient(width * 0.46, height * 0.06, 20, width * 0.46, height * 0.08, auroraR);
      aurora.addColorStop(0, "rgba(22, 66, 80, 0.52)");
      aurora.addColorStop(0.45, "rgba(16, 48, 66, 0.24)");
      aurora.addColorStop(1, "rgba(10, 22, 38, 0)");
      ctx.fillStyle = aurora;
      ctx.fillRect(0, 0, width, height);

      // 3. Twinkling Starfield + 4-Point Cross Sparkle Stars
      for (var i = 0; i < stars.length; i++) {
        var st = stars[i];
        var tw = reducedMotion ? 0.85 : (0.55 + 0.45 * Math.sin(t * st.twinkle + st.phase));
        var alpha = (st.sparkle ? 0.95 : 0.82) * tw;

        if (st.sparkle) {
          var arm = st.arm * (0.78 + 0.28 * tw);
          ctx.strokeStyle = "rgba(" + st.color + "," + (alpha * 0.65) + ")";
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(st.x - arm, st.y);
          ctx.lineTo(st.x + arm, st.y);
          ctx.moveTo(st.x, st.y - arm);
          ctx.lineTo(st.x, st.y + arm);
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(" + st.color + "," + alpha + ")";
        ctx.fill();
      }

      // 4. Luminous Butter-Yellow Crescent Moon in Upper-Right + Wide Soft Moonlight Halo
      var mx = width - Math.max(72, width * 0.095);
      var my = Math.max(106, height * 0.145);
      var mr = Math.min(34, Math.max(22, width * 0.024));

      var halo = ctx.createRadialGradient(mx, my, mr * 0.2, mx, my, mr * 5.6);
      halo.addColorStop(0, "rgba(255, 247, 210, 0.24)");
      halo.addColorStop(0.28, "rgba(232, 220, 178, 0.11)");
      halo.addColorStop(0.62, "rgba(180, 198, 216, 0.035)");
      halo.addColorStop(1, "rgba(180, 198, 216, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(mx, my, mr * 5.6, 0, Math.PI * 2);
      ctx.fill();

      var sprite = getMoonSprite(mr);
      ctx.shadowColor = "rgba(254, 240, 138, 0.55)";
      ctx.shadowBlur = 16;
      ctx.drawImage(sprite, mx - sprite.width / 2, my - sprite.height / 2);
      ctx.shadowBlur = 0;

      // 5. Sleek Diagonal Shooting Stars / Meteors (upper-right -> lower-left)
      var meteorCap = overdrive ? 5 : 2;
      if (!reducedMotion && nightAlpha > 0.65 && now > nextMeteorAt && meteors.length < meteorCap) {
        meteors.push({
          x: width * (0.34 + Math.random() * 0.56),
          y: height * (0.04 + Math.random() * 0.26),
          vx: -(6.8 + Math.random() * 3.8),
          vy: 3.6 + Math.random() * 2.1,
          life: 0,
          maxLife: 48 + Math.random() * 34
        });
        nextMeteorAt = now + (overdrive ? 650 : 2400) + Math.random() * (overdrive ? 900 : 3400);
      }

      for (var m = meteors.length - 1; m >= 0; m--) {
        var mt = meteors[m];
        mt.life++;
        mt.x += mt.vx;
        mt.y += mt.vy;
        var fade = Math.sin(Math.PI * Math.min(1, mt.life / mt.maxLife));
        var tailX = mt.x - mt.vx * 15;
        var tailY = mt.y - mt.vy * 15;

        var mGrad = ctx.createLinearGradient(mt.x, mt.y, tailX, tailY);
        mGrad.addColorStop(0, "rgba(255, 255, 255, " + (0.95 * fade) + ")");
        mGrad.addColorStop(0.28, "rgba(186, 230, 253, " + (0.62 * fade) + ")");
        mGrad.addColorStop(1, "rgba(125, 211, 252, 0)");

        ctx.strokeStyle = mGrad;
        ctx.lineWidth = 2.0;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(mt.x, mt.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(mt.x, mt.y, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 255, 255, " + (0.96 * fade) + ")";
        ctx.shadowColor = "rgba(186, 230, 253, 0.95)";
        ctx.shadowBlur = 12 * fade;
        ctx.fill();
        ctx.shadowBlur = 0;

        if (mt.life >= mt.maxLife || mt.x < -220 || mt.y > height + 80) {
          meteors.splice(m, 1);
        }
      }

      ctx.restore();
    }

    resize();
    window.addEventListener("resize", resize);

    window.addEventListener("pointermove", function (e) {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    });

    window.addEventListener("pointerdown", function (e) {
      if (e.target.closest("button, a, input, textarea, .sky-switch")) return;
      ripples.push({ x: e.clientX, y: e.clientY, r: 6, alpha: 0.5 });
    });

    function frame(now) {
      if (document.hidden) {
        requestAnimationFrame(frame);
        return;
      }
      ctx.clearRect(0, 0, width, height);
      var light = isLightTheme();
      nightAlpha += ((light ? 0 : 1) - nightAlpha) * 0.08;
      drawMidnightSky(now || performance.now());
      var mult = (overdrive ? 2.8 : 1.0) * speedMultiplier;
      var linkDist = overdrive ? 175 : 142;

      // Update nodes
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (!reducedMotion) {
          n.x += n.vx * mult;
          n.y += n.vy * mult;
          if (n.x < 0 || n.x > width) n.vx *= -1;
          if (n.y < 0 || n.y > height) n.vy *= -1;
          n.x = Math.max(0, Math.min(width, n.x));
          n.y = Math.max(0, Math.min(height, n.y));
        }
      }

      // Draw edges
      for (var a = 0; a < nodes.length; a++) {
        var na = nodes[a];
        for (var b = a + 1; b < nodes.length; b++) {
          var nb = nodes[b];
          var dx = na.x - nb.x;
          var dy = na.y - nb.y;
          var dist = Math.hypot(dx, dy);
          if (dist < linkDist) {
            var op = (1 - dist / linkDist) * (light ? 0.16 : overdrive ? 0.34 : 0.2);
            ctx.strokeStyle = overdrive
              ? na.color + Math.round(op * 255).toString(16).padStart(2, "0")
              : light
                ? "rgba(2, 132, 199, " + op + ")"
                : "rgba(125, 211, 252, " + op + ")";
            ctx.lineWidth = overdrive ? 1.25 : 0.85;
            ctx.beginPath();
            ctx.moveTo(na.x, na.y);
            ctx.lineTo(nb.x, nb.y);
            ctx.stroke();
          }
        }

        // Cursor tether
        if (mouse.active) {
          var mdx = na.x - mouse.x;
          var mdy = na.y - mouse.y;
          var mdist = Math.hypot(mdx, mdy);
          if (mdist < 165) {
            var mop = (1 - mdist / 165) * (light ? 0.28 : 0.42);
            ctx.strokeStyle = light
              ? "rgba(99, 102, 241, " + mop + ")"
              : "rgba(56, 189, 248, " + mop + ")";
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(na.x, na.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.stroke();
          }
        }
      }

      // Draw nodes
      for (var k = 0; k < nodes.length; k++) {
        var pt = nodes[k];
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, overdrive ? pt.r * 1.35 : pt.r, 0, Math.PI * 2);
        ctx.fillStyle = overdrive
          ? pt.color
          : light
            ? "rgba(2, 132, 199, 0.42)"
            : "rgba(148, 210, 255, 0.52)";
        ctx.fill();
      }

      // Click Ripples
      for (var r = ripples.length - 1; r >= 0; r--) {
        var rp = ripples[r];
        rp.r += 4.2;
        rp.alpha *= 0.94;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(56, 189, 248, " + rp.alpha + ")";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        if (rp.alpha < 0.02) ripples.splice(r, 1);
      }

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);

    return {
      setSpeed: function (v) { speedMultiplier = Math.max(0.2, Math.min(4.5, v)); },
      setOverdrive: function (val) { overdrive = !!val; }
    };
  }

  /* ========================================================================
     2. HERO 3D INTERACTIVE KNOWLEDGE GRAPH OBSERVATORY
     ======================================================================== */
  function initHero3DGraph(onSelectCategory) {
    var canvas = document.getElementById("hero-graph-canvas");
    if (!canvas) return null;
    var ctx = canvas.getContext("2d");

    var badge = document.getElementById("hero-graph-signal-badge");
    var inspector = document.getElementById("hero-node-inspector");
    var inspDot = document.getElementById("inspector-dot");
    var inspTitle = document.getElementById("inspector-title");
    var inspDesc = document.getElementById("inspector-desc");
    var inspClose = document.getElementById("inspector-close");
    var inspPulseBtn = document.getElementById("inspector-pulse-btn");
    var inspFilterBtn = document.getElementById("inspector-filter-btn");
    var triggerPulseBtn = document.getElementById("hero-trigger-pulse");
    var resetOrbitBtn = document.getElementById("hero-reset-orbit");

    var topicDefs = [
      { id: 0, label: "AI Agent", color: "#38bdf8", cat: "AI Agent", desc: "围绕 Observe → Think → Act 的自主推理循环、工具调用与环境纠错。" },
      { id: 1, label: "GNN", color: "#818cf8", cat: "图神经网络", desc: "在非欧氏图结构上执行邻居消息传递与局部拓扑表示学习。" },
      { id: 2, label: "GraphPrompt", color: "#34d399", cat: "图神经网络", desc: "用轻量可学习图提示统一预训练与少样本下游图任务。" },
      { id: 3, label: "Paper Notes", color: "#fbbf24", cat: "论文笔记", desc: "三遍阅读法 + 问题图谱，把零散 PDF 连成可生长的知识星图。" },
      { id: 4, label: "ReAct Loop", color: "#38bdf8", cat: "AI Agent", desc: "将思维链推理与外部行动交替编织，显著减少模型幻觉。" },
      { id: 5, label: "Message Passing", color: "#a78bfa", cat: "图神经网络", desc: "聚合一跳邻居特征并更新中心节点表征，是绝大多数 GNN 的统一语言。" },
      { id: 6, label: "GitHub Pages", color: "#34d399", cat: "建站部署", desc: "零编译静态站点部署、DNS CNAME 路由与自动化 HTTPS。" },
      { id: 7, label: "Memory", color: "#38bdf8", cat: "AI Agent", desc: "工作记忆、情景记忆与语义图谱记忆协同支撑长程 Agent 任务。" },
      { id: 8, label: "Over-smoothing", color: "#fb7185", cat: "图神经网络", desc: "层数过深时节点表征趋同，促使残差连接与图注意力机制诞生。" },
      { id: 9, label: "Tool Use", color: "#38bdf8", cat: "AI Agent", desc: "把编译器、检索器与浏览器封装成清晰克制的工具接口。" },
      { id: 10, label: "PyTorch / PyG", color: "#fbbf24", cat: "图神经网络", desc: "动手写出最小可运行模型，用实验验证论文里的每个直觉。" },
      { id: 11, label: "Digital Garden", color: "#fb7185", cat: "关于与随笔", desc: "把搞懂的东西写下来，把没搞懂的也写下来，长期主义公开进化。" }
    ];

    var edges = [
      [0, 4], [0, 7], [0, 9], [0, 3], [0, 1],
      [1, 2], [1, 5], [1, 8], [1, 10],
      [2, 5], [2, 3], [2, 10],
      [3, 11], [3, 6], [4, 9], [4, 7],
      [5, 8], [5, 10], [6, 11], [7, 11]
    ];

    // Golden spiral distribution on a unit sphere
    var nodes = topicDefs.map(function (t, i) {
      var phi = Math.acos(1 - (2 * (i + 0.5)) / topicDefs.length);
      var theta = Math.PI * (1 + Math.sqrt(5)) * i;
      return {
        id: t.id,
        label: t.label,
        color: t.color,
        cat: t.cat,
        desc: t.desc,
        x: Math.sin(phi) * Math.cos(theta),
        y: Math.cos(phi),
        z: Math.sin(phi) * Math.sin(theta),
        energy: 0,
        sx: 0,
        sy: 0,
        scale: 1,
        rz: 0
      };
    });

    var packets = [];
    var width = 0, height = 0, dpr = 1;
    var rotX = 0.25, rotY = 0.4;
    var velX = 0, velY = 0.0045;
    var dragging = false;
    var dragMoved = false;
    var lastX = 0, lastY = 0;
    var hoveredId = -1;
    var selectedId = -1;

    function resize() {
      var rect = canvas.parentElement.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width || 420;
      height = rect.height || 400;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener("resize", resize);

    function firePulseFrom(nodeId, silent) {
      var src = nodes[nodeId];
      if (!src) return;
      src.energy = 1.25;
      edges.forEach(function (e) {
        if (e[0] === nodeId || e[1] === nodeId) {
          var target = e[0] === nodeId ? e[1] : e[0];
          packets.push({ from: nodeId, to: target, t: 0, speed: 0.026 + Math.random() * 0.012, color: src.color, hop: 1 });
        }
      });
      if (badge) {
        badge.textContent = "PROPAGATING ⚡";
        clearTimeout(badge._t);
        badge._t = setTimeout(function () { badge.textContent = "ACTIVE"; }, 1100);
      }
      if (!silent && window.ZBlog.audio) window.ZBlog.audio.playPulse();
    }

    function showInspector(node) {
      selectedId = node.id;
      if (!inspector) return;
      inspDot.style.background = node.color;
      inspDot.style.boxShadow = "0 0 10px " + node.color;
      inspTitle.textContent = node.label;
      inspDesc.textContent = node.desc;
      inspector.hidden = false;
    }

    function hitTest(clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      var px = clientX - rect.left;
      var py = clientY - rect.top;
      var best = -1;
      var bestDist = 26;
      for (var i = 0; i < nodes.length; i++) {
        var d = Math.hypot(nodes[i].sx - px, nodes[i].sy - py);
        if (d < bestDist) {
          bestDist = d;
          best = nodes[i].id;
        }
      }
      return best;
    }

    canvas.addEventListener("pointerdown", function (e) {
      dragging = true;
      dragMoved = false;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener("pointermove", function (e) {
      if (dragging) {
        var dx = e.clientX - lastX;
        var dy = e.clientY - lastY;
        if (Math.hypot(dx, dy) > 3) dragMoved = true;
        rotY += dx * 0.008;
        rotX += dy * 0.008;
        velY = dx * 0.0014;
        velX = dy * 0.0014;
        lastX = e.clientX;
        lastY = e.clientY;
      } else {
        hoveredId = hitTest(e.clientX, e.clientY);
      }
    });

    canvas.addEventListener("pointerup", function (e) {
      dragging = false;
      if (!dragMoved) {
        var hit = hitTest(e.clientX, e.clientY);
        if (hit !== -1) {
          firePulseFrom(hit);
          showInspector(nodes[hit]);
        }
      }
    });

    canvas.addEventListener("pointerleave", function () {
      hoveredId = -1;
    });

    if (inspClose) {
      inspClose.addEventListener("click", function () {
        inspector.hidden = true;
        selectedId = -1;
      });
    }
    if (inspPulseBtn) {
      inspPulseBtn.addEventListener("click", function () {
        if (selectedId !== -1) firePulseFrom(selectedId);
      });
    }
    if (inspFilterBtn) {
      inspFilterBtn.addEventListener("click", function () {
        if (selectedId !== -1 && typeof onSelectCategory === "function") {
          onSelectCategory(nodes[selectedId].cat);
        }
      });
    }
    if (triggerPulseBtn) {
      triggerPulseBtn.addEventListener("click", function () {
        var pick = selectedId !== -1 ? selectedId : Math.floor(Math.random() * nodes.length);
        firePulseFrom(pick);
      });
    }
    if (resetOrbitBtn) {
      resetOrbitBtn.addEventListener("click", function () {
        rotX = 0.25;
        rotY = 0.4;
        velX = 0;
        velY = 0.0045;
        if (window.ZBlog.audio) window.ZBlog.audio.playTick();
      });
    }

    function project() {
      var cx = width * 0.5;
      var cy = height * 0.49;
      var radius = Math.min(width, height) * 0.34;
      var cosX = Math.cos(rotX), sinX = Math.sin(rotX);
      var cosY = Math.cos(rotY), sinY = Math.sin(rotY);

      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        // Rotate Y then X
        var x1 = n.x * cosY - n.z * sinY;
        var z1 = n.x * sinY + n.z * cosY;
        var y2 = n.y * cosX - z1 * sinX;
        var z2 = n.y * sinX + z1 * cosX;

        var fov = 3.2;
        var scale = fov / (fov - z2);
        n.sx = cx + x1 * radius * scale;
        n.sy = cy + y2 * radius * scale;
        n.scale = scale;
        n.rz = z2;
        n.energy *= 0.96;
      }
    }

    function render() {
      if (!isElementOnScreen(canvas)) {
        requestAnimationFrame(render);
        return;
      }
      ctx.clearRect(0, 0, width, height);
      var light = isLightTheme();

      if (!dragging) {
        rotY += velY;
        rotX += velX;
        velX *= 0.95;
        velY = velY * 0.96 + 0.0038 * 0.04;
      }

      project();

      // Draw subtle equatorial orbital guides
      ctx.save();
      ctx.strokeStyle = light ? "rgba(15, 23, 42, 0.07)" : "rgba(148, 163, 184, 0.09)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(width * 0.5, height * 0.49, Math.min(width, height) * 0.38, Math.min(width, height) * 0.14, 0.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Draw Edges
      for (var e = 0; e < edges.length; e++) {
        var a = nodes[edges[e][0]];
        var b = nodes[edges[e][1]];
        var avgZ = (a.rz + b.rz) * 0.5;
        var highlight = hoveredId === a.id || hoveredId === b.id || selectedId === a.id || selectedId === b.id;
        var alpha = Math.max(0.08, (avgZ + 1.3) * 0.22);
        if (highlight) alpha = 0.78;
        ctx.strokeStyle = highlight
          ? "#38bdf8"
          : light
            ? "rgba(30, 41, 59, " + alpha + ")"
            : "rgba(148, 163, 184, " + alpha + ")";
        ctx.lineWidth = highlight ? 1.8 : 1;
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();
      }

      // Update & Draw Signal Packets
      for (var p = packets.length - 1; p >= 0; p--) {
        var pk = packets[p];
        pk.t += pk.speed;
        if (pk.t >= 1) {
          var dst = nodes[pk.to];
          dst.energy = 1.0;
          // Secondary hop wave
          if (pk.hop === 1) {
            edges.forEach(function (ed) {
              var nxt = ed[0] === pk.to ? ed[1] : ed[1] === pk.to ? ed[0] : -1;
              if (nxt !== -1 && nxt !== pk.from && Math.random() < 0.45) {
                packets.push({ from: pk.to, to: nxt, t: 0, speed: 0.025, color: dst.color, hop: 2 });
              }
            });
          }
          packets.splice(p, 1);
          continue;
        }
        var fn = nodes[pk.from], tn = nodes[pk.to];
        var px = fn.sx + (tn.sx - fn.sx) * pk.t;
        var py = fn.sy + (tn.sy - fn.sy) * pk.t;
        ctx.beginPath();
        ctx.arc(px, py, 3.8, 0, Math.PI * 2);
        ctx.fillStyle = pk.color;
        ctx.shadowColor = pk.color;
        ctx.shadowBlur = 12;
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Depth-sorted Nodes
      var sorted = nodes.slice().sort(function (u, v) { return u.rz - v.rz; });
      for (var i = 0; i < sorted.length; i++) {
        var nd = sorted[i];
        var isFocus = nd.id === hoveredId || nd.id === selectedId;
        var baseR = (4.6 + nd.energy * 3.8) * nd.scale + (isFocus ? 2.4 : 0);
        var depthAlpha = Math.max(0.32, Math.min(1, (nd.rz + 1.35) / 2.1));

        // Glow aura
        var grad = ctx.createRadialGradient(nd.sx, nd.sy, 0, nd.sx, nd.sy, baseR * 3.2);
        grad.addColorStop(0, nd.color + (isFocus || nd.energy > 0.2 ? "88" : "44"));
        grad.addColorStop(1, nd.color + "00");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(nd.sx, nd.sy, baseR * 3.2, 0, Math.PI * 2);
        ctx.fill();

        // Node core
        ctx.globalAlpha = depthAlpha;
        ctx.beginPath();
        ctx.arc(nd.sx, nd.sy, baseR, 0, Math.PI * 2);
        ctx.fillStyle = nd.color;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(nd.sx, nd.sy, baseR * 0.42, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();

        // Label
        ctx.font = (isFocus ? "600 " : "500 ") + Math.round(10.5 * nd.scale) + 'px "JetBrains Mono", sans-serif';
        ctx.fillStyle = light ? "#0f172a" : "#f1f5f9";
        ctx.textAlign = "center";
        ctx.fillText(nd.label, nd.sx, nd.sy - baseR - 7);
        ctx.globalAlpha = 1;
      }

      requestAnimationFrame(render);
    }

    requestAnimationFrame(render);

    // Subtle periodic autonomous pulse
    setInterval(function () {
      if (document.visibilityState === "visible" && packets.length === 0) {
        firePulseFrom(Math.floor(Math.random() * nodes.length), true); // ambient animation: no sound
      }
    }, 6500);

    return { firePulse: firePulseFrom };
  }

  /* ========================================================================
     3. PLAYABLE GNN MESSAGE-PASSING PLAYGROUND
     ======================================================================== */
  function initGNNPlayground() {
    var canvas = document.getElementById("gnn-playground-canvas");
    if (!canvas) return null;
    var ctx = canvas.getContext("2d");

    var statNodes = document.getElementById("gnn-stat-nodes");
    var statEdges = document.getElementById("gnn-stat-edges");
    var statLayer = document.getElementById("gnn-stat-layer");
    var statEnergy = document.getElementById("gnn-stat-energy");

    var stepBtn = document.getElementById("gnn-step-btn");
    var autoBtn = document.getElementById("gnn-auto-btn");
    var injectBtn = document.getElementById("gnn-inject-btn");
    var resetBtn = document.getElementById("gnn-reset-btn");
    var presetBtns = document.querySelectorAll(".gnn-presets .preset-btn");
    var speedBtns = document.querySelectorAll(".gnn-speed .speed-btn");

    var width = 0, height = 0, dpr = 1;
    var nodes = [];
    var edges = [];
    var signals = [];
    var layerCount = 0;
    var currentPreset = "smallworld";
    var autoTimer = null;
    // Playback speed multiplier: 0.5 = slow motion, 1 = normal, 2 = fast.
    // All sandbox timings below are divided/multiplied by this factor.
    var speedFactor = 1;
    var stepBusy = false;
    var generation = 0;
    var draggingNode = null;
    var dragMoved = false;
    var pointerStart = { x: 0, y: 0 };

    var vibrantPalette = [
      [56, 189, 248],   // Cyan
      [129, 140, 248],  // Violet
      [52, 211, 153],   // Emerald
      [251, 191, 36],   // Amber
      [251, 113, 133]   // Rose
    ];

    function resize() {
      var rect = canvas.parentElement.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width || 800;
      height = rect.height || 430;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function rgbStr(f, alpha) {
      return "rgba(" + Math.round(f[0]) + "," + Math.round(f[1]) + "," + Math.round(f[2]) + "," + (alpha == null ? 1 : alpha) + ")";
    }

    function calcDirichletEnergy() {
      if (edges.length === 0) return 0;
      var sum = 0;
      for (var i = 0; i < edges.length; i++) {
        var a = nodes[edges[i][0]].feat;
        var b = nodes[edges[i][1]].feat;
        var diffSq = Math.pow((a[0] - b[0]) / 255, 2) + Math.pow((a[1] - b[1]) / 255, 2) + Math.pow((a[2] - b[2]) / 255, 2);
        sum += diffSq;
      }
      return Math.min(1, (sum / edges.length) * 1.45);
    }

    function updateHUD() {
      if (statNodes) statNodes.textContent = String(nodes.length);
      if (statEdges) statEdges.textContent = String(edges.length);
      if (statLayer) statLayer.textContent = String(layerCount);
      if (statEnergy) statEnergy.textContent = calcDirichletEnergy().toFixed(2);
    }

    function buildPreset(name) {
      currentPreset = name;
      generation++;
      stepBusy = false;
      nodes = [];
      edges = [];
      signals = [];
      layerCount = 0;
      var cx = width * 0.5;
      var cy = height * 0.52;
      var rx = Math.min(width * 0.34, 270);
      var ry = Math.min(height * 0.32, 135);

      if (name === "star") {
        nodes.push({ x: cx, y: cy, feat: vibrantPalette[4].slice(), pulse: 0 });
        var spokes = 11;
        for (var s = 0; s < spokes; s++) {
          var ang = (Math.PI * 2 * s) / spokes;
          nodes.push({
            x: cx + Math.cos(ang) * rx,
            y: cy + Math.sin(ang) * ry,
            feat: vibrantPalette[s % 4].slice(),
            pulse: 0
          });
          edges.push([0, s + 1]);
          if (s > 0 && s % 2 === 0) edges.push([s, s + 1]);
        }
      } else if (name === "ring") {
        var count = 12;
        for (var r = 0; r < count; r++) {
          var a = (Math.PI * 2 * r) / count - Math.PI / 2;
          nodes.push({
            x: cx + Math.cos(a) * rx,
            y: cy + Math.sin(a) * ry,
            feat: (r < 6 ? vibrantPalette[0] : vibrantPalette[3]).slice(),
            pulse: 0
          });
          edges.push([r, (r + 1) % count]);
          if (r % 3 === 0) edges.push([r, (r + 2) % count]);
        }
      } else if (name === "communities") {
        var leftCx = cx - rx * 0.58;
        var rightCx = cx + rx * 0.58;
        for (var c = 0; c < 6; c++) {
          var angL = (Math.PI * 2 * c) / 6;
          nodes.push({ x: leftCx + Math.cos(angL) * 78, y: cy + Math.sin(angL) * 74, feat: vibrantPalette[0].slice(), pulse: 0 });
        }
        for (var d = 0; d < 6; d++) {
          var angR = (Math.PI * 2 * d) / 6;
          nodes.push({ x: rightCx + Math.cos(angR) * 78, y: cy + Math.sin(angR) * 74, feat: vibrantPalette[4].slice(), pulse: 0 });
        }
        for (var u = 0; u < 6; u++) {
          edges.push([u, (u + 1) % 6]);
          edges.push([u, (u + 2) % 6]);
          edges.push([6 + u, 6 + ((u + 1) % 6)]);
          edges.push([6 + u, 6 + ((u + 2) % 6)]);
        }
        // Bridge edges connecting the two communities
        edges.push([0, 9]);
        edges.push([1, 8]);
      } else {
        // Small world nebula
        var total = 13;
        for (var i = 0; i < total; i++) {
          var theta = (Math.PI * 2 * i) / total;
          var ringScale = i % 3 === 0 ? 0.45 : 0.96;
          nodes.push({
            x: cx + Math.cos(theta) * rx * ringScale + (Math.random() - 0.5) * 30,
            y: cy + Math.sin(theta) * ry * ringScale + (Math.random() - 0.5) * 24,
            feat: vibrantPalette[i % vibrantPalette.length].slice(),
            pulse: 0
          });
        }
        for (var m = 0; m < total; m++) {
          edges.push([m, (m + 1) % total]);
          if (m % 2 === 0) edges.push([m, (m + 3) % total]);
          if (m % 4 === 0) edges.push([m, (m + 6) % total]);
        }
      }

      updateHUD();
    }

    function runMessagePassingStep() {
      if (nodes.length === 0 || stepBusy) return;
      stepBusy = true;
      var gen = generation;

      // Launch visual light packets along all edges
      for (var e = 0; e < edges.length; e++) {
        var u = edges[e][0], v = edges[e][1];
        signals.push({ from: u, to: v, t: 0, color: rgbStr(nodes[u].feat, 0.95) });
        signals.push({ from: v, to: u, t: 0, color: rgbStr(nodes[v].feat, 0.95) });
      }

      if (window.ZBlog.audio) window.ZBlog.audio.playPulse();

      // Apply aggregation once packets have mostly arrived (~2s at 1x,
      // packets take ~2.8s end to end). Node colors then lerp smoothly
      // toward the aggregated feature instead of snapping in one frame.
      setTimeout(function () {
        if (gen !== generation) return; // preset/reset happened meanwhile
        stepBusy = false;
        var nextFeats = nodes.map(function (nd, idx) {
          var cur = nd.targetFeat || nd.feat;
          var neighbors = [];
          for (var j = 0; j < edges.length; j++) {
            if (edges[j][0] === idx) neighbors.push(edges[j][1]);
            else if (edges[j][1] === idx) neighbors.push(edges[j][0]);
          }
          if (neighbors.length === 0) return cur.slice();

          var sumR = 0, sumG = 0, sumB = 0;
          neighbors.forEach(function (ni) {
            var nf = nodes[ni].targetFeat || nodes[ni].feat;
            sumR += nf[0];
            sumG += nf[1];
            sumB += nf[2];
          });
          var avgR = sumR / neighbors.length;
          var avgG = sumG / neighbors.length;
          var avgB = sumB / neighbors.length;

          // Self-loop 0.7 + neighbor aggregation 0.3 (gentler oversmoothing)
          return [
            cur[0] * 0.7 + avgR * 0.3,
            cur[1] * 0.7 + avgG * 0.3,
            cur[2] * 0.7 + avgB * 0.3
          ];
        });

        nodes.forEach(function (nd, i) {
          nd.targetFeat = nextFeats[i];
          nd.pulse = 1;
        });
        layerCount++;
        updateHUD();
      }, 2000 / speedFactor);
    }

    function injectSignal(nodeIndex) {
      if (nodes.length === 0) return;
      var idx = typeof nodeIndex === "number" ? nodeIndex : Math.floor(Math.random() * nodes.length);
      var pick = vibrantPalette[Math.floor(Math.random() * vibrantPalette.length)];
      nodes[idx].feat = pick.slice();
      nodes[idx].targetFeat = pick.slice();
      nodes[idx].pulse = 1.4;
      updateHUD();
      if (window.ZBlog.audio) window.ZBlog.audio.playTick();
    }

    function getCanvasCoords(e) {
      var rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function findNodeAt(x, y) {
      for (var i = nodes.length - 1; i >= 0; i--) {
        if (Math.hypot(nodes[i].x - x, nodes[i].y - y) < 20) return i;
      }
      return -1;
    }

    canvas.addEventListener("pointerdown", function (e) {
      var pos = getCanvasCoords(e);
      pointerStart = pos;
      dragMoved = false;
      var hit = findNodeAt(pos.x, pos.y);
      if (hit !== -1) {
        draggingNode = hit;
        canvas.setPointerCapture(e.pointerId);
      } else {
        // Add a new node and wire to 2 nearest neighbors!
        var newIdx = nodes.length;
        var feat = vibrantPalette[newIdx % vibrantPalette.length].slice();
        var sortedIdx = nodes
          .map(function (n, idx) { return { idx: idx, d: Math.hypot(n.x - pos.x, n.y - pos.y) }; })
          .sort(function (a, b) { return a.d - b.d; });

        nodes.push({ x: pos.x, y: pos.y, feat: feat, pulse: 1.3 });
        for (var k = 0; k < Math.min(2, sortedIdx.length); k++) {
          edges.push([newIdx, sortedIdx[k].idx]);
        }
        updateHUD();
        if (window.ZBlog.audio) window.ZBlog.audio.playClick();
      }
    });

    canvas.addEventListener("pointermove", function (e) {
      if (draggingNode !== null) {
        var pos = getCanvasCoords(e);
        if (Math.hypot(pos.x - pointerStart.x, pos.y - pointerStart.y) > 4) dragMoved = true;
        nodes[draggingNode].x = Math.max(24, Math.min(width - 24, pos.x));
        nodes[draggingNode].y = Math.max(54, Math.min(height - 38, pos.y));
      }
    });

    canvas.addEventListener("pointerup", function () {
      if (draggingNode !== null && !dragMoved) {
        injectSignal(draggingNode);
      }
      draggingNode = null;
    });

    if (stepBtn) stepBtn.addEventListener("click", runMessagePassingStep);
    if (injectBtn) injectBtn.addEventListener("click", function () { injectSignal(); });
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        if (autoTimer) {
          clearInterval(autoTimer);
          autoTimer = null;
          if (autoBtn) autoBtn.querySelector("span").textContent = "⟳ 自动演进";
        }
        buildPreset(currentPreset);
        if (window.ZBlog.audio) window.ZBlog.audio.playClick();
      });
    }
    function startAutoTimer() {
      // One layer every ~5.2s at 1x, so each propagation can be watched.
      autoTimer = setInterval(runMessagePassingStep, 5200 / speedFactor);
    }

    if (autoBtn) {
      autoBtn.addEventListener("click", function () {
        if (autoTimer) {
          clearInterval(autoTimer);
          autoTimer = null;
          autoBtn.querySelector("span").textContent = "⟳ 自动演进";
        } else {
          runMessagePassingStep();
          startAutoTimer();
          autoBtn.querySelector("span").textContent = "⏸ 暂停演进";
        }
      });
    }

    speedBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        speedBtns.forEach(function (b) { b.classList.remove("active"); });
        btn.classList.add("active");
        speedFactor = parseFloat(btn.getAttribute("data-speed")) || 1;
        if (autoTimer) {
          clearInterval(autoTimer);
          startAutoTimer();
        }
        if (window.ZBlog.audio) window.ZBlog.audio.playTick();
      });
    });

    presetBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        presetBtns.forEach(function (b) { b.classList.remove("active"); });
        btn.classList.add("active");
        buildPreset(btn.getAttribute("data-preset"));
        if (window.ZBlog.audio) window.ZBlog.audio.playClick();
      });
    });

    resize();
    buildPreset("smallworld");
    window.addEventListener("resize", function () {
      var prevW = width || 800;
      var prevH = height || 430;
      var rect = canvas.parentElement.getBoundingClientRect();
      if (!rect.width) return; // hidden tab: wait until visible
      resize();
      if (nodes.length === 0) {
        buildPreset(currentPreset);
      } else {
        // Preserve user-added nodes, dragged topology & layer progress on resize!
        var sx = width / prevW;
        var sy = height / prevH;
        nodes.forEach(function (nd) {
          nd.x = Math.max(24, Math.min(width - 24, nd.x * sx));
          nd.y = Math.max(54, Math.min(height - 38, nd.y * sy));
        });
      }
    });

    function render() {
      if (!isElementOnScreen(canvas)) {
        requestAnimationFrame(render);
        return;
      }
      ctx.clearRect(0, 0, width, height);
      var light = isLightTheme();

      // Subtle technical grid backdrop
      ctx.strokeStyle = light ? "rgba(15, 23, 42, 0.045)" : "rgba(148, 163, 184, 0.055)";
      ctx.lineWidth = 1;
      for (var gx = 0; gx < width; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }
      for (var gy = 0; gy < height; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(width, gy);
        ctx.stroke();
      }

      // Draw edges with blended gradient between endpoint node features
      for (var e = 0; e < edges.length; e++) {
        var na = nodes[edges[e][0]];
        var nb = nodes[edges[e][1]];
        if (!na || !nb) continue;
        var eg = ctx.createLinearGradient(na.x, na.y, nb.x, nb.y);
        eg.addColorStop(0, rgbStr(na.feat, light ? 0.45 : 0.36));
        eg.addColorStop(1, rgbStr(nb.feat, light ? 0.45 : 0.36));
        ctx.strokeStyle = eg;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(na.x, na.y);
        ctx.lineTo(nb.x, nb.y);
        ctx.stroke();
      }

      // Update & draw flying feature packets (~2.8s end to end at 1x)
      for (var s = signals.length - 1; s >= 0; s--) {
        var sg = signals[s];
        sg.t += 0.006 * speedFactor;
        if (sg.t >= 1) {
          signals.splice(s, 1);
          continue;
        }
        var u = nodes[sg.from], v = nodes[sg.to];
        if (!u || !v) { signals.splice(s, 1); continue; }
        var sx = u.x + (v.x - u.x) * sg.t;
        var sy = u.y + (v.y - u.y) * sg.t;
        ctx.beginPath();
        ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = sg.color;
        ctx.shadowColor = sg.color;
        ctx.shadowBlur = 12;
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Ease node colors toward their aggregated target feature
      var transitioning = false;
      for (var n = 0; n < nodes.length; n++) {
        var tn = nodes[n];
        if (!tn.targetFeat) continue;
        var ease = Math.min(1, 0.025 * speedFactor);
        for (var ch = 0; ch < 3; ch++) {
          var diff = tn.targetFeat[ch] - tn.feat[ch];
          if (Math.abs(diff) > 0.4) {
            tn.feat[ch] += diff * ease;
            transitioning = true;
          } else {
            tn.feat[ch] = tn.targetFeat[ch];
          }
        }
      }
      if (transitioning) updateHUD();

      // Draw nodes
      for (var i = 0; i < nodes.length; i++) {
        var nd = nodes[i];
        nd.pulse *= 0.96;
        var r = 13 + nd.pulse * 5;

        // Halo
        var hg = ctx.createRadialGradient(nd.x, nd.y, 4, nd.x, nd.y, r * 2.3);
        hg.addColorStop(0, rgbStr(nd.feat, 0.42));
        hg.addColorStop(1, rgbStr(nd.feat, 0));
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.arc(nd.x, nd.y, r * 2.3, 0, Math.PI * 2);
        ctx.fill();

        // Outer glass ring
        ctx.beginPath();
        ctx.arc(nd.x, nd.y, r, 0, Math.PI * 2);
        ctx.fillStyle = rgbStr(nd.feat, 0.92);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = light ? "#ffffff" : "rgba(255,255,255,0.72)";
        ctx.stroke();

        // Index label inside node
        ctx.font = '600 10px "JetBrains Mono", sans-serif';
        ctx.fillStyle = "#06101c";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(i), nd.x, nd.y + 0.5);
      }

      requestAnimationFrame(render);
    }

    requestAnimationFrame(render);

    return { step: runMessagePassingStep, buildPreset: buildPreset };
  }

  window.ZBlog.canvas = {
    initBackgroundConstellation: initBackgroundConstellation,
    initHero3DGraph: initHero3DGraph,
    initGNNPlayground: initGNNPlayground
  };
})();
