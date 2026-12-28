import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const maxFile = 4 * 1024 * 1024;
export const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
export const conflict = "文件已变更，请重新载入后再保存。";

export function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

// Check every directory, including the mounted roots, before touching the file.
// Create only the fixed studio/notebooks directory, never article directories.
export function directory(root, relative, create = false) {
  let dir = root;
  for (const segment of relative.split(path.sep)) {
    if (!segment || segment === "." || segment === "..") fail(403, "目录无效。");
    dir = path.join(dir, segment);
    const stat = fs.lstatSync(dir, { throwIfNoEntry: false });
    if (!stat && !create) return null;
    if (!stat) fs.mkdirSync(dir, { mode: 0o700 });
    else if (!stat.isDirectory()) fail(403, "不允许通过链接访问目录。");
  }
  return dir;
}

export function current(file) {
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return null;
  if (!stat.isFile() || stat.nlink !== 1) fail(403, "只能访问无链接的普通文件。");
  if (stat.size > maxFile) fail(413, "文件过大，无法在实验室编辑。");
  const bytes = fs.readFileSync(file, {
    flag: fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW,
  });
  try {
    return {
      source: utf8.decode(bytes),
      mode: stat.mode & 0o777,
      updated: stat.mtimeMs,
    };
  } catch {
    fail(409, "文件编码已改变，请检查 UTF-8 编码。");
  }
}

// The check and commit run without yielding to another request. Re-read after
// flushing the temp file so edits made in an external editor cause a conflict.
export function writeAtomic(root, file, original, updated) {
  const parent = path.dirname(file);
  const relative = path.relative(root, parent);
  if (!directory(root, relative)) fail(409, conflict);
  const base = current(file);
  if ((base?.source ?? null) !== original) fail(409, conflict);
  if (Buffer.byteLength(updated) > maxFile) fail(413, "保存后的文件过大。");
  if (updated === original) return;
  const temp = path.join(parent, ".lab-" + randomUUID() + ".tmp");
  const fd = fs.openSync(temp, "wx", base?.mode ?? 0o600);
  try {
    try {
      fs.writeFileSync(fd, updated);
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    if (!directory(root, relative)) fail(409, conflict);
    if (base) {
      if (current(file)?.source !== original) fail(409, conflict);
      fs.renameSync(temp, file);
    } else {
      // link(2) publishes an entire new file and refuses to replace any name.
      fs.linkSync(temp, file);
    }
  } finally {
    fs.rmSync(temp, { force: true });
  }
}
