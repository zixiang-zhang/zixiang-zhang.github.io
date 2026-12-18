/**
 * DeepSeek Secure Proxy for zixiang-zhang.github.io (Cloudflare Workers Free Tier)
 *
 * 部署步骤（免费、约 2 分钟，让全球所有访客都能直接问小图，且 API Key 永不泄露）：
 * 1. 登录 https://dash.cloudflare.com -> Workers & Pages -> Create Worker
 * 2. 粘贴本文件全部代码并部署（Deploy）
 * 3. 在 Worker 的 Settings -> Variables and Secrets 中新增一个 Secret：
 *      Name:  DEEPSEEK_API_KEY
 *      Value: 你的 DeepSeek API Key (sk-...)
 * 4. 把生成的 Worker 地址（例如 https://zixiang-ai.xxx.workers.dev）填进仓库
 *    js/posts-data.js 的 AI_CONFIG.proxyUrl 字段并推送 GitHub 即可！
 *
 * 作者后台 GitHub 一键登录（同一 Worker 的 /auth/github/* 路由）：
 * 5. 在 GitHub -> Settings -> Developer settings -> OAuth Apps 新建应用：
 *      Homepage URL:               https://zixiang-zhang.github.io/
 *      Authorization callback URL: https://zixiang-ai.zixiang-zhang2003.workers.dev/auth/github/callback
 * 6. 在本 Worker 的 Settings -> Variables and Secrets 中新增两个 Secret：
 *      GITHUB_CLIENT_ID     = OAuth App 的 Client ID
 *      GITHUB_CLIENT_SECRET = OAuth App 生成的 Client Secret
 *    可选变量 ALLOWED_GITHUB_LOGIN 默认 zixiang-zhang，只有该账号能登录后台。
 * 文章双写：GitHub 仓库 js/posts-data.js（版本历史 + 大陆访客兜底）
 * 与 Cloudflare D1 数据库（刷新即时生效）。后台每次保存/删除先提交
 * GitHub，再把完整列表同步到 D1；页面打开时先渲染静态文件，再用
 * D1 的最新列表覆盖，D1 不可达时自动退回静态文件。
 * 7. 在 Cloudflare -> Storage & databases -> D1 创建数据库，并在本
 *    Worker 的 Settings -> Bindings 中添加 D1 绑定，变量名填 DB。
 */

const ALLOWED_ORIGINS = [
  "https://zixiang-zhang.github.io",
  "http://localhost",
  "http://127.0.0.1"
];

const ALLOWED_MODELS = new Set(["deepseek-chat", "deepseek-reasoner"]);

function corsHeaders(origin) {
  const allow = ALLOWED_ORIGINS.some((o) => origin && origin.startsWith(o))
    ? origin
    : "https://zixiang-zhang.github.io";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization"
  };
}

/* ---------------- GitHub OAuth (author login) ---------------- */

const BLOG_ORIGIN = "https://zixiang-zhang.github.io";
const OAUTH_STATE_COOKIE = "zblog_oauth_state";

