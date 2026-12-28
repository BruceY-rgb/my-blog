import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../../", import.meta.url));
const output = join(root, ".hugo-studio/static");
const pages = {
  "use-state": "用 useState 切换页面",
  "mini-route": "一个能用的迷你路由",
  csr: "CSR 客户端渲染",
  playground: "互动代码实验室",
};

// Keep Sandpack out of Hugo's reading pages. All four entry points share one
// local bundle, requested only when a reader opens a demo or the playground.
export async function prepareEmbeds() {
  await build({
    absWorkingDir: root,
    entryPoints: ["scripts/studio/embeds/workbench.tsx"],
    outdir: join(output, "embed/assets"),
    format: "esm",
    target: "es2020",
    bundle: true,
    minify: true,
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
  });

  for (const [id, title] of Object.entries(pages)) {
    const standalone = id === "playground";
    const dir = join(output, standalone ? id : `embed/${id}`);
    const assets = standalone ? "../embed/assets" : "../assets";
    await mkdir(dir, { recursive: true });
    await writeFile(
      join(dir, "index.html"),
      `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>${title} · BruceY</title>
  <link rel="stylesheet" href="${assets}/workbench.css">
  <script type="module" src="${assets}/workbench.js"></script>
</head>
<body>
  <main id="workbench" data-demo="${id}"><noscript>请启用 JavaScript 运行示例。</noscript></main>
</body>
</html>
`,
    );
  }
}
