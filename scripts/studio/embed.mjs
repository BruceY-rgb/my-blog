import { mkdir, writeFile, copyFile, readdir, rm } from "node:fs/promises";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../../", import.meta.url));
const output = join(root, ".hugo-studio/static");
const pages = {
  "use-state": "用 useState 切换页面",
  "mini-route": "一个能用的迷你路由",
  csr: "CSR 客户端渲染",
};

// Keep React, the editor and the Python runtime off the reading path.
export async function prepareEmbeds({ prune = false } = {}) {
  const assets = join(output, "embed/assets");
  const result = await build({
    absWorkingDir: root,
    entryPoints: ["workbench", "lab", "inline", "commands"].map(
      (name) => "scripts/studio/embeds/" + name + ".tsx",
    ),
    splitting: true,
    // CodeMirror checks extension identity. Sandpack brings its own nested copies.
    alias: Object.fromEntries(
      [
        "@codemirror/state",
        "@codemirror/view",
        "@codemirror/language",
        "@codemirror/commands",
        "@lezer/highlight",
        "@lezer/common",
      ].map((name) => [name, join(root, "node_modules", name)]),
    ),
    outdir: assets,
    metafile: prune,
    format: "esm",
    target: "es2020",
    bundle: true,
    minify: true,
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
  });

  // Hugo copies every file in this generated mount, including obsolete
  // hashed chunks left by watch mode. Keep the current build plus its lazy imports.
  if (prune) {
    const emitted = new Set(
      Object.keys(result.metafile.outputs).map((p) => basename(p)),
    );
    for (const name of await readdir(assets)) {
      if (/^(chunk|extra-grammars)-[A-Z0-9]{8}\.js$/.test(name) && !emitted.has(name))
        await rm(join(assets, name), { force: true });
    }
  }

  // Hugo now owns /playground/. Retire the previous generated entry point.
  await rm(join(output, "playground/index.html"), { force: true });
  const python = join(output, "embed/python");
  await mkdir(python, { recursive: true });
  for (const file of [
    "pyodide.js",
    "pyodide.asm.js",
    "pyodide.asm.wasm",
    "python_stdlib.zip",
    "pyodide-lock.json",
  ]) {
    await copyFile(join(root, "node_modules/pyodide", file), join(python, file));
  }

  for (const [id, title] of Object.entries(pages)) {
    const dir = join(output, "embed", id);
    const assets = "../assets";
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
