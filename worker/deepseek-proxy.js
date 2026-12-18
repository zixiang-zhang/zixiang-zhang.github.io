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
 * 文章本身不存数据库：仍保存在 GitHub 仓库的 js/posts-data.js 中，
 * 后台每次保存/删除都通过 GitHub API 提交一次 commit，天然带版本历史。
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
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/auth/github/")) {
      return handleGitHubAuth(request, env, url);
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