function authPage(message, payload) {
  const safePayload = JSON.stringify(payload || {}).replace(/</g, "\\u003c");
  const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8">
<title>博客作者登录</title></head>
<body style="font-family:system-ui,sans-serif;background:#0b1626;color:#f1f5f9;display:grid;place-items:center;min-height:100vh;margin:0">
<p>${message}</p>
<script>
  var payload = ${safePayload};
  if (window.opener) {
    window.opener.postMessage(payload, ${JSON.stringify(BLOG_ORIGIN)});
    setTimeout(function () { window.close(); }, 350);
  }
</script></body></html>`;
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Set-Cookie": `${OAUTH_STATE_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/auth/github; Max-Age=0`
    }
  });
}

function readCookie(request, name) {
  const raw = request.headers.get("Cookie") || "";
  for (const part of raw.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return "";
}

async function handleGitHubAuth(request, env, url) {
  const configured = Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET);

  if (url.pathname === "/auth/github/health") {
    return new Response(JSON.stringify({ configured }), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": BLOG_ORIGIN
      }
    });
  }

  if (!configured) {
    return authPage("作者登录尚未完成配置：Worker 缺少 GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET。", {
      type: "zblog-github-auth",
      error: "oauth_not_configured"
    });
  }

  const redirectUri = `${url.origin}/auth/github/callback`;

  if (url.pathname === "/auth/github/start") {
    const state = crypto.randomUUID() + "." + crypto.randomUUID();
    const authorize = new URL("https://github.com/login/oauth/authorize");
    authorize.searchParams.set("client_id", env.GITHUB_CLIENT_ID);
    authorize.searchParams.set("redirect_uri", redirectUri);
    // public_repo is enough: the blog repo is public and this is the
    // narrowest classic OAuth scope that can write to it.
    authorize.searchParams.set("scope", "public_repo");
    authorize.searchParams.set("state", state);
    authorize.searchParams.set("allow_signup", "false");
    return new Response(null, {
      status: 302,
      headers: {
        Location: authorize.toString(),
        "Cache-Control": "no-store",
        "Set-Cookie": `${OAUTH_STATE_COOKIE}=${state}; HttpOnly; Secure; SameSite=Lax; Path=/auth/github; Max-Age=600`
      }
    });
  }

  if (url.pathname === "/auth/github/callback") {
    const code = url.searchParams.get("code") || "";
    const state = url.searchParams.get("state") || "";
    const expectedState = readCookie(request, OAUTH_STATE_COOKIE);
    if (!code || !state || !expectedState || state !== expectedState) {
      return authPage("登录校验失败，请回到博客重新点击作者登录。", {
        type: "zblog-github-auth",
        error: "invalid_state"
      });
    }

    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: redirectUri
      })
    });
    const tokenData = await tokenRes.json().catch(() => ({}));
    const accessToken = tokenData.access_token || "";
    if (!accessToken) {
      return authPage("GitHub 授权失败，请回到博客重试。", {
        type: "zblog-github-auth",
        error: "token_exchange_failed"
      });
    }

    const userRes = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "zixiang-blog-admin"
      }
    });
    const user = await userRes.json().catch(() => ({}));
    const allowedLogin = env.ALLOWED_GITHUB_LOGIN || "zixiang-zhang";
    if (!userRes.ok || user.login !== allowedLogin) {
      // Best effort: revoke the token we just minted for a non-author account.
      await fetch(`https://api.github.com/applications/${env.GITHUB_CLIENT_ID}/grant`, {
        method: "DELETE",
        headers: {
          Authorization: "Basic " + btoa(`${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`),
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json",
          "User-Agent": "zixiang-blog-admin"
        },
        body: JSON.stringify({ access_token: accessToken })
      }).catch(() => null);
      return authPage("这个 GitHub 账号不是博客作者，不能登录后台。", {
        type: "zblog-github-auth",
        error: "not_author"
      });
    }

    return authPage("登录成功，正在回到博客…", {
      type: "zblog-github-auth",
      token: accessToken,
      login: user.login
    });
  }

  return new Response("Not Found", { status: 404 });
}

/* ---------------- Posts API (Cloudflare D1) ----------------
   GET    /api/posts  public: full article list, newest truth for the page
   PUT    /api/posts  author only: replace the whole list (admin dual-write)
   The whole post object is stored as JSON in `data`; slug/sort are columns
   so ordering and identity stay queryable without a rigid schema. */

function apiJson(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: {
      ...corsHeaders(origin),
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    }
  });
}

async function ensurePostsTable(env) {
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS posts (" +
      "slug TEXT PRIMARY KEY, sort INTEGER NOT NULL, " +
      "data TEXT NOT NULL, updated_at TEXT NOT NULL)"
  ).run();
}

async function verifyAuthorToken(request, env) {
  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return false;
  const res = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "zixiang-blog-admin"
    }
  }).catch(() => null);
  if (!res || !res.ok) return false;
  const user = await res.json().catch(() => ({}));
  return user.login === (env.ALLOWED_GITHUB_LOGIN || "zixiang-zhang");
}

