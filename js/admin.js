/* ==========================================================================
   Author admin for zixiang-zhang.github.io
   - Login: GitHub OAuth one-click (token exchanged by the Cloudflare Worker),
     with a fine-grained PAT fallback if workers.dev is unreachable.
   - Storage: no database. Articles live in js/posts-data.js in the GitHub
     repo; every create/update/delete is one GitHub API commit, so git
     history is the version history and rollback path.
   - Visitors without the author's GitHub write access cannot save anything:
     the buttons may be visible, but GitHub itself rejects the write.
   ========================================================================== */
(function () {
  "use strict";

  var OWNER = "zixiang-zhang";
  var REPO = "zixiang-zhang.github.io";
  var BRANCH = "main";
  var POSTS_PATH = "js/posts-data.js";
  var TOKEN_KEY = "zblog-admin-token";
  var LOGIN_KEY = "zblog-admin-login";

  var Z = window.ZBlog || {};
  var authWorkerOrigin = "https://zixiang-ai.zixiang-zhang2003.workers.dev";
  try {
    if (Z.AI_CONFIG && Z.AI_CONFIG.proxyUrl) {
      authWorkerOrigin = new URL(Z.AI_CONFIG.proxyUrl).origin;
    }
  } catch (e) { /* keep default */ }

  var state = {
    token: "",
    login: "",
    editingSlug: null,
    busy: false
  };

  function $(id) { return document.getElementById(id); }

  function toast(message) {
    if (window.ZBlog && window.ZBlog._toast) {
      window.ZBlog._toast(message, "🔐");
      return;
    }
    var box = $("toast-container");
    if (!box) { window.alert(message); return; }
    var el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    box.appendChild(el);
    setTimeout(function () { el.remove(); }, 4200);
  }

  function setBusy(busy, label) {
    state.busy = busy;
    ["composer-publish-btn", "composer-delete-btn", "admin-login-submit"].forEach(function (id) {
      var btn = $(id);
      if (!btn) return;
      btn.disabled = busy;
      btn.classList.toggle("admin-busy", busy);
      if (label && id === "composer-publish-btn") btn.textContent = label;
    });
    document.querySelectorAll("#admin-post-list button").forEach(function (btn) {
      btn.disabled = busy;
      btn.classList.toggle("admin-busy", busy);
    });
  }

  /* Persistent status inside the manager dialog. A toast alone is easy to
     miss (it fades in under 3s), so delete/publish results stay visible
     here until the next action. */
  function showFeedback(message, kind) {
    var box = $("admin-feedback");
    if (!box) return;
    box.textContent = message;
    box.className = "admin-feedback" + (kind ? " is-" + kind : "");
    box.hidden = false;
  }

  /* ---------------- token storage ---------------- */

  function storeToken(token, login, remember) {
    state.token = token;
    state.login = login;
    try {
      sessionStorage.setItem(TOKEN_KEY, token);
      sessionStorage.setItem(LOGIN_KEY, login);
      if (remember) {
        localStorage.setItem(TOKEN_KEY, token);
        localStorage.setItem(LOGIN_KEY, login);
      } else {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(LOGIN_KEY);
      }
    } catch (e) { /* storage unavailable; keep in memory */ }
  }

  function loadStoredToken() {
    try {
      return {
        token: sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || "",
        login: sessionStorage.getItem(LOGIN_KEY) || localStorage.getItem(LOGIN_KEY) || ""
      };
    } catch (e) {
      return { token: "", login: "" };
    }
  }

  function clearToken() {
    state.token = "";
    state.login = "";
    try {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(LOGIN_KEY);
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(LOGIN_KEY);
    } catch (e) { /* ignore */ }
  }

  /* ---------------- GitHub API ---------------- */

  function gh(path, options) {
    options = options || {};
    var headers = {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    };
    if (state.token) headers.Authorization = "Bearer " + state.token;
    if (options.body) headers["Content-Type"] = "application/json";
    return fetch("https://api.github.com" + path, {
      method: options.method || "GET",
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      cache: "no-store"
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var err = new Error(data.message || ("GitHub API " + res.status));
          err.status = res.status;
          throw err;
        }
        return data;
      });
    });
  }

  function verifyAuthor(token) {
    var previous = state.token;
    state.token = token;
    return gh("/user").then(function (user) {
      if (user.login !== OWNER) {
        throw new Error("这个 GitHub 账号（" + user.login + "）不是博客作者 " + OWNER + "，不能登录后台。");
      }
      return gh("/repos/" + OWNER + "/" + REPO).then(function (repo) {
        if (!repo.permissions || !repo.permissions.push) {
          throw new Error("这个 Token 没有博客仓库的写入权限，请确认 Contents 权限为 Read and write。");
        }
        return user.login;
      });
    }).catch(function (err) {
      state.token = previous;
      throw err;
    });
  }

  function base64ToUtf8(b64) {
    var binary = atob(String(b64 || "").replace(/\s/g, ""));
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder("utf-8").decode(bytes);
  }

  function utf8ToBase64(text) {
    var bytes = new TextEncoder().encode(text);
    var binary = "";
    var chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  var POSTS_MARKER = "window.ZBlog.POSTS =";

  function parsePostsFile(code) {
    var markerAt = code.indexOf(POSTS_MARKER);
    if (markerAt === -1) throw new Error("posts-data.js 格式异常：找不到 POSTS 数组。");
    var prefix = code.slice(0, markerAt);
    // The file comes from the author's own repo over the authenticated
    // GitHub API; evaluate it against a throwaway window to read POSTS.
    var fakeWindow = {};
    var posts = new Function("window", code + "\n;return window.ZBlog.POSTS;")(fakeWindow);
    if (!Array.isArray(posts)) throw new Error("posts-data.js 格式异常：POSTS 不是数组。");
    return { prefix: prefix, posts: posts };
  }

  function buildPostsFile(prefix, posts) {
    return prefix + POSTS_MARKER + " " + JSON.stringify(posts, null, 2) + ";\n";
  }

  function fetchPostsFile() {
    return gh("/repos/" + OWNER + "/" + REPO + "/contents/" + POSTS_PATH + "?ref=" + BRANCH)
      .then(function (file) {
        var code = base64ToUtf8(file.content);
        var parsed = parsePostsFile(code);
        return { sha: file.sha, prefix: parsed.prefix, posts: parsed.posts };
      });
  }

  function commitPostsFile(prefix, posts, sha, message) {
    return gh("/repos/" + OWNER + "/" + REPO + "/contents/" + POSTS_PATH, {
      method: "PUT",
      body: {
        message: message,
        content: utf8ToBase64(buildPostsFile(prefix, posts)),
        sha: sha,
        branch: BRANCH
      }
    });
  }

  /* Apply a mutation to the freshest copy of the file, retrying once on a
     sha conflict so a concurrent edit is never silently overwritten. */
  function mutatePosts(mutator, message) {
    function attempt(isRetry) {
      return fetchPostsFile().then(function (file) {
        var result = mutator(file.posts);
        return commitPostsFile(file.prefix, file.posts, file.sha, message)
          .then(function () { return { posts: file.posts, result: result }; })
          .catch(function (err) {
            if (!isRetry && (err.status === 409 || err.status === 422)) return attempt(true);
            throw err;
          });
      });
    }
    return attempt(false);
  }

  function syncLocalPosts(posts) {
    var local = window.ZBlog.POSTS;
    if (Array.isArray(local)) {
      local.splice.apply(local, [0, local.length].concat(posts));
    } else {
      window.ZBlog.POSTS = posts;
    }
    if (window.ZBlog._refreshArticles) window.ZBlog._refreshArticles();
  }

  /* ---------------- database (Cloudflare D1 via Worker) ----------------
     Dual-write: GitHub stays the versioned source of truth and the static
     fallback for visitors who cannot reach workers.dev; D1 holds the same
     list so a refresh right after publish/delete shows the new state
     instead of waiting for GitHub Pages to redeploy. */

  function loadDbPosts() {
    return fetch(authWorkerOrigin + "/api/posts", { cache: "no-store" })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        // Never let an empty/unmigrated database wipe the static list.
        if (data && Array.isArray(data.posts) && data.posts.length > 0) {
          syncLocalPosts(data.posts);
        }
      })
      .catch(function () { /* workers.dev unreachable: keep static list */ });
  }

  function syncDbPosts(posts) {
    if (!state.token) return Promise.resolve(false);
    return fetch(authWorkerOrigin + "/api/posts", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + state.token
      },
      body: JSON.stringify({ posts: posts })
    }).then(function (res) { return res.ok; })
      .catch(function () { return false; });
  }

  /* ---------------- article helpers ---------------- */

  function slugify(text) {
    var slug = String(text || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64);
    return slug || ("post-" + Date.now().toString(36));
  }

  function todayLocal() {
    var now = new Date();
    var pad = function (n) { return String(n).padStart(2, "0"); };
    return now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());
  }

  function autoExcerpt(markdown) {
    var text = String(markdown || "")
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/^#{1,6}\s+/gm, "")
      .replace(/[*_`>#|-]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    return text.length > 140 ? text.slice(0, 140) + "…" : text;
  }

  function readMinutes(markdown) {
    var chars = String(markdown || "").replace(/\s+/g, "").length;
    return Math.max(1, Math.round(chars / 450));
  }

  function nextId(posts) {
    var max = 0;
    posts.forEach(function (p) {
      var n = parseInt(p.id, 10);
      if (!isNaN(n) && n > max) max = n;
    });
    return String(max + 1).padStart(2, "0");
  }

  /* ---------------- composer integration ---------------- */

  function field(id) { return $(id); }

  function fillComposer(post) {
    field("comp-title").value = post ? post.title : "";
    field("comp-category").value = post ? post.category : "论文笔记";
    field("comp-tags").value = post ? (post.tags || []).join(", ") : "";
    field("comp-slug").value = post ? post.slug : "";
    field("comp-date").value = post && /^\d{4}-\d{2}-\d{2}$/.test(post.date) ? post.date : todayLocal();
    field("comp-excerpt").value = post ? post.excerpt : "";
    field("comp-markdown").value = post ? post.content : "";
    state.editingSlug = post ? post.slug : null;
    $("composer-mode-title").textContent = post ? "✏️ 编辑文章" : "✍️ 新建文章";
    $("composer-publish-btn").textContent = post ? "保存修改并发布" : "发布文章";
    $("composer-delete-btn").hidden = !post;
    field("comp-markdown").dispatchEvent(new Event("input", { bubbles: true }));
  }

  function openComposer(post) {
    fillComposer(post || null);
    if (window.ZBlog._openComposer) window.ZBlog._openComposer();
  }

  function collectPost(existingPosts) {
    var title = field("comp-title").value.trim();
    var content = field("comp-markdown").value;
    if (!title) throw new Error("标题不能为空。");
    if (!content.trim()) throw new Error("正文不能为空。");

    var slug = slugify(field("comp-slug").value.trim() || title);
    var duplicate = existingPosts.some(function (p) {
      return p.slug === slug && p.slug !== state.editingSlug;
    });
    if (duplicate) throw new Error("链接 slug「" + slug + "」已被另一篇文章占用，换一个。");

    var existing = state.editingSlug
      ? existingPosts.find(function (p) { return p.slug === state.editingSlug; })
      : null;
    if (state.editingSlug && !existing) {
      throw new Error("要编辑的文章在仓库里找不到了，可能已被删除，请刷新页面。");
    }

    var date = field("comp-date").value || todayLocal();
    var mins = readMinutes(content);
    var post = {
      id: existing ? existing.id : nextId(existingPosts),
      slug: slug,
      title: title,
      date: date,
      publishedAt: existing ? existing.publishedAt : new Date().toISOString(),
      category: field("comp-category").value.trim() || "论文笔记",
      readTime: mins + " 分钟阅读",
      readMinutes: mins,
      tags: field("comp-tags").value.split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean),
      coverGradient: existing ? existing.coverGradient
        : "linear-gradient(135deg, #38bdf8 0%, #6366f1 55%, #0f172a 100%)",
      coverMotif: existing ? existing.coverMotif : "network",
      initialClaps: existing ? existing.initialClaps : 0,
      excerpt: field("comp-excerpt").value.trim() || autoExcerpt(content),
      content: content
    };
    return { post: post, isNew: !existing };
  }

  function publishCurrent() {
    if (!state.token) { openLogin(); return; }
    if (state.busy) return;
    setBusy(true, "正在发布到 GitHub…");
    var editingSlug = state.editingSlug;
    mutatePosts(function (posts) {
      var collected = collectPost(posts);
      if (collected.isNew) {
        posts.unshift(collected.post);
      } else {
        var idx = posts.findIndex(function (p) { return p.slug === editingSlug; });
        posts[idx] = collected.post;
      }
      return collected;
    }, "post: publish article from blog admin")
      .then(function (outcome) {
        syncLocalPosts(outcome.posts);
        state.editingSlug = outcome.result.post.slug;
        return syncDbPosts(outcome.posts).then(function (dbOk) {
          var msg = dbOk
            ? "✅ 已发布并同步数据库，刷新立刻生效。"
            : "⚠️ 已发布到 GitHub，但数据库同步失败，刷新可能要等约 1 分钟。";
          showFeedback(msg, dbOk ? "success" : "error");
          toast(msg);
          closeComposer();
          // Stay on the article list; the author opens the post themselves.
          var articles = document.getElementById("articles");
          if (articles) articles.scrollIntoView({ behavior: "smooth" });
        });
      })
      .catch(function (err) {
        window.alert("发布失败：" + err.message);
      })
      .finally(function () {
        setBusy(false);
        $("composer-publish-btn").textContent = state.editingSlug ? "保存修改并发布" : "发布文章";
      });
  }

  /* In-page confirm instead of window.confirm: matches the blog UI and
     cannot be silently auto-cancelled by the browser. */
  function confirmDelete(title) {
    return new Promise(function (resolve) {
      var overlay = document.createElement("div");
      overlay.className = "admin-confirm-overlay";
      overlay.innerHTML =
        '<div class="admin-confirm-dialog" role="alertdialog" aria-modal="true">' +
        "<h3>确定删除这篇文章吗？</h3>" +
        '<p class="admin-confirm-title"></p>' +
        "<p>删除会同步到 GitHub 和数据库，之后仍可从仓库历史里恢复。</p>" +
        '<div class="admin-actions">' +
        '<button type="button" class="btn-ghost compact" data-act="cancel">取消</button>' +
        '<button type="button" class="btn-glass compact admin-danger" data-act="ok">确认删除</button>' +
        "</div></div>";
      overlay.querySelector(".admin-confirm-title").textContent = "《" + title + "》";
      function done(ok) {
        overlay.remove();
        document.removeEventListener("keydown", onKey);
        resolve(ok);
      }
      function onKey(e) { if (e.key === "Escape") done(false); }
      overlay.addEventListener("click", function (e) {
        if (e.target === overlay) done(false);
        var act = e.target.getAttribute && e.target.getAttribute("data-act");
        if (act === "ok") done(true);
        if (act === "cancel") done(false);
      });
      document.addEventListener("keydown", onKey);
      document.body.appendChild(overlay);
      overlay.querySelector('[data-act="cancel"]').focus();
    });
  }

  function deletePost(slug, title) {
    if (!state.token) { openLogin(); return; }
    if (state.busy) return;
    confirmDelete(title).then(function (ok) {
      if (ok) doDeletePost(slug, title);
    });
  }

  function doDeletePost(slug, title) {
    setBusy(true);
    showFeedback("⏳ 正在删除《" + title + "》，提交到 GitHub 中…", "busy");
    mutatePosts(function (posts) {
      var idx = posts.findIndex(function (p) { return p.slug === slug; });
      if (idx === -1) {
        var gone = new Error("仓库里找不到这篇文章，可能已被删除。");
        gone.code = "already_deleted";
        throw gone;
      }
      posts.splice(idx, 1);
    }, "post: delete article from blog admin")
      .then(function (outcome) {
        syncLocalPosts(outcome.posts);
        closeComposer();
        renderManagerList();
        return syncDbPosts(outcome.posts).then(function (dbOk) {
          showFeedback(
            "✅ 已删除《" + title + "》。当前共 " + outcome.posts.length + " 篇，" +
            (dbOk
              ? "数据库已同步，刷新立刻生效，不会再出现。"
              : "但数据库同步失败，刷新后可能短暂出现，等约 1 分钟再刷新。"),
            dbOk ? "success" : "error"
          );
          toast("✅ 已删除《" + title + "》，当前共 " + outcome.posts.length + " 篇 🗑️");
        });
      })
      .catch(function (err) {
        if (err.code !== "already_deleted") {
          showFeedback("❌ 删除失败：" + err.message, "error");
          window.alert("删除失败：" + err.message);
          return;
        }
        /* The page was showing a stale cached copy: the article is already
           gone from the repo. Sync the local list to the repo truth so the
           card disappears now instead of reporting a failure. */
        return fetchPostsFile().then(function (file) {
          syncLocalPosts(file.posts);
          closeComposer();
          renderManagerList();
          return syncDbPosts(file.posts).then(function () {
            showFeedback(
              "✅ 《" + title + "》在仓库里已经删除了，刚才看到的是刷新前的旧缓存。" +
              "已同步最新列表，当前共 " + file.posts.length + " 篇，不用再删。",
              "success"
            );
            toast("✅ 这篇已经删过了，已同步最新列表（共 " + file.posts.length + " 篇）");
          });
        }).catch(function () {
          showFeedback("❌ 删除失败：" + err.message + "请稍后刷新页面再看。", "error");
          window.alert("删除失败：" + err.message);
        });
      })
      .finally(function () { setBusy(false); });
  }

  function closeComposer() {
    var overlay = $("composer-overlay");
    if (overlay) overlay.hidden = true;
    document.body.classList.remove("modal-open");
  }

  /* ---------------- markdown upload ---------------- */

  function parseUploadedMarkdown(text, filename) {
    var meta = {};
    var body = text;
    var fm = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
    if (fm) {
      body = text.slice(fm[0].length);
      fm[1].split(/\r?\n/).forEach(function (line) {
        var m = line.match(/^([A-Za-z_-]+):\s*(.*)$/);
        if (m) meta[m[1].toLowerCase()] = m[2].trim().replace(/^["']|["']$/g, "");
      });
    }
    var title = meta.title || "";
    if (!title) {
      var h1 = body.match(/^#\s+(.+)$/m);
      if (h1) {
        title = h1[1].trim();
        body = body.replace(h1[0], "").replace(/^\s+/, "");
      }
    }
    if (!title) title = filename.replace(/\.(md|markdown|txt)$/i, "");
    return {
      title: title,
      category: meta.category || "论文笔记",
      tags: meta.tags ? meta.tags.replace(/^\[|\]$/g, "") : "",
      slug: meta.slug || slugify(filename.replace(/\.(md|markdown|txt)$/i, "")),
      date: /^\d{4}-\d{2}-\d{2}$/.test(meta.date || "") ? meta.date : todayLocal(),
      excerpt: meta.excerpt || meta.description || "",
      content: body
    };
  }

  function importMarkdownFile(file) {
    return file.text().then(function (text) {
      var parsed = parseUploadedMarkdown(text, file.name);
      fillComposer(null);
      field("comp-title").value = parsed.title;
      field("comp-category").value = parsed.category;
      field("comp-tags").value = parsed.tags;
      field("comp-slug").value = parsed.slug;
      field("comp-date").value = parsed.date;
      field("comp-excerpt").value = parsed.excerpt;
      field("comp-markdown").value = parsed.content;
      field("comp-markdown").dispatchEvent(new Event("input", { bubbles: true }));
      if (window.ZBlog._openComposer) window.ZBlog._openComposer();
      toast("已导入 " + file.name + "，检查后点「发布文章」即可 📄");
    });
  }

  /* ---------------- manager list ---------------- */

  function renderManagerList() {
    var list = $("admin-post-list");
    if (!list) return;
    var posts = (window.ZBlog.POSTS || []).slice();
    list.innerHTML = "";
    posts.forEach(function (post) {
      var row = document.createElement("div");
      row.className = "admin-post-row";

      var main = document.createElement("div");
      main.className = "admin-post-main";
      var title = document.createElement("div");
      title.className = "admin-post-title";
      title.textContent = post.title;
      var meta = document.createElement("div");
      meta.className = "admin-post-meta";
      meta.textContent = "#" + post.id + " · " + post.date + " · " + post.category + " · /#post/" + post.slug;
      main.appendChild(title);
      main.appendChild(meta);

      var editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn-glass compact";
      editBtn.textContent = "编辑";
      editBtn.addEventListener("click", function () {
        $("admin-manager-overlay").hidden = true;
        openComposer(post);
      });

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-glass compact admin-danger";
      delBtn.textContent = "删除";
      delBtn.addEventListener("click", function () { deletePost(post.slug, post.title); });

      row.appendChild(main);
      row.appendChild(editBtn);
      row.appendChild(delBtn);
      list.appendChild(row);
    });
  }

  /* Opening the manager re-reads the repo, so a stale cached page (e.g.
     right after a delete, before GitHub Pages redeploys) is corrected
     immediately instead of showing articles that are already gone. */
  function openManager() {
    renderManagerList();
    $("admin-manager-overlay").hidden = false;
    document.body.classList.add("modal-open");
    if (!state.token) return;
    showFeedback("⏳ 正在从 GitHub 同步最新文章列表…", "busy");
    fetchPostsFile()
      .then(function (file) {
        syncLocalPosts(file.posts);
        renderManagerList();
        return syncDbPosts(file.posts).then(function (dbOk) {
          showFeedback(
            dbOk
              ? "✅ 已同步 GitHub 仓库和数据库，当前共 " + file.posts.length + " 篇。"
              : "⚠️ 已同步 GitHub 仓库（共 " + file.posts.length + " 篇），但数据库同步失败。",
            dbOk ? "success" : "error"
          );
        });
      })
      .catch(function (err) {
        showFeedback("⚠️ 同步失败（" + err.message + "），下面显示的是本页缓存的列表。", "error");
      });
  }

  /* ---------------- login UI ---------------- */

  function showAdminBar() {
    var bar = $("admin-bar");
    if (bar) bar.hidden = !state.token;
    var status = $("admin-status");
    if (status && state.token) status.textContent = "● 作者已登录：" + state.login;
    var loginBtn = $("admin-login-btn");
    if (loginBtn) loginBtn.textContent = state.token ? "🔐 作者后台" : "🔐 作者登录";
    ["composer-publish-btn", "composer-import-label"].forEach(function (id) {
      var el = $(id);
      if (el) el.hidden = !state.token;
    });
    if (!state.token) $("composer-delete-btn").hidden = true;
  }

  function openLogin() {
    if (state.token) {
      openManager();
      return;
    }
    $("admin-login-error").hidden = true;
    $("admin-login-overlay").hidden = false;
    document.body.classList.add("modal-open");
    checkOAuthConfigured();
  }

  function closeLogin() {
    $("admin-login-overlay").hidden = true;
    document.body.classList.remove("modal-open");
  }

  function loginError(message) {
    var box = $("admin-login-error");
    box.textContent = message;
    box.hidden = false;
  }

  function checkOAuthConfigured() {
    var note = $("admin-oauth-note");
    if (!note) return;
    fetch(authWorkerOrigin + "/auth/github/health", { cache: "no-store" })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        note.textContent = data.configured
          ? "点击下方按钮，跳转 GitHub 授权一次即可登录。"
          : "一键登录还差最后配置（OAuth App + Worker 密钥），配置完成前可先用下方 Token 方式登录。";
      })
      .catch(function () {
        note.textContent = "暂时连不上登录服务（workers.dev 可能被网络拦截），可先用下方 Token 方式登录。";
      });
  }

  function finishLogin(token, remember) {
    return verifyAuthor(token).then(function (login) {
      storeToken(token, login, remember);
      closeLogin();
      showAdminBar();
      toast("欢迎回来，" + login + " 👋 现在可以发布、修改和删除文章了。");
    });
  }

  function startOAuthLogin() {
    var remember = $("admin-remember").checked;
    var popup = window.open(
      authWorkerOrigin + "/auth/github/start",
      "zblog-github-login",
      "width=560,height=720,menubar=no,toolbar=no"
    );
    if (!popup) {
      loginError("浏览器拦截了登录弹窗，请允许本站弹窗后重试，或使用下方 Token 登录。");
      return;
    }
    function onMessage(event) {
      if (event.origin !== authWorkerOrigin) return;
      var data = event.data || {};
      if (data.type !== "zblog-github-auth") return;
      window.removeEventListener("message", onMessage);
      if (data.error) {
        loginError(
          data.error === "oauth_not_configured"
            ? "一键登录还没配置好，请先用下方 Token 登录，或按说明完成 OAuth 配置。"
            : data.error === "not_author"
              ? "这个 GitHub 账号不是博客作者，不能登录后台。"
              : "GitHub 登录失败，请重试。"
        );
        return;
      }
      finishLogin(data.token, remember).catch(function (err) { loginError(err.message); });
    }
    window.addEventListener("message", onMessage);
  }

  /* ---------------- wire up ---------------- */

  function init() {
    var loginBtn = $("admin-login-btn");
    if (!loginBtn) return;

    // Every visitor: overlay the database list on the static fallback so
    // publish/delete is visible on refresh without waiting for Pages.
    loadDbPosts();

    loginBtn.addEventListener("click", openLogin);
    $("admin-login-close").addEventListener("click", closeLogin);
    $("admin-login-backdrop").addEventListener("click", closeLogin);
    $("admin-oauth-btn").addEventListener("click", startOAuthLogin);
    $("admin-login-submit").addEventListener("click", function () {
      var token = $("admin-token-input").value.trim();
      if (!token) { loginError("请先粘贴 Token。"); return; }
      setBusy(true);
      finishLogin(token, $("admin-remember").checked)
        .then(function () { $("admin-token-input").value = ""; })
        .catch(function (err) { loginError(err.message); })
        .finally(function () { setBusy(false); });
    });

    $("admin-new-btn").addEventListener("click", function () { openComposer(null); });
    $("admin-manage-btn").addEventListener("click", openManager);
    $("admin-manager-close").addEventListener("click", function () {
      $("admin-manager-overlay").hidden = true;
      document.body.classList.remove("modal-open");
    });
    $("admin-manager-backdrop").addEventListener("click", function () {
      $("admin-manager-overlay").hidden = true;
      document.body.classList.remove("modal-open");
    });
    $("admin-logout-btn").addEventListener("click", function () {
      clearToken();
      showAdminBar();
      toast("已退出作者后台。");
    });

    var fileInput = $("admin-upload-input");
    $("admin-upload-btn").addEventListener("click", function () { fileInput.click(); });
    $("composer-import-btn").addEventListener("click", function () { fileInput.click(); });
    fileInput.addEventListener("change", function () {
      var file = fileInput.files && fileInput.files[0];
      fileInput.value = "";
      if (file) importMarkdownFile(file).catch(function (err) { window.alert("导入失败：" + err.message); });
    });

    $("composer-publish-btn").addEventListener("click", publishCurrent);
    $("composer-delete-btn").addEventListener("click", function () {
      if (state.editingSlug) deletePost(state.editingSlug, field("comp-title").value.trim());
    });

    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      ["admin-login-overlay", "admin-manager-overlay"].forEach(function (id) {
        var overlay = $(id);
        if (overlay && !overlay.hidden) {
          overlay.hidden = true;
          document.body.classList.remove("modal-open");
        }
      });
    });

    // Restore a previous login on this device, verifying it is still valid.
    var stored = loadStoredToken();
    if (stored.token) {
      verifyAuthor(stored.token)
        .then(function (login) {
          state.token = stored.token;
          state.login = login;
          showAdminBar();
        })
        .catch(function () {
          clearToken();
          showAdminBar();
        });
    } else {
      showAdminBar();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  // Exposed for tests.
  window.ZBlogAdmin = {
    parsePostsFile: parsePostsFile,
    buildPostsFile: buildPostsFile,
    parseUploadedMarkdown: parseUploadedMarkdown,
    slugify: slugify,
    autoExcerpt: autoExcerpt
  };
})();
