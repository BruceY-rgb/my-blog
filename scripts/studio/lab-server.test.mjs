import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { startLabServer } from "./lab-server.mjs";
import { formatLab } from "./lab-markdown.mjs";
import { articleWriter, renderLabs, listArticleLabs } from "./lab-article.mjs";
import { publishedRoutes } from "./content.mjs";

const origin = "http://127.0.0.1:1313";
const list = { action: "list" };
const example = {
  title: "前缀和",
  code: "print(sum([1, 2, 3]))\n",
  language: "python",
  notes: "区间求和\n测试 <script> 与 [链接]",
  stdin: "3\n1 2 3\n",
};
const save = (entry, revision) => ({ action: "save", entry, revision });

async function fixture(
  t,
  replaceInArticle = () => assert.fail("意外调用文章编辑器"),
  listLabs,
) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(tmpdir(), "brucey-lab-")));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const service = await startLabServer({ origin, root, replaceInArticle, listLabs });
  t.after(service.close);
  const url = new URL(service.url);
  assert.equal(url.hostname, "127.0.0.1");
  assert.match(url.pathname, /^\/lab\/[a-f0-9]{64}$/);
  const send = (payload, { method = "POST", headers, target = url } = {}) =>
    new Promise((resolve, reject) => {
      const options = {
        method,
        headers: { origin, "content-type": "application/json", ...headers },
      };
      const req = request(target, options, (res) => {
        let content = "";
        res.setEncoding("utf8");
        res.on("data", (s) => (content += s));
        res.on("end", () => {
          try {
            resolve({
              status: res.statusCode,
              headers: res.headers,
              data: content && JSON.parse(content),
            });
          } catch (error) {
            reject(error);
          }
        });
      });
      req.on("error", reject);
      req.end(typeof payload === "string" ? payload : JSON.stringify(payload));
    });
  return {
    root,
    send,
    url,
    dir: path.join(root, "studio", "notebooks"),
    posts: path.join(root, "src", "content", "posts"),
  };
}

test("requires the random route, preview origin, literal Host and JSON POST", async (t) => {
  const { root, send, url } = await fixture(t);
  const preflight = {
    method: "OPTIONS",
    headers: {
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "Content-Type",
    },
  };
  const allowed = await send(undefined, preflight);
  assert.equal(allowed.status, 204);
  assert.equal(allowed.headers["access-control-allow-origin"], origin);
  assert.equal(allowed.headers["access-control-allow-methods"], "POST");
  const other = await send(list, { headers: { origin: "http://127.0.0.1:1314" } });
  assert.equal(other.status, 403);
  assert.equal(other.headers["access-control-allow-origin"], undefined);
  for (const [params, status] of [
    [{ target: new URL("/lab/guess", url) }, 404],
    [{ headers: { origin: "null" } }, 403],
    [{ headers: { host: "localhost:" + url.port } }, 403],
    [{ method: "GET" }, 405],
    [
      {
        method: "OPTIONS",
        headers: {
          ...preflight.headers,
          "Access-Control-Request-Headers": "Authorization",
        },
      },
      403,
    ],
    [{ headers: { "content-type": "text/plain" } }, 415],
    [{ headers: { "content-encoding": "gzip" } }, 415],
  ])
    assert.equal((await send(undefined, params)).status, status);
  assert.equal((await send("{")).status, 400);
  assert.equal((await send({ action: "delete" })).status, 400);
  assert.equal((await send({ action: "labs" })).status, 403);
  assert.equal((await send("x".repeat(1024 * 1024 + 1))).status, 413);
  assert.deepEqual((await send(list)).data, { entries: [] });
  assert.deepEqual(fs.readdirSync(root), []);
  await assert.rejects(
    startLabServer({ root, origin: "https://example.org" }),
    /本机预览/,
  );
});

