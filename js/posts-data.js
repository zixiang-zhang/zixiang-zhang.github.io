/* ==========================================================================
   BLOG DATA & SITE CONFIGURATION
   想新增文章？只需在下面的 POSTS 数组最前面粘贴一个新对象并推送到 GitHub！
   也可以直接在网页上的「✍️ Markdown 写作工坊」里写完一键导出。
   ========================================================================== */

window.ZBlog = window.ZBlog || {};

window.ZBlog.SITE_CONFIG = {
  author: "Zixiang Zhang",
  handle: "zixiang-zhang",
  github: "https://github.com/zixiang-zhang",
  email: "zixiang.zhang2003@gmail.com",
  tagline: "记录学习、论文阅读与项目。把搞懂的东西写下来，把没搞懂的也写下来。",
  bio: "在读学生，正在学 AI Agent、图神经网络和各种把论文读懂的方法。"
};

// AI 网页助手公开配置（切勿在此处直接填写 sk- 开头的明文 API Key！）
// 部署 worker/deepseek-proxy.js 到 Cloudflare Workers 后，把 Worker URL 填到 proxyUrl 即可让全站访客安全使用 DeepSeek
window.ZBlog.AI_CONFIG = {
  proxyUrl: "https://zixiang-ai.zixiang-zhang2003.workers.dev",
  defaultModel: "deepseek-chat"
};

window.ZBlog.MOTTOS = [
  {
    text: "把搞懂的东西写下来，把没搞懂的也写下来。",
    tag: "CORE PRINCIPLE · 博客原点"
  },
  {
    text: "能用 20 行代码跑通的直觉，胜过背诵 20 页似懂非懂的公式。",
    tag: "LEARNING · BUILD TO UNDERSTAND"
  },
  {
    text: "图神经网络的本质不是堆叠层数，而是理解局部结构如何汇聚成全局语义。",
    tag: "GNN INSIGHT · MESSAGE PASSING"
  },
  {
    text: "读顶会论文时，先问作者『如果不加这个模块会怎样』，再看公式。",
    tag: "PAPER READING · FIRST PRINCIPLES"
  },
  {
    text: "好的 AI Agent 不在于提示词多华丽，而在于状态闭环、工具边界与纠错韧性。",
    tag: "AI AGENT · SYSTEMS THINKING"
  }
];

