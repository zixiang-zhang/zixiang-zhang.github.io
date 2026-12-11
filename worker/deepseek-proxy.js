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

export default {
  async fetch(request, env) {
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