test("standalone files round-trip, preserve user prose, CRLF and the final newline", async (t) => {
  const { send, dir } = await fixture(t);
  const input = { ...example, id: randomUUID() };
  const result = await send(save(input));
  assert.equal(result.status, 200, JSON.stringify(result.data));
  const { entry } = result.data;
  assert.deepEqual(entry, { ...input, revision: entry.revision });
  const file = path.join(dir, entry.id + ".md");
  const source = "# 前缀和\n\n" + formatLab({ ...example, id: "main" }) + "\n";
  assert.equal(fs.readFileSync(file, "utf8"), source);
  assert.deepEqual((await send(list)).data.entries, [entry]);
  assert.equal((await send(save(input))).status, 409);
  const prefix = "\uFEFF# 前缀和\r\n\r\n手工前言\r\n\r\n";
  const suffix =
    "\r\n\r\n## 附录\r\n\r\n" +
    formatLab({ ...example, id: "other" }).replaceAll("\n", "\r\n");
  const manual =
    prefix + formatLab({ ...example, id: "main" }).replaceAll("\n", "\r\n") + suffix;
  fs.writeFileSync(file, manual);
  assert.equal((await send(save(input, entry.revision))).status, 409);
  assert.equal(fs.readFileSync(file, "utf8"), manual);
  const [refreshed] = (await send(list)).data.entries;
  const changed = {
    ...input,
    title: "$1 新标题",
    code: "print(7)",
    notes: "",
    stdin: "",
  };
  const updated = await send(save(changed, refreshed.revision));
  assert.equal(updated.status, 200, JSON.stringify(updated.data));
  assert.equal(
    fs.readFileSync(file, "utf8"),
    prefix.replace("前缀和", changed.title) +
      formatLab({ ...changed, id: "main" }).replaceAll("\n", "\r\n") +
      suffix,
  );
  assert.deepEqual((await send(list)).data.entries, [updated.data.entry]);
  fs.unlinkSync(file);
  assert.equal((await send(save(input, updated.data.entry.revision))).status, 409);
  assert.deepEqual(fs.readdirSync(dir), []);
});

test("only one concurrent revision wins and a broken sibling stays untouched", async (t) => {
  const { send, dir } = await fixture(t);
  const { entry } = (await send(save(example))).data;
  const attempts = await Promise.all(
    ["A", "B"].map((code) => send(save({ ...entry, code }, entry.revision))),
  );
  assert.deepEqual(attempts.map((r) => r.status).sort(), [200, 409]);
  const winner = attempts.find((r) => r.status === 200).data.entry;
  const id = randomUUID();
  const file = path.join(dir, id + ".md");
  fs.writeFileSync(file, "# unrelated\n\nplain text\n");
  fs.writeFileSync(path.join(dir, "notes.md"), "# 手写文档\n");
  assert.deepEqual((await send(list)).data.entries, [winner]);
  assert.equal((await send(save({ ...example, id }))).status, 409);
  assert.equal(fs.readFileSync(file, "utf8"), "# unrelated\n\nplain text\n");
  assert.equal(fs.readdirSync(dir).length, 3);
});

test("invalid records cannot create files, standalone Markdown may hold shortcodes", async (t) => {
  const { send, dir } = await fixture(t);
  for (const changes of [
    { id: "../file" },
    { id: null },
    { title: "  " },
    { title: "x\n# hi" },
    { language: "py lab=unsafe" },
    { notes: "\0" },
    { code: "\x1B[33m" },
    { stdin: {} },
    { code: "\uD800" },
  ])
    assert.equal((await send(save({ ...example, ...changes }))).status, 400);
  assert.equal(fs.existsSync(dir), false);
  const code = '{{< figure src="sample.png" >}}';
  const result = await send(save({ ...example, code, language: "markdown" }));
  assert.equal(result.status, 200, JSON.stringify(result.data));
  assert.equal((await send(list)).data.entries[0].code, code);
});

