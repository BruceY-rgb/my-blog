# BruceY 本地预览

在仓库根目录运行 `bun run studio`，打开 [本地首页](http://127.0.0.1:1313/my-blog/)。服务只监听 127.0.0.1。端口被占用时可运行 `STUDIO_PORT=1314 bun run studio`。

首次在新环境运行，先安装 Hugo、Go、Node.js 和 Bun，然后执行 `bun install --frozen-lockfile`。本分支在 Hugo 0.170.1 和 0.173.1 上验证过，使用 Go 1.27.4、Node.js 22.12 以上和 Bun 1.3。首次构建会下载并校验 `go.mod`、`go.sum` 锁定的 OINK v1.9.2。可用 `HUGO_BIN` 指定 Hugo 可执行文件。

| 命令 | 用途 |
| --- | --- |
| `bun run studio` | 监听文章、示例和主题变更，在内存中预览 |
| `bun run studio:build` | 生成本地静态站点到 `.hugo-studio/public/` |
| `bun run studio:check` | 重新构建并检查文章、草稿、链接、图片、RSS、全文索引和示例入口 |

本地站点沿用 `/my-blog/` 前缀。原有 `bun run dev`、`bun run build` 和 Pages 工作流仍使用 Astro。上述 Studio 命令没有发布步骤。

## 写文章

继续编辑 `src/content/posts/**/*.md`。图片以文章目录为基准，兼容从 `source/_posts/` 读取的旧图片。新文章至少需要 `title` 和 `date`。保留已有文章的 `legacyPath`，新文章缺省按日期和源文件路径生成网址。`published: false` 或 `draft: true` 可隐藏文章。旧文的两个待补日期和三条无正文记录沿用原来的网址。

可用 `topic` 指定专题，用 `studioCover` 选择 0 到 7 的封面。已有文章按 `scripts/studio/covers.json` 保留原型的图案。精选顺序见 `scripts/studio/content.mjs` 的 `picks`。脚本读取原文并将 Hugo 文章包生成在 `.hugo-studio/content/`，请在源文件中编辑。调整构建脚本后重启预览。

## 维护入口

- `hugo.yaml` 配置 Hugo 模块、内容挂载、Markdown、分类和输出。OINK 提供 Markdown 渲染钩子、博客集合、Chroma 高亮样式、搜索索引、RSS、站点地图和页面元数据。
- `studio/layouts/_partials/studio/` 中的模板生成首页、归档、收藏、文章与分类页。关于页在 `about.html`。页面初始内容由 Hugo 输出，浏览器脚本负责筛选、收藏、搜索、目录联动和复制。
- `studio/assets/` 包含界面样式和脚本。搜索按需加载 OINK 索引，并按 UTF-8 字节偏移定位小节。`studio/layouts/_partials/search/index-array.txt` 兼容 Hugo 0.170 的 JSON 输出，升级 OINK 时应复测。
- `scripts/studio/embed.mjs` 通过 esbuild 单独打包原有 Sandpack 示例。代码编辑器和站内图片使用本地资源。点击加载示例后，运行预览需要连接 Sandpack，原文中的外部图片也需要联网。
- `studio/static/art/` 保存八张封面。字标使用 Bricolage Grotesque，许可见 `studio/static/fonts/OFL.txt`。OINK 的许可和声明见本目录的 `OINK-LICENSE` 与 `OINK-NOTICE`。