async function handlePostsApi(request, env, url) {
  const origin = request.headers.get("Origin") || "";
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (!env.DB) return apiJson({ error: "db_not_configured" }, 503, origin);

  try {
    await ensurePostsTable(env);

    if (request.method === "GET") {
      const { results } = await env.DB.prepare(
        "SELECT data FROM posts ORDER BY sort ASC"
      ).all();
      const posts = (results || []).map((row) => JSON.parse(row.data));
      return apiJson({ posts }, 200, origin);
    }

    if (request.method === "PUT") {
      if (!(await verifyAuthorToken(request, env))) {
        return apiJson({ error: "not_author" }, 403, origin);
      }
      const body = await request.json().catch(() => null);
      const posts = body && body.posts;
      if (!Array.isArray(posts) || posts.length > 200) {
        return apiJson({ error: "invalid_posts" }, 400, origin);
      }
      for (const post of posts) {
        if (!post || typeof post.slug !== "string" || !post.slug ||
            typeof post.title !== "string" || typeof post.content !== "string") {
          return apiJson({ error: "invalid_post" }, 400, origin);
        }
      }
      const now = new Date().toISOString();
      const statements = [env.DB.prepare("DELETE FROM posts")];
      posts.forEach((post, i) => {
        statements.push(
          env.DB.prepare(
            "INSERT INTO posts (slug, sort, data, updated_at) VALUES (?, ?, ?, ?)"
          ).bind(post.slug, i, JSON.stringify(post), now)
        );
      });
      await env.DB.batch(statements);
      return apiJson({ ok: true, count: posts.length }, 200, origin);
    }

    return apiJson({ error: "method_not_allowed" }, 405, origin);
  } catch (err) {
    return apiJson({ error: "db_error" }, 500, origin);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/auth/github/")) {
      return handleGitHubAuth(request, env, url);
    }
    if (url.pathname === "/api/posts") {
      return handlePostsApi(request, env, url);
    }

    const origin = request.headers.get("Origin") || "";
    const headers = corsHeaders(origin);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405, headers });
    }

    // 仅允许来自本人博客的请求，防止他人盗刷
    const isAllowed = !origin || ALLOWED_ORIGINS.some((o) => origin.startsWith(o));
    if (!isAllowed) {
      return new Response(JSON.stringify({ error: "Forbidden origin" }), {
        status: 403,
        headers: { ...headers, "Content-Type": "application/json" }
      });
    }

    if (!env.DEEPSEEK_API_KEY) {
      return new Response(JSON.stringify({ error: "Missing DEEPSEEK_API_KEY secret" }), {
        status: 500,
        headers: { ...headers, "Content-Type": "application/json" }
      });
    }

    try {
      const body = await request.json();
      const model = ALLOWED_MODELS.has(body.model) ? body.model : "deepseek-chat";
      const messages = Array.isArray(body.messages) ? body.messages.slice(-16) : [];
      const maxTokens = Math.min(Number(body.max_tokens) || 1200, 1800);

      const upstream = await fetch("https://api.deepseek.com/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.DEEPSEEK_API_KEY}`
        },
        body: JSON.stringify({
          model,
          messages,
          stream: body.stream !== false,
          temperature: typeof body.temperature === "number" ? body.temperature : 0.7,
          max_tokens: maxTokens
        })
      });

      const outHeaders = new Headers(headers);
      outHeaders.set("Content-Type", upstream.headers.get("Content-Type") || "text/event-stream; charset=utf-8");
      outHeaders.set("Cache-Control", "no-cache");

      return new Response(upstream.body, {
        status: upstream.status,
        headers: outHeaders
      });
    } catch (err) {
      return new Response(JSON.stringify({ error: "Upstream request failed" }), {
        status: 502,
        headers: { ...headers, "Content-Type": "application/json" }
      });
    }
  }
};
