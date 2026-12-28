import type { SandpackFiles } from "@codesandbox/sandpack-react";
import type { SandpackPlaygroundProps } from "../../components/react/SandpackPlayground";

const files: SandpackFiles = {
  "/index.html": {
    active: true,
    code: `<!-- index.html -->
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <title>我的博客</title>
    <link rel="stylesheet" href="./style.css" />
  </head>
  <body>
    <!-- 这就是 CSR 的 HTML 全部内容：一个空容器 -->
    <div id="root"></div>
    <!-- 实际项目中这个 JS 文件通常几百 KB 到几 MB -->
    <script src="./app.js"></script>
  </body>
</html>`,
  },
  "/app.js": {
    code: `// app.js
// CSR：所有页面内容都由这个 JS 文件动态生成。
// 浏览器必须先下载、执行完毕，页面才会有内容。

// 用 setTimeout 模拟真实场景中 JS 包的下载和执行延迟。
setTimeout(() => {
  // innerHTML 和 textContent 类似，但可以插入 HTML 标签。
  document.getElementById("root").innerHTML =
    '<h1>我的博客</h1>' +
    '<div class="post">' +
      '<h2>学习前端的第一天</h2>' +
      '<p>今天学了 HTML、CSS 和 JavaScript，原来浏览器只认识这三样东西。</p>' +
      '<p>React 和 Vue 最终都会被编译成它们。</p>' +
      '<button class="btn" id="like-button">👍 点赞</button>' +
    '</div>';

  document.getElementById("like-button").addEventListener("click", () => {
    alert("点赞成功！");
  });
}, 2000);`,
  },
  "/style.css": {
    code: `/* style.css */
body {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  max-width: 600px;
  margin: 0 auto;
  padding: 20px;
  color: #333;
}

h1 {
  border-bottom: 2px solid #eee;
  padding-bottom: 8px;
}

.post { line-height: 1.8; }

.btn {
  margin-top: 12px;
  padding: 8px 20px;
  background: #4caf50;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
}

.btn:hover { background: #45a049; }`,
  },
};

export const csrRenderPlayground = {
  files,
  activeFile: "/index.html",
  visibleFiles: ["/index.html", "/app.js", "/style.css"],
  label: "原生 JavaScript · CSR",
  template: "static",
  customSetup: {
    entry: "/index.html",
  },
} satisfies SandpackPlaygroundProps;
