# BruceY 本地预览

在仓库根目录运行 `bun run studio`，打开 [本地首页](http://127.0.0.1:1313/my-blog/)。服务只监听 127.0.0.1。端口被占用时可运行 `STUDIO_PORT=1314 bun run studio`。

首次在新环境运行，先安装 Hugo、Go、Node.js 和 Bun，然后执行 `bun install --frozen-lockfile`。本分支在 Hugo 0.170.1 和 0.173.1 上验证过，使用 Go 1.27.4、Node.js 22.12 以上和 Bun 1.3。首次构建会下载并校验 `go.mod`、`go.sum` 锁定的 OINK v1.9.2。可用 `HUGO_BIN` 指定 Hugo 可执行文件。

| 命令 | 用途 |
| --- | --- |
| `bun run studio` | 监听文章、示例和主题变更，在内存中预览 |
| `bun run studio:build` | 生成本地静态站点到 `.hugo-studio/public/` |
| `bun run studio:check` | 检查实验室类型和记录读写，重新构建并检查文章、草稿、链接、图片、RSS、搜索与示例 |

博客的生产地址是 [GitHub Pages](https://brucey-rgb.github.io/my-blog/)。预览服务会覆盖生产域名并保留 `/my-blog/` 前缀。推送到 `main` 时，Pages 工作流运行 `bun run studio:check`，通过后只发布 `.hugo-studio/public/`。本地检查不会发布。原 Astro 命令 `bun run dev` 和 `bun run build` 会执行旧内容迁移，编辑 Hugo 博客时请用上表中的 Studio 命令。

## 写文章

继续编辑 `src/content/posts/**/*.md`。图片以文章目录为基准，兼容从 `source/_posts/` 读取的旧图片。新文章至少需要 `title` 和 `date`。保留已有文章的 `legacyPath`，新文章缺省按日期和源文件路径生成网址。`published: false` 或 `draft: true` 可隐藏文章。旧文的两个待补日期和三条无正文记录沿用原来的网址。

可用 `topic` 指定专题。卡片、列表、命令面板和分享元数据优先使用文章头部的 `cover`，可填写 HTTPS 链接、相对文章的图片路径或 `/img/` 下的文件路径。外链按需由浏览器加载。无封面或图片加载失败时，卡片和列表回退到原型插画。用 `studioCover` 指定备用图案 0 到 7，已有文章的默认图案见 `scripts/studio/covers.json`。精选顺序见 `scripts/studio/content.mjs` 的 `picks`。脚本读取原文并将 Hugo 文章包生成在 `.hugo-studio/content/`，请在源文件中编辑。调整构建脚本后重启预览。

## 在文章里写代码实验

讲解代码时用普通 Markdown 代码块，三个反引号后只写语言名，如 `js`、`jsx` 或 `python`。页面保留高亮和复制。这类片段不会进入实验库，也不会显示编辑或运行按钮。依赖 React、JSX 或没有提供完整依赖的片段适合这样写。需要演示完整前端项目时可以使用文中的 Sandpack 示例。

想让读者动手改代码、运行或记笔记时，在正文顶格写代码围栏，在语言后加 `lab` 或 `lab=名称`。给 Python 和 JavaScript 实验提供可独立执行的代码。下面是带标准输入和笔记的完整示例，见 [Python 第二章](http://127.0.0.1:1313/my-blog/2026/03/13/Python/Chapter2/#lab-duration) 和[对应源文件](../src/content/posts/Python/Chapter2.md)。

````markdown
```python lab=duration
total = int(input())
print(divmod(total, 60))
```

```text stdin
125
```

> [!NOTE]
> 商是完整的分钟数，余数是剩下的秒数。
> 把输入改成 59 和 60，看看结果有什么不同。
````

- 推荐每段实验起一个稳定的名字。比如 `lab=duration` 可以通过 `#lab-duration` 直接定位。名字在同一篇文章内唯一，以英文字母开头，最多 64 个字符，可继续用字母、数字、连字符和下划线。
- `text stdin` 和 `> [!NOTE]` 都可省略。按代码、输入、笔记的顺序写，段间留一行空行，每行笔记都加 `>`。笔记作为文本展示。复杂排版、图片和链接可写在后面的正文里。要把紧随实验的普通提示和实验分开，可在中间多留一行空行。
- 临时试验可以只写 `python lab`，第一次写回时自动命名。想把已有片段改成实验，直接在 Markdown 里加上标记。列表、引用里的代码和带其他高亮属性的代码请保留普通写法。
- 「编辑」和「运行」在原位展开，「收起」保留本页的改动。⌘Enter 或 Ctrl+Enter 运行或停止。Python 使用本地 Pyodide 基础标准库，首次运行加载约 12 MB。JavaScript 支持 console.log、readline()、stdin 和顶层 await。运行限时 8 秒，输出上限 24,000 字符。其他语言可编辑和展示。只运行自己信任的代码。

### 多文件实验

在入口上写一次 `lab=名称`，其余文件各写一个 `file=相对路径`。代码围栏顶格写，彼此用一个空行隔开。入口默认叫 `main.py` 或 `main.js`。例如把下面两段一起粘贴进文章，就能运行并输出 `36`。

````markdown
```python lab=square
from tools import square

print(square(6))
```

```python file=tools.py
def square(n):
    return n * n
```
````

[第五章的圆面积示例](http://127.0.0.1:1313/my-blog/2026/04/11/Python/Chapter5/#lab-circle-area)展示了三层调用。入口从 `tools` 导入函数，`tools/__init__.py` 再从 `tools/math_tools.py` 导出它。[查看文章源码](../src/content/posts/Python/Chapter5.md#用包计算圆的面积)。

- 一组实验使用同一种语言，含入口最多 32 个文件。项目内的目录用 `/` 分隔。需要自定义入口时写 `python lab=square file=src/run.py`。输入和笔记放在最后一个文件之后。各个文件都保存在同一份 Markdown 里。
- 阅读时显示入口。点「编辑」或「运行」后可从文件树和标签页切换文件，每个文件有独立的撤销记录。工具栏可增加、重命名、删除文件。改名后要同步修改引用。复制只取当前标签的代码，运行和写回都作用于整个项目。窄屏点标签左边的图标展开目录。
- 通过实验室「新建项目」选择 [Python](http://127.0.0.1:1313/my-blog/playground/?new=project) 或 [JavaScript](http://127.0.0.1:1313/my-blog/playground/?new=project&template=js)。已有 Python 或 JavaScript 片段可在「导出与另存」里选「转为多文件项目」。要嵌入文章，选「复制为 Markdown」并粘贴到正文。实验库和 ⌘K 都支持搜索辅助文件的路径和代码。
- Python 支持项目模块、包内相对导入和运行环境自带的标准库。JavaScript 支持 `import { square } from "./math.js"`、再导出和字符串字面量的动态导入，通过 `console.log` 查看结果。暂不支持 JS 循环导入、变量路径、npm 依赖和联网。单文件 JavaScript 沿用原来的脚本执行方式，使用 ES 模块语法时请提供 `file=main.js` 或添加辅助文件。
- 打开文章时，入口高亮和本组源码随 HTML 提供。点击后才加载编辑器和样式，首次运行 Python 再加载 Pyodide，同一页面复用下载内容。每次运行创建独立的浏览器 Worker，项目文件不会被其他实验读取。GitHub Pages 只需提供静态资源。仓库读写依赖本机预览服务。

### Python 回显

每次运行都从一个新的 Python 环境开始。一个实验可以写多条语句，表达式会按执行顺序回显，字符串带引号，布尔值和浮点数保留 Python 的写法。赋值和 `None` 不回显。需要控制排版时仍可用 `print()`。例如依次执行 `True`、`2.0`、`"你好"`、`print("你好")` 会得到四行结果，分别为 `True`、`2.0`、`'你好'` 和 `你好`。

### 在文章里写文件树

在文章 Markdown 里用 OINK 的 `filetree` 围栏，每层缩进两个空格。目录以 `/` 结尾，行末可用 `#` 写说明。下面的示例可放在 [Python 第二章](../src/content/posts/Python/Chapter2.md) 的实验前，点击文件名能定位到同一篇文章中已有的两个实验。

````markdown
```filetree {title="练习目录"}
exercises/
  [duration.py](#lab-duration)      # 时长转换
  [projectile.py](#lab-projectile)  # 斜抛运动
```
````

目录可以折叠，默认展开。写成 `exercises/ {open=false}` 可让它默认收起。只展示结构时直接写文件名，也可以粘贴带 `├──` 和 `└──` 的目录树。文件名是显示标签，实际代码仍写在对应的 `python lab=duration` 等代码块中。目录不会创建文件，也不会让多个实验共享变量或相互导入。

## 实验库和搜索

打开[代码实验室](http://127.0.0.1:1313/my-blog/playground/)可看到所有公开文章中顶格写的 `lab`、`lab=名称` 代码块，以及本地仓库中的独立笔记和浏览器草稿。标题取最近的小节名。实验以文章地址和块标识区分，不同文章可以使用相同的标识。没有名称的实验第一次写回时会自动命名。

- 在「所有语言」和「来源文章」中组合筛选，也可搜索标题、文章名、代码、标识、输入和笔记。多个关键词用空格分隔。点击标题进入编辑，点击来源文章可定位到正文代码块。返回实验库时保留筛选。
- 编辑文章实验时，标题和语言由原文决定。点击「写回文章」或按 ⌘S / Ctrl+S，只改对应实验的全部文件、输入和笔记。未同步修改保留为本机草稿。文件已变更时会拒绝覆盖，可以先另存副本。
- 独立笔记、本机草稿不会进入静态站点的文章实验索引。已同步的本机副本从汇总列表中折叠，仍可在「本机记录」管理、备份或恢复。

## 保存到哪里

| 操作 | 保存位置 |
| --- | --- |
| 在文章中点「写回文章」 | 只更新 `src/content/posts/` 下对应文章的这一组文件、标准输入和笔记。以后发布文章时也会展示这些内容。 |
| 在文章中点「另存笔记」 | 在 `studio/notebooks/<UUID>.md` 新建一份独立笔记，原文保持不变。再次点「更新笔记」会更新这份副本。 |
| 在[实验室](http://127.0.0.1:1313/my-blog/playground/)点「保存到仓库」 | 同一目录下的独立 Markdown 文件，能在「独立笔记」搜索并重新打开。文件以一级标题和 `lab=main` 代码块开头。 |
| 实验室的「本机记录」 | 当前浏览器的草稿，自动保存在当前来源的 localStorage。可从 JSON 备份或恢复。运行结果和来源链接仅保留在本机记录或导出文件里。 |

用 `bun run studio` 打开本地预览才有仓库写入入口。编辑时按 ⌘S 或 Ctrl+S 会执行所在编辑器的主保存操作。文章内的临时修改在离开前请主动保存。原有浏览器草稿可在原浏览器、同一个端口逐条打开并点「保存到仓库」。这只改动本地文件，不自动执行 Git 提交、推送或发布。独立笔记不进入 Hugo 站点，若提交到公开仓库仍会被看见。

保存时会校验对应代码块或笔记的版本。遇到冲突，先另存副本再刷新。预览服务监听源文件并重新构建，为保护打开的编辑器，不自动刷新页面。外部编辑或重启服务后请手动刷新。静态站点可编辑、运行和复制 Markdown，没有本地写入服务。

3 个前端项目经 Sandpack 联网预览，编辑内容会发送到其运行环境，请勿输入敏感数据。收起再展开保留编辑，关闭页面前可把当前文件另存为仓库笔记。这些 Sandpack 示例的其余文件不会自动保存。

## 搜索

按 ⌘K 或 Ctrl+K，或者点搜索图标，打开 kbar。可搜索文章、实验代码和笔记，选中实验直接进入编辑器。独立仓库笔记只在本地服务中可搜。也可选导航与主题命令。用方向键选择、回车执行、Esc 关闭。按 / 可以直接在页面内搜索。

## 维护入口

- `hugo.yaml` 配置 Hugo 模块、内容挂载、Markdown、分类和输出。OINK 提供 Markdown 渲染钩子、博客集合、Chroma 高亮样式、搜索索引、RSS、站点地图和页面元数据。
- `studio/layouts/_partials/studio/` 中的模板生成首页、归档、收藏、文章与分类页。关于页的中文简介在 `studio/content/about/index.md`，根据 al-folio 个人主页的公开简介与研究方向整理，由 `about.html` 渲染。页面初始内容由 Hugo 输出，浏览器脚本负责筛选、收藏、搜索、目录联动和复制。
- `studio/assets/` 包含界面样式和脚本。搜索按需加载 OINK 索引，并按 UTF-8 字节偏移定位小节。`studio/layouts/_partials/search/index-array.txt` 兼容 Hugo 0.170 的 JSON 输出，升级 OINK 时应复测。
- `scripts/studio/embed.mjs` 通过 esbuild 单独打包命令栏、实验室和 Sandpack 示例，实验室代码位于 `scripts/studio/embeds/`。代码编辑器和站内图片使用本地资源。点击加载示例后，运行预览需要连接 Sandpack，原文中的外部图片也需要联网。
- `studio/static/art/` 保存八张封面。字标使用 Bricolage Grotesque，许可见 `studio/static/fonts/OFL.txt`。OINK 的许可和声明见本目录的 `OINK-LICENSE` 与 `OINK-NOTICE`。
