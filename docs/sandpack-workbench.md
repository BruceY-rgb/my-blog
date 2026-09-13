# Sandpack 互动代码工作台使用说明

`src/components/react/SandpackPlayground.tsx` 是博客内的互动代码工作台。它负责文件树、可编辑代码、运行预览、拖拽分栏和全屏；每篇文章或每个教学案例只需要提供自己的虚拟文件集。

## 快速添加一个新案例

1. 在 `src/data/sandpack/` 新建案例配置，例如 `counter.ts`，在这里定义 Sandpack 所需的 `files`。
2. 在 `src/pages/embed/` 新建嵌入页，例如 `counter.astro`，只导入案例配置并挂载工作台。
3. 用 `client:only="react"` 挂载 `SandpackPlayground`，并展开传入案例配置。
4. 在已迁移到 `src/content/posts/` 的 Markdown 文章中，以 iframe 指向该嵌入页。

推荐目录：

```text
src/data/sandpack/counter.ts      # 虚拟文件、入口、标签配置
src/pages/embed/counter.astro     # 独立嵌入页
src/content/posts/.../article.md  # 使用 iframe 的文章
```

示例 `src/data/sandpack/counter.ts`：

```ts
import type { SandpackFiles } from "@codesandbox/sandpack-react";
import type { SandpackPlaygroundProps } from "../../components/react/SandpackPlayground";

const files: SandpackFiles = {
  "/App.jsx": {
    active: true,
    code: `import { useState } from "react";

export default function App() {
  const [count, setCount] = useState(0);
  return <button onClick={() => setCount((value) => value + 1)}>计数：{count}</button>;
}`,
  },
  "/index.js": {
    code: `import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <StrictMode><App /></StrictMode>
);`,
  },
  "/styles.css": {
    code: `body { margin: 0; padding: 2rem; font-family: system-ui, sans-serif; }`,
  },
  "/public/index.html": {
    code: `<!doctype html><html lang="zh-CN"><body><div id="root"></div></body></html>`,
  },
};

export const counterPlayground = {
  files,
  activeFile: "/App.jsx",
  visibleFiles: ["/App.jsx", "/index.js", "/styles.css"],
  label: "React · 计数器",
} satisfies SandpackPlaygroundProps;
```

示例 `src/pages/embed/counter.astro`：

```astro
---
import SandpackPlayground from "../../components/react/SandpackPlayground";
import { counterPlayground } from "../../data/sandpack/counter";
import "../../styles/global.css";
---

<!doctype html>
<html lang="zh-CN">
  <body>
    <SandpackPlayground client:only="react" {...counterPlayground} />
  </body>
</html>
```

嵌入页可直接参考 `src/pages/embed/use-state.astro` 的完整 HTML、主题和全屏设置；上方示例只聚焦工作台配置。

## 文件配置规则

- `files` 的键是虚拟项目内的绝对路径，例如 `"/App.jsx"`、`"/components/Counter.jsx"`。
- `visibleFiles` 是读者可见的文件清单，会同时控制文件树与编辑器标签栏；未列出的模板文件不会显示。
- `activeFile` 必须是 `files` 中实际存在的路径。
- React 案例至少应提供 `"/index.js"`、组件入口和对应样式。`index.js` 请显式写 `import App from "./App.jsx"`，不要写 `"./App"`。
- 工作台会自动隐藏 React 模板自带的 `"/App.js"`。如果案例确实要使用 `App.js`，在 `files` 中声明同名文件即可覆盖该行为。
- 需要额外 npm 依赖、不同入口或不同运行环境时，传入 `customSetup` 与 `template`：

```astro
<SandpackPlayground
  client:only="react"
  template="react"
  customSetup={{
    dependencies: { "nanoid": "latest" },
    entry: "/index.js",
  }}
  files={files}
  activeFile="/index.js"
  visibleFiles={["/index.js", "/App.jsx"]}
  label="React · 自定义案例"
/>
```

## 在文章中嵌入

Astro 的普通 `.md` 文章不能直接运行 React 组件，因此以 iframe 嵌入独立页面。将以下内容放入 `src/content/posts/` 对应文章，路径按实际案例调整：

```html
<iframe
  src="/my-blog/embed/counter/"
  title="React 计数器互动代码演示"
  loading="lazy"
  allow="fullscreen"
  allowfullscreen
  width="100%"
  height="900"
  style="display: block; width: 100%; margin: 2rem 0; border: 1px solid #d7dbe0;"
></iframe>
```

`base` 当前是 `/my-blog/`；若以后更改站点部署路径，需要同步调整 iframe 的 `src`。

## 本地验证

每次新增案例后运行：

```bash
bun run check
bun run build
```

构建成功后，确认新嵌入页和对应文章 URL 都出现在构建输出中。
