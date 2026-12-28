import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, watch, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { prepareContent } from "./content.mjs";
import { prepareEmbeds } from "./embed.mjs";
import { startLabServer } from "./lab-server.mjs";
import { articleWriter, listArticleLabs } from "./lab-article.mjs";

process.chdir(resolve(import.meta.dirname, "../.."));
const serve = process.argv[2] === "serve";
const port = Number(process.env.STUDIO_PORT || 1313);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("Invalid STUDIO_PORT");

function writeChanged(file, data) {
  if (existsSync(file) && readFileSync(file, "utf8") === data) return;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
}

const routes = new Map();
async function updatePosts() {
  const { published, images, articles } = await prepareContent();
  routes.clear();
  for (const [url, article] of articles) routes.set(url, article);
  writeChanged(
    ".hugo-studio/static/embed/labs.json",
    JSON.stringify(listArticleLabs(routes)) + "\n",
  );
  const removed = JSON.parse(readFileSync("src/data/legacy-redirects.json", "utf8"));
  const aliases = ["posts/", "blog/", ...removed.map(({ from }) => from + "/")];
  for (let i = 1; i <= Math.ceil(published / 10); i++) aliases.push("page/" + i + "/");
  writeChanged(
    ".hugo-studio/content/blog/_index.md",
    "---\ntitle: 归档\nurl: archives/\naliases: " + JSON.stringify(aliases) + "\n---\n",
  );
  console.log("Studio · " + published + " 篇公开文章 · " + images + " 个图片文件");
}

// The previous generator kept spaces and escaped / in term paths.
const termPaths = {
  tags: [
    "Agent Benchmark",
    "Agents Ignore",
    "Deep Learning",
    "Diagnostic Benchmark",
    "Entity Resolution",
    "Environmental Curiosity",
    "LLM Agent",
    "Multi-tool workflows",
    "Observation Contracts",
    "Tool Calling Safety",
    "Tool Use",
    "agent loop",
    "claude code",
    "excessive reward tuning",
    "单/双链表",
  ],
  categories: ["Agent Harness", "Agentic AI", "claude code"],
};
for (const [section, terms] of Object.entries(termPaths)) {
  for (const term of terms) {
    const path = join(
      ".hugo-studio/static",
      section,
      term.replaceAll("/", "--slash--"),
      "index.html",
    );
    const dest = "../" + term.replaceAll(" ", "-") + "/";
    writeChanged(
      path,
      '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=' +
        dest +
        '"><a href="' +
        dest +
        '">' +
        term +
        "</a>\n",
    );
  }
}
await updatePosts();
await prepareEmbeds({ prune: !serve });
const host = "127.0.0.1";
const api = serve
  ? await startLabServer({
      root: process.cwd(),
      origin: "http://" + host + ":" + port,
      replaceInArticle: articleWriter(routes),
      listLabs: () => listArticleLabs(routes),
    })
  : null;
const args = serve
  ? [
      "server",
      "--bind",
      host,
      "--port",
      String(port),
      "--baseURL",
      "http://" + host + ":" + port + "/my-blog/",
      "--disableFastRender",
      "--renderToMemory",
      // Rebuild on disk edits, but never reload other open, unsaved editors.
      "--disableLiveReload",
    ]
  : ["--cleanDestinationDir"];
const child = spawn(process.env.HUGO_BIN || "hugo", args, {
  stdio: "inherit",
  env: api ? { ...process.env, HUGO_PARAMS_LABAPI: api.url } : process.env,
});
const watchers = [];
if (serve) {
  // Hugo watches its mounts. Refresh the generated mounts on source edits.
  for (const [paths, refresh] of [
    [
      ["src/content/posts", "source/_posts", "src/data/legacy-redirects.json"],
      updatePosts,
    ],
    [
      [
        "src/data/sandpack",
        "src/components/react",
        "src/styles/sandpack-workbench.css",
        "scripts/studio/embeds",
      ],
      prepareEmbeds,
    ],
  ]) {
    let timer;
    for (const root of paths) {
      const watcher = watch(root, { recursive: true }, () => {
        clearTimeout(timer);
        timer = setTimeout(() => refresh().catch(console.error), 220);
      });
      watcher.on("error", (error) => {
        watcher.close();
        console.warn("无法监听 " + root + "，编辑后需重启预览", error.message);
      });
      watchers.push(watcher);
    }
  }
}
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => child.kill(signal));
child.on("error", (err) => {
  console.error("Hugo 启动失败", err.message);
});
child.on("close", async (code) => {
  await api?.close();
  for (const watcher of watchers) watcher.close();
  process.exitCode = code ?? 1;
});
