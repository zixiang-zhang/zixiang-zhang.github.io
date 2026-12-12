/* ==========================================================================
   LIGHTWEIGHT ZERO-BUILD MARKDOWN ENGINE (WITH KATEX MATH & FIGURE SUPPORT)
   Supports H2-H4 + TOC extraction, KaTeX inline/display LaTeX math,
   standalone image figures, syntax-highlighted code blocks with copy buttons,
   callouts (> [!TIP] / [!NOTE] / [!WARNING]), tables, and nested lists.
   ========================================================================== */

window.ZBlog = window.ZBlog || {};

(function () {
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function highlightCode(rawCode, lang) {
    var code = escapeHtml(rawCode);
    var placeholders = [];

    function stash(html) {
      var key = "@@TOK" + placeholders.length + "@@";
      placeholders.push(html);
      return key;
    }

    // 1. Protect strings
    code = code.replace(/(&quot;[^&]*?&quot;|'[^'\n]*?')/g, function (m) {
      return stash('<span class="tok-str">' + m + "</span>");
    });

    // 2. Protect comments (# or //)
    code = code.replace(/(#.*$|\/\/.*$)/gm, function (m) {
      return stash('<span class="tok-com">' + m + "</span>");
    });

    // 3. Keywords
    var kwPattern = /\b(import|from|class|def|return|for|in|if|else|elif|raise|async|await|const|let|var|function|new|try|catch|true|false|True|False|None|super|self|git)\b/g;
    code = code.replace(kwPattern, '<span class="tok-kw">$1</span>');

    // 4. Function names
    code = code.replace(/\b([a-zA-Z_][a-zA-Z0-9_]*)(?=\s*\()/g, '<span class="tok-fn">$1</span>');

    // 5. Numbers
    code = code.replace(/\b(\d+(\.\d+)?)\b/g, '<span class="tok-num">$1</span>');

    // Restore stashed tokens
    code = code.replace(/@@TOK(\d+)@@/g, function (_, idx) {
      return placeholders[Number(idx)] || "";
    });

    return code;
  }

  function renderMath(rawTex, displayMode) {
    var tex = String(rawTex || "").trim();
    if (window.katex && typeof window.katex.renderToString === "function") {
      try {
        var rendered = window.katex.renderToString(tex, {
          displayMode: !!displayMode,
          throwOnError: false,
          strict: false
        });
        return displayMode
          ? '<div class="md-math-block">' + rendered + "</div>"
          : '<span class="md-math-inline">' + rendered + "</span>";
      } catch (e) {}
    }
    return displayMode
      ? '<div class="md-math-block"><span class="md-math-fallback">' + escapeHtml(tex) + "</span></div>"
      : '<span class="md-math-fallback">' + escapeHtml(tex) + "</span>";
  }

  function formatInline(text) {
    var raw = String(text || "");
    var stash = [];
    function keep(html) {
      var k = "@@INL" + stash.length + "@@";
      stash.push(html);
      return k;
    }

    // 1. Stash inline code first (raw text, never touched by math/bold/link rules)
    raw = raw.replace(/`([^`]+)`/g, function (_, c) {
      return keep("<code>" + escapeHtml(c) + "</code>");
    });

    // 2. Stash inline display math $$...$$ if present inline
    raw = raw.replace(/\$\$(.+?)\$\$/g, function (_, tex) {
      return keep(renderMath(tex, true));
    });

    // 3. Stash inline LaTeX math $...$ (Pandoc-style, lookbehind-free for full Safari/mobile support)
    raw = raw.replace(/(^|[^\\$])\$([^$\n]+?)\$(?!\$)/g, function (full, pre, tex) {
      if (!tex || /^\s/.test(tex) || /\s$/.test(tex)) return full;
      return pre + keep(renderMath(tex, false));
    });

    // 4. Stash Markdown links [text](url)
    raw = raw.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, function (_, label, url) {
      return keep('<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(label) + "</a>");
    });

    // 5. Stash bare HTTPS/HTTP URLs
    raw = raw.replace(/(https?:\/\/[^\s<>"']+)/g, function (url) {
      var clean = url.replace(/[.,;!?)]+$/, "");
      var tail = url.slice(clean.length);
      return keep('<a href="' + escapeHtml(clean) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(clean) + "</a>") + tail;
    });

    // 6. Escape remaining prose and apply bold/italic formatting
    var s = escapeHtml(raw);
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");

    // 7. Restore stashed inline HTML
    s = s.replace(/@@INL(\d+)@@/g, function (_, i) {
      return stash[Number(i)] || "";
    });
    return s;
  }

  /* ---------- Built-in Theme-Adaptive Vector Architecture Diagrams ---------- */
  var DIAGRAMS = {
    "key-isolation": {
      caption: "图 1：为什么不能把 API Key 放前端？「裸奔直连」与「前厅/后厨双段物理隔离」对比",
      svg:
        '<svg viewBox="0 0 760 330" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="前端直连与Cloudflare Worker物理隔离架构对比图">' +
        '<defs>' +
          '<marker id="arr-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1 L10 5 L0 9 Z" fill="#fb7185"/></marker>' +
          '<marker id="arr-cyan" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1 L10 5 L0 9 Z" fill="#38bdf8"/></marker>' +
          '<marker id="arr-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1 L10 5 L0 9 Z" fill="#34d399"/></marker>' +
        '</defs>' +
        // Row 1: Dangerous Direct Call
        '<rect x="14" y="14" width="732" height="104" rx="16" fill="rgba(251,113,133,0.07)" stroke="rgba(251,113,133,0.38)" stroke-width="1.4" stroke-dasharray="6 4"/>' +
        '<text x="32" y="38" fill="#fb7185" font-size="13" font-weight="700">❌ 危险做法：把 sk-xxx 直接写进静态网页 JS（等同于把密码印在传单上）</text>' +
        '<rect x="34" y="52" width="188" height="50" rx="11" fill="var(--bg-card-solid)" stroke="#fb7185" stroke-width="1.4"/>' +
        '<text x="128" y="73" text-anchor="middle" fill="var(--text-primary)" font-size="13" font-weight="700">访客浏览器 (GitHub Pages)</text>' +
        '<text x="128" y="91" text-anchor="middle" fill="#fb7185" font-size="11" font-family="monospace">明文暴露: sk-xxxx...</text>' +
        '<line x1="226" y1="77" x2="482" y2="77" stroke="#fb7185" stroke-width="2" marker-end="url(#arr-red)"/>' +
        '<rect x="262" y="56" width="186" height="22" rx="6" fill="rgba(251,113,133,0.18)"/>' +
        '<text x="355" y="71" text-anchor="middle" fill="#fb7185" font-size="11" font-weight="600">按 F12 1秒抓走 · 爬虫秒盗刷！</text>' +
        '<rect x="490" y="52" width="236" height="50" rx="11" fill="var(--bg-card-solid)" stroke="var(--border-strong)" stroke-width="1.4"/>' +
        '<text x="608" y="73" text-anchor="middle" fill="var(--text-primary)" font-size="13" font-weight="700">DeepSeek 官方服务器</text>' +
        '<text x="608" y="91" text-anchor="middle" fill="var(--text-muted)" font-size="11">api.deepseek.com</text>' +

        // Row 2: Safe Proxy Isolation
        '<rect x="14" y="134" width="732" height="182" rx="16" fill="rgba(52,211,153,0.06)" stroke="rgba(52,211,153,0.38)" stroke-width="1.5"/>' +
        '<text x="32" y="160" fill="#34d399" font-size="13" font-weight="700">✅ 安全做法：Cloudflare Worker 充当「餐厅后厨」，两条连接物理隔离！</text>' +

        // Left: Browser (Front of house)
        '<rect x="30" y="180" width="176" height="96" rx="13" fill="var(--bg-card-solid)" stroke="#38bdf8" stroke-width="1.6"/>' +
        '<text x="118" y="205" text-anchor="middle" fill="var(--text-primary)" font-size="13" font-weight="700">💻 访客浏览器</text>' +
        '<text x="118" y="224" text-anchor="middle" fill="var(--text-secondary)" font-size="11">（前厅点菜 · 前端）</text>' +
        '<rect x="46" y="236" width="144" height="26" rx="7" fill="rgba(56,189,248,0.12)"/>' +
        '<text x="118" y="253" text-anchor="middle" fill="#38bdf8" font-size="11" font-weight="600">不含任何 API Key</text>' +

        // Segment 1 arrows
        '<line x1="210" y1="212" x2="292" y2="212" stroke="#38bdf8" stroke-width="2" marker-end="url(#arr-cyan)"/>' +
        '<text x="251" y="204" text-anchor="middle" fill="#38bdf8" font-size="10.5" font-weight="600">① 只发问题</text>' +
        '<line x1="292" y1="246" x2="210" y2="246" stroke="#38bdf8" stroke-width="2" stroke-dasharray="4 3" marker-end="url(#arr-cyan)"/>' +
        '<text x="251" y="264" text-anchor="middle" fill="#38bdf8" font-size="10.5">④ 只回文字</text>' +

        // Physical Isolation Wall
        '<line x1="286" y1="172" x2="286" y2="306" stroke="#fbbf24" stroke-width="1.6" stroke-dasharray="4 4"/>' +
        '<rect x="220" y="282" width="132" height="22" rx="6" fill="rgba(251,191,36,0.16)" stroke="rgba(251,191,36,0.45)"/>' +
        '<text x="286" y="297" text-anchor="middle" fill="#fbbf24" font-size="10.5" font-weight="700">🧱 物理隔离 · F12 止步于此</text>' +

        // Middle: Cloudflare Worker (Kitchen)
        '<rect x="300" y="176" width="214" height="102" rx="13" fill="var(--bg-card-solid)" stroke="#818cf8" stroke-width="1.8"/>' +
        '<text x="407" y="199" text-anchor="middle" fill="var(--text-primary)" font-size="13" font-weight="700">☁️ Cloudflare Worker</text>' +
        '<text x="407" y="216" text-anchor="middle" fill="var(--text-secondary)" font-size="10.5">（云端后厨 · 校验 Origin + 转发）</text>' +
        '<rect x="316" y="228" width="182" height="38" rx="8" fill="rgba(129,140,248,0.15)" stroke="rgba(129,140,248,0.45)"/>' +
        '<text x="407" y="244" text-anchor="middle" fill="#a5b4fc" font-size="11" font-weight="700">🔒 加密保险柜 Secret</text>' +
        '<text x="407" y="259" text-anchor="middle" fill="var(--text-secondary)" font-size="10" font-family="monospace">env.DEEPSEEK_API_KEY</text>' +

        // Segment 2 arrows
        '<line x1="518" y1="212" x2="584" y2="212" stroke="#34d399" stroke-width="2" marker-end="url(#arr-green)"/>' +
        '<text x="551" y="203" text-anchor="middle" fill="#34d399" font-size="10.5" font-weight="600">② 带 Key</text>' +
        '<line x1="584" y1="246" x2="518" y2="246" stroke="#34d399" stroke-width="2" stroke-dasharray="4 3" marker-end="url(#arr-green)"/>' +
        '<text x="551" y="264" text-anchor="middle" fill="#34d399" font-size="10.5">③ SSE 流</text>' +

        // Right: DeepSeek
        '<rect x="590" y="180" width="140" height="96" rx="13" fill="var(--bg-card-solid)" stroke="#34d399" stroke-width="1.6"/>' +
        '<text x="660" y="209" text-anchor="middle" fill="var(--text-primary)" font-size="13" font-weight="700">🧠 DeepSeek</text>' +
        '<text x="660" y="229" text-anchor="middle" fill="var(--text-secondary)" font-size="11">官方推理服务器</text>' +
        '<text x="660" y="253" text-anchor="middle" fill="#34d399" font-size="10.5" font-family="monospace">V3 / R1 API</text>' +
        '</svg>'
    },
    "request-sequence": {
      caption: "图 2：一次 AI 流式对话的完整时序图（零缓冲管道透传，边生成边打字）",
      svg:
        '<svg viewBox="0 0 760 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="AI对话流式请求完整时序图">' +
        '<defs>' +
          '<marker id="s-cyan" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1 L10 5 L0 9 Z" fill="#38bdf8"/></marker>' +
          '<marker id="s-violet" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1 L10 5 L0 9 Z" fill="#818cf8"/></marker>' +
          '<marker id="s-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1 L10 5 L0 9 Z" fill="#34d399"/></marker>' +
        '</defs>' +
        // Lane Headers
        '<rect x="44" y="14" width="152" height="38" rx="10" fill="rgba(56,189,248,0.14)" stroke="#38bdf8" stroke-width="1.5"/>' +
        '<text x="120" y="38" text-anchor="middle" fill="var(--text-primary)" font-size="12.5" font-weight="700">💻 博客前端 (浏览器)</text>' +
        '<rect x="304" y="14" width="152" height="38" rx="10" fill="rgba(129,140,248,0.14)" stroke="#818cf8" stroke-width="1.5"/>' +
        '<text x="380" y="38" text-anchor="middle" fill="var(--text-primary)" font-size="12.5" font-weight="700">☁️ Cloudflare Worker</text>' +
        '<rect x="564" y="14" width="152" height="38" rx="10" fill="rgba(52,211,153,0.14)" stroke="#34d399" stroke-width="1.5"/>' +
        '<text x="640" y="38" text-anchor="middle" fill="var(--text-primary)" font-size="12.5" font-weight="700">🧠 DeepSeek API</text>' +

        // Lifelines
        '<line x1="120" y1="52" x2="120" y2="286" stroke="var(--border-strong)" stroke-dasharray="5 5"/>' +
        '<line x1="380" y1="52" x2="380" y2="286" stroke="var(--border-strong)" stroke-dasharray="5 5"/>' +
        '<line x1="640" y1="52" x2="640" y2="286" stroke="var(--border-strong)" stroke-dasharray="5 5"/>' +

        // Step 1: Preflight & POST
        '<line x1="124" y1="84" x2="372" y2="84" stroke="#38bdf8" stroke-width="2" marker-end="url(#s-cyan)"/>' +
        '<text x="248" y="76" text-anchor="middle" fill="var(--text-primary)" font-size="11.5" font-weight="600">1. POST { model, messages, stream: true }</text>' +

        // Step 2: Worker Gatekeeper box
        '<rect x="288" y="102" width="184" height="44" rx="9" fill="var(--bg-card-solid)" stroke="#fbbf24" stroke-width="1.4"/>' +
        '<text x="380" y="120" text-anchor="middle" fill="#fbbf24" font-size="11" font-weight="700">2. 门卫校验与裁剪</text>' +
        '<text x="380" y="137" text-anchor="middle" fill="var(--text-secondary)" font-size="10">Origin白名单 · 模型校验 · 限max_tokens</text>' +

        // Step 3: Forward with Secret
        '<line x1="384" y1="172" x2="632" y2="172" stroke="#818cf8" stroke-width="2" marker-end="url(#s-violet)"/>' +
        '<text x="508" y="164" text-anchor="middle" fill="var(--text-primary)" font-size="11.5" font-weight="600">3. 注入 Bearer env.DEEPSEEK_API_KEY</text>' +

        // Step 4: SSE Stream back
        '<line x1="636" y1="216" x2="388" y2="216" stroke="#34d399" stroke-width="2" stroke-dasharray="5 3" marker-end="url(#s-green)"/>' +
        '<text x="512" y="208" text-anchor="middle" fill="#34d399" font-size="11.5" font-weight="600">4. 逐字吐出 SSE 数据流</text>' +

        // Step 5: Pipe straight to browser
        '<line x1="376" y1="252" x2="128" y2="252" stroke="#34d399" stroke-width="2" stroke-dasharray="5 3" marker-end="url(#s-green)"/>' +
        '<text x="252" y="244" text-anchor="middle" fill="#34d399" font-size="11.5" font-weight="600">5. new Response(upstream.body) 实时透传</text>' +
        '<text x="120" y="276" text-anchor="middle" fill="var(--text-muted)" font-size="10.5">打字机效果实时渲染 ✨</text>' +
        '</svg>'
    },
    "cloudflare-steps": {
      caption: "图 3：Cloudflare 新版后台 4 步部署地图（全程纯网页点击，无需装任何本地环境）",
      svg:
        '<svg viewBox="0 0 760 190" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cloudflare后台四步部署流程图">' +
        '<defs>' +
          '<marker id="st-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 1 L10 5 L0 9 Z" fill="#38bdf8"/></marker>' +
        '</defs>' +
        // Card 1
        '<rect x="12" y="20" width="166" height="148" rx="14" fill="var(--bg-card-solid)" stroke="#38bdf8" stroke-width="1.5"/>' +
        '<rect x="24" y="32" width="42" height="22" rx="11" fill="rgba(56,189,248,0.18)"/>' +
        '<text x="45" y="47" text-anchor="middle" fill="#38bdf8" font-size="11" font-weight="700" font-family="monospace">01</text>' +
        '<text x="24" y="76" fill="var(--text-primary)" font-size="13" font-weight="700">创建 Worker</text>' +
        '<text x="24" y="98" fill="var(--text-secondary)" font-size="11">左侧 Build → Compute</text>' +
        '<text x="24" y="116" fill="var(--text-secondary)" font-size="11">→ Workers &amp; Pages</text>' +
        '<text x="24" y="138" fill="#38bdf8" font-size="11" font-weight="600">Create Worker → Deploy</text>' +
        '<line x1="181" y1="94" x2="198" y2="94" stroke="#38bdf8" stroke-width="2" marker-end="url(#st-arr)"/>' +

        // Card 2
        '<rect x="202" y="20" width="166" height="148" rx="14" fill="var(--bg-card-solid)" stroke="#818cf8" stroke-width="1.5"/>' +
        '<rect x="214" y="32" width="42" height="22" rx="11" fill="rgba(129,140,248,0.18)"/>' +
        '<text x="235" y="47" text-anchor="middle" fill="#818cf8" font-size="11" font-weight="700" font-family="monospace">02</text>' +
        '<text x="214" y="76" fill="var(--text-primary)" font-size="13" font-weight="700">粘贴代理代码</text>' +
        '<text x="214" y="98" fill="var(--text-secondary)" font-size="11">点右上角 &lt;/&gt; Edit code</text>' +
        '<text x="214" y="116" fill="var(--text-secondary)" font-size="11">清空默认 Hello World</text>' +
        '<text x="214" y="138" fill="#a5b4fc" font-size="11" font-weight="600">粘贴代码 → Deploy</text>' +
        '<line x1="371" y1="94" x2="388" y2="94" stroke="#38bdf8" stroke-width="2" marker-end="url(#st-arr)"/>' +

        // Card 3
        '<rect x="392" y="20" width="166" height="148" rx="14" fill="var(--bg-card-solid)" stroke="#fbbf24" stroke-width="1.5"/>' +
        '<rect x="404" y="32" width="42" height="22" rx="11" fill="rgba(251,191,36,0.18)"/>' +
        '<text x="425" y="47" text-anchor="middle" fill="#fbbf24" font-size="11" font-weight="700" font-family="monospace">03</text>' +
        '<text x="404" y="76" fill="var(--text-primary)" font-size="13" font-weight="700">加密存入 Key</text>' +
        '<text x="404" y="98" fill="var(--text-secondary)" font-size="11">点 Worker 的 Settings</text>' +
        '<text x="404" y="116" fill="var(--text-secondary)" font-size="11">Variables and Secrets</text>' +
        '<text x="404" y="138" fill="#fbbf24" font-size="11" font-weight="600">选 Secret 填 API Key</text>' +
        '<line x1="561" y1="94" x2="578" y2="94" stroke="#38bdf8" stroke-width="2" marker-end="url(#st-arr)"/>' +

        // Card 4
        '<rect x="582" y="20" width="166" height="148" rx="14" fill="var(--bg-card-solid)" stroke="#34d399" stroke-width="1.5"/>' +
        '<rect x="594" y="32" width="42" height="22" rx="11" fill="rgba(52,211,153,0.18)"/>' +
        '<text x="615" y="47" text-anchor="middle" fill="#34d399" font-size="11" font-weight="700" font-family="monospace">04</text>' +
        '<text x="594" y="76" fill="var(--text-primary)" font-size="13" font-weight="700">前端接入上线</text>' +
        '<text x="594" y="98" fill="var(--text-secondary)" font-size="11">复制 *.workers.dev 地址</text>' +
        '<text x="594" y="116" fill="var(--text-secondary)" font-size="11">填进博客 fetch 端点</text>' +
        '<text x="594" y="138" fill="#34d399" font-size="11" font-weight="600">git push 全员免密直聊</text>' +
        '</svg>'
    },
    "cost-and-defense": {
      caption: "图 4：零服务器成本账单结构 & 四层防盗刷安全防线全景",
      svg:
        '<svg viewBox="0 0 760 245" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="成本账单与四层安全防护图">' +
        // Left panel: Cost Breakdown
        '<rect x="14" y="14" width="348" height="216" rx="16" fill="var(--bg-card-solid)" stroke="var(--border-strong)" stroke-width="1.4"/>' +
        '<text x="34" y="42" fill="#38bdf8" font-size="13" font-weight="700">💰 真实费用账单拆解</text>' +

        '<rect x="34" y="58" width="308" height="44" rx="10" fill="rgba(52,211,153,0.1)" stroke="rgba(52,211,153,0.35)"/>' +
        '<text x="48" y="78" fill="var(--text-primary)" font-size="12" font-weight="700">GitHub Pages（托管静态博客）</text>' +
        '<text x="328" y="78" text-anchor="end" fill="#34d399" font-size="13" font-weight="800">¥0 永久免费</text>' +
        '<text x="48" y="94" fill="var(--text-muted)" font-size="10.5">公开仓库自动构建 + HTTPS</text>' +

        '<rect x="34" y="112" width="308" height="44" rx="10" fill="rgba(52,211,153,0.1)" stroke="rgba(52,211,153,0.35)"/>' +
        '<text x="48" y="132" fill="var(--text-primary)" font-size="12" font-weight="700">Cloudflare Workers（中转+存Key）</text>' +
        '<text x="328" y="132" text-anchor="end" fill="#34d399" font-size="13" font-weight="800">¥0 / 10万次/天</text>' +
        '<text x="48" y="148" fill="var(--text-muted)" font-size="10.5">每日 UTC 零点重置 · 无存储费</text>' +

        '<rect x="34" y="166" width="308" height="48" rx="10" fill="rgba(251,191,36,0.1)" stroke="rgba(251,191,36,0.4)"/>' +
        '<text x="48" y="186" fill="var(--text-primary)" font-size="12" font-weight="700">DeepSeek API（唯一开销）</text>' +
        '<text x="328" y="186" text-anchor="end" fill="#fbbf24" font-size="13" font-weight="800">预充值 · 极低</text>' +
        '<text x="48" y="203" fill="var(--text-muted)" font-size="10.5">几元够聊数千轮 · 余额用完自动停机不欠费</text>' +

        // Right panel: 4-Layer Security Defense
        '<rect x="382" y="14" width="364" height="216" rx="16" fill="var(--bg-card-solid)" stroke="var(--border-strong)" stroke-width="1.4"/>' +
        '<text x="402" y="42" fill="#818cf8" font-size="13" font-weight="700">🛡️ 四层防盗刷安全防线</text>' +

        '<rect x="402" y="58" width="324" height="34" rx="9" fill="rgba(56,189,248,0.12)"/>' +
        '<text x="416" y="79" fill="var(--text-primary)" font-size="11.5"><tspan fill="#38bdf8" font-weight="700">L1 物理隔离：</tspan>Key 锁在 Secret，绝不进入前端与 Git</text>' +

        '<rect x="402" y="100" width="324" height="34" rx="9" fill="rgba(129,140,248,0.12)"/>' +
        '<text x="416" y="121" fill="var(--text-primary)" font-size="11.5"><tspan fill="#a5b4fc" font-weight="700">L2 来源收口：</tspan>Origin 白名单 + 写死上游地址防 Open Proxy</text>' +

        '<rect x="402" y="142" width="324" height="34" rx="9" fill="rgba(52,211,153,0.12)"/>' +
        '<text x="416" y="163" fill="var(--text-primary)" font-size="11.5"><tspan fill="#34d399" font-weight="700">L3 载荷限流：</tspan>锁死模型白名单、max_tokens 与历史轮数</text>' +

        '<rect x="402" y="184" width="324" height="34" rx="9" fill="rgba(251,191,36,0.12)"/>' +
        '<text x="416" y="205" fill="var(--text-primary)" font-size="11.5"><tspan fill="#fbbf24" font-weight="700">L4 进阶兜底：</tspan>Rate Limit / Turnstile 人机校验 + 小额预充</text>' +
        '</svg>'
    }
  };

  function parseMarkdown(md) {
    var lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
    var html = [];
    var toc = [];
    var i = 0;
    var headingCounter = 0;

    while (i < lines.length) {
      var line = lines[i];
      var trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      // Custom Vector Diagram Directive: :::diagram <id>
      var diagMatch = trimmed.match(/^:::diagram\s+([a-z0-9-]+)$/i);
      if (diagMatch) {
        var diag = DIAGRAMS[diagMatch[1]];
        if (diag) {
          html.push(
            '<figure class="md-diagram-figure">' +
              '<div class="md-diagram-canvas">' + diag.svg + "</div>" +
              '<figcaption class="md-diagram-caption">' + escapeHtml(diag.caption) + "</figcaption>" +
            "</figure>"
          );
        }
        i++;
        continue;
      }

      // Fenced Code Block
      if (trimmed.startsWith("```")) {
        var lang = trimmed.slice(3).trim() || "text";
        var codeLines = [];
        i++;
        while (i < lines.length && !lines[i].trim().startsWith("```")) {
          codeLines.push(lines[i]);
          i++;
        }
        i++; // skip closing fence
        var raw = codeLines.join("\n");
        var encodedRaw = encodeURIComponent(raw);
        html.push(
          '<div class="code-block-wrap">' +
            '<div class="code-block-head">' +
              "<span>" + escapeHtml(lang.toUpperCase()) + "</span>" +
              '<button type="button" class="code-copy-btn" data-copy="' + encodedRaw + '">复制代码</button>' +
            "</div>" +
            "<pre><code>" + highlightCode(raw, lang) + "</code></pre>" +
          "</div>"
        );
        continue;
      }

      // Standalone Image Figure: ![caption](path)
      var imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
      if (imgMatch) {
        var alt = imgMatch[1].trim();
        var src = imgMatch[2].trim();
        html.push(
          '<figure class="md-diagram-figure md-image-figure">' +
            '<div class="md-image-frame">' +
              '<img src="' + escapeHtml(src) + '" alt="' + escapeHtml(alt) + '" loading="lazy" decoding="async">' +
            "</div>" +
            (alt ? '<figcaption class="md-diagram-caption">' + escapeHtml(alt) + "</figcaption>" : "") +
          "</figure>"
        );
        i++;
        continue;
      }

      // Display Math Block: $$ ... $$ (single-line or multi-line)
      if (trimmed.startsWith("$$")) {
        var singleMath = trimmed.match(/^\$\$(.+)\$\$$/);
        if (singleMath) {
          html.push(renderMath(singleMath[1], true));
          i++;
          continue;
        }
        var mathLines = [];
        var afterOpen = trimmed.slice(2).trim();
        if (afterOpen) mathLines.push(afterOpen);
        i++;
        while (i < lines.length && !lines[i].trim().endsWith("$$")) {
          mathLines.push(lines[i]);
          i++;
        }
        if (i < lines.length) {
          var beforeClose = lines[i].trim().slice(0, -2).trim();
          if (beforeClose) mathLines.push(beforeClose);
          i++;
        }
        html.push(renderMath(mathLines.join("\n"), true));
        continue;
      }

      // Headings ##, ###, or ####
      var headingMatch = trimmed.match(/^(#{2,4})\s+(.+)$/);
      if (headingMatch) {
        var level = headingMatch[1].length;
        var rawHeading = headingMatch[2].trim();
        headingCounter++;
        var id = "sec-" + headingCounter;
        if (level <= 3) {
          toc.push({ id: id, text: rawHeading.replace(/[*`$]/g, ""), level: level });
        }
        html.push("<h" + level + ' id="' + id + '">' + formatInline(rawHeading) + "</h" + level + ">");
        i++;
        continue;
      }

      // Skip redundant top-level # H1 if present in body
      if (/^#\s+/.test(trimmed)) {
        i++;
        continue;
      }

      // Callout or Blockquote (preserves multi-line breaks & embedded $$ math)
      if (trimmed.startsWith(">")) {
        var bqLines = [];
        while (i < lines.length && lines[i].trim().startsWith(">")) {
          bqLines.push(lines[i].trim().replace(/^>\s?/, ""));
          i++;
        }
        var first = bqLines[0] || "";
        var calloutMatch = first.match(/^\[!(TIP|NOTE|WARNING)\]\s*(.*)$/i);
        if (calloutMatch) {
          var kind = calloutMatch[1].toLowerCase();
          var cls = kind === "warning" ? "warn" : kind;
          var labelMap = { tip: "✦ TIP · 技巧", note: "◈ NOTE · 笔记", warning: "⚡ OPEN QUESTION · 思考" };
          var bodyLines = bqLines.slice(1);
          if (calloutMatch[2]) bodyLines.unshift(calloutMatch[2]);
          html.push(
            '<div class="md-callout ' + cls + '">' +
              '<div class="md-callout-title">' + (labelMap[kind] || kind.toUpperCase()) + "</div>" +
              "<p>" + bodyLines.map(formatInline).join("<br>") + "</p>" +
            "</div>"
          );
        } else {
          var bqParts = [];
          var buf = [];
          bqLines.forEach(function (bl) {
            var bt = bl.trim();
            var mLine = bt.match(/^\$\$(.+)\$\$$/);
            if (mLine) {
              if (buf.length) {
                bqParts.push("<p>" + buf.map(formatInline).join("<br>") + "</p>");
                buf = [];
              }
              bqParts.push(renderMath(mLine[1], true));
            } else if (bt === "") {
              if (buf.length) {
                bqParts.push("<p>" + buf.map(formatInline).join("<br>") + "</p>");
                buf = [];
              }
            } else {
              buf.push(bt);
            }
          });
          if (buf.length) {
            bqParts.push("<p>" + buf.map(formatInline).join("<br>") + "</p>");
          }
          html.push("<blockquote>" + bqParts.join("") + "</blockquote>");
        }
        continue;
      }

      // Markdown Table
      if (trimmed.includes("|") && i + 1 < lines.length && /^\s*\|?[\s:-]+\|/.test(lines[i + 1])) {
        var headerCells = trimmed.replace(/^\||\|$/g, "").split("|").map(function (c) { return c.trim(); });
        i += 2; // skip header & separator
        var rowsHtml = [];
        while (i < lines.length && lines[i].trim().includes("|")) {
          var cells = lines[i].trim().replace(/^\||\|$/g, "").split("|").map(function (c) { return c.trim(); });
          rowsHtml.push("<tr>" + cells.map(function (c) { return "<td>" + formatInline(c) + "</td>"; }).join("") + "</tr>");
          i++;
        }
        html.push(
          '<div style="overflow-x:auto"><table><thead><tr>' +
            headerCells.map(function (c) { return "<th>" + formatInline(c) + "</th>"; }).join("") +
          "</tr></thead><tbody>" + rowsHtml.join("") + "</tbody></table></div>"
        );
        continue;
      }

      // Lists (Unordered & Ordered, with 1-level nested sub-list support!)
      if (/^[-*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
        var isOrdered = /^\d+\.\s+/.test(trimmed);
        var rootTag = isOrdered ? "ol" : "ul";
        var baseIndent = line.match(/^\s*/)[0].length;
        var listItems = [];

        while (i < lines.length) {
          var curRaw = lines[i];
          var curTrim = curRaw.trim();
          var curIndent = curRaw.match(/^\s*/)[0].length;
          var curIsUl = /^[-*]\s+/.test(curTrim);
          var curIsOl = /^\d+\.\s+/.test(curTrim);
          if (!curIsUl && !curIsOl) break;
          if (curIndent === baseIndent && (isOrdered ? !curIsOl : !curIsUl)) break;

          if (curIndent > baseIndent && listItems.length > 0) {
            // Nested sub-list attached to previous parent item
            var subOrdered = curIsOl;
            var subTag = subOrdered ? "ol" : "ul";
            var subHtml = [];
            while (i < lines.length) {
              var sRaw = lines[i];
              var sTrim = sRaw.trim();
              var sIndent = sRaw.match(/^\s*/)[0].length;
              var sMatch = subOrdered ? /^\d+\.\s+/.test(sTrim) : /^[-*]\s+/.test(sTrim);
              if (sIndent <= baseIndent || !sMatch) break;
              var sText = sTrim.replace(subOrdered ? /^\d+\.\s+/ : /^[-*]\s+/, "");
              subHtml.push("<li>" + formatInline(sText) + "</li>");
              i++;
            }
            listItems[listItems.length - 1] += "<" + subTag + ">" + subHtml.join("") + "</" + subTag + ">";
            continue;
          }

          var itemText = curTrim.replace(isOrdered ? /^\d+\.\s+/ : /^[-*]\s+/, "");
          if (!isOrdered) {
            if (/^\[x\]\s+/i.test(itemText)) {
              itemText = "✅ " + itemText.replace(/^\[x\]\s+/i, "");
            } else if (/^\[\s\]\s+/.test(itemText)) {
              itemText = "⬜ " + itemText.replace(/^\[\s\]\s+/, "");
            }
          }
          i++;
          // Attach indented continuation lines (like standalone $$ math or wrapped notes inside a list item)
          var contParts = [formatInline(itemText)];
          while (i < lines.length) {
            var nextRaw = lines[i];
            var nextTrim = nextRaw.trim();
            var nextIndent = nextRaw.match(/^\s*/)[0].length;
            if (!nextTrim || nextIndent <= baseIndent) break;
            if (/^[-*]\s+/.test(nextTrim) || /^\d+\.\s+/.test(nextTrim)) break;
            var contMath = nextTrim.match(/^\$\$(.+)\$\$$/);
            if (contMath) {
              contParts.push(renderMath(contMath[1], true));
            } else {
              contParts.push("<br>" + formatInline(nextTrim));
            }
            i++;
          }
          listItems.push(contParts.join(""));
        }

        html.push("<" + rootTag + ">" + listItems.map(function (li) { return "<li>" + li + "</li>"; }).join("") + "</" + rootTag + ">");
        continue;
      }

      // Horizontal Rule
      if (/^---+$/.test(trimmed)) {
        html.push("<hr>");
        i++;
        continue;
      }

      // Paragraph
      var paraLines = [];
      while (
        i < lines.length &&
        lines[i].trim() !== "" &&
        !lines[i].trim().startsWith("#") &&
        !lines[i].trim().startsWith("```") &&
        !lines[i].trim().startsWith("$$") &&
        !lines[i].trim().startsWith(":::diagram") &&
        !/^!\[[^\]]*\]\([^)\s]+\)$/.test(lines[i].trim()) &&
        !lines[i].trim().startsWith(">") &&
        !/^---+$/.test(lines[i].trim()) &&
        !/^[-*]\s+/.test(lines[i].trim()) &&
        !/^\d+\.\s+/.test(lines[i].trim())
      ) {
        paraLines.push(lines[i].trim());
        i++;
      }
      html.push("<p>" + formatInline(paraLines.join(" ")) + "</p>");
    }

    return {
      html: html.join("\n"),
      toc: toc
    };
  }

  window.ZBlog.markdown = {
    parse: parseMarkdown
  };
})();