test("adjacent handwritten input cannot be absorbed when removing the note", async (t) => {
  const { send, dir } = await fixture(t);
  const { entry } = (await send(save({ ...example, stdin: "" }))).data;
  const file = path.join(dir, entry.id + ".md");
  const source = fs.readFileSync(file, "utf8") + "\n~~~text stdin\nmanual\n~~~\n";
  fs.writeFileSync(file, source);
  const [now] = (await send(list)).data.entries;
  assert.equal((await send(save({ ...now, notes: "" }, now.revision))).status, 409);
  assert.equal(fs.readFileSync(file, "utf8"), source);
});

const project = {
  ...example,
  code: "from stats import total\nprint(total())",
  entry: "main.py",
  files: [{ path: "stats.py", code: "def total():\n    return 6\n" }],
};

test("多文件笔记保留所有文件、允许显式删除，旧版编辑器不能误删", async (t) => {
  const { send, dir } = await fixture(t);
  for (const files of [
    null,
    [null],
    [{ path: "../x.py", code: "pass" }],
    [{ path: "x.py", code: "\0" }],
  ]) {
    assert.equal((await send(save({ ...project, files }))).status, 400);
  }
  assert.equal(fs.existsSync(dir), false);
  const source = {
    ...project,
    files: [...project.files, { path: "notes.py", code: "# {{< note >}}" }],
  };
  const { entry } = (await send(save(source))).data;
  const file = path.join(dir, entry.id + ".md");
  const raw = fs.readFileSync(file, "utf8");
  assert.equal(
    raw,
    "# 前缀和\n\n" +
      formatLab({ ...source, id: "main" }, { allowShortcodes: true }) +
      "\n",
  );
  assert.deepEqual(entry.files, source.files);
  assert.deepEqual((await send(list)).data.entries, [entry]);
  assert.equal(
    (await send(save({ ...example, id: entry.id }, entry.revision))).status,
    409,
  );
  assert.equal(fs.readFileSync(file, "utf8"), raw);
  const changed = await send(
    save({ ...entry, code: "pass", files: [] }, entry.revision),
  );
  assert.equal(changed.status, 200, JSON.stringify(changed.data));
  assert.deepEqual(changed.data.entry.files, []);
  assert.match(fs.readFileSync(file, "utf8"), /lab=main file=main\.py/);
});

test("多文件文章只索引一个实验，修改辅助文件更新版本，保留 CRLF 和相邻内容", async (t) => {
  const url = "/my-blog/2026/01/01/demo/";
  const route = { file: "demo.md", article: "示例", date: "2026-01-01" };
  const routes = new Map([[url, route]]);
  const { send, posts } = await fixture(t, articleWriter(routes), () =>
    listArticleLabs(routes),
  );
  fs.mkdirSync(posts, { recursive: true });
  const file = path.join(posts, route.file);
  const format = (value) => formatLab({ ...value, id: "sum" }).replaceAll("\n", "\r\n");
  const prefix = "\uFEFF---\r\ntitle: 示例\r\n---\r\n\r\n## 求和\r\n\r\n";
  const suffix = "\r\n\r\n~~~python\r\npass\r\n~~~\r\n";
  const original = prefix + format(project) + suffix;
  fs.writeFileSync(file, original);
  const { body, experiments } = renderLabs(original, { route: url });
  assert.equal(experiments.length, 1);
  assert.equal(experiments[0].entry, project.entry);
  assert.deepEqual(experiments[0].files, project.files);
  assert.ok(body.includes(project.code) && body.endsWith(suffix));
  assert.ok(!body.includes("def total") && !body.includes("file="));
  const { key, revision } = experiments[0];
  const write = (entry) => send({ action: "article", url, key, revision, entry });
  assert.equal((await write(example)).status, 409);
  for (const code of ["{{< test >}}", "\0"]) {
    assert.equal(
      (await write({ ...project, files: [{ path: "mod.py", code }] })).status,
      400,
    );
  }
  assert.equal(fs.readFileSync(file, "utf8"), original);
  const updated = {
    ...project,
    entry: "src/run.py",
    files: [{ path: "src/stats.py", code: "# ```\ndef total():\n    return 7" }],
  };
  const response = await write(updated);
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(fs.readFileSync(file, "utf8"), prefix + format(updated) + suffix);
  const [row] = (await send({ action: "labs" })).data.entries;
  assert.equal(row.entry, updated.entry);
  assert.deepEqual(row.files, updated.files);
  assert.equal(row.revision, response.data.revision);
  const external = fs.readFileSync(file, "utf8").replace("return 7", "return 8");
  fs.writeFileSync(file, external);
  const stale = await send({
    action: "article",
    url,
    ...response.data,
    entry: updated,
  });
  assert.equal(stale.status, 409);
  assert.equal(fs.readFileSync(file, "utf8"), external);
});

