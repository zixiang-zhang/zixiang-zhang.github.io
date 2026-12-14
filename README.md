# Zixiang 的个人博客 · 思维星图与数字花园

> 记录学习、论文阅读与项目。把搞懂的东西写下来，把没搞懂的也写下来。

在线地址：**[https://zixiang-zhang.github.io](https://zixiang-zhang.github.io)**

> ⚠️ **AI 助手使用提示**：小图 AI 助手暂时需要科学上网才能使用，大陆直连可能连不上；博客其他内容不受影响，可直接访问。后续会再优化大陆访问。

## ✨ 亮点特性

- **☀️↔🌅↔🌙 可拖拽卡通昼夜天空滑块（导航栏 & 工作台巨型同步版）**：向左拉是云朵飞鸟与微笑太阳的晴朗白昼，拖动到中段浮现落日余晖与暖光晚霞，向右拉切换为闪烁繁星、流星与眨眼月亮的深空黑夜（支持 View Transitions 径向水波纹转场）。
- **🌌 3D 交互思维星图（Hero）**：12 个研究主题节点构成可拖拽旋转的 3D 知识球，点击节点激发消息传递光束并联动筛选文章。
- **🃏 3D Cover Flow 立体文章轮播 + Folder-Tab 卡片网格 + 编年时间线**：内置零依赖 Markdown 解析器、代码高亮一键复制、目录滚动定位、专注阅读模式、本地收藏与鼓掌礼花音效。
- **🎛️ 微交互玩具盒（UI/UX Studio 灵感）**：
  - 黑胶唱机 & 实时 Web Audio 专注氛围合成器（雨夜论文 / 深夜代码 / 星图冥想 + 实时频谱）
  - 弹性橡皮筋滑块（拉到头会物理拉伸，实时控制背景星轨流速）
  - 3D 机械超频拨杆（Overdrive 粒子加速）与 3D 解压礼花按键
  - 起飞纸飞机邮箱复制按钮 & 点火升空小火箭返回顶部按钮
  - 跟随鼠标转眼珠的小图 AI 助手（白昼模式自动戴墨镜 😎，点击展开 **DeepSeek-V3 / R1 实时流式网页问答助手**，还能联动控制切换昼夜/打开文章/触发 GNN 沙盒）
- **🧪 可交互 GNN 消息传递沙盒**：点击空白加节点、拖拽拓扑、点击节点注入特征，并实时观察特征扩散与 Dirichlet Energy（过平滑直觉）。
- **💻 极客交互终端 & `⌘K / Ctrl+K` 全局命令面板** + **✍️ 内置 Markdown 写作与导出工坊**。

## 🤖 配置小图 DeepSeek 网页助手（安全不泄露 Key）

由于 GitHub Pages 是公开仓库，**切勿把 `sk-` 开头的明文 API Key 直接提交到源码中**。小图助手支持两种安全用法：

1. **方式一（推荐 · 全站访客可用）**：将 [worker/deepseek-proxy.js](worker/deepseek-proxy.js) 粘贴部署到免费 Cloudflare Workers，在 Cloudflare 后台 `Variables and Secrets` 添加加密环境变量 `DEEPSEEK_API_KEY`，然后把生成的 `https://xxx.workers.dev` 填入 `js/posts-data.js` 的 `AI_CONFIG.proxyUrl` 并推送。
2. **方式二（个人本地即用）**：直接点击网页左下角小图机器人 -> 右上角 **⚙️** -> 填入 DeepSeek API Key，仅保存在当前浏览器 `localStorage` 中，绝不会上传到 GitHub。

## 🚀 30 秒发布新文章

本项目采用**纯原生零构建（Zero-Build）架构**，直接双击 `index.html` 即可离线完整预览，推送到 GitHub `main` 分支后约 30 秒自动上线：

1. 打开博客页面点击 **「✍️ Markdown 写作工坊」** 边写边预览，完成后点击 **「📋 复制文章代码」**；
2. 将复制的对象粘贴到 `js/posts-data.js` 的 `POSTS` 数组最前面；
3. 提交并推送到 GitHub：

```bash
git add .
git commit -m "post: add new article"
git push origin main
```

## 📁 目录结构

```text
zixiang-zhang.github.io/
├── index.html          # 主页面结构与内联矢量动效组件
├── .nojekyll           # 跳过 Jekyll，极速静态发布
├── css/
│   └── style.css       # 双主题设计系统、3D Cover Flow 与卡通微交互样式
└── js/
    ├── posts-data.js   # 站点配置、灵感卡片与全部博客文章（维护这里即可！）
    ├── markdown.js     # 零依赖 Markdown 解析与代码高亮引擎
    ├── audio.js        # Web Audio API 微音效与黑胶氛围合成器
    ├── graph-canvas.js # 星图背景、3D 知识球与 GNN 消息传递沙盒
    └── main.js         # 交互主控、昼夜滑块、阅读器、终端与命令面板
```
