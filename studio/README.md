# BruceY 本地预览

在仓库根目录运行 `bun run studio`，打开 [本地首页](http://127.0.0.1:1313/my-blog/)。服务只监听 127.0.0.1。端口被占用时可运行 `STUDIO_PORT=1314 bun run studio`。

首次在新环境运行，先安装 Hugo、Go、Node.js 和 Bun，然后执行 `bun install --frozen-lockfile`。本分支在 Hugo 0.170.1 和 0.173.1 上验证过，使用 Go 1.27.4、Node.js 22.12 以上和 Bun 1.3。首次构建会下载并校验 `go.mod`、`go.sum` 锁定的 OINK v1.9.2。可用 `HUGO_BIN` 指定 Hugo 可执行文件。

| 命令 | 用途 |
| --- | --- |
| `bun run studio` | 监听文章、示例和主题变更，在内存中预览 |
| `bun run studio:build` | 生成本地静态站点到 `.hugo-studio/public/` |
| `bun run studio:check` | 检查实验室类型和记录读写，重新构建并检查文章、草稿、链接、图片、RSS、搜索与示例 |

本地站点沿用 `/my-blog/` 前缀。原有 `bun run dev`、`bun run build` 和 Pages 工作流仍使用 Astro。上述 Studio 命令没有发布步骤。

## 写文章

继续编辑 `src/content/posts/**/*.md`。图片以文章目录为基准，兼容从 `source/_posts/` 读取的旧图片。新文章至少需要 `title` 和 `date`。保留已有文章的 `legacyPath`，新文章缺省按日期和源文件路径生成网址。`published: false` 或 `draft: true` 可隐藏文章。旧文的两个待补日期和三条无正文记录沿用原来的网址。

可用 `topic` 指定专题。卡片、列表、命令面板和分享元数据优先使用文章头部的 `cover`，可填写 HTTPS 链接、相对文章的图片路径或 `/img/` 下的文件路径。外链按需由浏览器加载。无封面或图片加载失败时，卡片和列表回退到原型插画。用 `studioCover` 指定备用图案 0 到 7，已有文章的默认图案见 `scripts/studio/covers.json`。精选顺序见 `scripts/studio/content.mjs` 的 `picks`。脚本读取原文并将 Hugo 文章包生成在 `.hugo-studio/content/`，请在源文件中编辑。调整构建脚本后重启预览。

## 搜索与代码实验室

- 按 ⌘K 或 Ctrl+K，或者点搜索图标，打开 kbar。搜索文章正文、标题、本机代码和笔记，也可选导航与主题命令。用方向键选择、回车执行、Esc 关闭。按 / 可以直接在页面内搜索。
- 在[实验室](http://127.0.0.1:1313/my-blog/playground/)新建片段，或在正文代码框点「实验室」。导入的代码保留原文锚点。修改示例会新建本机副本，不会写回文章。代码、标准输入、最近运行结果及笔记随修改保存到当前浏览器当前来源的 localStorage。更换域名、端口或浏览器不会自动带走记录。
- 在「本机记录」中搜索、备份全部或从 JSON 恢复。恢复跳过相同内容，保留不同版本，导入不会自动运行。清除站点数据前请备份。存储空间不足时请及时用「…」导出 Markdown 或下载源文件。
- ⌘S 或 Ctrl+S 保存，⌘Enter 或 Ctrl+Enter 运行或停止。Python 使用本地 Pyodide 基础标准库，首次运行加载约 12 MB。JavaScript 支持 console.log、readline()、stdin 和顶层 await。运行限时 8 秒，输出上限 24,000 字符。代码在沙箱中的 Worker 里执行，不能操作页面或联网。只运行自己信任的代码。
- 其他语言可编辑、展示和导出。点击「展示」后只读，Esc 返回编辑。3 个前端项目经 Sandpack 联网实时预览，编辑会发送到其运行环境，请勿输入敏感数据。「存为片段」保留当前文件，整个示例项目的改动在关闭后丢失。

## 维护入口

- `hugo.yaml` 配置 Hugo 模块、内容挂载、Markdown、分类和输出。OINK 提供 Markdown 渲染钩子、博客集合、Chroma 高亮样式、搜索索引、RSS、站点地图和页面元数据。
- `studio/layouts/_partials/studio/` 中的模板生成首页、归档、收藏、文章与分类页。关于页在 `about.html`。页面初始内容由 Hugo 输出，浏览器脚本负责筛选、收藏、搜索、目录联动和复制。
- `studio/assets/` 包含界面样式和脚本。搜索按需加载 OINK 索引，并按 UTF-8 字节偏移定位小节。`studio/layouts/_partials/search/index-array.txt` 兼容 Hugo 0.170 的 JSON 输出，升级 OINK 时应复测。
- `scripts/studio/embed.mjs` 通过 esbuild 单独打包命令栏、实验室和 Sandpack 示例，实验室代码位于 `scripts/studio/embeds/`。代码编辑器和站内图片使用本地资源。点击加载示例后，运行预览需要连接 Sandpack，原文中的外部图片也需要联网。
- `studio/static/art/` 保存八张封面。字标使用 Bricolage Grotesque，许可见 `studio/static/fonts/OFL.txt`。OINK 的许可和声明见本目录的 `OINK-LICENSE` 与 `OINK-NOTICE`。