window.ZBlog.POSTS = [
  {
    id: "06",
    slug: "github-pages-cloudflare-worker-ai-proxy-guide",
    title: "保姆级图文教程：如何零成本给静态博客接入 DeepSeek AI 助手（全员可用且绝不泄露 API Key）",
    date: "2026-12-11",
    publishedAt: "2026-12-11T21:40:00+08:00",
    category: "建站部署",
    readTime: "9 分钟阅读",
    readMinutes: 9,
    tags: ["Cloudflare Workers", "DeepSeek", "GitHub Pages", "安全架构", "AI Agent"],
    coverGradient: "linear-gradient(135deg, #0ea5e9 0%, #6366f1 48%, #10b981 100%)",
    coverMotif: "network",
    initialClaps: 18,
    excerpt: "静态博客没有后端服务器，怎么做到「所有人打开就能直接和 AI 聊天，但按破 F12 也偷不到我的 API Key」？从餐厅前厅/后厨原理讲起，附 4 张高清架构图、完整中转代码与避坑清单。",
    content: `## 一、先想明白痛点：为什么不能把 API Key 直接写进静态网页？

当你用 GitHub Pages 搭好个人博客后，很自然会冒出一个超酷的想法：**能不能在网页角落放一个 AI 问答助手，让每个点进来的访客都能直接和 DeepSeek 聊天？**

但紧接着你就会撞上一堵经典的安全墙：
- GitHub Pages 是**纯静态托管**，你写的 \`index.html\`、\`style.css\` 和 \`main.js\` 都会原封不动地**下载到访客自己的浏览器里执行**，就像大街上派发的纸质传单。
- 如果你图省事，把 \`sk-xxxx\` 直接写死在前端 JS 里：
  1. 任何访客按一下键盘 **\`F12\` → Network（网络）**，1 秒就能把你的明文 Key 完整复制走；
  2. GitHub 公开仓库每天都有无数自动化爬虫扫描 \`sk-\` 字符串，几分钟内就能把你的账户余额刷得一干二净。

那有没有办法做到**「不用买服务器花冤枉钱、全世界访客点进来免配置就能聊、同时谁也看不到我的 API Key」**？

答案是：**完全可以！** 业界个人开发者最经典的解法，就是在「静态博客」和「DeepSeek 官方」中间，免费架一层 **Cloudflare Workers 无服务器中转代理（Serverless Proxy）**。

:::diagram key-isolation

---

## 二、小白也能秒懂的核心原理：为什么别人真的拿不到 Key？

刚开始接触这个方案时，最容易产生一个灵魂拷问：

> **「不对啊，Cloudflare 中转层从保险柜拿出 Key 去调 DeepSeek，再把结果传回网页——那传回的时候用户不也能拿到 Key 吗？是因为加了密吗？」**

**太好的问题！** 答案其实特别朴素：**不是因为把 Key 加密后传给了浏览器，而是「代码跑在不同的电脑上 + 两条物理隔离的网络连接」，Key 从头到尾压根没离开过云端机房！**

用**「餐厅前厅 vs 后厨」**打个比方，一秒彻底通透：

- **访客浏览器 = 坐在前厅点菜的顾客**
- **Cloudflare Worker = 餐厅后厨**（代码运行在 Cloudflare 全球机房服务器上，**绝不会被下载到顾客电脑里**）
- **你的 \`DEEPSEEK_API_KEY\` = 锁在后厨里的祖传秘方调料罐**

顾客把菜单（提问文字）递进后厨（**第 1 段连接**）；厨师在后厨里舀一勺秘方（带上 \`env.DEEPSEEK_API_KEY\`）把菜炒好（**第 2 段连接：Cloudflare 机房 ↔ DeepSeek 机房**）；最后端上餐桌给顾客的，**只有炒好的菜（AI 回复的纯文本）**——秘方罐子一直锁在后厨，根本没端上桌，顾客按破 \`F12\` 也只能看到第 1 段连接，绝对抓不到 Key！

至于 Cloudflare 后台里让我们把 Key 设成 **\`Secret（加密）\`**，那是用来防「后台存储泄露」的：一旦加密保存，连你自己以后登录 Cloudflare 控制台都再也看不到明文，也不会被误传到 GitHub。

:::diagram request-sequence

---

## 三、手把手 4 步实操：0 命令行，纯网页 3 分钟上线

整个过程不需要买 VPS、不需要配 Linux、也不需要装任何本地工具，跟着下面这张操作地图点 4 步就能直接跑通：

:::diagram cloudflare-steps

### 第 1 步：在 Cloudflare 创建一个免费 Worker

1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/)（免费注册即可，无需绑信用卡）。
2. 在左侧菜单栏找到 **\`Build\` → \`Compute\` → \`Workers & Pages\`**（新版 Cloudflare 后台把入口折叠在 Compute 下面了，如果没看到也可以直接按 \`Ctrl + K\` 搜 \`Workers\`）。
3. 点击 **\`Create\`** → 选择 **\`Start with Hello World!\`**（或 **\`Create Worker\`**）。
4. 给它起个好记的名字（例如 \`my-ai-proxy\`），系统会送你一个免费地址，形如 \`https://my-ai-proxy.你的子域.workers.dev\`，点右下角蓝色 **\`Deploy\`** 创建。

### 第 2 步：粘贴安全中转代码（支持流式打字机 + 来源校验）

创建完成后，点击 Worker 详情页右上角的 **\`</> Edit code\`**，把默认的 Hello World 代码全选清空，粘贴下面这份生产级精简代码，然后点击右上角 **\`Deploy\`** 保存：

\`\`\`javascript
// 允许访问的站点白名单（务必改成你自己的博客域名！）
const ALLOWED_ORIGINS = [
  "https://zixiang-zhang.github.io",
  "http://localhost",
  "http://127.0.0.1"
];

// 模型白名单：防止被滥用调用非预期的高价模型
const ALLOWED_MODELS = new Set(["deepseek-chat", "deepseek-reasoner"]);

function corsHeaders(origin) {
  const allow = ALLOWED_ORIGINS.some((o) => origin && origin.startsWith(o))
    ? origin
    : ALLOWED_ORIGINS[0];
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

    // 1. 放行浏览器跨域预检请求 (CORS Preflight)
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405, headers });
    }

    // 2. 拒绝来自其他第三方网站的盗链请求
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
      // 3. 强约束请求载荷：限制模型、历史轮数和最大输出 Token
      const model = ALLOWED_MODELS.has(body.model) ? body.model : "deepseek-chat";
      const messages = Array.isArray(body.messages) ? body.messages.slice(-16) : [];
      const maxTokens = Math.min(Number(body.max_tokens) || 1200, 1800);

      // 4. 在云端机房悄悄注入加密 Secret，转发给写死的 DeepSeek 官方地址
      const upstream = await fetch("https://api.deepseek.com/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: \`Bearer \${env.DEEPSEEK_API_KEY}\`
        },
        body: JSON.stringify({
          model,
          messages,
          stream: body.stream !== false,
          temperature: typeof body.temperature === "number" ? body.temperature : 0.7,
          max_tokens: maxTokens
        })
      });

      // 5. 零缓冲管道透传 SSE 流：边生成边打字，不占 Worker 内存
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
\`\`\`

> [!TIP]
> 注意第 5 步的 \`return new Response(upstream.body, ...)\`：我们直接把上游的 \`ReadableStream\` 管道透传给浏览器，而不是先 \`await upstream.text()\` 等全部生成完再返回——这既避免了大段回答导致超时，也能让前端实现丝滑的打字机流式输出（同时兼容 DeepSeek-R1 的 \`reasoning_content\` 深度思考流）。

### 第 3 步：把 DeepSeek API Key 锁进加密 Secret

> [!WARNING]
> **新手最高频踩坑点**：别点到右上角头像里的「账号全局设置（Account settings）」！一定要进**当前这个 Worker 自己的详情页**里的 **\`Settings\`** 标签页！

1. 点编辑器左上角返回到你的 Worker 详情页；
2. 点击顶部标签栏里的 **\`Settings\`**（如果屏幕窄被折叠了，点最右边的 **\`>\`** 箭头展开）；
3. 往下找到 **\`Variables and Secrets\`** → 点 **\`+ Add\`**：
   - **Type（类型）**：务必选择 **\`Secret\`**（千万别选 Plaintext 明文！）
   - **Variable name（变量名）**：严格填写 \`DEEPSEEK_API_KEY\`
   - **Value（值）**：粘贴你从 DeepSeek 开放平台申请的 \`sk-...\` 密钥
4. 点击 **\`Deploy\`** 保存生效。

### 第 4 步：博客前端零密钥调用（完整流式解析示例）

现在，你的 GitHub Pages 前端代码里**彻底不需要出现任何 Key**，直接请求刚才的 Worker 地址即可：

\`\`\`javascript
async function askDeepSeek(userQuestion, onDelta) {
  const resp = await fetch("https://my-ai-proxy.你的子域.workers.dev", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // 注意：这里不传任何 Authorization 头！Key 在 Cloudflare 后厨自动注入
    body: JSON.stringify({
      model: "deepseek-chat", // 换成 deepseek-reasoner 即开启 R1 推理
      stream: true,
      messages: [{ role: "user", content: userQuestion }]
    })
  });

  const reader = resp.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      const chunk = JSON.parse(payload);
      const text = chunk.choices?.[0]?.delta?.content;
      if (text) onDelta(text); // 逐字追加到界面上
    }
  }
}
\`\`\`

### 如何亲眼验证 Key 真的没泄露？
上线后打开你的博客，按 **\`F12\` → Network（网络）**，和网页助手聊一句，点开那条发往 \`workers.dev\` 的请求：
- 看 **Request Headers / Payload**：只有你的提问内容，找不到任何 \`sk-\`；
- 看 **Response**：只有 DeepSeek 返回的对话文字；
- 如果你用其他网站的域名去请求同一个 Worker 地址，它会直接甩回 \`403 Forbidden\`！

---

## 四、大家最关心的问题：这套方案到底要不要花钱？

把三个环节的账单摊开来看，其实透明得不能再透明：

:::diagram cost-and-defense

| 环节 | 负责的工作 | 费用 | 关键细节 |
| --- | --- | --- | --- |
| **GitHub Pages** | 托管博客 HTML / CSS / JS | **¥0（永久免费）** | 公开仓库免费提供全球 CDN 与 HTTPS 证书 |
| **Cloudflare Workers** | 跑 70 行中转代码 + 存 1 条加密 Key | **¥0（永久免费）** | 官方 Free Plan 每天赠送 **100,000（十万）次请求**（每日 UTC 零点重置），不存数据库、不收存储费，超额仅暂缓服务**绝不自动扣费** |
| **DeepSeek API** | 大模型实际推理消耗的 Token | **按量扣预充余额** | **唯一花钱的地方**。几元人民币就足够普通个人博客访客聊几千上万轮；预充值余额耗尽即自动停止，**没有欠费账单风险** |

---

## 五、进阶避坑清单（参考社区各路大神踩过的真坑）

如果你希望这套小助手在流量变大后依然稳如磐石，这 4 条社区总结的实战经验非常值得收藏：

1. **不要写成「开放代理（Open Proxy）」**  
   千万别在 Worker 里让前端通过参数动态指定上游 URL（例如 \`?target=https://...\`），否则黑客会把你的 Worker 当成免费跳板去攻击别人，导致 Cloudflare 账号被封。**上游目标地址必须写死为 \`https://api.deepseek.com/chat/completions\`**。
2. **认清 \`Origin\` 校验的边界（防君子，不防脚本）**  
   校验 \`Origin\` 能 100% 拦住其他第三方网页在浏览器里跨域盗用你的接口，但如果有恶意攻击者用 Python / \`curl\` 直接手动伪造 \`Origin\` 请求头，单靠这一条是防不住的。
   - **个人小博客最省心的兜底**：DeepSeek 账户只充小额（例如 5～10 元），配合代码里的 \`max_tokens\` 与历史轮数截断，损失天然封顶；
   - **高流量站点进阶加固**：在前端接入免费的 **Cloudflare Turnstile**（无感人机验证），或在 Cloudflare 后台开启原生 **Workers Rate Limiting（按 IP 限流）** 与 **Cloudflare AI Gateway**（自带用量监控、缓存与成本控制）。
3. **国内访问 \`*.workers.dev\` 不稳定怎么办？**  
   Cloudflare 默认赠送的 \`*.workers.dev\` 子域名在大陆部分运营商网络下可能较慢甚至被阻断。如果你有自己的域名并托管在 Cloudflare DNS 下，在 Worker 的 **Settings → Domains & Routes** 中绑定一个自定义子域名（如 \`ai.你的域名.com\`），就能绕开 \`workers.dev\` 阻断、显著改善国内直连体验。
4. **切勿把密钥提交到 Git 历史里**  
   哪怕不小心提交了一次再删掉，旧的 Git Commit 历史里依然查得到！一旦密钥曾在代码或公开聊天中明文暴露，最稳妥的做法是立刻去 DeepSeek 控制台**撤销旧 Key 并重新生成一把**，然后更新进 Cloudflare 的 \`Secret\`。

---

> [!NOTE]
> **你现在就可以现场体验这篇教程的成果！** 点击本页面左下角带 \`AI\` 徽章的小图机器人（GraphBot），它背后跑的就是刚刚这套完整的 **GitHub Pages + Cloudflare Workers + DeepSeek-V3 / R1** 零密钥暴露架构——试着问它问题，或者直接让它帮你切换白天模式吧！`
  },
  {
    id: "01",
    slug: "how-this-site-is-deployed",
    title: "第一篇文章：这个网站是怎么部署的",
    date: "2026-12-11",
    publishedAt: "2026-12-11T17:20:00+08:00",
    category: "建站部署",
    readTime: "4 分钟阅读",
    readMinutes: 4,
    tags: ["GitHub Pages", "DNS", "静态网站", "工程入门"],
    coverGradient: "linear-gradient(135deg, #0ea5e9 0%, #3730a3 55%, #0f172a 100%)",
    coverMotif: "waves",
    initialClaps: 24,
    excerpt: "这个页面只是一个 index.html 起步的静态网站。部署的本质，就是把文件放到一台任何人都能访问的服务器上，再给它一个好记的域名。",
    content: `## 部署的本质，其实比想象中简单

这个页面最开始只是一个 \`index.html\` 文件。部署的本质，就是把这个文件放到一台任何人都能访问的服务器上，再给它一个好记的域名。静态网站不需要 VPS：GitHub Pages、Cloudflare Pages、Vercel 都能免费托管，域名再通过 DNS 的 \`CNAME\` 记录指向托管服务给的地址即可。

> [!TIP]
> 刚开始搭建个人博客时，最大的坑不是写不出炫酷页面，而是陷入过度配置构建工具。先把纯静态文件推上 GitHub Pages 跑通闭环，然后再像搭积木一样持续进化！

## 一条请求如何找到你的博客？

当你在浏览器里输入 \`https://zixiang-zhang.github.io\` 并按下回车时，背后只需要经过四步清晰的链路：

1. **DNS 解析**：本地 DNS 递归查询 \`github.io\` 对应的边缘 CDN 节点 IP。
2. **TLS 握手**：GitHub Pages 自动签发并维护 Let's Encrypt HTTPS 证书，确保传输加密。
3. **静态文件路由**：边缘服务器读取仓库 \`main\` 分支根目录下的 \`index.html\` 以及 \`css/\`、\`js/\` 资源。
4. **浏览器渲染与交互激活**：客户端直接执行 HTML5 Canvas、Web Audio 合成器与本地 Markdown 渲染器——**全程零后端服务器成本，毫秒级响应**。

## 主流免费静态托管平台对比

| 托管平台 | 免费额度 | 国内访问速度 | 自定义域名 + HTTPS | 最适合场景 |
| --- | --- | --- | --- | --- |
| **GitHub Pages** | 公开仓库免费 | 良好（稳定） | 支持 CNAME + 自动 SSL | 个人主页、开源文档 |
| **Cloudflare Pages** | 无限流量免费 | 较快（全球边缘节点） | 原生 DNS 托管无缝衔接 | 博客镜像、边缘函数 |
| **Vercel** | 个人 Hobby 免费 | 良好 | 一键配置与 Preview 分支 | Next.js / 前端全栈实验 |

## 以后如何 30 秒发布一篇新文章？

我把这个博客设计成了**零编译步骤（Zero-Build）**的纯原生架构：不需要安装沉重的 Node 依赖，也不用担心 GitHub Actions 报错。每次写完新笔记，只需要三步：

\`\`\`bash
# 1. 打开 js/posts-data.js，在 POSTS 数组顶部粘贴新文章（或直接用本页的 Markdown 工坊生成）
# 2. 本地双击 index.html 即可预览全部效果
# 3. 推送到 GitHub，30 秒内全球同步上线
git add .
git commit -m "post: add new research note"
git push origin main
\`\`\`

> [!NOTE]
> 仓库根目录下我还放了一个空的 \`.nojekyll\` 文件，用来告诉 GitHub Pages 直接跳过 Jekyll 编译，按原样极速发布所有静态资源。`
  },
  {
    id: "02",
    slug: "gnn-message-passing-and-graph-prompt",
    title: "图神经网络直觉指南：从消息传递到 Graph Prompting",
    date: "2026-12-11",
    publishedAt: "2026-12-11T17:35:00+08:00",
    category: "图神经网络",
    readTime: "7 分钟阅读",
    readMinutes: 7,
    tags: ["GNN", "Message Passing", "GraphPrompt", "PyTorch"],
    coverGradient: "linear-gradient(135deg, #6366f1 0%, #0284c7 55%, #064e3b 100%)",
    coverMotif: "network",
    initialClaps: 42,
    excerpt: "为什么 CNN 和 Transformer 无法直接优雅地处理不规则图结构？从一阶邻居聚合讲起，直觉拆解消息传递、过平滑陷阱与 Graph Prompting 的统一范式。",
    content: `## 为什么我们需要「图」的思维方式？

图像是规则的二维网格，文本是一维有序序列，但真实世界里大量结构既不是网格也不是序列：社交网络、分子化学键、论文引用关系、知识图谱，甚至是 AI Agent 的任务依赖图。

在这些非欧氏结构上，每个节点的「邻居数量」不同，且邻居之间没有绝对的「上下左右」顺序。因此，GNN 的核心约束只有一条：**排列不变性（Permutation Invariance）**——无论邻居按什么顺序排列，聚合结果必须一致。

## 一句话看懂消息传递（Message Passing）

绝大多数主流 GNN（GCN、GraphSAGE、GAT）都可以统一进同一个两步范式：

1. **Aggregate（聚合）**：收集每个节点一跳邻居的特征向量，做均值、求和或注意力加权。
2. **Update（更新）**：把聚合来的「邻域上下文」与节点自身上一层的表征融合，经过线性变换与非线性激活。

\`\`\`python
import torch
import torch.nn as nn

class SimpleMessagePassingLayer(nn.Module):
    def __init__(self, in_dim: int, out_dim: int):
        super().__init__()
        self.linear = nn.Linear(in_dim, out_dim)

    def forward(self, x: torch.Tensor, norm_adj: torch.Tensor) -> torch.Tensor:
        # 1. 沿着归一化邻接矩阵传播并聚合邻居特征
        neighbor_msg = norm_adj @ x
        # 2. 线性映射 + 非线性激活，得到下一层节点表示
        return torch.relu(self.linear(neighbor_msg))
\`\`\`

> [!TIP]
> 往下滑到本博客的 **「03 // GNN 消息传递实时沙盒」**，你可以亲手点击「执行 1 层消息传递」，用肉眼直接观察节点特征颜色如何沿着边扩散——连续点击 6~8 次后，你甚至能亲眼看到著名的 **Over-smoothing（过平滑）** 现象！

## 过平滑（Over-smoothing）到底发生了什么？

当消息传递层数 k 越来越深，每个节点的感受野会呈指数级覆盖整张连通图。反复求邻域平均相当于对图信号做低通滤波，最终所有节点的表征趋向一致，分类边界彻底坍塌。

这也是为什么实际工程中：
- 普通 GNN 往往只有 **2 ~ 4 层**；
- 必须配合 **残差连接（Residual / JK-Net）** 保留低阶局部特征；
- 或者通过 **图注意力（GAT）** 动态抑制噪声边的权重。

## 从「预训练 + 微调」到 Graph Prompting

受 NLP 中 Prompt Learning 的启发，**Graph Prompting** 试图解决图领域的「任务鸿沟（Task Gap）」问题：

- 预训练阶段通常做的是 **链接预测（Link Prediction）** 或对比学习；
- 下游任务可能是 **节点分类** 或 **整图分类**，而且标注样本往往极少（Few-shot）。

Graph Prompting 的巧妙之处在于：**把节点分类、图分类统一改写为子图相似度匹配问题**，并引入轻量的可学习 Prompt 向量去调制冻结的预训练 GNN 表征。这样无需微调庞大的主干参数，就能在少样本场景下快速迁移。

> [!WARNING]
> **我目前还在继续深挖的疑问**：在异配图（Heterophilic Graphs，即相连节点往往属于不同类别）上，传统基于同质假设的 Prompt 模板为什么容易失效？下一步准备通过消融实验把这个问题彻底写清楚。`
  },
  {
    id: "03",
    slug: "ai-agent-architecture-notes",
    title: "AI Agent 架构拆解：ReAct、记忆系统与工具调用的工程本质",
    date: "2026-12-10",
    publishedAt: "2026-12-10T20:00:00+08:00",
    category: "AI Agent",
    readTime: "6 分钟阅读",
    readMinutes: 6,
    tags: ["AI Agent", "ReAct", "Tool Calling", "Memory"],
    coverGradient: "linear-gradient(135deg, #06b6d4 0%, #6366f1 55%, #1e1b4b 100%)",
    coverMotif: "orbit",
    initialClaps: 37,
    excerpt: "剥开各种炫酷框架的外壳，一个真正能干活的 AI Agent 核心循环往往不到 50 行代码。拆解感知-思考-行动闭环、分层记忆与工具设计的避坑清单。",
    content: `## Agent 不是「更长的 Prompt」，而是一个反馈控制回路

如果只把大语言模型当成一次性问答机（Input → Output），它缺少与真实环境交互的纠错能力。而 **AI Agent** 的本质，是把 LLM 放进一个带状态观测的 \`while\` 循环里：

- **Observe（观测）**：读取用户输入、工具返回结果、环境错误日志。
- **Reason（推理）**：基于当前上下文，决定下一步该查资料、写代码、验证，还是结束任务。
- **Act（行动）**：输出结构化的 Tool Call 参数，交给外部执行器真实运行。

\`\`\`python
def run_agent_loop(goal: str, tools: dict, max_steps: int = 12):
    memory = [{"role": "user", "content": goal}]

    for step in range(max_steps):
        response = llm.chat(messages=memory, tool_schemas=tools.keys())

        if response.is_final_answer:
            return response.text

        # 执行工具并把真实环境反馈写回上下文，形成自纠错闭环
        tool_result = tools[response.tool_name](**response.tool_args)
        memory.append({"role": "tool", "content": str(tool_result)})

    raise RuntimeError("Exceeded max reasoning steps without convergence")
\`\`\`

## 决定 Agent 上限的三块基石

### 1. 工具接口设计（Tool Ergonomics）
很多时候 Agent 犯蠢并不是模型笨，而是工具设计反人类：参数名含糊、错误信息只有 \`Error 500\`、返回值动辄塞进 5 万字噪音。好的工具应该像给人类工程师写 CLI：**参数少而清晰、报错自带修复建议、输出可裁剪**。

### 2. 分层记忆系统（Working / Episodic / Semantic）
- **工作记忆（Working Memory）**：当前对话窗口与最新工具观测，需要主动压缩历史冗余。
- **情景记忆（Episodic Memory）**：过往任务成功或踩坑的轨迹，用于经验复用。
- **语义记忆（Semantic Memory）**：结构化知识库或知识图谱（这里刚好可以和 GNN / GraphRAG 结合！）。

### 3. 可验证的停止条件（Verification）
没有外部验证器的 Agent 很容易「自信地胡说八道」。凡是能用编译器、单元测试、浏览器截图或断言检查的任务，都应该把验证器变成闭环里的硬性一环。

> [!TIP]
> 架构越简洁，调试越透明。先亲手用原生 API 写一个 100 行的极简 Agent，看清每一次 token 消耗与失败原因，再去评估是否需要重型编排框架。`
  },
  {
    id: "04",
    slug: "how-to-read-papers-deeply",
    title: "把论文真正读懂的方法：三遍阅读法与「问题图谱」笔记术",
    date: "2026-12-09",
    publishedAt: "2026-12-09T21:00:00+08:00",
    category: "论文笔记",
    readTime: "5 分钟阅读",
    readMinutes: 5,
    tags: ["论文阅读", "科研方法", "知识管理"],
    coverGradient: "linear-gradient(135deg, #10b981 0%, #0ea5e9 55%, #1e293b 100%)",
    coverMotif: "prism",
    initialClaps: 31,
    excerpt: "为什么很多论文从头逐字啃到尾，合上 PDF 却什么也记不住？分享我的三遍筛选法、四问笔记模板，以及如何用「图结构」串联零散论文。",
    content: `## 别从第一页逐字翻译到最后一页

初学读论文最容易犯的错，就是像读小说一样从 Abstract 一字不漏读到 References，结果在第二页的符号定义里耗尽耐心，最后既没记住核心贡献，也没弄懂它在领域里的坐标。

我现在的做法是把经典的 **Three-Pass（三遍法）** 和 **图谱化笔记** 结合起来：

### 第一遍：10 分钟鸟瞰（决定值不值得深读）
只读 **标题、摘要、引言最后两段、所有图表标题、结论**。读完后合上 PDF，强制自己回答三个问题：
1. 这篇论文解决了一个什么具体痛点？
2. 过去的方法卡在哪里？
3. 作者提出的「一句话核心灵感」是什么？

### 第二遍：45 分钟抓主干（跳过繁琐证明）
重点看 **Method 架构图** 和 **关键实验表格**。特别关注 **消融实验（Ablation Study）**——它往往比 Introduction 诚实得多，能一眼看出到底哪个模块贡献了 80% 的涨点，哪些只是锦上添花。

### 第三遍：复现与反问（只留给真正重要的 10% 论文）
试着遮住公式自己推导一遍，或者拉取官方 GitHub 仓库跑通最小 Demo。记录那些「作者没明说但实验依赖的隐含假设」。

## 我的「四栏问题图谱」笔记模板

| 维度 | 要写下来的内容 |
| --- | --- |
| **Motivation** | 为什么现有方法在什么具体场景下会失效？ |
| **Core Insight** | 剥掉数学包装后，最朴素的物理/直觉画面是什么？ |
| **Evidence & Limits** | 最硬核的实验证据是什么？它在哪些边界条件下会翻车？ |
| **Graph Links** | 它继承了哪篇前作？和我看过的哪篇论文形成了对照？ |

> [!NOTE]
> 当你把单篇笔记变成节点、把「继承 / 对比 / 启发」变成边，你脑子里的知识就不再是一堆孤立的 PDF 文件夹，而是一张会不断生长的**研究星图**。`
  },
  {
    id: "05",
    slug: "about-zixiang",
    title: "关于我与这座数字花园：把没搞懂的也写下来",
    date: "持续更新",
    publishedAt: "2026-12-08T12:00:00+08:00",
    category: "关于与随笔",
    readTime: "3 分钟阅读",
    readMinutes: 3,
    tags: ["About", "Digital Garden", "学习路线"],
    coverGradient: "linear-gradient(135deg, #f59e0b 0%, #ec4899 52%, #312e81 100%)",
    coverMotif: "constellation",
    initialClaps: 53,
    excerpt: "在读学生，正在学 AI Agent、图神经网络和各种把论文读懂的方法。这里记录学习、论文阅读、项目实验，以及所有尚未被彻底解开的好奇心。",
    content: `## 你好，我是 Zixiang

在读学生，正在学 **AI Agent**、**图神经网络（GNN）** 和各种把论文读懂的方法。

我的 GitHub 主页在 [github.com/zixiang-zhang](https://github.com/zixiang-zhang)，如果你对某个项目、笔记或网页交互设计感兴趣，非常欢迎通过 GitHub 或邮件联系我交流！

## 为什么要做这样一个「不像传统博客」的博客？

传统的静态博客往往像一份冷冰冰的档案柜。但我一直觉得，**个人主页应该是主人思维方式的具象延伸**——既然我在研究图结构、智能体和系统构建，那这座数字花园就应该：

- **有一张能亲手旋转的 3D 思维星图**，把不同主题串联起来；
- **有一个可触摸的 GNN 沙盒**，让抽象的消息传递公式变成肉眼可见的光流；
- **藏着让人会心一笑的交互玩具**——比如顶部可以慢慢拖动的卡通昼夜天空滑块、落下唱针的黑胶氛围音景、跟着鼠标转眼珠的小图 AI 助手，以及能直接敲命令的极客终端；
- **同时在点开任何一篇文章时回归绝对纯净的阅读体验**，让文字和代码成为真正的主角。

## 2026 学习清单（Public Roadmap）

- [x] 搭建并上线自己的个人域名/博客系统（GitHub Pages）
- [x] 完成零框架交互式数字花园 v2.0 升级
- [ ] 系统梳理 Graph Prompting 与 Graph Foundation Model 脉络笔记
- [ ] 动手实现一个带图谱记忆（Graph Memory）的轻量级论文阅读 AI Agent
- [ ] 持续保持每周至少一篇深度拆解或「踩坑复盘」

> [!TIP]
> **欢迎常来玩！** 按 \`Ctrl+K\`（或 \`⌘K\`）可以随时唤出全局命令面板，或者直接滑到终端输入 \`neofetch\` 与 \`overdrive\` 解锁更多彩蛋。`
  }
];
