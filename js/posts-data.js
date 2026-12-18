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
    "id": "08",
    "slug": "db-test-delete-me",
    "title": "数据库测试（可删除）",
    "date": "2026-12-18",
    "publishedAt": "2026-12-18T09:46:42.556Z",
    "category": "论文笔记",
    "readTime": "1 分钟阅读",
    "readMinutes": 1,
    "tags": [],
    "coverGradient": "linear-gradient(135deg, #38bdf8 0%, #6366f1 55%, #0f172a 100%)",
    "coverMotif": "network",
    "initialClaps": 0,
    "excerpt": "测试数据库双写，刷新即时生效。",
    "content": "测试数据库双写，刷新即时生效。"
  },
  {
    "id": "07",
    "slug": "graphprompt-paper-reading-and-reproduction",
    "title": "GraphPrompt 论文精读与代码复现汇报笔记",
    "date": "2026-12-12",
    "publishedAt": "2026-12-12T20:45:00+08:00",
    "category": "论文笔记",
    "readTime": "14 分钟阅读",
    "readMinutes": 14,
    "tags": [
      "GraphPrompt",
      "GNN",
      "图提示学习",
      "Few-shot",
      "WWW 2023",
      "论文复现",
      "SAMGPT"
    ],
    "coverGradient": "linear-gradient(135deg, #10b981 0%, #0ea5e9 52%, #6366f1 100%)",
    "coverMotif": "nodes",
    "initialClaps": 12,
    "excerpt": "回溯精读 WWW 2023 图提示学习奠基工作 GraphPrompt：从三代范式演进、子图相似度统一模板与 96 维 ReadOut 提示机制讲起，附 ENZYMES 本地纯 PyTorch 复现实测图表及与 SAMGPT (WWW 2025) 的脉络串联。",
    "content": "> **论文标题**：GraphPrompt: Unifying Pre-Training and Downstream Tasks for Graph Neural Networks\n> **发表会议**：Proceedings of the ACM Web Conference 2023 (**WWW 2023**, CCF-A)\n> **作者**：Zemin Liu, Xingtong Yu, Yuan Fang, Xinming Zhang\n> **论文链接**：https://arxiv.org/abs/2302.08043\n> **官方代码**：https://github.com/Starlien95/GraphPrompt\n> **个人说明**：前期已阅读同团队在 WWW 2025 发表的多域无文本图基础模型 **SAMGPT**，本周回溯精读其核心前置奠基工作 **GraphPrompt**，梳理从单域图提示到多域图基础模型的技术脉络，并在本地完成 ENZYMES 数据集的核心代码复现。\n\n---\n\n## 一、研究背景（大背景与小背景）\n\n### 1.1 大背景\n\n图（Graph）能够自然建模实体之间的复杂关联关系，广泛应用于社交网络、论文引用网络、蛋白质与分子结构分析等领域。目前处理图数据最主流的方法是**图神经网络（Graph Neural Networks, GNNs）**，其核心思想是**消息传递机制（Message Passing）**：每个节点通过递归聚合邻居节点的特征来更新自身的向量表示。\n\n然而，传统的端到端有监督 GNN 高度依赖大量任务相关的标注数据。在真实场景中（例如生物分子性质判定、蛋白质功能分类），获取高质量标注数据的成本非常高；一旦标注数量极少（**Few-shot 少样本场景**），传统有监督模型极易发生过拟合，且每次切换任务都需要从头重新训练。\n\n### 1.2 小背景与现有三代方法的演进\n\n为缓解图数据标签稀缺的问题，图表示学习领域围绕“预训练与迁移”经历了三代典型方法：\n\n#### 第一代：端到端有监督 GNN（End-to-end Supervised GNNs）\n* **代表模型**：GCN、GraphSAGE、GAT、GIN。\n* **做法**：不做预训练，针对每个新任务随机初始化模型权重，在 GNN 末端接分类头，直接依靠任务标注数据从头训练。\n* **主要局限**：\n  1. 严重依赖大规模标注数据，在 $1\\text{-shot}$ / $5\\text{-shot}$ 少样本场景下容易过拟合；\n  2. 模型权重无法跨任务复用，即使在同一张图上切换任务也必须重新训练。\n\n#### 第二代：“预训练-微调”范式（Pre-train, Fine-tune）\n* **代表模型**：DGI、InfoGraph、GraphCL、GRACE。\n* **做法**：先在大量**无标签图（label-free graphs）**上通过自监督学习（如节点对比、局部-全局互信息最大化、链接预测等）训练出一个通用的 GNN 初始权重 $\\Theta_0$；面对具体下游任务时，接入新的任务分类头，**解冻并更新整个 GNN 和分类头的参数**以拟合下游标签。\n* **主要局限**：\n  1. **目标鸿沟（Objective Gap）**：预训练关注的是图的固有属性（例如两个节点之间是否存在连边、增强视图间的一致性），而下游微调关注的是单个节点或整张图的类别标签，两阶段的任务形式和目标函数存在较大差异；\n  2. **少样本微调易过拟合与负迁移**：下游每个类别只有 1～5 个标注样本，却需要调整整个 GNN 数千至数万个参数，容易破坏预训练阶段学到的通用表征（在论文表 2 中，DGI 和 GraphCL 在 PROTEINS / ENZYMES 的 $1\\text{-shot}$ 节点分类上甚至低于未预训练的端到端 GIN）。\n\n#### 第三代：早期图提示学习（Pre-train, Prompt）\n* **代表模型**：GPPT（WWW 2022）。\n* **做法**：受自然语言处理中 Prompt 思想的启发，GPPT 采用链接预测进行预训练，在下游阶段为每个类别构造可学习的“类别 Token（虚拟节点）”以及结构注意力模块，将**节点分类**转化为“预测待测节点与哪个类别 Token 之间更可能存在连边”，从而拉近与预训练目标的距离。\n* **主要局限**：\n  1. **任务不通用**：将分类转化为“节点与类别 Token 连边”的模板**只能处理节点分类**，无法直接推广到**图分类**等图级任务；\n  2. **提示参数量仍然偏大**：GPPT 需要为每个类别维护高维可学习 Token 及注意力权重，下游仍需更新 $1{,}536 \\sim 4{,}096$ 个参数，在 $1\\text{-shot}$ 极端少样本场景下难以充分训练（例如在 ENZYMES $1\\text{-shot}$ 节点分类上准确率降至 53.79%）。\n\n#### 现有方法与 GraphPrompt 横向对比\n\n| 模型类别 | 代表模型 | 预训练是否需要标签 | 上下游目标一致性 | 是否同时支持节点与图分类 | 下游可训练参数量（ENZYMES） | 少样本抗过拟合能力 |\n| :--- | :--- | :---: | :---: | :---: | :---: | :---: |\n| **端到端有监督 GNN** | GCN / GraphSAGE / GAT / GIN | 无预训练 | 不适用 | 需各自从头训练 | 约 6,000+ | 较弱 |\n| **预训练-微调** | DGI / InfoGraph / GraphCL / GRACE | 否 | 较差（目标割裂） | 需分别全量微调 | 约 6,000+ | 一般（易负迁移） |\n| **早期图提示** | GPPT | 否 | 仅节点级一致 | 否（仅节点分类） | 1,536 ～ 4,096 | 1-shot 下偏弱 |\n| **本文方法** | **GraphPrompt** | **否** | **高（统一为子图相似度）** | **是（一次预训练复用）** | **仅 96** | **强** |\n\n---\n\n## 二、研究动机（Motivation）\n\n综合上述分析，本文聚焦于解决图预训练走向通用下游适配时的**两个核心问题**：\n\n1. **如何统一预训练与不同粒度的下游任务？**\n   既要消除预训练任务与下游任务之间的目标鸿沟，又要设计一种通用模板，使**单次预训练得到的模型**能够同时服务于**节点级任务（节点分类）**与**图级任务（图分类）**。\n2. **如何在统一框架下区分不同下游任务，并保持极低的参数开销？**\n   图结构抽象，难以像 NLP 那样手工编写文本提示；同时不同下游任务对图特征的关注重点并不相同。需要设计一种**与图拓扑相契合、可自动学习且参数极少**的图提示机制，在不破坏预训练权重的前提下实现任务专属适配，并避免少样本过拟合。\n\n![图 1：GraphPrompt 研究动机示意图](assets/GraphPrompt/intro.png)\n\n---\n\n## 三、核心概念与问题设定（前置基础梳理）\n\n为了便于理解后续方法与实验设定，先明确几个基础概念：\n\n1. **图与节点特征表示**：一张图记为 $G=(V, E)$，其中每个节点 $v \\in V$ 对应一个特征向量 $\\mathbf{x}_v \\in \\mathbb{R}^d$。经由 GNN 编码器后，节点 $v$ 得到隐层嵌入向量 $\\mathbf{h}_v$。本文默认采用 **3 层 GIN** 作为编码器，每层隐藏维度为 32，将三层节点表示拼接后输出 **96 维**节点向量（$3 \\times 32 = 96$）。\n2. **$N$-way $K$-shot 少样本设定**：指下游分类任务共有 $N$ 个类别，**每个类别仅提供 $K$ 个带标签样本**用于训练（例如 ENZYMES 图分类采用 `6-way 5-shot`，即 6 个类别、每类仅给 5 张训练图，共 30 张训练图；节点分类采用 `1-shot`，即每类仅给 1 个标注节点）。\n3. **三阶段标签可见性（避免与传统半监督/元学习混淆）**：\n   * **预训练阶段**：完全不使用任何节点或图的类别标签（仅利用无标签图的拓扑与原始特征）；\n   * **提示微调阶段**：仅向模型开放每类 $K$ 个带标签样本（支持集）与验证集；\n   * **测试阶段**：在其余所有未见标签的节点或图上预测类别并计算准确率。\n   * *与图元学习（如 Meta-GNN、RALE）的区别*：元学习虽然在测试时也是少样本，但在元训练阶段仍需大量带标签的“基类”数据；而 GraphPrompt 的预训练完全无监督，不依赖基类标注。\n\n---\n\n## 四、方法详解（由浅入深：直觉示例 → 正式架构与公式）\n\nGraphPrompt 的核心设计可以概括为三部分：**统一任务模板（子图相似度）**、**无监督链接预测预训练**、**基于 ReadOut 的轻量提示微调**。\n\n![图 2：GraphPrompt 整体框架图](assets/GraphPrompt/framework.png)\n\n### 4.1 统一任务模板：将节点、整图与三大任务统一到“子图相似度”\n\n#### （1）直观理解与数值示例\n\n节点分类的操作对象是单个节点，图分类的操作对象是包含几十个节点的整张图，二者规模不同，难以直接放入同一模板处理。GraphPrompt 抓住图数据的共同结构单元——**子图（Subgraph）**：\n\n* **节点表示为上下文子图**：对于图 $G$ 中的节点 $v$，提取其 $\\delta$ 跳以内的邻居及诱导边构成上下文子图 $S_v$（论文默认 $\\delta=1$，即节点自身及其一跳直接邻居）：\n  $$V(S_v) = \\{u \\in V \\mid d(u, v) \\le \\delta\\}, \\quad E(S_v) = \\{(u, u') \\in E \\mid u, u' \\in V(S_v)\\}$$\n* **整图表示为最大子图**：整张图 $G$ 本身即为自身的最大子图，即 $S_G = G$。\n* **通过 `ReadOut` 汇总为定长向量**：无论子图包含 2 个节点还是 30 个节点，均通过求和池化（Sum Pooling）将子图内所有节点的向量按维度相加，统一映射为一条固定长度的向量 $\\mathbf{s}_x$：\n  $$\\mathbf{s}_x = \\text{ReadOut}\\left(\\{\\mathbf{h}_v : v \\in V(S_x)\\}\\right) = \\sum_{v \\in V(S_x)} \\mathbf{h}_v$$\n\n> **数值示例（为什么按列相加 + 余弦相似度能统一不同规模的子图）**\n> 假设每个节点由 4 维特征表示。某节点 $v$ 的向量为 $[1, 2, 0, 1]$，其唯一邻居 $u$ 为 $[1, 8, 3, 0]$，求和池化后 $v$ 的 1-hop 上下文子图向量为 $\\mathbf{s}_v = [2, 10, 3, 1]$；另一张包含 30 个节点的整图求和后可能得到 $\\mathbf{s}_G = [40, 200, 60, 20]$。\n> 虽然两者由于节点数不同导致向量模长相差 20 倍，但它们在各维度上的**比例方向完全一致**。采用**余弦相似度** $\\text{sim}(\\mathbf{a}, \\mathbf{b}) = \\frac{\\mathbf{a}^\\top \\mathbf{b}}{\\|\\mathbf{a}\\|\\|\\mathbf{b}\\|}$ 衡量相似性时，余弦值只关注向量夹角（范围 $[-1, 1]$，同向为 $+1$、正交为 $0$、反向为 $-1$），自然消除了子图大小差异带来的尺度影响。\n\n#### （2）三大任务的统一表述\n\n基于子图向量 $\\mathbf{s}_x$ 与余弦相似度 $\\text{sim}(\\cdot, \\cdot)$，预训练与下游两类分类任务被统一为完全一致的形式：\n\n1. **预训练（链接预测）**：对三元组 $(v, a, b)$，其中 $(v, a) \\in E$（有边相连）、$(v, b) \\notin E$（无边相连），期望满足：\n   $$\\text{sim}(\\mathbf{s}_v, \\mathbf{s}_a) > \\text{sim}(\\mathbf{s}_v, \\mathbf{s}_b)$$\n2. **下游节点分类**：对每个节点类别 $c \\in C$，将支持集中属于类 $c$ 的 $k$ 个标注节点的子图向量取均值，得到**类别原型子图（Class Prototypical Subgraph）**向量 $\\tilde{\\mathbf{s}}_c$：\n   $$\\tilde{\\mathbf{s}}_c = \\frac{1}{k} \\sum_{(v_i, \\ell_i) \\in D,\\, \\ell_i = c} \\mathbf{s}_{v_i}$$\n   待测节点 $v_j$ 的类别由与其上下文子图最相似的类原型决定：$\\ell_j = \\arg\\max_{c \\in C} \\text{sim}(\\mathbf{s}_{v_j}, \\tilde{\\mathbf{s}}_c)$。\n3. **下游图分类**：与节点分类形式完全相同，对每个图类别 $c \\in \\mathcal{C}$ 计算标注图向量的均值作为图类原型 $\\tilde{\\mathbf{s}}_c = \\frac{1}{k} \\sum_{(G_i, L_i) \\in \\mathcal{D},\\, L_i = c} \\mathbf{s}_{G_i}$，待测图 $G_j$ 的预测类别为 $L_j = \\arg\\max_{c \\in \\mathcal{C}} \\text{sim}(\\mathbf{s}_{G_j}, \\tilde{\\mathbf{s}}_c)$。\n\n由此，节点分类和图分类可以合并写为统一的原型匹配形式：\n\n$$y = \\arg\\max_{c \\in Y} \\text{sim}(\\mathbf{s}_x, \\tilde{\\mathbf{s}}_c)$$\n\n---\n\n### 4.2 自监督预训练阶段（链接预测）\n\n#### （1）直觉解释：为何拉近相连节点、推远未相连节点有效？\n* **图结构先验（物以类聚）**：在绝大多数真实图（如社交网络、蛋白质二级结构图）中，直接相连的两个节点往往处于同一社区或同一功能子结构，其局部邻域具有较高重叠度与语义一致性；而不相连的远距离节点结构与语义差异较大。\n* **无监督表征学习**：预训练阶段没有分类标签，利用图中天然存在的边构造正负样本对，能够迫使随机初始化的 GNN 参数学习如何编码局部拓扑与属性信息，将结构相近的子图映射到嵌入空间中邻近的区域，从而为后续节点分类与图分类提供良好的通用先验。\n\n#### （2）预训练目标函数\n在无标签图集合 $\\mathcal{G}$ 上，为节点 $v$ 随机采样一个正邻居 $a$ 和一个非邻居负样本 $b$，组成三元组集合 $\\mathcal{T}_{\\text{pre}}$，通过对比损失优化 GNN 参数 $\\Theta$（对应论文式 11）：\n\n$$\\mathcal{L}_{\\text{pre}}(\\Theta) = -\\sum_{(v, a, b) \\in \\mathcal{T}_{\\text{pre}}} \\ln \\frac{\\exp\\left(\\text{sim}(\\mathbf{s}_v, \\mathbf{s}_a) / \\tau\\right)}{\\sum_{u \\in \\{a, b\\}} \\exp\\left(\\text{sim}(\\mathbf{s}_v, \\mathbf{s}_u) / \\tau\\right)}$$\n\n其中 $\\tau$ 为温度超参数，用于控制相似度分布的平滑程度。预训练完成后得到最优骨干权重 $\\Theta_0 = \\arg\\min_\\Theta \\mathcal{L}_{\\text{pre}}(\\Theta)$，**在下游阶段将 $\\Theta_0$ 彻底冻结，不再更新**。\n\n---\n\n### 4.3 下游提示微调阶段（Prompt-assisted ReadOut）\n\n#### （1）为什么在统一模板后仍需引入提示向量？\n尽管预训练和下游任务已共享“子图相似度”模板，但不同任务在聚合节点信息时关注的维度不同：例如，节点分类侧重与中心节点局部属性相关的特征维度，而图分类侧重决定整图全局功能的特征维度。\n\n#### （2）提示设计（论文式 12）与数值示例\nGraphPrompt 为下游任务 $t$ 引入一个与节点表示同维度的**可学习提示向量** $\\mathbf{p}_t$（在本实验 3 层 32 维 GIN 下，$\\mathbf{p}_t \\in \\mathbb{R}^{96}$，仅包含 **96 个标量参数**），并将其嵌入 `ReadOut` 操作中执行**逐元素乘法（Hadamard 积 $\\odot$）**：\n\n$$\\mathbf{s}_{t, x} = \\text{ReadOut}\\left(\\{\\mathbf{p}_t \\odot \\mathbf{h}_v : v \\in V(S_x)\\}\\right) = \\sum_{v \\in V(S_x)} (\\mathbf{p}_t \\odot \\mathbf{h}_v)$$\n\n> **数值示例（提示向量如何筛选特征与辅助分类）**\n> 承接前文 4 维示例，设子图原始表示 $\\mathbf{s}_x = [2, 10, 3, 1]$，其中第 2、3 维对当前分类任务最关键，第 1、4 维贡献小或属于噪声。经过提示微调后，模型学得 $\\mathbf{p}_t = [0.1, 2.0, 1.5, 0.0]$，逐元素相乘得到：\n> $$\\mathbf{p}_t \\odot \\mathbf{s}_x = [2 \\times 0.1,\\; 10 \\times 2.0,\\; 3 \\times 1.5,\\; 1 \\times 0.0] = [0.2,\\; 20.0,\\; 4.5,\\; 0.0]$$\n> 关键维度被显著放大，无关维度被有效抑制。随后，利用标注支持集按类别取平均算出各类原型 $\\tilde{\\mathbf{s}}_{t, c}$（例如类 A 原型 $[0.1, 19.0, 5.0, 0.0]$，类 B 原型 $[8.0, 1.0, 0.2, 0.0]$），新样本与类 A 原型的余弦相似度远高于类 B，即可准确归类。\n\n* 注：论文也在式 (13) 中讨论了用线性矩阵 $\\mathbf{P}_t \\mathbf{h}_v$ 替代提示向量（`Linear-Prompt`），但矩阵参数量会从 $d$ 激增至 $d^2$（如 $96 \\times 96$），在少样本场景下更容易过拟合，因此最终采用极简的向量逐元素加权方案。\n\n#### （3）提示微调损失（论文式 14）\n在下游任务的带标签训练集 $\\mathcal{T}_t = \\{(x_i, y_i)\\}$ 上，**冻结 GNN 权重 $\\Theta_0$，仅优化提示向量 $\\mathbf{p}_t$**：\n\n$$\\mathcal{L}_{\\text{prompt}}(\\mathbf{p}_t) = -\\sum_{(x_i, y_i) \\in \\mathcal{T}_t} \\ln \\frac{\\exp\\left(\\text{sim}(\\mathbf{s}_{t, x_i}, \\tilde{\\mathbf{s}}_{t, y_i}) / \\tau\\right)}{\\sum_{c \\in Y} \\exp\\left(\\text{sim}(\\mathbf{s}_{t, x_i}, \\tilde{\\mathbf{s}}_{t, c}) / \\tau\\right)}$$\n\n式 (14) 与预训练损失式 (11) 在数学形式上高度统一；同时因为仅需更新 96 个参数，既大幅提升了训练效率，又有效防止了少样本过拟合。若切换下游任务（例如从图分类切到节点分类），无需重新预训练，只需替换一个新的提示向量 $\\mathbf{p}_{t'}$ 即可。\n\n---\n\n## 五、原论文实验设置与核心结论\n\n### 5.1 基准数据集（论文 Table 1）\n\n论文在 5 个公开图数据集上开展评估，其中 **PROTEINS** 和 **ENZYMES** 同时包含节点标签与图标签，实验在每个数据集上**仅预训练一次**，将同一预训练模型同时用于节点分类和图分类两类下游任务。\n\n| 数据集 | 图数量 | 图类别数 | 平均节点数 | 平均边数 | 节点特征维数 | 节点类别数 | 下游任务（设定） |\n| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |\n| **Flickr** | 1 | - | 89,250 | 899,756 | 500 | 7 | 节点分类（50-shot） |\n| **PROTEINS** | 1,113 | 2 | 39.06 | 72.82 | 1 | 3 | 节点（1-shot）、图（5-shot） |\n| **COX2** | 467 | 2 | 41.22 | 43.45 | 3 | - | 图分类（5-shot） |\n| **ENZYMES** | 600 | 6 | 32.63 | 62.14 | 18 | 3 | 节点（1-shot）、图（5-shot） |\n| **BZR** | 405 | 2 | 35.75 | 38.36 | 3 | - | 图分类（5-shot） |\n\n### 5.2 原论文核心实验结论\n\n1. **主实验表现（Table 2 & Table 3）**：\n   * **少样本节点分类**：GraphPrompt 在 Flickr（20.21%）、PROTEINS（63.03%）、ENZYMES（67.04%）上均取得最优准确率，显著超越端到端 GNN（GIN 分别为 10.18%、60.53%、63.81%）、预训练微调方法（DGI、GraphCL）及 GPPT（ENZYMES 仅 53.79%）。\n   * **少样本图分类（5-shot）**：GraphPrompt 在 PROTEINS（64.42%）、COX2（59.21%）、ENZYMES（31.45%）、BZR（61.63%）四个数据集上全面领先所有基线。\n2. **不同 Shot 数量趋势（Fig. 3 & Fig. 4）**：在低 shot 场景下优势最为明显；当标注样本比例大幅升高（例如 ENZYMES 30-shot，训练集已占全库 30%）时，传统微调方法逐渐追上，这说明提示学习的核心价值集中在标签稀缺的少样本场景。\n3. **消融实验（Fig. 5）**：\n   * 去除提示向量（`no prompt`）效果最差，证明统一模板之后仍必须依靠提示区分不同下游任务；\n   * 使用线性矩阵提示（`lin. prompt`）效果低于逐元素向量提示，验证了极少参数在少样本下的抗过拟合优势。\n4. **参数效率与可扩展性（Table 4 & 附录 Fig. 6）**：下游适配仅需更新 **96 个参数**（96 FLOPs），相比端到端 GIN（5,730～22,183 参数）、全量微调 `GraphPrompt-ft`（6,176～21,600 参数）以及 GPPT（1,536～4,096 参数）下降数个数量级，且微调时间随图规模呈线性增长。\n5. **超参数敏感性（附录 Fig. 7 & Fig. 8）**：节点分类中 1-hop 子图（$\\delta=1$）最优，跳数过大会引入无关噪声并引发过平滑；隐藏维度取 32 或 64 在两类任务上均表现稳健。\n\n---\n\n## 六、本地代码复现与实测结果（ENZYMES 数据集）\n\n### 6.1 复现方案与数据核验\n\n下载官方仓库 `Starlien95/GraphPrompt` 后检查发现，原仓库强依赖较旧版本的 `dgl 0.9.0-cu113`、`dgllife`、`igraph` 等库，且存在硬编码 `cuda:0` 路径，在本地 Python 3.9 + PyTorch 2.8 CPU 环境下无法直接安装运行。\n\n为此，保留官方原始数据文件（`data/ENZYMES/ENZYMES_*.txt`）不变，利用纯 PyTorch 稀疏矩阵运算（`torch.sparse.mm`）等价实现了 3 层 32 维 GIN（拼接为 96 维）、1-hop 上下文子图聚合 `(A + I) @ H`、链接预测预训练损失（式 11）以及 96 维提示层（式 12、14），完整跑通了预训练与下游双任务实验。\n\n原始 ENZYMES 数据解析统计与论文 Table 1 完全一致：**600 张图、19,580 个节点、平均节点数 32.63、平均无向边数 62.14、18 维节点特征、6 个图类别、3 个节点类别**；筛选节点数 $\\ge 50$ 且含至少 2 类节点的图共 **53 张**（精确对应官方代码 `nodedownstream/run.py` 中的 `graph_num = 53`）。\n\n### 6.2 阶段一：单次无监督预训练实测\n\n在全部 600 张无标签 ENZYMES 图上运行 150 轮自监督链接预测预训练（CPU 总耗时 **33.39 秒**，GIN 总参数量 **6,080**）：\n* 预训练损失 $\\mathcal{L}_{\\text{pre}}$ 从初始 `0.1735` 平稳下降至 **`0.0901`**；\n* 正样本对（相连节点子图）余弦相似度保持在 **`0.8325`**，负样本对（非相连节点子图）从 `0.3022` 下降至 **`0.1287`**，正负间隔扩大至 **`+0.7038`**。\n\n![图 3：本地预训练损失曲线与正负子图余弦相似度演化](assets/GraphPrompt/fig1_pretrain_curve.png)\n\n### 6.3 阶段二与阶段三：少样本图分类与节点分类实测（复用同一预训练权重）\n\n| 任务与方法 | 下游测试准确率 (%) | 评估任务数 | 下游可训练参数量 | 单任务平均耗时 (ms) |\n| :--- | :---: | :---: | :---: | :---: |\n| **[图分类 5-shot] GIN (Scratch)** | 25.15 ± 3.50 | 30 | 6,662 | 599.94 |\n| **[图分类 5-shot] No-Prompt** | 22.55 ± 2.74 | 100 | 0 | 0.42 |\n| **[图分类 5-shot] Linear-Prompt** | 23.21 ± 2.48 | 100 | 9,312 | 99.91 |\n| **[图分类 5-shot] GraphPrompt-ft** | 26.90 ± 3.21 | 30 | 6,176 | 672.96 |\n| **[图分类 5-shot] GraphPrompt（核心）** | **23.24 ± 2.94** | **100** | **96** | **82.23** |\n| **[节点分类 1-shot] GIN (Scratch)** | 54.35 ± 16.59 | 106 | 6,371 | 208.54 |\n| **[节点分类 1-shot] No-Prompt** | 53.23 ± 12.00 | 530 | 0 | 0.23 |\n| **[节点分类 1-shot] Linear-Prompt** | 53.65 ± 11.90 | 530 | 9,312 | 63.24 |\n| **[节点分类 1-shot] GraphPrompt（核心）** | **53.23 ± 11.97** | **530** | **96** | **53.32** |\n\n![图 4：ENZYMES 少样本图分类与节点分类本地复现实测与消融对比](assets/GraphPrompt/fig2_main_and_ablation.png)\n\n![图 5：不同 Shot 数量敏感性曲线与参数/计算效率实测对比](assets/GraphPrompt/fig3_shot_and_efficiency.png)\n\n![图 6：96 维提示向量权重分布可视化与 6 类图原型余弦相似度热力图](assets/GraphPrompt/fig4_prompt_mechanism_viz.png)\n\n**复现实验观察与分析**：\n1. **参数效率与提速显著**：GraphPrompt 仅需更新 **96 个参数**，单任务耗时约 **82ms（图分类）/ 53ms（节点分类）**；相比全量微调 `GraphPrompt-ft`（6,176 参数、673ms），参数压缩 **64 倍**、速度提升 **8.2 倍**；在 3/5/10-shot 图分类中均以 **1/97 的参数量** 稳定优于 `Linear-Prompt`（9,312 参数）和 `No-Prompt`。\n2. **提示向量的层间特征选择机制**：如图 6 左图所示，图分类提示向量 $|\\mathbf{p}_{\\text{graph}}|$ 自动放大了 GIN 第 1、2 层的局部结构特征通道（最高达 1.38），并抑制了第 3 层较易过平滑的通道（低至 0.57），直观印证了 `ReadOut` 维度重加权的作用。\n3. **复现过程中的调试发现与差异归因**：\n   * **激活挤压问题**：初版复现中在节点嵌入后施加了 `sigmoid` 函数，导致所有特征被压缩至 $(0, 1)$ 正象限，正负样本余弦相似度挤在 `0.99` vs `0.95`（间隔仅 `+0.042`）；移除多余 `sigmoid`、保留 `BatchNorm1d` 的零均值输出后，正负间隔大幅拉开至 `+0.704`。\n   * **与论文报告数值（图分类 31.45% / 节点分类 67.04%）的差异原因**：本次复现严格按照论文正文式 (11)–(14) 使用纯余弦相似度 + Z-score 特征标准化；核对官方源码 `prompt_fewshot.py` 与 `run.py` 发现，官方实际代码采用了平方欧氏距离 `distance2center` 结合 `1 / F.normalize(distance)`、`scalar=1e3` 缩放、未标准化原始物理特征，以及针对邻接矩阵自环权重 `self_weight` 的多组网格搜索。\n\n---\n\n## 七、个人思考：局限性与和 SAMGPT 的技术脉络串联\n\n### 7.1 GraphPrompt 的主要局限性\n\n1. **局限于单域场景（Single-domain）**：预训练图与下游目标图必须处于同一领域且特征维度一致，无法直接跨多个不同领域迁移。\n2. **隐含同配图假设**：链接预测预训练默认相连节点具有较高相似性（同配性）；当面对异配图（相连节点往往属于不同类别，如“用户-商品”二分图或特定网页网络）时，拉近相连节点表征可能会削弱分类效果。\n3. **提示作用位置较浅**：提示向量仅作用在最终的 `ReadOut` 池化层，GNN 中间的消息传递层没有受到任务级提示引导（该团队后续在 TKDE 的扩展工作 GraphPrompt+ 已将提示推广至每一层）。\n\n### 7.2 与前期已读论文 SAMGPT (WWW 2025) 的演进关系\n\nGraphPrompt（WWW 2023）与 SAMGPT（WWW 2025）出自同一研究团队，二者存在清晰的继承与演进脉络：\n\n| 对比维度 | GraphPrompt (WWW 2023) | SAMGPT (WWW 2025) |\n| :--- | :--- | :--- |\n| **核心场景** | 单域图预训练与少样本适配 | 多域无文本图基础模型（跨领域预训练与迁移） |\n| **解决的核心鸿沟** | 预训练与下游之间的**任务鸿沟** | **任务鸿沟 + 跨领域特征维度与拓扑结构鸿沟** |\n| **预训练机制** | 单域链接预测 + 统一子图相似度 | 维度对齐层（DAL）+ GNN 每层注入**结构 Token** 对齐多域结构 |\n| **下游提示机制** | 单个任务专属提示向量 $\\mathbf{p}_t \\odot \\mathbf{h}_v$ | **双提示机制**：全局提示（迁移通用结构知识）+ 专属提示（适配目标域特性） |\n\n### 7.3 下一步计划\n\n1. 进一步在本地代码中对照测试官方的平方欧氏距离度量与原始特征尺度，验证与论文 Table 2/3 数值差距的具体来源；\n2. 沿“无文本多域图基础模型”主线，下一步精读 **GCOPE (KDD 2024)** 与 **MDGFM (ICML 2025)**，重点对比不同方法在解决多域拓扑差异与异配图鲁棒性方面的设计思路。"
  },
  {
    "id": "06",
    "slug": "github-pages-cloudflare-worker-ai-proxy-guide",
    "title": "保姆级图文教程：如何零成本给静态博客接入 DeepSeek AI 助手（全员可用且绝不泄露 API Key）",
    "date": "2026-12-11",
    "publishedAt": "2026-12-11T21:40:00+08:00",
    "category": "建站部署",
    "readTime": "9 分钟阅读",
    "readMinutes": 9,
    "tags": [
      "Cloudflare Workers",
      "DeepSeek",
      "GitHub Pages",
      "安全架构",
      "AI Agent"
    ],
    "coverGradient": "linear-gradient(135deg, #0ea5e9 0%, #6366f1 48%, #10b981 100%)",
    "coverMotif": "network",
    "initialClaps": 18,
    "excerpt": "静态博客没有后端服务器，怎么做到「所有人打开就能直接和 AI 聊天，但按破 F12 也偷不到我的 API Key」？从餐厅前厅/后厨原理讲起，附 4 张高清架构图、完整中转代码与避坑清单。",
    "content": "## 一、先想明白痛点：为什么不能把 API Key 直接写进静态网页？\n\n当你用 GitHub Pages 搭好个人博客后，很自然会冒出一个超酷的想法：**能不能在网页角落放一个 AI 问答助手，让每个点进来的访客都能直接和 DeepSeek 聊天？**\n\n但紧接着你就会撞上一堵经典的安全墙：\n- GitHub Pages 是**纯静态托管**，你写的 `index.html`、`style.css` 和 `main.js` 都会原封不动地**下载到访客自己的浏览器里执行**，就像大街上派发的纸质传单。\n- 如果你图省事，把 `sk-xxxx` 直接写死在前端 JS 里：\n  1. 任何访客按一下键盘 **`F12` → Network（网络）**，1 秒就能把你的明文 Key 完整复制走；\n  2. GitHub 公开仓库每天都有无数自动化爬虫扫描 `sk-` 字符串，几分钟内就能把你的账户余额刷得一干二净。\n\n那有没有办法做到**「不用买服务器花冤枉钱、全世界访客点进来免配置就能聊、同时谁也看不到我的 API Key」**？\n\n答案是：**完全可以！** 业界个人开发者最经典的解法，就是在「静态博客」和「DeepSeek 官方」中间，免费架一层 **Cloudflare Workers 无服务器中转代理（Serverless Proxy）**。\n\n:::diagram key-isolation\n\n---\n\n## 二、小白也能秒懂的核心原理：为什么别人真的拿不到 Key？\n\n刚开始接触这个方案时，最容易产生一个灵魂拷问：\n\n> **「不对啊，Cloudflare 中转层从保险柜拿出 Key 去调 DeepSeek，再把结果传回网页——那传回的时候用户不也能拿到 Key 吗？是因为加了密吗？」**\n\n**太好的问题！** 答案其实特别朴素：**不是因为把 Key 加密后传给了浏览器，而是「代码跑在不同的电脑上 + 两条物理隔离的网络连接」，Key 从头到尾压根没离开过云端机房！**\n\n用**「餐厅前厅 vs 后厨」**打个比方，一秒彻底通透：\n\n- **访客浏览器 = 坐在前厅点菜的顾客**\n- **Cloudflare Worker = 餐厅后厨**（代码运行在 Cloudflare 全球机房服务器上，**绝不会被下载到顾客电脑里**）\n- **你的 `DEEPSEEK_API_KEY` = 锁在后厨里的祖传秘方调料罐**\n\n顾客把菜单（提问文字）递进后厨（**第 1 段连接**）；厨师在后厨里舀一勺秘方（带上 `env.DEEPSEEK_API_KEY`）把菜炒好（**第 2 段连接：Cloudflare 机房 ↔ DeepSeek 机房**）；最后端上餐桌给顾客的，**只有炒好的菜（AI 回复的纯文本）**——秘方罐子一直锁在后厨，根本没端上桌，顾客按破 `F12` 也只能看到第 1 段连接，绝对抓不到 Key！\n\n至于 Cloudflare 后台里让我们把 Key 设成 **`Secret（加密）`**，那是用来防「后台存储泄露」的：一旦加密保存，连你自己以后登录 Cloudflare 控制台都再也看不到明文，也不会被误传到 GitHub。\n\n:::diagram request-sequence\n\n---\n\n## 三、手把手 4 步实操：0 命令行，纯网页 3 分钟上线\n\n整个过程不需要买 VPS、不需要配 Linux、也不需要装任何本地工具，跟着下面这张操作地图点 4 步就能直接跑通：\n\n:::diagram cloudflare-steps\n\n### 第 1 步：在 Cloudflare 创建一个免费 Worker\n\n1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/)（免费注册即可，无需绑信用卡）。\n2. 在左侧菜单栏找到 **`Build` → `Compute` → `Workers & Pages`**（新版 Cloudflare 后台把入口折叠在 Compute 下面了，如果没看到也可以直接按 `Ctrl + K` 搜 `Workers`）。\n3. 点击 **`Create`** → 选择 **`Start with Hello World!`**（或 **`Create Worker`**）。\n4. 给它起个好记的名字（例如 `my-ai-proxy`），系统会送你一个免费地址，形如 `https://my-ai-proxy.你的子域.workers.dev`，点右下角蓝色 **`Deploy`** 创建。\n\n### 第 2 步：粘贴安全中转代码（支持流式打字机 + 来源校验）\n\n创建完成后，点击 Worker 详情页右上角的 **`</> Edit code`**，把默认的 Hello World 代码全选清空，粘贴下面这份生产级精简代码，然后点击右上角 **`Deploy`** 保存：\n\n```javascript\n// 允许访问的站点白名单（务必改成你自己的博客域名！）\nconst ALLOWED_ORIGINS = [\n  \"https://zixiang-zhang.github.io\",\n  \"http://localhost\",\n  \"http://127.0.0.1\"\n];\n\n// 模型白名单：防止被滥用调用非预期的高价模型\nconst ALLOWED_MODELS = new Set([\"deepseek-chat\", \"deepseek-reasoner\"]);\n\nfunction corsHeaders(origin) {\n  const allow = ALLOWED_ORIGINS.some((o) => origin && origin.startsWith(o))\n    ? origin\n    : ALLOWED_ORIGINS[0];\n  return {\n    \"Access-Control-Allow-Origin\": allow,\n    \"Access-Control-Allow-Methods\": \"POST, OPTIONS\",\n    \"Access-Control-Allow-Headers\": \"Content-Type\"\n  };\n}\n\nexport default {\n  async fetch(request, env) {\n    const origin = request.headers.get(\"Origin\") || \"\";\n    const headers = corsHeaders(origin);\n\n    // 1. 放行浏览器跨域预检请求 (CORS Preflight)\n    if (request.method === \"OPTIONS\") {\n      return new Response(null, { status: 204, headers });\n    }\n    if (request.method !== \"POST\") {\n      return new Response(\"Method Not Allowed\", { status: 405, headers });\n    }\n\n    // 2. 拒绝来自其他第三方网站的盗链请求\n    const isAllowed = !origin || ALLOWED_ORIGINS.some((o) => origin.startsWith(o));\n    if (!isAllowed) {\n      return new Response(JSON.stringify({ error: \"Forbidden origin\" }), {\n        status: 403,\n        headers: { ...headers, \"Content-Type\": \"application/json\" }\n      });\n    }\n\n    if (!env.DEEPSEEK_API_KEY) {\n      return new Response(JSON.stringify({ error: \"Missing DEEPSEEK_API_KEY secret\" }), {\n        status: 500,\n        headers: { ...headers, \"Content-Type\": \"application/json\" }\n      });\n    }\n\n    try {\n      const body = await request.json();\n      // 3. 强约束请求载荷：限制模型、历史轮数和最大输出 Token\n      const model = ALLOWED_MODELS.has(body.model) ? body.model : \"deepseek-chat\";\n      const messages = Array.isArray(body.messages) ? body.messages.slice(-16) : [];\n      const maxTokens = Math.min(Number(body.max_tokens) || 1200, 1800);\n\n      // 4. 在云端机房悄悄注入加密 Secret，转发给写死的 DeepSeek 官方地址\n      const upstream = await fetch(\"https://api.deepseek.com/chat/completions\", {\n        method: \"POST\",\n        headers: {\n          \"Content-Type\": \"application/json\",\n          Authorization: `Bearer ${env.DEEPSEEK_API_KEY}`\n        },\n        body: JSON.stringify({\n          model,\n          messages,\n          stream: body.stream !== false,\n          temperature: typeof body.temperature === \"number\" ? body.temperature : 0.7,\n          max_tokens: maxTokens\n        })\n      });\n\n      // 5. 零缓冲管道透传 SSE 流：边生成边打字，不占 Worker 内存\n      const outHeaders = new Headers(headers);\n      outHeaders.set(\"Content-Type\", upstream.headers.get(\"Content-Type\") || \"text/event-stream; charset=utf-8\");\n      outHeaders.set(\"Cache-Control\", \"no-cache\");\n\n      return new Response(upstream.body, {\n        status: upstream.status,\n        headers: outHeaders\n      });\n    } catch (err) {\n      return new Response(JSON.stringify({ error: \"Upstream request failed\" }), {\n        status: 502,\n        headers: { ...headers, \"Content-Type\": \"application/json\" }\n      });\n    }\n  }\n};\n```\n\n> [!TIP]\n> 注意第 5 步的 `return new Response(upstream.body, ...)`：我们直接把上游的 `ReadableStream` 管道透传给浏览器，而不是先 `await upstream.text()` 等全部生成完再返回——这既避免了大段回答导致超时，也能让前端实现丝滑的打字机流式输出（同时兼容 DeepSeek-R1 的 `reasoning_content` 深度思考流）。\n\n### 第 3 步：把 DeepSeek API Key 锁进加密 Secret\n\n> [!WARNING]\n> **新手最高频踩坑点**：别点到右上角头像里的「账号全局设置（Account settings）」！一定要进**当前这个 Worker 自己的详情页**里的 **`Settings`** 标签页！\n\n1. 点编辑器左上角返回到你的 Worker 详情页；\n2. 点击顶部标签栏里的 **`Settings`**（如果屏幕窄被折叠了，点最右边的 **`>`** 箭头展开）；\n3. 往下找到 **`Variables and Secrets`** → 点 **`+ Add`**：\n   - **Type（类型）**：务必选择 **`Secret`**（千万别选 Plaintext 明文！）\n   - **Variable name（变量名）**：严格填写 `DEEPSEEK_API_KEY`\n   - **Value（值）**：粘贴你从 DeepSeek 开放平台申请的 `sk-...` 密钥\n4. 点击 **`Deploy`** 保存生效。\n\n### 第 4 步：博客前端零密钥调用（完整流式解析示例）\n\n现在，你的 GitHub Pages 前端代码里**彻底不需要出现任何 Key**，直接请求刚才的 Worker 地址即可：\n\n```javascript\nasync function askDeepSeek(userQuestion, onDelta) {\n  const resp = await fetch(\"https://my-ai-proxy.你的子域.workers.dev\", {\n    method: \"POST\",\n    headers: { \"Content-Type\": \"application/json\" },\n    // 注意：这里不传任何 Authorization 头！Key 在 Cloudflare 后厨自动注入\n    body: JSON.stringify({\n      model: \"deepseek-chat\", // 换成 deepseek-reasoner 即开启 R1 推理\n      stream: true,\n      messages: [{ role: \"user\", content: userQuestion }]\n    })\n  });\n\n  const reader = resp.body.getReader();\n  const decoder = new TextDecoder(\"utf-8\");\n  let buffer = \"\";\n\n  while (true) {\n    const { done, value } = await reader.read();\n    if (done) break;\n    buffer += decoder.decode(value, { stream: true });\n    const lines = buffer.split(\"\\n\");\n    buffer = lines.pop() || \"\";\n\n    for (const line of lines) {\n      if (!line.startsWith(\"data:\")) continue;\n      const payload = line.slice(5).trim();\n      if (!payload || payload === \"[DONE]\") continue;\n      const chunk = JSON.parse(payload);\n      const text = chunk.choices?.[0]?.delta?.content;\n      if (text) onDelta(text); // 逐字追加到界面上\n    }\n  }\n}\n```\n\n### 如何亲眼验证 Key 真的没泄露？\n上线后打开你的博客，按 **`F12` → Network（网络）**，和网页助手聊一句，点开那条发往 `workers.dev` 的请求：\n- 看 **Request Headers / Payload**：只有你的提问内容，找不到任何 `sk-`；\n- 看 **Response**：只有 DeepSeek 返回的对话文字；\n- 如果你用其他网站的域名去请求同一个 Worker 地址，它会直接甩回 `403 Forbidden`！\n\n---\n\n## 四、大家最关心的问题：这套方案到底要不要花钱？\n\n把三个环节的账单摊开来看，其实透明得不能再透明：\n\n:::diagram cost-and-defense\n\n| 环节 | 负责的工作 | 费用 | 关键细节 |\n| --- | --- | --- | --- |\n| **GitHub Pages** | 托管博客 HTML / CSS / JS | **¥0（永久免费）** | 公开仓库免费提供全球 CDN 与 HTTPS 证书 |\n| **Cloudflare Workers** | 跑 70 行中转代码 + 存 1 条加密 Key | **¥0（永久免费）** | 官方 Free Plan 每天赠送 **100,000（十万）次请求**（每日 UTC 零点重置），不存数据库、不收存储费，超额仅暂缓服务**绝不自动扣费** |\n| **DeepSeek API** | 大模型实际推理消耗的 Token | **按量扣预充余额** | **唯一花钱的地方**。几元人民币就足够普通个人博客访客聊几千上万轮；预充值余额耗尽即自动停止，**没有欠费账单风险** |\n\n---\n\n## 五、进阶避坑清单（参考社区各路大神踩过的真坑）\n\n如果你希望这套小助手在流量变大后依然稳如磐石，这 4 条社区总结的实战经验非常值得收藏：\n\n1. **不要写成「开放代理（Open Proxy）」**  \n   千万别在 Worker 里让前端通过参数动态指定上游 URL（例如 `?target=https://...`），否则黑客会把你的 Worker 当成免费跳板去攻击别人，导致 Cloudflare 账号被封。**上游目标地址必须写死为 `https://api.deepseek.com/chat/completions`**。\n2. **认清 `Origin` 校验的边界（防君子，不防脚本）**  \n   校验 `Origin` 能 100% 拦住其他第三方网页在浏览器里跨域盗用你的接口，但如果有恶意攻击者用 Python / `curl` 直接手动伪造 `Origin` 请求头，单靠这一条是防不住的。\n   - **个人小博客最省心的兜底**：DeepSeek 账户只充小额（例如 5～10 元），配合代码里的 `max_tokens` 与历史轮数截断，损失天然封顶；\n   - **高流量站点进阶加固**：在前端接入免费的 **Cloudflare Turnstile**（无感人机验证），或在 Cloudflare 后台开启原生 **Workers Rate Limiting（按 IP 限流）** 与 **Cloudflare AI Gateway**（自带用量监控、缓存与成本控制）。\n3. **国内访问 `*.workers.dev` 不稳定怎么办？**  \n   Cloudflare 默认赠送的 `*.workers.dev` 子域名在大陆部分运营商网络下可能较慢甚至被阻断。如果你有自己的域名并托管在 Cloudflare DNS 下，在 Worker 的 **Settings → Domains & Routes** 中绑定一个自定义子域名（如 `ai.你的域名.com`），就能绕开 `workers.dev` 阻断、显著改善国内直连体验。\n4. **切勿把密钥提交到 Git 历史里**  \n   哪怕不小心提交了一次再删掉，旧的 Git Commit 历史里依然查得到！一旦密钥曾在代码或公开聊天中明文暴露，最稳妥的做法是立刻去 DeepSeek 控制台**撤销旧 Key 并重新生成一把**，然后更新进 Cloudflare 的 `Secret`。\n\n---\n\n> [!NOTE]\n> **你现在就可以现场体验这篇教程的成果！** 点击本页面左下角带 `AI` 徽章的小图机器人（GraphBot），它背后跑的就是刚刚这套完整的 **GitHub Pages + Cloudflare Workers + DeepSeek-V3 / R1** 零密钥暴露架构——试着问它问题，或者直接让它帮你切换白天模式吧！"
  },
  {
    "id": "01",
    "slug": "how-this-site-is-deployed",
    "title": "第一篇文章：这个网站是怎么部署的",
    "date": "2026-12-11",
    "publishedAt": "2026-12-11T17:20:00+08:00",
    "category": "建站部署",
    "readTime": "4 分钟阅读",
    "readMinutes": 4,
    "tags": [
      "GitHub Pages",
      "DNS",
      "静态网站",
      "工程入门"
    ],
    "coverGradient": "linear-gradient(135deg, #0ea5e9 0%, #3730a3 55%, #0f172a 100%)",
    "coverMotif": "waves",
    "initialClaps": 24,
    "excerpt": "这个页面只是一个 index.html 起步的静态网站。部署的本质，就是把文件放到一台任何人都能访问的服务器上，再给它一个好记的域名。",
    "content": "## 部署的本质，其实比想象中简单\n\n这个页面最开始只是一个 `index.html` 文件。部署的本质，就是把这个文件放到一台任何人都能访问的服务器上，再给它一个好记的域名。静态网站不需要 VPS：GitHub Pages、Cloudflare Pages、Vercel 都能免费托管，域名再通过 DNS 的 `CNAME` 记录指向托管服务给的地址即可。\n\n> [!TIP]\n> 刚开始搭建个人博客时，最大的坑不是写不出炫酷页面，而是陷入过度配置构建工具。先把纯静态文件推上 GitHub Pages 跑通闭环，然后再像搭积木一样持续进化！\n\n## 一条请求如何找到你的博客？\n\n当你在浏览器里输入 `https://zixiang-zhang.github.io` 并按下回车时，背后只需要经过四步清晰的链路：\n\n1. **DNS 解析**：本地 DNS 递归查询 `github.io` 对应的边缘 CDN 节点 IP。\n2. **TLS 握手**：GitHub Pages 自动签发并维护 Let's Encrypt HTTPS 证书，确保传输加密。\n3. **静态文件路由**：边缘服务器读取仓库 `main` 分支根目录下的 `index.html` 以及 `css/`、`js/` 资源。\n4. **浏览器渲染与交互激活**：客户端直接执行 HTML5 Canvas、Web Audio 合成器与本地 Markdown 渲染器——**全程零后端服务器成本，毫秒级响应**。\n\n## 主流免费静态托管平台对比\n\n| 托管平台 | 免费额度 | 国内访问速度 | 自定义域名 + HTTPS | 最适合场景 |\n| --- | --- | --- | --- | --- |\n| **GitHub Pages** | 公开仓库免费 | 良好（稳定） | 支持 CNAME + 自动 SSL | 个人主页、开源文档 |\n| **Cloudflare Pages** | 无限流量免费 | 较快（全球边缘节点） | 原生 DNS 托管无缝衔接 | 博客镜像、边缘函数 |\n| **Vercel** | 个人 Hobby 免费 | 良好 | 一键配置与 Preview 分支 | Next.js / 前端全栈实验 |\n\n## 以后如何 30 秒发布一篇新文章？\n\n我把这个博客设计成了**零编译步骤（Zero-Build）**的纯原生架构：不需要安装沉重的 Node 依赖，也不用担心 GitHub Actions 报错。每次写完新笔记，只需要三步：\n\n```bash\n# 1. 打开 js/posts-data.js，在 POSTS 数组顶部粘贴新文章（或直接用本页的 Markdown 工坊生成）\n# 2. 本地双击 index.html 即可预览全部效果\n# 3. 推送到 GitHub，30 秒内全球同步上线\ngit add .\ngit commit -m \"post: add new research note\"\ngit push origin main\n```\n\n> [!NOTE]\n> 仓库根目录下我还放了一个空的 `.nojekyll` 文件，用来告诉 GitHub Pages 直接跳过 Jekyll 编译，按原样极速发布所有静态资源。"
  },
  {
    "id": "02",
    "slug": "gnn-message-passing-and-graph-prompt",
    "title": "图神经网络直觉指南：从消息传递到 Graph Prompting",
    "date": "2026-12-11",
    "publishedAt": "2026-12-11T17:35:00+08:00",
    "category": "图神经网络",
    "readTime": "7 分钟阅读",
    "readMinutes": 7,
    "tags": [
      "GNN",
      "Message Passing",
      "GraphPrompt",
      "PyTorch"
    ],
    "coverGradient": "linear-gradient(135deg, #6366f1 0%, #0284c7 55%, #064e3b 100%)",
    "coverMotif": "network",
    "initialClaps": 42,
    "excerpt": "为什么 CNN 和 Transformer 无法直接优雅地处理不规则图结构？从一阶邻居聚合讲起，直觉拆解消息传递、过平滑陷阱与 Graph Prompting 的统一范式。",
    "content": "## 为什么我们需要「图」的思维方式？\n\n图像是规则的二维网格，文本是一维有序序列，但真实世界里大量结构既不是网格也不是序列：社交网络、分子化学键、论文引用关系、知识图谱，甚至是 AI Agent 的任务依赖图。\n\n在这些非欧氏结构上，每个节点的「邻居数量」不同，且邻居之间没有绝对的「上下左右」顺序。因此，GNN 的核心约束只有一条：**排列不变性（Permutation Invariance）**——无论邻居按什么顺序排列，聚合结果必须一致。\n\n## 一句话看懂消息传递（Message Passing）\n\n绝大多数主流 GNN（GCN、GraphSAGE、GAT）都可以统一进同一个两步范式：\n\n1. **Aggregate（聚合）**：收集每个节点一跳邻居的特征向量，做均值、求和或注意力加权。\n2. **Update（更新）**：把聚合来的「邻域上下文」与节点自身上一层的表征融合，经过线性变换与非线性激活。\n\n```python\nimport torch\nimport torch.nn as nn\n\nclass SimpleMessagePassingLayer(nn.Module):\n    def __init__(self, in_dim: int, out_dim: int):\n        super().__init__()\n        self.linear = nn.Linear(in_dim, out_dim)\n\n    def forward(self, x: torch.Tensor, norm_adj: torch.Tensor) -> torch.Tensor:\n        # 1. 沿着归一化邻接矩阵传播并聚合邻居特征\n        neighbor_msg = norm_adj @ x\n        # 2. 线性映射 + 非线性激活，得到下一层节点表示\n        return torch.relu(self.linear(neighbor_msg))\n```\n\n> [!TIP]\n> 往下滑到本博客的 **「03 // GNN 消息传递实时沙盒」**，你可以亲手点击「执行 1 层消息传递」，用肉眼直接观察节点特征颜色如何沿着边扩散——连续点击 6~8 次后，你甚至能亲眼看到著名的 **Over-smoothing（过平滑）** 现象！\n\n## 过平滑（Over-smoothing）到底发生了什么？\n\n当消息传递层数 k 越来越深，每个节点的感受野会呈指数级覆盖整张连通图。反复求邻域平均相当于对图信号做低通滤波，最终所有节点的表征趋向一致，分类边界彻底坍塌。\n\n这也是为什么实际工程中：\n- 普通 GNN 往往只有 **2 ~ 4 层**；\n- 必须配合 **残差连接（Residual / JK-Net）** 保留低阶局部特征；\n- 或者通过 **图注意力（GAT）** 动态抑制噪声边的权重。\n\n## 从「预训练 + 微调」到 Graph Prompting\n\n受 NLP 中 Prompt Learning 的启发，**Graph Prompting** 试图解决图领域的「任务鸿沟（Task Gap）」问题：\n\n- 预训练阶段通常做的是 **链接预测（Link Prediction）** 或对比学习；\n- 下游任务可能是 **节点分类** 或 **整图分类**，而且标注样本往往极少（Few-shot）。\n\nGraph Prompting 的巧妙之处在于：**把节点分类、图分类统一改写为子图相似度匹配问题**，并引入轻量的可学习 Prompt 向量去调制冻结的预训练 GNN 表征。这样无需微调庞大的主干参数，就能在少样本场景下快速迁移。\n\n> [!WARNING]\n> **我目前还在继续深挖的疑问**：在异配图（Heterophilic Graphs，即相连节点往往属于不同类别）上，传统基于同质假设的 Prompt 模板为什么容易失效？下一步准备通过消融实验把这个问题彻底写清楚。"
  },
  {
    "id": "03",
    "slug": "ai-agent-architecture-notes",
    "title": "AI Agent 架构拆解：ReAct、记忆系统与工具调用的工程本质",
    "date": "2026-12-10",
    "publishedAt": "2026-12-10T20:00:00+08:00",
    "category": "AI Agent",
    "readTime": "6 分钟阅读",
    "readMinutes": 6,
    "tags": [
      "AI Agent",
      "ReAct",
      "Tool Calling",
      "Memory"
    ],
    "coverGradient": "linear-gradient(135deg, #06b6d4 0%, #6366f1 55%, #1e1b4b 100%)",
    "coverMotif": "orbit",
    "initialClaps": 37,
    "excerpt": "剥开各种炫酷框架的外壳，一个真正能干活的 AI Agent 核心循环往往不到 50 行代码。拆解感知-思考-行动闭环、分层记忆与工具设计的避坑清单。",
    "content": "## Agent 不是「更长的 Prompt」，而是一个反馈控制回路\n\n如果只把大语言模型当成一次性问答机（Input → Output），它缺少与真实环境交互的纠错能力。而 **AI Agent** 的本质，是把 LLM 放进一个带状态观测的 `while` 循环里：\n\n- **Observe（观测）**：读取用户输入、工具返回结果、环境错误日志。\n- **Reason（推理）**：基于当前上下文，决定下一步该查资料、写代码、验证，还是结束任务。\n- **Act（行动）**：输出结构化的 Tool Call 参数，交给外部执行器真实运行。\n\n```python\ndef run_agent_loop(goal: str, tools: dict, max_steps: int = 12):\n    memory = [{\"role\": \"user\", \"content\": goal}]\n\n    for step in range(max_steps):\n        response = llm.chat(messages=memory, tool_schemas=tools.keys())\n\n        if response.is_final_answer:\n            return response.text\n\n        # 执行工具并把真实环境反馈写回上下文，形成自纠错闭环\n        tool_result = tools[response.tool_name](**response.tool_args)\n        memory.append({\"role\": \"tool\", \"content\": str(tool_result)})\n\n    raise RuntimeError(\"Exceeded max reasoning steps without convergence\")\n```\n\n## 决定 Agent 上限的三块基石\n\n### 1. 工具接口设计（Tool Ergonomics）\n很多时候 Agent 犯蠢并不是模型笨，而是工具设计反人类：参数名含糊、错误信息只有 `Error 500`、返回值动辄塞进 5 万字噪音。好的工具应该像给人类工程师写 CLI：**参数少而清晰、报错自带修复建议、输出可裁剪**。\n\n### 2. 分层记忆系统（Working / Episodic / Semantic）\n- **工作记忆（Working Memory）**：当前对话窗口与最新工具观测，需要主动压缩历史冗余。\n- **情景记忆（Episodic Memory）**：过往任务成功或踩坑的轨迹，用于经验复用。\n- **语义记忆（Semantic Memory）**：结构化知识库或知识图谱（这里刚好可以和 GNN / GraphRAG 结合！）。\n\n### 3. 可验证的停止条件（Verification）\n没有外部验证器的 Agent 很容易「自信地胡说八道」。凡是能用编译器、单元测试、浏览器截图或断言检查的任务，都应该把验证器变成闭环里的硬性一环。\n\n> [!TIP]\n> 架构越简洁，调试越透明。先亲手用原生 API 写一个 100 行的极简 Agent，看清每一次 token 消耗与失败原因，再去评估是否需要重型编排框架。"
  },
  {
    "id": "04",
    "slug": "how-to-read-papers-deeply",
    "title": "把论文真正读懂的方法：三遍阅读法与「问题图谱」笔记术",
    "date": "2026-12-09",
    "publishedAt": "2026-12-09T21:00:00+08:00",
    "category": "论文笔记",
    "readTime": "5 分钟阅读",
    "readMinutes": 5,
    "tags": [
      "论文阅读",
      "科研方法",
      "知识管理"
    ],
    "coverGradient": "linear-gradient(135deg, #10b981 0%, #0ea5e9 55%, #1e293b 100%)",
    "coverMotif": "prism",
    "initialClaps": 31,
    "excerpt": "为什么很多论文从头逐字啃到尾，合上 PDF 却什么也记不住？分享我的三遍筛选法、四问笔记模板，以及如何用「图结构」串联零散论文。",
    "content": "## 别从第一页逐字翻译到最后一页\n\n初学读论文最容易犯的错，就是像读小说一样从 Abstract 一字不漏读到 References，结果在第二页的符号定义里耗尽耐心，最后既没记住核心贡献，也没弄懂它在领域里的坐标。\n\n我现在的做法是把经典的 **Three-Pass（三遍法）** 和 **图谱化笔记** 结合起来：\n\n### 第一遍：10 分钟鸟瞰（决定值不值得深读）\n只读 **标题、摘要、引言最后两段、所有图表标题、结论**。读完后合上 PDF，强制自己回答三个问题：\n1. 这篇论文解决了一个什么具体痛点？\n2. 过去的方法卡在哪里？\n3. 作者提出的「一句话核心灵感」是什么？\n\n### 第二遍：45 分钟抓主干（跳过繁琐证明）\n重点看 **Method 架构图** 和 **关键实验表格**。特别关注 **消融实验（Ablation Study）**——它往往比 Introduction 诚实得多，能一眼看出到底哪个模块贡献了 80% 的涨点，哪些只是锦上添花。\n\n### 第三遍：复现与反问（只留给真正重要的 10% 论文）\n试着遮住公式自己推导一遍，或者拉取官方 GitHub 仓库跑通最小 Demo。记录那些「作者没明说但实验依赖的隐含假设」。\n\n## 我的「四栏问题图谱」笔记模板\n\n| 维度 | 要写下来的内容 |\n| --- | --- |\n| **Motivation** | 为什么现有方法在什么具体场景下会失效？ |\n| **Core Insight** | 剥掉数学包装后，最朴素的物理/直觉画面是什么？ |\n| **Evidence & Limits** | 最硬核的实验证据是什么？它在哪些边界条件下会翻车？ |\n| **Graph Links** | 它继承了哪篇前作？和我看过的哪篇论文形成了对照？ |\n\n> [!NOTE]\n> 当你把单篇笔记变成节点、把「继承 / 对比 / 启发」变成边，你脑子里的知识就不再是一堆孤立的 PDF 文件夹，而是一张会不断生长的**研究星图**。"
  },
  {
    "id": "05",
    "slug": "about-zixiang",
    "title": "关于我与这座数字花园：把没搞懂的也写下来",
    "date": "持续更新",
    "publishedAt": "2026-12-08T12:00:00+08:00",
    "category": "关于与随笔",
    "readTime": "3 分钟阅读",
    "readMinutes": 3,
    "tags": [
      "About",
      "Digital Garden",
      "学习路线"
    ],
    "coverGradient": "linear-gradient(135deg, #f59e0b 0%, #ec4899 52%, #312e81 100%)",
    "coverMotif": "constellation",
    "initialClaps": 53,
    "excerpt": "在读学生，正在学 AI Agent、图神经网络和各种把论文读懂的方法。这里记录学习、论文阅读、项目实验，以及所有尚未被彻底解开的好奇心。",
    "content": "## 你好，我是 Zixiang\n\n在读学生，正在学 **AI Agent**、**图神经网络（GNN）** 和各种把论文读懂的方法。\n\n我的 GitHub 主页在 [github.com/zixiang-zhang](https://github.com/zixiang-zhang)，如果你对某个项目、笔记或网页交互设计感兴趣，非常欢迎通过 GitHub 或邮件联系我交流！\n\n## 为什么要做这样一个「不像传统博客」的博客？\n\n传统的静态博客往往像一份冷冰冰的档案柜。但我一直觉得，**个人主页应该是主人思维方式的具象延伸**——既然我在研究图结构、智能体和系统构建，那这座数字花园就应该：\n\n- **有一张能亲手旋转的 3D 思维星图**，把不同主题串联起来；\n- **有一个可触摸的 GNN 沙盒**，让抽象的消息传递公式变成肉眼可见的光流；\n- **藏着让人会心一笑的交互玩具**——比如顶部可以慢慢拖动的卡通昼夜天空滑块、落下唱针的黑胶氛围音景、跟着鼠标转眼珠的小图 AI 助手，以及能直接敲命令的极客终端；\n- **同时在点开任何一篇文章时回归绝对纯净的阅读体验**，让文字和代码成为真正的主角。\n\n## 2026 学习清单（Public Roadmap）\n\n- [x] 搭建并上线自己的个人域名/博客系统（GitHub Pages）\n- [x] 完成零框架交互式数字花园 v2.0 升级\n- [ ] 系统梳理 Graph Prompting 与 Graph Foundation Model 脉络笔记\n- [ ] 动手实现一个带图谱记忆（Graph Memory）的轻量级论文阅读 AI Agent\n- [ ] 持续保持每周至少一篇深度拆解或「踩坑复盘」\n\n> [!TIP]\n> **欢迎常来玩！** 按 `Ctrl+K`（或 `⌘K`）可以随时唤出全局命令面板，或者直接滑到终端输入 `neofetch` 与 `overdrive` 解锁更多彩蛋。"
  }
];
