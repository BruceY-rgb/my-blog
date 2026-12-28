// Local preview only. No file path from the browser is ever used as a filename.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import fs from "node:fs";
import { directory, current, writeAtomic, fail, conflict, utf8 } from "./lab-files.mjs";
import { createServer } from "node:http";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { formatLab, parseLabs } from "./lab-markdown.mjs";

const host = "127.0.0.1";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const maxBody = 1024 * 1024;
const revision = (source) => createHash("sha256").update(source).digest("hex");
function text(value, limit, multiline = false) {
  if (
    typeof value !== "string" ||
    !value.isWellFormed() ||
    /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/.test(value) ||
    (!multiline && /[\r\n\t\u2028\u2029]/.test(value))
  )
    fail(400, "文本格式不正确，或含无效的控制字符。");
  if (value.length > limit) fail(413, "内容过长，请分成多条记录。");
  return multiline ? value.replace(/\r\n?/g, "\n") : value;
}

function fields(entry) {
  const data = {
    code: text(entry?.code, 512 * 1024, true),
    stdin: text(entry?.stdin, 128 * 1024, true),
    notes: text(entry?.notes, 128 * 1024, true),
  };
  if (entry.entry !== undefined || entry.files !== undefined) {
    if (!Array.isArray(entry.files)) fail(400, "请提供项目文件列表。");
    data.entry = text(entry.entry, 160);
    data.files = entry.files.map((file) => ({
      path: text(file?.path, 160),
      code: text(file?.code, 512 * 1024, true),
    }));
  }
  return data;
}

// Standalone notebooks stay outside Hugo's mounts. They can contain a literal
// shortcode in a learning example. Article updates never opt into this.
const standalone = { allowShortcodes: true };
function notebook(id, source) {
  const heading = /^\uFEFF?# ([^\r\n]+)(\r?\n)[ \t]*\r?\n/.exec(source);
  if (!heading?.[1].trim()) fail(409, "无法识别笔记标题。");
  let block;
  try {
    block = parseLabs(source, standalone).find((b) => b.marked && b.id === "main");
  } catch {
    fail(409, "无法解析现有笔记，请检查 Markdown 格式。");
  }
  if (!block || !block.language) fail(409, "找不到笔记的主代码块。");
  const entry = {
    id,
    title: text(heading[1], 240),
    language: block.language,
    ...fields(block),
    revision: revision(source),
  };
  return { entry, block, newline: heading[2] };
}

const notebooks = path.join("studio", "notebooks");
function list(root) {
  const dir = directory(root, notebooks);
  const records = [];
  if (dir) {
    for (const name of fs.readdirSync(dir)) {
      const id = name.slice(0, -3);
      if (!name.endsWith(".md") || !uuid.test(id)) continue;
      try {
        const record = current(path.join(dir, name));
        if (record)
          records.push({
            updated: record.updated,
            entry: notebook(id, record.source).entry,
          });
      } catch (error) {
        // Ignore unrelated files and broken individual records, not disk errors.
        if (!error.status && error.code !== "ENOENT") throw error;
      }
    }
  }
  records.sort((a, b) => b.updated - a.updated);
  return { entries: records.map(({ entry }) => entry) };
}

