/* ==========================================================================
   GRAPHBOT — DEEPSEEK AI WEB ASSISTANT
   - Supports DeepSeek-V3 (deepseek-chat) & DeepSeek-R1 (deepseek-reasoner)
   - Full SSE Streaming + R1 Thinking Trace + Markdown Code Highlighting
   - Secure Architecture: Cloudflare Worker Proxy URL OR Local-only Browser Key
   - Agentic Blog Actions: theme switching, opening articles, scrolling, GNN step
   ========================================================================== */

window.ZBlog = window.ZBlog || {};

(function () {
  var STORAGE_KEY = "zblog-deepseek-key";
  var STORAGE_PROXY = "zblog-deepseek-proxy";
  var STORAGE_MODEL = "zblog-deepseek-model";
  var DEEPSEEK_ENDPOINT = "https://api.deepseek.com/chat/completions";

  function buildSystemPrompt(modelName) {
    var Z = window.ZBlog || {};
    var site = Z.SITE_CONFIG || {};
    var posts = Z.POSTS || [];
    var modelLabel = modelName === "deepseek-reasoner"
      ? "DeepSeek-R1（deepseek-reasoner，深度推理模式）"
      : "DeepSeek-V3（deepseek-chat，极速对话模式）";
    var postList = posts.map(function (p) {
      return "- [" + p.slug + "] 《" + p.title + "》（" + p.category + "，" + p.date + "）：" + p.excerpt;
    }).join("\n");

    return [
      "你是「小图（GraphBot）」，Zixiang Zhang（@zixiang-zhang）个人博客 https://zixiang-zhang.github.io 上的智能网页助手，底层由深度求索的 " + modelLabel + " 模型驱动（如果访客问你是什么模型，直接大方告诉他们你是基于 DeepSeek，当前运行在 " + modelLabel + "，并可点击聊天框顶部的 V3/R1 按钮切换）。",
      "博主简介：" + (site.bio || "在读学生，正在学 AI Agent、图神经网络和各种把论文读懂的方法。"),
      "博客理念：" + (site.tagline || "把搞懂的东西写下来，把没搞懂的也写下来。"),
      "本站核心交互功能：可拖拽卡通昼夜天空滑块（白天/落日/黑夜）、Hero 3D 思维星图、3D Cover Flow 文章轮播、黑胶专注音景唱机、弹性引力流速滑块、3D 超频拨杆、可交互 GNN 消息传递沙盒、极客终端、Markdown 写作工坊与 Ctrl+K 命令面板。",
      "站内文章列表：\n" + postList,
      "",
      "回答准则：",
      "1. 用亲切、清晰、有洞见的中文回答（如果用户用英文提问则用英文），支持简洁 Markdown 排版。",
      "2. 既可以回答关于 Zixiang 和本博客文章的问题，也可以正常回答任何通用知识、编程、AI Agent、图神经网络与论文阅读问题。",
      "3. 当用户明确要求你操作网页时，可以在回复末尾附带以下指令标记（可附带多个，前端会自动隐藏标记并立刻执行）：",
      "   - 切换白天模式：[[ACTION:theme:light]]",
      "   - 切换黑夜模式：[[ACTION:theme:dark]]",
      "   - 打开某篇文章：[[ACTION:open:文章slug]]（slug 必须来自上方站内文章列表）",
      "   - 滚动到某个板块：[[ACTION:scroll:hero|about|articles|lab|terminal]]",
      "   - 播放/暂停黑胶音乐：[[ACTION:music:toggle]]",
      "   - 触发一次 GNN 沙盒消息传递：[[ACTION:gnn:step]]",
      "   - 开启/关闭星海超频特效：[[ACTION:overdrive:toggle]]"
    ].join("\n");
  }

  function initAIAssistant(actions) {
    var panel = document.getElementById("ai-chat-panel");
    var mascotBtn = document.getElementById("mascot-btn");
    var closeBtn = document.getElementById("ai-close-btn");
    var clearBtn = document.getElementById("ai-clear-btn");
    var settingsBtn = document.getElementById("ai-settings-btn");
    var settingsDrawer = document.getElementById("ai-settings-drawer");
    var modelToggleBtn = document.getElementById("ai-model-toggle");
    var statusBadge = document.getElementById("ai-status-badge");
    var headSub = document.getElementById("ai-head-sub");

    var proxyInput = document.getElementById("ai-proxy-input");
    var keyInput = document.getElementById("ai-key-input");
    var modelSelect = document.getElementById("ai-model-select");
    var saveSettingsBtn = document.getElementById("ai-save-settings-btn");
    var clearKeyBtn = document.getElementById("ai-clear-key-btn");

    var msgList = document.getElementById("ai-chat-messages");
    var quickPrompts = document.getElementById("ai-quick-prompts");
    var form = document.getElementById("ai-chat-form");
    var input = document.getElementById("ai-chat-input");
    var sendBtn = document.getElementById("ai-send-btn");

    if (!panel || !mascotBtn || !msgList || !form || !input) return null;

    var cfg = window.ZBlog.AI_CONFIG || {};
    var history = [];
    var abortController = null;
    var isStreaming = false;

    function getProxyUrl() {
      var localProxy = "";
      try { localProxy = (localStorage.getItem(STORAGE_PROXY) || "").trim(); } catch (e) {}
      return localProxy || (cfg.proxyUrl || "").trim();
    }

    function getLocalKey() {
      try { return (localStorage.getItem(STORAGE_KEY) || "").trim(); } catch (e) { return ""; }
    }

    function getModel() {
      try {
        return localStorage.getItem(STORAGE_MODEL) || cfg.defaultModel || "deepseek-chat";
      } catch (e) {
        return cfg.defaultModel || "deepseek-chat";
      }
    }

    function syncStatusUI() {
      var proxy = getProxyUrl();
      var key = getLocalKey();
      var model = getModel();
      var isR1 = model === "deepseek-reasoner";

      if (modelToggleBtn) {
        modelToggleBtn.textContent = isR1 ? "R1" : "V3";
        modelToggleBtn.classList.toggle("is-active", isR1);
      }
      if (modelSelect) modelSelect.value = model;
      if (proxyInput) proxyInput.value = proxy;
      if (keyInput) keyInput.value = key;

      if (statusBadge) {
        if (proxy) {
          statusBadge.textContent = isR1 ? "DeepSeek R1 · 代理" : "DeepSeek V3 · 代理";
          statusBadge.classList.remove("is-local");
        } else if (key) {
          statusBadge.textContent = isR1 ? "DeepSeek R1 · 本地" : "DeepSeek V3 · 本地";
          statusBadge.classList.remove("is-local");
        } else {
          statusBadge.textContent = "演示模式 · 点⚙️接入";
          statusBadge.classList.add("is-local");
        }
      }
      if (headSub) {
        headSub.textContent = (proxy || key)
          ? "DeepSeek 实时流式问答 · 支持网页联动"
          : "内置站内问答 · 点击右上角 ⚙️ 接入 DeepSeek";
      }
    }

    function scrollBottom() {
      msgList.scrollTop = msgList.scrollHeight;
    }

    function renderBubbleMarkdown(text) {
      var Z = window.ZBlog || {};
      if (Z.markdown && Z.markdown.parse) {
        return Z.markdown.parse(text).html;
      }
      return "<p>" + String(text).replace(/</g, "&lt;").replace(/\n/g, "<br>") + "</p>";
    }

    function wireCodeCopy(container) {
      container.querySelectorAll(".code-copy-btn").forEach(function (btn) {
        if (btn._wired) return;
        btn._wired = true;
        btn.addEventListener("click", function () {
          var raw = decodeURIComponent(btn.getAttribute("data-copy") || "");
          if (actions && actions.copy) actions.copy(raw);
          btn.textContent = "已复制 ✓";
          setTimeout(function () { btn.textContent = "复制代码"; }, 1600);
        });
      });
    }

    function appendMessage(role, content, extraHtml) {
      var wrap = document.createElement("div");
      wrap.className = "ai-msg " + role;
      var bubble = document.createElement("div");
      bubble.className = "ai-bubble";
      if (role === "user") {
        bubble.textContent = content;
      } else {
        bubble.innerHTML = renderBubbleMarkdown(content) + (extraHtml || "");
        wireCodeCopy(bubble);
      }
      wrap.appendChild(bubble);
      msgList.appendChild(wrap);
      scrollBottom();
      return { wrap: wrap, bubble: bubble };
    }

    function renderWelcome() {
      msgList.innerHTML = "";
      var hasApi = !!(getProxyUrl() || getLocalKey());
      var welcomeText = hasApi
        ? "你好！我是 **小图（GraphBot）**，已接入 **DeepSeek** 模型 ✨\n\n你可以像正常 AI 助手一样问我任何问题（代码、论文、GNN、AI Agent 或日常百科），也可以直接吩咐我操作网页，比如*「切换到白天模式」*或*「帮我打开 GNN 那篇文章」*！"
        : "你好！我是 **小图（GraphBot）** ✨\n\n目前处于**站内本地引导模式**。点击右上角 **⚙️** 填入你的 DeepSeek API Key（仅存本机浏览器）或 Cloudflare 代理地址，即可解锁完整的 **DeepSeek-V3 / R1 实时流式问答**！";
      appendMessage("assistant", welcomeText);
    }

    function parseAndExecuteActions(rawText) {
      var executedLabels = [];
      var cleaned = rawText.replace(/\[\[ACTION:([^\]]+)\]\]/g, function (_, body) {
        var parts = body.split(":");
        var kind = (parts[0] || "").trim();
        var arg = parts.slice(1).join(":").trim();

        if (kind === "theme" && actions && actions.setTheme) {
          actions.setTheme(arg === "light" ? "light" : "dark");
          executedLabels.push(arg === "light" ? "☀️ 已切换至白天模式" : "🌙 已切换至黑夜模式");
        } else if (kind === "open" && actions && actions.openPost) {
          actions.openPost(arg);
          executedLabels.push("📖 已打开文章：" + arg);
        } else if (kind === "scroll" && actions && actions.scrollTo) {
          actions.scrollTo(arg);
          executedLabels.push("🧭 已跳转至 " + arg);
        } else if (kind === "music" && actions && actions.toggleMusic) {
          actions.toggleMusic();
          executedLabels.push("💿 已切换黑胶氛围音乐");
        } else if (kind === "gnn" && actions && actions.stepGnn) {
          actions.stepGnn();
          executedLabels.push("⚡ 已执行 1 层 GNN 消息传递");
        } else if (kind === "overdrive" && actions && actions.toggleOverdrive) {
          actions.toggleOverdrive();
          executedLabels.push("🚀 已切换星海超频特效");
        }
        return "";
      });
      return { text: cleaned.trim(), executed: executedLabels };
    }

    function runOfflineFallback(userText) {
      var q = userText.toLowerCase();
      var reply = "";

      if (q.includes("白天") || q.includes("亮色") || q.includes("day") || q.includes("light")) {
        reply = "没问题，这就为你拉动天幕切换到清爽的**晴朗白昼模式**！我也会顺手戴上墨镜 😎 [[ACTION:theme:light]]";
      } else if (q.includes("黑夜") || q.includes("暗色") || q.includes("night") || q.includes("dark")) {
        reply = "收到！已为你点亮**深夜星图观测站**模式 ✨ [[ACTION:theme:dark]]";
      } else if (q.includes("gnn") || q.includes("图神经") || q.includes("沙盒") || q.includes("消息传递")) {
        reply = "**GNN 消息传递**的核心直觉可以一句话概括：每个节点收集一跳邻居的特征做聚合（Aggregate），再与自身特征融合更新（Update）。\n\n我先帮你打开站里《图神经网络直觉指南》或带你去 **GNN 实时沙盒** 亲手点两下感受特征扩散！[[ACTION:scroll:lab]][[ACTION:gnn:step]]";
      } else if (q.includes("agent") || q.includes("智能体")) {
        reply = "Zixiang 写了一篇《AI Agent 架构拆解》，核心观点是：**Agent 不是更长的 Prompt，而是一个 Observe → Reason → Act 反馈控制回路**，成败取决于工具接口设计、分层记忆与外部验证闭环。我已经帮你打开这篇文章啦！[[ACTION:open:ai-agent-architecture-notes]]";
      } else if (q.includes("部署") || q.includes("建站") || q.includes("github pages")) {
        reply = "本站采用零编译纯静态架构托管在 GitHub Pages，推送 `main` 分支 30 秒上线。我帮你打开第一篇《这个网站是怎么部署的》看看细节！[[ACTION:open:how-this-site-is-deployed]]";
      } else if (q.includes("音乐") || q.includes("黑胶") || q.includes("bgm")) {
        reply = "正在为你落下黑胶唱针 💿，祝你阅读愉快！[[ACTION:music:toggle]]";
      } else if (q.includes("介绍") || q.includes("博客") || q.includes("zixiang")) {
        reply = "这里是 **Zixiang Zhang** 的个人数字花园！他在读学生，专注 **AI Agent、图神经网络（GNN）与论文阅读方法**。\n\n站里最好玩的彩蛋包括：\n- 顶部和工作台可左右慢拖的 **☀️/🌙 卡通昼夜天空滑块**\n- **3D 思维星图** 与 **3D Cover Flow 立体文章轮播**\n- 可亲手添加节点的 **GNN 消息传递沙盒** 与 **黑胶氛围唱机**\n\n想体验完整自由问答？点击上方 **⚙️** 填入 DeepSeek API Key 或 Cloudflare 代理地址即可解锁 DeepSeek-V3 / R1！";
      } else {
        reply = "我已经收到你的问题：**「" + userText + "」**！\n\n目前尚未配置 DeepSeek 接口（为保护密钥安全，公开仓库不会硬编码 API Key）。请点击本窗口右上角 **⚙️**：\n- **个人立刻体验**：直接填入你的 DeepSeek API Key（仅保存在当前浏览器 `localStorage`）\n- **全站访客可用**：部署仓库里的 `worker/deepseek-proxy.js` 到免费 Cloudflare Workers 并填入代理地址。";
      }

      var result = parseAndExecuteActions(reply);
      var badges = result.executed.map(function (t) {
        return '<div class="ai-action-pill">' + t + "</div>";
      }).join("");
      appendMessage("assistant", result.text, badges);
    }

    async function sendToDeepSeek(userText) {
      var proxy = getProxyUrl();
      var key = getLocalKey();
      var model = getModel();

      if (!proxy && !key) {
        runOfflineFallback(userText);
        return;
      }

      history.push({ role: "user", content: userText });
      if (history.length > 14) history = history.slice(history.length - 14);

      isStreaming = true;
      sendBtn.classList.add("is-streaming");
      abortController = new AbortController();

      var msgNodes = appendMessage("assistant", "");
      var bubble = msgNodes.bubble;
      bubble.innerHTML = '<span class="mono-muted">小图正在思考...</span><span class="ai-typing-cursor"></span>';

      var endpoint = proxy || DEEPSEEK_ENDPOINT;
      var headers = { "Content-Type": "application/json" };
      if (!proxy && key) {
        headers["Authorization"] = "Bearer " + key;
      }

      var fullContent = "";
      var fullReasoning = "";

      function updateStreamingBubble(done) {
        var html = "";
        if (fullReasoning) {
          html +=
            '<details class="ai-thinking-box"' + (done ? "" : " open") + ">" +
              "<summary>💭 DeepSeek 深度思考过程</summary>" +
              '<div class="ai-thinking-content">' + fullReasoning.replace(/</g, "&lt;") + "</div>" +
            "</details>";
        }
        var displayBody = fullContent.replace(/\[\[ACTION:[^\]]*\]?\]?/g, "").trim();
        if (displayBody) {
          html += renderBubbleMarkdown(displayBody);
        } else if (!done) {
          html += '<span class="mono-muted">正在生成回复...</span>';
        }
        if (!done) {
          html += '<span class="ai-typing-cursor"></span>';
        }
        bubble.innerHTML = html;
        if (done) wireCodeCopy(bubble);
        scrollBottom();
      }

      try {
        var resp = await fetch(endpoint, {
          method: "POST",
          headers: headers,
          signal: abortController.signal,
          body: JSON.stringify({
            model: model,
            stream: true,
            temperature: 0.7,
            max_tokens: 1600,
            messages: [{ role: "system", content: buildSystemPrompt(model) }].concat(history)
          })
        });

        if (!resp.ok) {
          var errTxt = "";
          try { errTxt = await resp.text(); } catch (e) {}
          throw new Error("HTTP " + resp.status + (errTxt ? " · " + errTxt.slice(0, 140) : ""));
        }

        var contentType = resp.headers.get("content-type") || "";
        if (contentType.includes("text/event-stream") && resp.body) {
          var reader = resp.body.getReader();
          var decoder = new TextDecoder("utf-8");
          var buffer = "";

          while (true) {
            var chunk = await reader.read();
            if (chunk.done) break;
            buffer += decoder.decode(chunk.value, { stream: true });
            var lines = buffer.split("\n");
            buffer = lines.pop() || "";

            for (var i = 0; i < lines.length; i++) {
              var line = lines[i].trim();
              if (!line.startsWith("data:")) continue;
              var dataStr = line.slice(5).trim();
              if (!dataStr || dataStr === "[DONE]") continue;
              try {
                var parsed = JSON.parse(dataStr);
                var delta = parsed.choices && parsed.choices[0] && parsed.choices[0].delta;
                if (delta) {
                  if (delta.reasoning_content) fullReasoning += delta.reasoning_content;
                  if (delta.content) fullContent += delta.content;
                  updateStreamingBubble(false);
                }
              } catch (e) {}
            }
          }
        } else {
          // Non-streaming JSON fallback
          var data = await resp.json();
          var msg = data.choices && data.choices[0] && data.choices[0].message;
          fullContent = (msg && msg.content) || "（未收到有效回复）";
          fullReasoning = (msg && msg.reasoning_content) || "";
        }

        var finalRes = parseAndExecuteActions(fullContent || "（回复为空）");
        fullContent = finalRes.text;
        updateStreamingBubble(true);
        if (finalRes.executed.length > 0) {
          bubble.insertAdjacentHTML(
            "beforeend",
            finalRes.executed.map(function (t) { return '<div class="ai-action-pill">' + t + "</div>"; }).join("")
          );
        }
        history.push({ role: "assistant", content: finalRes.text });
        if (window.ZBlog.audio) window.ZBlog.audio.playTick();
      } catch (err) {
        if (err && err.name === "AbortError") {
          updateStreamingBubble(true);
          bubble.insertAdjacentHTML("beforeend", '<div class="ai-action-pill">⏹ 已停止生成</div>');
        } else {
          bubble.innerHTML = renderBubbleMarkdown(
            "⚠️ **请求失败**：`" + (err && err.message ? err.message : "网络或 CORS 错误") + "`\n\n请检查右上角 **⚙️** 中的 API Key / 余额 / 代理地址是否正确。"
          );
        }
      } finally {
        isStreaming = false;
        abortController = null;
        sendBtn.classList.remove("is-streaming");
        scrollBottom();
      }
    }

    function openPanel() {
      panel.hidden = false;
      mascotBtn.setAttribute("aria-expanded", "true");
      var bub = document.getElementById("mascot-bubble");
      if (bub) bub.hidden = true;
      setTimeout(function () { input.focus(); }, 60);
      if (window.ZBlog.audio) window.ZBlog.audio.playClick();
    }

    function closePanel() {
      panel.hidden = true;
      mascotBtn.setAttribute("aria-expanded", "false");
    }

    function togglePanel() {
      if (panel.hidden) openPanel();
      else closePanel();
    }

    // Submit message or Stop active stream
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (isStreaming && abortController) {
        abortController.abort();
        return;
      }
      var text = input.value.trim();
      if (!text) return;
      input.value = "";
      input.style.height = "";
      appendMessage("user", text);
      if (window.ZBlog.audio) window.ZBlog.audio.playClick();
      sendToDeepSeek(text);
    });

    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        form.dispatchEvent(new Event("submit"));
      }
    });

    input.addEventListener("input", function () {
      input.style.height = "auto";
      input.style.height = Math.min(108, input.scrollHeight) + "px";
    });

    if (quickPrompts) {
      quickPrompts.querySelectorAll(".ai-chip").forEach(function (chip) {
        chip.addEventListener("click", function () {
          if (isStreaming) return;
          var prompt = chip.getAttribute("data-prompt") || "";
          if (!prompt) return;
          appendMessage("user", prompt);
          if (window.ZBlog.audio) window.ZBlog.audio.playTick();
          sendToDeepSeek(prompt);
        });
      });
    }

    if (closeBtn) closeBtn.addEventListener("click", closePanel);

    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        history = [];
        renderWelcome();
        if (window.ZBlog.audio) window.ZBlog.audio.playTick();
      });
    }

    if (settingsBtn && settingsDrawer) {
      settingsBtn.addEventListener("click", function () {
        settingsDrawer.hidden = !settingsDrawer.hidden;
        settingsBtn.classList.toggle("is-active", !settingsDrawer.hidden);
        syncStatusUI();
      });
    }

    if (modelToggleBtn) {
      modelToggleBtn.addEventListener("click", function () {
        var next = getModel() === "deepseek-reasoner" ? "deepseek-chat" : "deepseek-reasoner";
        try { localStorage.setItem(STORAGE_MODEL, next); } catch (e) {}
        syncStatusUI();
        if (actions && actions.toast) {
          actions.toast(next === "deepseek-reasoner" ? "已切换至 DeepSeek-R1 深度推理 🧠" : "已切换至 DeepSeek-V3 极速对话 ⚡", "🤖");
        }
        if (window.ZBlog.audio) window.ZBlog.audio.playTick();
      });
    }

    if (saveSettingsBtn) {
      saveSettingsBtn.addEventListener("click", function () {
        var pVal = proxyInput ? proxyInput.value.trim() : "";
        var kVal = keyInput ? keyInput.value.trim() : "";
        var mVal = modelSelect ? modelSelect.value : "deepseek-chat";
        try {
          if (pVal) localStorage.setItem(STORAGE_PROXY, pVal);
          else localStorage.removeItem(STORAGE_PROXY);
          if (kVal) localStorage.setItem(STORAGE_KEY, kVal);
          else localStorage.removeItem(STORAGE_KEY);
          localStorage.setItem(STORAGE_MODEL, mVal);
        } catch (e) {}
        syncStatusUI();
        if (settingsDrawer) settingsDrawer.hidden = true;
        if (settingsBtn) settingsBtn.classList.remove("is-active");
        renderWelcome();
        if (actions && actions.toast) actions.toast("DeepSeek 助手配置已保存（仅存本地）✨", "🤖");
        if (window.ZBlog.audio) window.ZBlog.audio.playSparkle();
      });
    }

    if (clearKeyBtn) {
      clearKeyBtn.addEventListener("click", function () {
        try {
          localStorage.removeItem(STORAGE_KEY);
          localStorage.removeItem(STORAGE_PROXY);
        } catch (e) {}
        syncStatusUI();
        renderWelcome();
        if (actions && actions.toast) actions.toast("已清除本机保存的 API Key 与代理地址", "🔒");
      });
    }

    syncStatusUI();
    renderWelcome();

    return {
      open: openPanel,
      close: closePanel,
      toggle: togglePanel,
      isOpen: function () { return !panel.hidden; }
    };
  }

  window.ZBlog.aiAssistant = {
    init: initAIAssistant
  };
})();