test("删除笔记不能把相邻的 file 围栏并入实验", async (t) => {
  const { send, dir } = await fixture(t);
  const { entry } = (await send(save({ ...project, stdin: "" }))).data;
  const file = path.join(dir, entry.id + ".md");
  const raw = fs.readFileSync(file, "utf8") + "\n~~~python file=other.py\npass\n~~~\n";
  fs.writeFileSync(file, raw);
  const [fresh] = (await send(list)).data.entries;
  assert.equal((await send(save({ ...fresh, notes: "" }, fresh.revision))).status, 409);
  assert.equal(fs.readFileSync(file, "utf8"), raw);
});

test("without an injected route resolver article writes are disabled", async (t) => {
  const { send } = await fixture(t, null);
  assert.equal((await send({ action: "article" })).status, 403);
});

test("refuses symlinked directories, linked files and paths outside notebooks", async (t) => {
  const { send, dir, root } = await fixture(t);
  const outside = path.join(root, "private");
  fs.mkdirSync(outside);
  fs.symlinkSync(outside, path.join(root, "studio"));
  assert.equal((await send(save(example))).status, 403);
  assert.equal((await send(list)).status, 403);
  assert.deepEqual(fs.readdirSync(outside), []);
  fs.unlinkSync(path.join(root, "studio"));
  fs.mkdirSync(dir, { recursive: true });
  const real = path.join(outside, "example.md");
  fs.writeFileSync(real, "# Private\n\n" + formatLab({ ...example, id: "main" }));
  for (const link of [fs.symlinkSync, fs.linkSync]) {
    const id = randomUUID();
    const candidate = path.join(dir, id + ".md");
    link(real, candidate);
    assert.deepEqual((await send(list)).data.entries, []);
    assert.equal((await send(save({ ...example, id }))).status, 403);
    fs.unlinkSync(candidate);
  }
});

test("article edits target only a verified source, rejecting stale, escaped or linked targets", async (t) => {
  let file;
  let calls = 0;
  const original = "# 原文\n\nold\n";
  const updated = "# 原文\n\nnew\n";
  const payload = {
    action: "article",
    url: "/my-blog/2025/01/01/demo/",
    key: "block:7",
    revision: "version",
    entry: { code: "new", stdin: "", notes: "" },
  };
  const { send, root, posts } = await fixture(t, (arg) => {
    calls++;
    const { action, ...rest } = payload;
    assert.deepEqual(arg, { root, ...rest });
    return { file, original, updated, key: "lab:a", revision: "next" };
  });
  fs.mkdirSync(posts, { recursive: true });
  for (const unsafe of [
    { url: "/my-blog/%2e%2e/x" },
    { url: "/etc/x" },
    { key: "bad" },
    { revision: "" },
  ])
    assert.equal((await send({ ...payload, ...unsafe })).status, 400);
  assert.equal(calls, 0);
  const outside = path.join(root, "other.md");
  file = outside;
  fs.writeFileSync(file, original);
  assert.equal((await send(payload)).status, 403);
  file = path.join(posts, "alias.md");
  fs.symlinkSync(outside, file);
  assert.equal((await send(payload)).status, 403);
  file = path.join(posts, "dir", "other.md");
  fs.symlinkSync(root, path.dirname(file));
  assert.equal((await send(payload)).status, 403);
  assert.equal(fs.readFileSync(outside, "utf8"), original);
  file = path.join(posts, "note.md");
  fs.writeFileSync(file, original + "changed");
  assert.equal((await send(payload)).status, 409);
  assert.equal(fs.readFileSync(file, "utf8"), original + "changed");
  fs.writeFileSync(file, original);
  const result = await send(payload);
  assert.deepEqual(result.data, { key: "lab:a", revision: "next" });
  assert.equal(fs.readFileSync(file, "utf8"), updated);
  assert.equal((await send(payload)).status, 409);
});