function save(root, { entry, revision: expected }) {
  const data = fields(entry);
  const id = entry.id === undefined ? randomUUID() : entry.id;
  if (typeof id !== "string" || !uuid.test(id)) fail(400, "笔记标识无效。");
  const title = text(entry.title, 240).trim();
  if (!title) fail(400, "请填写笔记标题。");
  const language = text(entry.language, 40) || "text";
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_+#.-]{0,39}$/.test(language))
    fail(400, "语言名称无效。");
  let markdown;
  try {
    markdown = formatLab({ id: "main", language, ...data }, standalone);
  } catch (error) {
    fail(400, error.message);
  }
  const dir = directory(root, notebooks, true);
  const file = path.join(dir, id + ".md");
  const source = current(file)?.source ?? null;
  if (source === null ? expected !== undefined : revision(source) !== expected)
    fail(409, conflict);

  const previous = source === null ? null : notebook(id, source);
  if (previous?.block.files && data.files === undefined)
    fail(409, "当前编辑器未提供项目文件，请刷新页面后重试。");
  const newline = previous?.newline ?? "\n";
  const formatted = markdown.replaceAll("\n", newline);
  // Preserve the BOM, extra prose, other blocks and trailing whitespace.
  const prefix = previous
    ? source
        .slice(0, previous.block.start)
        .replace(/^(\uFEFF?# )[^\r\n]+/, (_, marker) => marker + title)
    : "# " + title + "\n\n";
  const updated =
    prefix + formatted + (previous ? source.slice(previous.block.end) : "\n");
  const parsed = notebook(id, updated);
  if (
    parsed.block.start !== prefix.length ||
    parsed.block.end !== prefix.length + formatted.length ||
    !isDeepStrictEqual(fields(parsed.entry), data)
  )
    fail(409, "笔记与相邻内容无法区分，请调整 Markdown 分隔后重试。");
  writeAtomic(root, file, source, updated);
  return { entry: parsed.entry };
}

function article(root, replace, request) {
  if (typeof replace !== "function") fail(403, "本次预览未启用文章写回。");
  const url = text(request.url, 2048);
  const key = text(request.key, 80);
  const version = text(request.revision, 256);
  let decoded;
  try {
    decoded = decodeURIComponent(url);
  } catch {
    fail(400, "文章地址无效。");
  }
  if (
    !decoded.startsWith("/my-blog/") ||
    /[\\?#\x00-\x1f]|\/\/|\/\.{1,2}(?:\/|$)/.test(decoded) ||
    !/^(?:lab:[a-zA-Z][\w-]{0,63}|block:\d+)$/.test(key) ||
    !version
  )
    fail(400, "文章地址、版本或代码块标识无效。");
  const posts = directory(root, path.join("src", "content", "posts"));
  if (!posts) fail(404, "找不到文章目录。");
  const change = replace({
    root,
    url,
    key,
    revision: version,
    entry: fields(request.entry),
  });
  const { file, original, updated } = change;
  if (
    !path.isAbsolute(file) ||
    file !== path.normalize(file) ||
    !file.startsWith(posts + path.sep) ||
    !file.endsWith(".md") ||
    typeof original !== "string" ||
    typeof updated !== "string"
  )
    fail(403, "只允许修改文章目录中的 Markdown 源文件。");
  writeAtomic(root, file, original, updated);
  change.onSaved?.();
  return { revision: change.revision, key: change.key };
}

async function body(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > maxBody) fail(413, "请求超过 1 MiB。");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(utf8.decode(Buffer.concat(chunks)));
  } catch {
    fail(400, "请求内容不是有效的 JSON。");
  }
}

export async function startLabServer({ origin, root, replaceInArticle, listLabs }) {
  const site = new URL(origin);
  if (site.origin !== origin || site.protocol !== "http:" || site.hostname !== host)
    throw new Error("只接受本机预览地址。");
  root = fs.realpathSync(root);
  const route = "/lab/" + randomBytes(32).toString("hex");
  const server = createServer(
    { requestTimeout: 10000, headersTimeout: 5000 },
    async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      try {
        if (req.url !== route) fail(404, "未找到接口。");
        if (
          req.headersDistinct.host?.length !== 1 ||
          req.headers.host !== host + ":" + server.address().port ||
          req.headers.origin !== origin
        )
          fail(403, "仅允许从本地预览页面访问。");
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Vary", "Origin");
        if (req.method === "OPTIONS") {
          if (
            req.headers["access-control-request-method"] !== "POST" ||
            req.headers["access-control-request-headers"]?.toLowerCase() !==
              "content-type"
          )
            fail(403, "不允许此跨域请求。");
          res.setHeader("Access-Control-Allow-Methods", "POST");
          res.setHeader("Access-Control-Allow-Headers", "Content-Type");
          res.writeHead(204).end();
          return;
        }
        if (req.method !== "POST") fail(405, "仅接受 POST 请求。");
        if (
          req.headersDistinct["content-type"]?.length !== 1 ||
          !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(
            req.headers["content-type"],
          ) ||
          req.headers["content-encoding"]
        )
          fail(415, "请使用 application/json。");
        const payload = await body(req);
        let response;
        switch (payload?.action) {
          case "labs":
            if (!listLabs) fail(403, "本次预览未启用文章实验索引。");
            response = { entries: listLabs() };
            break;
          case "list":
            response = list(root);
            break;
          case "save":
            response = save(root, payload);
            break;
          case "article":
            response = article(root, replaceInArticle, payload);
            break;
          default:
            fail(400, "不支持此操作。");
        }
        res.end(JSON.stringify(response));
      } catch (error) {
        req.resume();
        const status = error.status ?? error.statusCode;
        const known = Number.isInteger(status) && status >= 400 && status < 500;
        const stale = error.code === "EEXIST" || error.code === "ENOENT";
        res.statusCode = known ? status : stale ? 409 : 500;
        res.end(
          JSON.stringify({
            error: known
              ? error.message
              : stale
                ? conflict
                : "读写失败，请检查本地文件和权限。",
          }),
        );
      }
    },
  );
  server.listen(0, host);
  await once(server, "listening");
  return {
    url: "http://" + host + ":" + server.address().port + route,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
