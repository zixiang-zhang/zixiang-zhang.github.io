/* ==========================================================================
   GNN ENCODER X-RAY VISUALIZER (js/gnn-encoder.js)
   Makes GNN Encoder execution 100% transparent & interactive:
   Input (X, A) -> Message & Aggregate -> Linear Transform W -> ReLU -> Downstream
   ========================================================================== */

window.ZBlog = window.ZBlog || {};

(function () {
  var DIM_NAMES = ["d₀ 图结构", "d₁ 智能体", "d₂ 工程系统", "d₃ 数学理论"];
  var DIM_COLORS = ["#38bdf8", "#a78bfa", "#34d399", "#fbbf24"];

  // 7 relatable academic/AI topic nodes with normalized layout coordinates (0..1)
  var BASE_NODES = [
    { id: 0, label: "GNN论文", nx: 0.48, ny: 0.48, initFeat: [0.92, 0.14, 0.20, 0.88] },
    { id: 1, label: "图提示",   nx: 0.24, ny: 0.24, initFeat: [0.88, 0.36, 0.28, 0.74] },
    { id: 2, label: "分子图",   nx: 0.18, ny: 0.70, initFeat: [0.95, 0.08, 0.14, 0.92] },
    { id: 3, label: "Agent",    nx: 0.74, ny: 0.24, initFeat: [0.16, 0.94, 0.76, 0.24] },
    { id: 4, label: "工具调用", nx: 0.86, ny: 0.56, initFeat: [0.10, 0.88, 0.92, 0.18] },
    { id: 5, label: "记忆系统", nx: 0.68, ny: 0.80, initFeat: [0.32, 0.84, 0.72, 0.40] },
    { id: 6, label: "RAG检索",  nx: 0.44, ny: 0.82, initFeat: [0.46, 0.70, 0.86, 0.32] }
  ];

  var EDGES = [
    [0, 1], [0, 2], [1, 2],
    [0, 3], [0, 6],
    [3, 4], [3, 5], [4, 5], [5, 6]
  ];

  // Curated signed 4x4 learnable weight matrix W^(k)
  var DEFAULT_W = [
    [ 0.82, -0.44,  0.12,  0.46],
    [-0.68,  0.86,  0.34, -0.32],
    [-0.36,  0.38,  0.78, -0.58],
    [ 0.56, -0.52, -0.24,  0.78]
  ];

  function isLight() {
    return document.documentElement.getAttribute("data-theme") === "light";
  }

  function clone2D(mat) {
    return mat.map(function (row) { return row.slice(); });
  }

  function fmt(n) {
    return (n >= 0 ? "+" : "") + n.toFixed(2);
  }

  function fmtPlain(n) {
    return n.toFixed(2);
  }

  function getNeighbors(nodeId) {
    var out = [];
    for (var i = 0; i < EDGES.length; i++) {
      if (EDGES[i][0] === nodeId) out.push(EDGES[i][1]);
      else if (EDGES[i][1] === nodeId) out.push(EDGES[i][0]);
    }
    out.sort(function (a, b) { return a - b; });
    return out;
  }

  function matVecMul(W, vec) {
    var res = [];
    for (var r = 0; r < 4; r++) {
      var sum = 0;
      for (var c = 0; c < 4; c++) sum += W[r][c] * vec[c];
      res.push(sum);
    }
    return res;
  }

  function cosineSim(a, b) {
    var dot = 0, na = 0, nb = 0;
    for (var i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      na += a[i] * a[i];
      nb += b[i] * b[i];
    }
    if (na === 0 || nb === 0) return 0;
    return dot / (Math.sqrt(na) * Math.sqrt(nb));
  }

  function initGNNEncoder() {
    var canvas = document.getElementById("enc-graph-canvas");
    var adjGrid = document.getElementById("enc-adj-grid");
    var inspectorStage = document.getElementById("enc-inspector-stage");
    var flowStrip = document.getElementById("enc-flow-strip");
    var explainText = document.getElementById("enc-explain-text");
    var layerBadge = document.getElementById("enc-layer-badge");
    var targetPill = document.getElementById("enc-target-pill");
    var nbrSummary = document.getElementById("enc-nbr-summary");
    var nextLayerNum = document.getElementById("enc-next-layer-num");

    var stepPills = document.querySelectorAll("#enc-stepper .enc-step-pill");
    var playBtn = document.getElementById("enc-play-btn");
    var commitBtn = document.getElementById("enc-commit-layer-btn");
    var shuffleWBtn = document.getElementById("enc-shuffle-w-btn");
    var resetBtn = document.getElementById("enc-reset-btn");

    if (!canvas || !inspectorStage) return null;
    var ctx = canvas.getContext("2d");

    var state = {
      layer: 0,
      stage: 0,           // 0: Input, 1: Aggregate, 2: Linear W, 3: ReLU Output, 4: Downstream
      selected: 0,        // Focused node v_i
      downstreamTab: "classify", // classify | link | readout
      H: BASE_NODES.map(function (n) { return n.initFeat.slice(); }),
      W: clone2D(DEFAULT_W),
      packets: [],
      playTimer: null,
      width: 440,
      height: 292,
      dpr: 1
    };

    function computeForNode(idx) {
      var nbrs = getNeighbors(idx);
      var sources = [idx].concat(nbrs); // self-loop + 1-hop neighbors
      var agg = [0, 0, 0, 0];
      for (var s = 0; s < sources.length; s++) {
        var feat = state.H[sources[s]];
        for (var d = 0; d < 4; d++) agg[d] += feat[d];
      }
      for (var k = 0; k < 4; k++) agg[k] /= sources.length;

      var z = matVecMul(state.W, agg);
      var out = z.map(function (v) { return Math.max(0, v); });
      return {
        node: BASE_NODES[idx],
        input: state.H[idx],
        neighbors: nbrs,
        sources: sources,
        agg: agg,
        z: z,
        out: out
      };
    }

    function computeAllNextH() {
      var rawAll = BASE_NODES.map(function (_, i) { return computeForNode(i).out; });
      // Gentle cap normalization so multi-layer visualization stays crisp in [0, 1.1]
      var maxVal = 0.001;
      rawAll.forEach(function (vec) {
        vec.forEach(function (v) { if (v > maxVal) maxVal = v; });
      });
      var scale = maxVal > 1.05 ? (1.0 / maxVal) : 1.0;
      return rawAll.map(function (vec) {
        return vec.map(function (v) { return v * scale; });
      });
    }

    function firePacketsToTarget() {
      state.packets = [];
      var nbrs = getNeighbors(state.selected);
      nbrs.forEach(function (nid, i) {
        state.packets.push({
          from: nid,
          to: state.selected,
          t: -i * 0.14,
          speed: 0.015,
          label: "h" + nid
        });
      });
    }

    function getDimLabel(d) {
      if (state.layer === 0) return DIM_NAMES[d];
      return "h" + d + "⁽" + state.layer + "⁾ 隐维" + d;
    }

    function renderVectorBarsHTML(vec, opts) {
      opts = opts || {};
      var maxScale = opts.maxScale || 1.15;
      var useNextLayerLabel = !!opts.nextLayer;
      return (
        '<div class="vec-bars">' +
        vec.map(function (v, d) {
          var isNeg = v < 0;
          var pct = Math.min(100, (Math.abs(v) / maxScale) * 100);
          var barColor = isNeg ? "#fb7185" : DIM_COLORS[d];
          var valCls = isNeg ? "vec-dim-val is-neg" : "vec-dim-val";
          var lbl = useNextLayerLabel
            ? ("h" + d + "⁽" + (state.layer + 1) + "⁾ 隐维" + d)
            : getDimLabel(d);
          return (
            '<div class="vec-dim">' +
              '<div class="vec-dim-label"><span>' + lbl + '</span><span class="' + valCls + '">' + (opts.signed ? fmt(v) : fmtPlain(v)) + "</span></div>" +
              '<div class="vec-track"><div class="vec-fill" style="width:' + pct.toFixed(1) + "%;background:" + barColor + '"></div></div>' +
            "</div>"
          );
        }).join("") +
        "</div>"
      );
    }

    function renderAdjacencyMatrix() {
      if (!adjGrid) return;
      var html = '<div class="adj-hdr">Ã</div>';
      for (var c = 0; c < 7; c++) {
        html += '<div class="adj-hdr' + (c === state.selected ? " is-active" : "") + '">v' + c + "</div>";
      }
      var adjSet = {};
      EDGES.forEach(function (e) {
        adjSet[e[0] + "-" + e[1]] = 1;
        adjSet[e[1] + "-" + e[0]] = 1;
      });
      for (var r = 0; r < 7; r++) {
        var isSelRow = r === state.selected;
        html += '<button type="button" class="adj-hdr adj-row-btn' + (isSelRow ? " is-active" : "") + '" data-node="' + r + '" title="点击切换聚焦节点 v' + r + '">v' + r + "</button>";
        for (var col = 0; col < 7; col++) {
          var v = (r === col || adjSet[r + "-" + col]) ? 1 : 0;
          html += '<div class="adj-cell' + (v ? " val-1" : "") + (isSelRow ? " is-row" : "") + '" data-node="' + r + '">' + v + "</div>";
        }
      }
      adjGrid.innerHTML = html;
    }

    // Allow clicking any row of the 7x7 Adjacency Matrix to switch focused node!
    if (adjGrid) {
      adjGrid.addEventListener("click", function (ev) {
        var cell = ev.target.closest("[data-node]");
        if (!cell) return;
        var nid = Number(cell.getAttribute("data-node"));
        if (!isNaN(nid) && nid >= 0 && nid < BASE_NODES.length) {
          state.selected = nid;
          if (state.stage === 1) firePacketsToTarget();
          if (window.ZBlog.audio) window.ZBlog.audio.playClick();
          renderInspector();
        }
      });
    }

    function renderFlowStrip(calc) {
      if (!flowStrip) return;
      var items = [
        { s: 0, lbl: "① 输入 h" + state.selected + "⁽" + state.layer + "⁾", vec: calc.input },
        { s: 1, lbl: "② 聚合均值 m" + state.selected, vec: calc.agg },
        { s: 2, lbl: "③ 线性 W·m" + state.selected, vec: calc.z },
        { s: 3, lbl: "④ 输出 h" + state.selected + "⁽" + (state.layer + 1) + "⁾", vec: calc.out }
      ];
      flowStrip.innerHTML = items.map(function (it) {
        var nums = "[" + it.vec.map(function (x) { return x.toFixed(2); }).join(", ") + "]";
        return (
          '<div class="flow-mini-box' + (state.stage === it.s ? " active" : "") + '" data-jump-stage="' + it.s + '">' +
            '<span class="flow-mini-lbl">' + it.lbl + "</span>" +
            '<div class="flow-mini-nums">' + nums + "</div>" +
          "</div>"
        );
      }).join("");

      flowStrip.querySelectorAll(".flow-mini-box").forEach(function (box) {
        box.addEventListener("click", function () {
          setStage(Number(box.getAttribute("data-jump-stage")));
        });
      });
    }

    function drawEmbeddingScatter(allH) {
      var eCanvas = document.getElementById("enc-embed-canvas");
      if (!eCanvas) return;
      var ectx = eCanvas.getContext("2d");
      var rect = eCanvas.parentElement.getBoundingClientRect();
      var w = rect.width || 440, h = rect.height || 175;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      eCanvas.width = Math.floor(w * dpr);
      eCanvas.height = Math.floor(h * dpr);
      ectx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ectx.clearRect(0, 0, w, h);

      var light = isLight();
      // Project 4D embedding -> 2D semantic plane: X = (Agent+Systems) - (Graph+Theory), Y = (Theory - Systems)
      var pts = allH.map(function (v, i) {
        var px = (v[1] + v[2]) - (v[0] + v[3]); // -2..+2
        var py = (v[3] + v[0] * 0.3) - (v[2] + v[1] * 0.2);
        return {
          id: i,
          x: w * 0.5 + px * (w * 0.22),
          y: h * 0.52 - py * (h * 0.26)
        };
      });

      // Axes
      ectx.strokeStyle = light ? "rgba(15,23,42,0.12)" : "rgba(148,163,184,0.16)";
      ectx.lineWidth = 1;
      ectx.beginPath();
      ectx.moveTo(16, h * 0.52); ectx.lineTo(w - 16, h * 0.52);
      ectx.moveTo(w * 0.5, 14); ectx.lineTo(w * 0.5, h - 14);
      ectx.stroke();

      ectx.font = '10px "JetBrains Mono", sans-serif';
      ectx.fillStyle = light ? "#64748b" : "#94a3b8";
      ectx.textAlign = "left"; ectx.fillText("← 偏图结构/理论", 14, 16);
      ectx.textAlign = "right"; ectx.fillText("偏 Agent/工程 →", w - 14, 16);

      // Faint edges in embedding space
      ectx.strokeStyle = light ? "rgba(99,102,241,0.22)" : "rgba(129,140,248,0.24)";
      EDGES.forEach(function (e) {
        ectx.beginPath();
        ectx.moveTo(pts[e[0]].x, pts[e[0]].y);
        ectx.lineTo(pts[e[1]].x, pts[e[1]].y);
        ectx.stroke();
      });

      // Node dots
      pts.forEach(function (pt) {
        var isSel = pt.id === state.selected;
        var col = pt.id <= 2 ? "#38bdf8" : "#a78bfa";
        ectx.beginPath();
        ectx.arc(pt.x, pt.y, isSel ? 7 : 5, 0, Math.PI * 2);
        ectx.fillStyle = isSel ? "#34d399" : col;
        ectx.fill();
        if (isSel) {
          ectx.strokeStyle = "#ffffff";
          ectx.lineWidth = 2;
          ectx.stroke();
        }
        ectx.font = (isSel ? "700 " : "500 ") + '10px "Plus Jakarta Sans", sans-serif';
        ectx.fillStyle = light ? "#0f172a" : "#f1f5f9";
        ectx.textAlign = "center";
        ectx.fillText("v" + pt.id + " " + BASE_NODES[pt.id].label, pt.x, pt.y - 10);
      });
    }

    function renderInspector() {
      var calc = computeForNode(state.selected);
      var k = state.layer;
      var nbrListStr = calc.sources.map(function (id) { return "v" + id; }).join(" + ");

      if (layerBadge) layerBadge.textContent = "ENCODER LAYER " + k + " → " + (k + 1);
      if (nextLayerNum) nextLayerNum.textContent = String(k + 1);
      if (targetPill) targetPill.textContent = "聚焦：v" + calc.node.id + " " + calc.node.label;
      if (nbrSummary) nbrSummary.textContent = "含自身共 " + calc.sources.length + " 个消息源 (" + nbrListStr + ")";

      var explains = [
        "【① 输入是什么？】GNN 编码器的输入就两样东西：① 节点特征矩阵 X（每个节点是一串 4 维数字向量，不是玄学的颜色）；② 邻接矩阵 Ã（左下角亮起的那一行，决定谁有资格给 v" + state.selected + " 发消息）。",
        "【② 消息传递怎么聚？】只看 v" + state.selected + " 的 1 跳邻居 " + calc.neighbors.map(function (n) { return "v" + n; }).join("、") + " 和它自己！左图光球飞进 v" + state.selected + " 后，逐维求平均得到融合邻域上下文的向量 m" + state.selected + "。",
        "【③ 为什么要乘权重矩阵 W？】光求平均只是「无脑混匀」，没有学习能力！乘上可训练的 4×4 权重矩阵 W 后，编码器学会放大关键特征、抑制无关维度（注意看某些维变成了负数）。",
        "【④ ReLU 激活与本层输出】把线性结果 z" + state.selected + " 过一遍 ReLU(x)=max(0,x)，负值截断归零、保留非线性表达力，最终输出新节点向量 h" + state.selected + "⁽" + (k + 1) + "⁾！这就是 1 层 GNN 编码器产出的 Embedding。",
        "【⑤ 编码完的向量拿来干嘛？】GNN 编码器本身只负责「把图节点翻译成富含结构信息的向量」。拿到这些向量后，后面接不同小头（Head）就能做节点分类、链接预测或整图池化（GraphPrompt 入口）！"
      ];
      if (explainText) explainText.textContent = explains[state.stage];

      var html = "";
      if (state.stage === 0) {
        html =
          '<div class="enc-stage-title-row">' +
            '<h3 class="enc-stage-title">① 编码器输入：目标节点与 1 跳邻居特征向量</h3>' +
            '<span class="enc-formula-chip">Input: H⁽' + k + '⁾ ∈ ℝ⁷ˣ⁴ , Ã ∈ {0,1}⁷ˣ⁷</span>' +
          "</div>" +
          '<div class="vec-card highlight">' +
            '<div class="vec-card-head"><span>🎯 目标节点 v' + calc.node.id + " · " + calc.node.label + '（自身向量 h' + calc.node.id + "⁽" + k + '⁾）</span><span class="mono-muted">权重 1/' + calc.sources.length + "</span></div>" +
            renderVectorBarsHTML(calc.input) +
          "</div>" +
          '<div class="mono-muted">来自邻接矩阵第 ' + calc.node.id + ' 行的 1 跳邻居（本层将向 v' + calc.node.id + " 发送消息）：</div>" +
          '<div class="nbr-vec-grid">' +
            calc.neighbors.map(function (nid) {
              return (
                '<div class="vec-card">' +
                  '<div class="vec-card-head"><span>↗ v' + nid + " · " + BASE_NODES[nid].label + '</span><span class="mono-muted">h' + nid + "⁽" + k + "⁾</span></div>" +
                  renderVectorBarsHTML(state.H[nid]) +
                "</div>"
              );
            }).join("") +
          "</div>";
      } else if (state.stage === 1) {
        html =
          '<div class="enc-stage-title-row">' +
            '<h3 class="enc-stage-title">② 消息传递 & 邻域聚合（Message & Aggregate）</h3>' +
            '<span class="enc-formula-chip">mᵢ = (1/' + calc.sources.length + ") · (" + nbrListStr + ")</span>" +
          "</div>" +
          '<div class="vec-card">' +
            '<div class="vec-card-head"><span>聚合前：v' + calc.node.id + " 自身特征 h" + calc.node.id + "⁽" + k + "⁾</span><span class='mono-muted'>还没听取邻居意见</span></div>" +
            renderVectorBarsHTML(calc.input) +
          "</div>" +
          '<div class="vec-card highlight">' +
            '<div class="vec-card-head"><span>✨ 聚合后：邻域消息向量 m' + calc.node.id + '</span><span class="mono-muted">已融合 ' + calc.sources.length + " 个节点均值</span></div>" +
            renderVectorBarsHTML(calc.agg) +
          "</div>" +
          '<div class="mono-muted">💡 逐维算例（第 0 维 d₀）：(' +
            calc.sources.map(function (id) { return state.H[id][0].toFixed(2); }).join(" + ") +
          ") / " + calc.sources.length + " = <strong>" + calc.agg[0].toFixed(2) + "</strong>。点击左图切换不同节点，邻居集合不同，聚合结果立刻变化！</div>";
      } else if (state.stage === 2) {
        var wCells = "";
        for (var r = 0; r < 4; r++) {
          for (var c = 0; c < 4; c++) {
            var val = state.W[r][c];
            wCells += '<div class="w-cell ' + (val >= 0 ? "pos" : "neg") + '">' + fmt(val) + "</div>";
          }
        }
        html =
          '<div class="enc-stage-title-row">' +
            '<h3 class="enc-stage-title">③ 线性特征变换：乘上可学习权重矩阵 W⁽' + k + '⁾</h3>' +
            '<span class="enc-formula-chip">zᵢ = W⁽' + k + "⁾ · mᵢ</span>" +
          "</div>" +
          '<div class="w-matrix-layout">' +
            '<div>' +
              '<div class="mono-muted" style="margin-bottom:6px">权重矩阵 W (4×4 · 反向传播学出来)</div>' +
              '<div class="w-grid">' + wCells + "</div>" +
            "</div>" +
            '<div class="vec-card highlight">' +
              '<div class="vec-card-head"><span>⚡ 矩阵乘输出 z' + calc.node.id + '（含正负值）</span><span class="mono-muted">红条 = 负激活</span></div>' +
              renderVectorBarsHTML(calc.z, { signed: true, maxScale: 1.35 }) +
              '<p class="mono-muted" style="margin:10px 0 0;line-height:1.5">点上方「🎲 换权重 W」可以实时更换矩阵参数，亲眼看同一个节点如何在不同权重下被映射到不同特征空间。</p>' +
            "</div>" +
          "</div>";
      } else if (state.stage === 3) {
        html =
          '<div class="enc-stage-title-row">' +
            '<h3 class="enc-stage-title">④ 非线性激活 ReLU → 产出新节点 Embedding</h3>' +
            '<span class="enc-formula-chip">hᵢ⁽' + (k + 1) + "⁾ = ReLU(zᵢ) = max(0, zᵢ)</span>" +
          "</div>" +
          '<div class="relu-grid">' +
            calc.z.map(function (zv, d) {
              var outv = calc.out[d];
              var cut = zv < 0;
              return (
                '<div class="relu-card ' + (cut ? "cut" : "pass") + '">' +
                  '<div class="mono-muted">' + DIM_NAMES[d] + "</div>" +
                  '<div class="relu-before">z = ' + fmt(zv) + "</div>" +
                  '<div class="relu-arrow">↓ ReLU</div>' +
                  '<div class="relu-after">' + fmtPlain(outv) + "</div>" +
                  '<span class="relu-tag">' + (cut ? "负值归零 ✂" : "保留激活 ✓") + "</span>" +
                "</div>"
              );
            }).join("") +
          "</div>" +
          '<div class="vec-card highlight">' +
            '<div class="vec-card-head"><span>🎉 本层编码器最终输出：h' + calc.node.id + "⁽" + (k + 1) + '⁾（隐空间表征）</span><span class="mono-muted">点「⏭ 完成第 ' + (k + 1) + ' 层编码」堆叠更深层</span></div>' +
            renderVectorBarsHTML(calc.out, { maxScale: 1.35, nextLayer: true }) +
          "</div>";
      } else {
        // Stage 4: Downstream Tasks (What is the Encoder Output ACTUALLY used for?)
        var allNext = computeAllNextH();
        var curEmb = allNext[state.selected];

        var dsBody = "";
        if (state.downstreamTab === "classify") {
          // 3-class linear readout head + Softmax
          var logits = [
            curEmb[0] * 2.4 + curEmb[3] * 1.9 - curEmb[1] * 0.8,   // 图学习 / GNN
            curEmb[1] * 2.5 + curEmb[2] * 1.1 - curEmb[0] * 0.7,   // AI Agent
            curEmb[2] * 2.3 + curEmb[1] * 0.6 + curEmb[0] * 0.4    // 系统与检索工程
          ];
          var maxL = Math.max.apply(null, logits);
          var exps = logits.map(function (x) { return Math.exp(x - maxL); });
          var sumE = exps[0] + exps[1] + exps[2];
          var probs = exps.map(function (e) { return (e / sumE) * 100; });
          var classes = [
            { name: "图神经网络 / 图表示学习", p: probs[0], col: "#38bdf8" },
            { name: "AI Agent / 自主智能体", p: probs[1], col: "#a78bfa" },
            { name: "系统工程 / 检索基础设施", p: probs[2], col: "#34d399" }
          ];
          dsBody =
            '<div class="vec-card">' +
              '<div class="vec-card-head"><span>🎯 节点分类头：Softmax(W_cls · h' + state.selected + ')</span><span class="mono-muted">给当前节点打类别标签</span></div>' +
              '<div class="prob-list">' +
                classes.map(function (cl) {
                  return (
                    '<div class="prob-row">' +
                      '<div class="prob-head"><span>' + cl.name + "</span><strong>" + cl.p.toFixed(1) + "%</strong></div>" +
                      '<div class="prob-rail"><div class="prob-fill" style="width:' + cl.p.toFixed(1) + "%;background:" + cl.col + '"></div></div>' +
                    "</div>"
                  );
                }).join("") +
              "</div>" +
            "</div>";
        } else if (state.downstreamTab === "link") {
          var existing = {};
          getNeighbors(state.selected).forEach(function (n) { existing[n] = true; });
          var candidates = [];
          for (var j = 0; j < BASE_NODES.length; j++) {
            if (j === state.selected || existing[j]) continue;
            var sim = cosineSim(curEmb, allNext[j]);
            var prob = (1 / (1 + Math.exp(-(sim * 3.2 - 1.1)))) * 100;
            candidates.push({ id: j, label: BASE_NODES[j].label, sim: sim, prob: prob });
          }
          candidates.sort(function (a, b) { return b.prob - a.prob; });
          dsBody =
            '<div class="vec-card">' +
              '<div class="vec-card-head"><span>🔗 链接预测头：σ(h' + state.selected + ' · hⱼ)</span><span class="mono-muted">预测 v' + state.selected + " 最可能新增哪些连边</span></div>" +
              '<div class="prob-list">' +
                candidates.slice(0, 4).map(function (cd) {
                  return (
                    '<div class="prob-row">' +
                      '<div class="prob-head"><span>v' + state.selected + " ↔ v" + cd.id + " (" + cd.label + ")</span><strong>" + cd.prob.toFixed(1) + "% 相似</strong></div>" +
                      '<div class="prob-rail"><div class="prob-fill" style="width:' + cd.prob.toFixed(1) + '%;background:linear-gradient(90deg,#38bdf8,#34d399)"></div></div>' +
                    "</div>"
                  );
                }).join("") +
              "</div>" +
            "</div>";
        } else {
          // Graph Readout + 2D Embedding Space
          var gVec = [0, 0, 0, 0];
          allNext.forEach(function (v) { for (var d = 0; d < 4; d++) gVec[d] += v[d] / allNext.length; });
          dsBody =
            '<div class="vec-card">' +
              '<div class="vec-card-head"><span>🌐 整图池化 Readout：h_G = MEAN(H⁽' + (k + 1) + '⁾)</span><span class="mono-muted">整图分类 & GraphPrompt 入口</span></div>' +
              renderVectorBarsHTML(gVec) +
            "</div>" +
            '<div class="embed-canvas-wrap"><canvas id="enc-embed-canvas"></canvas></div>';
        }

        html =
          '<div class="enc-stage-title-row">' +
            '<h3 class="enc-stage-title">⑤ 编码器输出的 Embedding 拿去做什么？</h3>' +
            '<div class="downstream-tabs">' +
              '<button type="button" class="ds-tab' + (state.downstreamTab === "classify" ? " active" : "") + '" data-ds="classify">🎯 节点分类</button>' +
              '<button type="button" class="ds-tab' + (state.downstreamTab === "link" ? " active" : "") + '" data-ds="link">🔗 链接预测</button>' +
              '<button type="button" class="ds-tab' + (state.downstreamTab === "readout" ? " active" : "") + '" data-ds="readout">🌐 整图池化 &amp; 2D空间</button>' +
            "</div>" +
          "</div>" +
          dsBody;
      }

      inspectorStage.innerHTML = html;
      inspectorStage.querySelectorAll(".ds-tab").forEach(function (tab) {
        tab.addEventListener("click", function () {
          state.downstreamTab = tab.getAttribute("data-ds");
          renderInspector();
          if (window.ZBlog.audio) window.ZBlog.audio.playTick();
        });
      });

      if (state.stage === 4 && state.downstreamTab === "readout") {
        requestAnimationFrame(function () { drawEmbeddingScatter(computeAllNextH()); });
      }

      renderAdjacencyMatrix();
      renderFlowStrip(calc);
    }

    function setStage(idx) {
      state.stage = Math.max(0, Math.min(4, idx));
      stepPills.forEach(function (p) {
        p.classList.toggle("active", Number(p.getAttribute("data-stage")) === state.stage);
      });
      if (state.stage === 1) {
        firePacketsToTarget();
        if (window.ZBlog.audio) window.ZBlog.audio.playPulse();
      } else {
        if (window.ZBlog.audio) window.ZBlog.audio.playTick();
      }
      renderInspector();
    }

    function stopWalkthrough() {
      if (state.playTimer) {
        clearInterval(state.playTimer);
        state.playTimer = null;
      }
      if (playBtn) playBtn.querySelector("span").textContent = "▶ 慢动作逐步演示";
    }

    function toggleWalkthrough() {
      if (state.playTimer) {
        stopWalkthrough();
        return;
      }
      setStage(0);
      if (playBtn) playBtn.querySelector("span").textContent = "⏸ 暂停逐步演示";
      state.playTimer = setInterval(function () {
        if (state.stage < 4) {
          setStage(state.stage + 1);
        } else {
          stopWalkthrough();
        }
      }, 2400);
    }

    function commitNextLayer() {
      stopWalkthrough();
      state.H = computeAllNextH();
      state.layer++;
      firePacketsToTarget();
      if (window.ZBlog.audio) window.ZBlog.audio.playSparkle();
      renderInspector();
    }

    function shuffleWeights() {
      state.W = [];
      for (var r = 0; r < 4; r++) {
        var row = [];
        for (var c = 0; c < 4; c++) {
          var v = (Math.random() * 1.6 - 0.72);
          if (r === c) v = Math.abs(v) * 0.75 + 0.25; // keep diagonal mostly constructive
          row.push(Math.round(v * 100) / 100);
        }
        state.W.push(row);
      }
      if (window.ZBlog.audio) window.ZBlog.audio.playTick();
      renderInspector();
    }

    function resetAll() {
      stopWalkthrough();
      state.layer = 0;
      state.stage = 0;
      state.H = BASE_NODES.map(function (n) { return n.initFeat.slice(); });
      state.W = clone2D(DEFAULT_W);
      state.packets = [];
      stepPills.forEach(function (p) {
        p.classList.toggle("active", Number(p.getAttribute("data-stage")) === 0);
      });
      if (window.ZBlog.audio) window.ZBlog.audio.playClick();
      renderInspector();
    }

    // Wire Controls
    stepPills.forEach(function (pill) {
      pill.addEventListener("click", function () {
        stopWalkthrough();
        setStage(Number(pill.getAttribute("data-stage")));
      });
    });
    if (playBtn) playBtn.addEventListener("click", toggleWalkthrough);
    if (commitBtn) commitBtn.addEventListener("click", commitNextLayer);
    if (shuffleWBtn) shuffleWBtn.addEventListener("click", shuffleWeights);
    if (resetBtn) resetBtn.addEventListener("click", resetAll);

    // Canvas Sizing & Hit Testing
    function resize() {
      var rect = canvas.parentElement.getBoundingClientRect();
      if (!rect.width) return;
      state.dpr = Math.min(window.devicePixelRatio || 1, 2);
      state.width = rect.width;
      state.height = rect.height || 292;
      canvas.width = Math.floor(state.width * state.dpr);
      canvas.height = Math.floor(state.height * state.dpr);
      ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    }

    function nodePos(nd) {
      return { x: nd.nx * state.width, y: nd.ny * state.height };
    }

    canvas.addEventListener("pointerdown", function (e) {
      var rect = canvas.getBoundingClientRect();
      var px = e.clientX - rect.left;
      var py = e.clientY - rect.top;
      for (var i = 0; i < BASE_NODES.length; i++) {
        var pos = nodePos(BASE_NODES[i]);
        if (Math.hypot(pos.x - px, pos.y - py) < 26) {
          state.selected = i;
          if (state.stage === 1) firePacketsToTarget();
          if (window.ZBlog.audio) window.ZBlog.audio.playClick();
          renderInspector();
          break;
        }
      }
    });

    function renderCanvas() {
      if (document.hidden || canvas.offsetParent === null) {
        requestAnimationFrame(renderCanvas);
        return;
      }
      var rCanvas = canvas.getBoundingClientRect();
      if (rCanvas.bottom < -80 || rCanvas.top > window.innerHeight + 80) {
        requestAnimationFrame(renderCanvas);
        return;
      }
      var w = state.width, h = state.height;
      ctx.clearRect(0, 0, w, h);
      var light = isLight();
      var nbrSet = {};
      getNeighbors(state.selected).forEach(function (n) { nbrSet[n] = true; });

      // Draw edges
      for (var e = 0; e < EDGES.length; e++) {
        var u = EDGES[e][0], v = EDGES[e][1];
        var pu = nodePos(BASE_NODES[u]), pv = nodePos(BASE_NODES[v]);
        var isActiveEdge = u === state.selected || v === state.selected;
        ctx.beginPath();
        ctx.moveTo(pu.x, pu.y);
        ctx.lineTo(pv.x, pv.y);
        ctx.strokeStyle = isActiveEdge
          ? (state.stage === 1 ? "#38bdf8" : "rgba(129,140,248,0.8)")
          : (light ? "rgba(15,23,42,0.12)" : "rgba(148,163,184,0.16)");
        ctx.lineWidth = isActiveEdge ? 2.5 : 1.2;
        ctx.stroke();
      }

      // Draw flying labeled message packets (Stage 1 or after commit)
      for (var p = state.packets.length - 1; p >= 0; p--) {
        var pk = state.packets[p];
        pk.t += pk.speed;
        if (pk.t < 0) continue;
        if (pk.t >= 1) {
          if (state.stage === 1) pk.t = 0; // loop gently while inspecting Stage 1
          else { state.packets.splice(p, 1); continue; }
        }
        var pFrom = nodePos(BASE_NODES[pk.from]);
        var pTo = nodePos(BASE_NODES[pk.to]);
        var mx = pFrom.x + (pTo.x - pFrom.x) * pk.t;
        var my = pFrom.y + (pTo.y - pFrom.y) * pk.t;

        ctx.beginPath();
        ctx.arc(mx, my, 10, 0, Math.PI * 2);
        ctx.fillStyle = "#38bdf8";
        ctx.shadowColor = "#38bdf8";
        ctx.shadowBlur = 12;
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.font = '700 9px "JetBrains Mono", sans-serif';
        ctx.fillStyle = "#06101c";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(pk.label, mx, my + 0.5);
      }

      // Draw nodes with mini 4-bar visual ring & focus reticle
      var pulse = (Math.sin(Date.now() * 0.006) + 1) * 0.5;
      for (var i = 0; i < BASE_NODES.length; i++) {
        var nd = BASE_NODES[i];
        var pos = nodePos(nd);
        var isTarget = i === state.selected;
        var isNbr = !!nbrSet[i];
        var radius = isTarget ? 21 : isNbr ? 17 : 14;

        if (isTarget) {
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, radius + 6 + pulse * 4, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(56,189,248," + (0.65 - pulse * 0.3) + ")";
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Fill based on dominant feature dimension
        var fv = state.H[i];
        var maxIdx = 0;
        for (var d = 1; d < 4; d++) if (fv[d] > fv[maxIdx]) maxIdx = d;

        ctx.globalAlpha = isTarget || isNbr ? 1 : 0.42;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = isTarget ? "#38bdf8" : isNbr ? "#818cf8" : DIM_COLORS[maxIdx];
        ctx.fill();
        ctx.lineWidth = isTarget ? 2.6 : 1.5;
        ctx.strokeStyle = light ? "#ffffff" : "rgba(255,255,255,0.85)";
        ctx.stroke();

        // Node ID inside circle
        ctx.font = (isTarget ? "800 11px" : "700 10px") + ' "JetBrains Mono", sans-serif';
        ctx.fillStyle = "#06101c";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("v" + nd.id, pos.x, pos.y + 0.5);

        // Node human label underneath
        ctx.font = (isTarget ? "700 11.5px" : "500 10.5px") + ' "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = light ? "#0f172a" : "#f1f5f9";
        ctx.fillText(nd.label, pos.x, pos.y + radius + 13);
        ctx.globalAlpha = 1;
      }

      requestAnimationFrame(renderCanvas);
    }

    resize();
    renderInspector();
    requestAnimationFrame(renderCanvas);
    window.addEventListener("resize", resize);
    window.addEventListener("zblog:themechange", function () {
      if (state.stage === 4 && state.downstreamTab === "readout") {
        drawEmbeddingScatter(computeAllNextH());
      }
    });

    return {
      resize: resize,
      step: commitNextLayer,
      setStage: setStage
    };
  }

  window.ZBlog.gnnEncoder = {
    init: initGNNEncoder
  };
})();