test("ordinary fences stay display-only even with a valid legacy write target", async (t) => {
  const route = "/my-blog/2026/01/01/demo/";
  const routes = new Map([[route, { file: "demo.md", experiments: [] }]]);
  const { posts, send } = await fixture(t, articleWriter(routes));
  fs.mkdirSync(posts, { recursive: true });
  const file = path.join(posts, "demo.md");
  const fence = "~~~js\nexport function Link() { return <a />; }\n~~~";
  const source = "# 路由\n\n" + fence + "\n";
  fs.writeFileSync(file, source);
  assert.deepEqual(renderLabs(source, { route }), { body: source, experiments: [] });

  // Simulate a tab opened before writeback was restricted to explicit labs.
  const key = "block:0";
  const revision = createHash("sha256")
    .update(route + "\0" + key + "\0" + fence)
    .digest("hex");
  const result = await send({
    action: "article",
    url: route,
    key,
    revision,
    entry: example,
  });
  assert.equal(result.status, 409);
  assert.equal(fs.readFileSync(file, "utf8"), source);
});

test("writing an anonymous lab assigns an id and preserves unrelated edits", async (t) => {
  const route = "/my-blog/2026/01/01/测试/";
  const routes = new Map([
    [route, { file: "demo.md", article: "文章", date: "2026-01-01", experiments: [] }],
  ]);
  const { posts, send } = await fixture(t, articleWriter(routes), () =>
    listArticleLabs(routes),
  );
  fs.mkdirSync(posts, { recursive: true });
  const file = path.join(posts, "demo.md");
  const before = "---\ntitle: 文章\n---\n\n~~~python\nprint(0)\n~~~\n\n";
  const source = before + "~~~python lab\nprint(0)\n~~~\n";
  const { experiments, body } = renderLabs(source, { route });
  assert.ok(body.startsWith(before));
  assert.equal(experiments.length, 1);
  const { key, revision } = experiments[0];
  assert.equal(key, "block:1");
  const request = {
    action: "article",
    url: encodeURI(route),
    key,
    revision,
    entry: example,
  };
  const suffix = "\n\n外部编辑器补充的正文\n";
  fs.writeFileSync(file, source + suffix);
  assert.deepEqual((await send({ action: "labs" })).data.entries, []);
  const reply = await send(request);
  assert.equal(reply.status, 200, JSON.stringify(reply.data));
  assert.match(reply.data.key, /^lab:/);
  const block = formatLab({ ...example, id: reply.data.key.slice(4) });
  const expected = before + block + "\n" + suffix;
  assert.equal(fs.readFileSync(file, "utf8"), expected);
  assert.equal((await send(request)).status, 409);
  assert.equal(
    (
      await send({
        ...request,
        ...reply.data,
        entry: { ...example, code: "{{< test >}}" },
      })
    ).status,
    400,
  );
  assert.equal(fs.readFileSync(file, "utf8"), expected);
  const next = await send({
    ...request,
    ...reply.data,
    entry: { ...example, code: "print(2)" },
  });
  assert.equal(next.status, 200, JSON.stringify(next.data));
  assert.equal(next.data.key, reply.data.key);
  assert.notEqual(next.data.revision, reply.data.revision);
  const [current] = (await send({ action: "labs" })).data.entries;
  assert.equal(current.revision, next.data.revision);
  assert.equal(current.code, "print(2)");
  assert.equal(current.anchor, "lab-" + next.data.key.slice(4));
});

test("catalog includes only published labs and separates identical blocks across articles", async (t) => {
  const source = [
    "---",
    "title: 文章",
    "---",
    "",
    "# 不进入实验的正文",
    "",
    "~~~python",
    "ordinary()",
    "~~~",
    "",
    "## 3.4 **循环**与 `range`",
    "",
    "~~~python lab=loop",
    "print(input())",
    "~~~",
    "",
    "~~~text stdin",
    "开始",
    "~~~",
    "",
    "> [!NOTE]",
    "> 第一条笔记",
    "",
    "~~~js lab",
    "console.log('测试')",
    "~~~",
    "",
    "## 下一节",
    "",
    "~~~python lab=last",
    "pass",
    "~~~",
    "",
  ].join("\r\n");
  const article = (name, extra = {}) => {
    const url = "2026/01/01/" + name + "/";
    const { body, experiments } = renderLabs(source, { route: "/my-blog/" + url });
    assert.match(body, /id="lab-loop"/);
    assert.match(body, /id="lab--2"/);
    return {
      file: name + ".md",
      data: {
        title: "文章" + name,
        url,
        date: "2026-01-01T00:00:00+08:00",
        studiolabs: experiments,
        ...extra,
      },
    };
  };
  const routes = publishedRoutes([
    article("甲"),
    article("乙"),
    article("草稿", { draft: true }),
    article("计划发布", { publishDate: "2999-01-01" }),
    article("过期", { expiryDate: "2026-01-02" }),
  ]);
  const { posts, send } = await fixture(t, articleWriter(routes), () =>
    listArticleLabs(routes),
  );
  fs.mkdirSync(posts, { recursive: true });
  for (const value of routes.values())
    fs.writeFileSync(path.join(posts, value.file), source);
  assert.equal((await send(save(example))).status, 200);
  const rows = async () => (await send({ action: "labs" })).data.entries;
  const initial = await rows();
  assert.equal(initial.length, 6);
  assert.deepEqual(initial, listArticleLabs(routes));
  assert(!JSON.stringify(initial).includes("ordinary()"));
  const a = initial.filter((x) => x.article === "文章甲");
  const b = initial.filter((x) => x.article === "文章乙");
  assert.equal(a.length, 3);
  assert.equal(b.length, 3);
  assert.deepEqual(
    a.map((x) => x.title),
    ["循环与 range · loop", "循环与 range · 实验 2", "下一节"],
  );
  assert.deepEqual(
    a.map((x) => x.key),
    ["lab:loop", "block:2", "lab:last"],
  );
  assert.equal(a[0].url, encodeURI("/my-blog/2026/01/01/甲/"));
  assert.equal(a[0].stdin, "开始");
  assert.equal(a[0].notes, "第一条笔记");
  assert.equal(a[0].date, "2026-01-01");
  assert.notEqual(a[0].revision, b[0].revision);
  const payload = {
    action: "article",
    url: b[0].url,
    key: a[0].key,
    revision: a[0].revision,
    entry: example,
  };
  assert.equal((await send(payload)).status, 409);
  assert.deepEqual(await rows(), initial);
  const reply = await send({
    ...payload,
    url: a[1].url,
    key: a[1].key,
    revision: a[1].revision,
  });
  assert.equal(reply.status, 200, JSON.stringify(reply.data));
  const after = await rows();
  assert.deepEqual(
    after.filter((x) => x.article === "文章乙"),
    b,
  );
  const saved = after.find((x) => x.key === reply.data.key);
  assert.equal(saved.revision, reply.data.revision);
  assert.equal(saved.language, "js");
  assert.equal(saved.notes, example.notes);
  assert.equal(saved.anchor, "lab-" + reply.data.key.slice(4));
  assert.deepEqual(
    (await send(list)).data.entries.map((x) => x.title),
    [example.title],
  );
  const fresh = fs.readFileSync(path.join(posts, "甲.md"), "utf8");
  assert.deepEqual(
    renderLabs(fresh, { route: decodeURIComponent(saved.url) }).experiments,
    routes.get(decodeURIComponent(saved.url)).experiments,
  );
});
