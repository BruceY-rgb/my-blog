import { formatLab, fenced } from "../lab-format.mjs";
import { checkProject, type ProjectFiles } from "../project-files.mjs";
export type Output = { text: string; error: boolean; elapsed: number };
// The entry point always lives in code. Keep the remaining files in Markdown order.
export type Project = ProjectFiles;
export type Entry = Project & {
  id: string;
  title: string;
  language: string;
  code: string;
  notes: string;
  stdin: string;
  source?: string;
  article?: string;
  updated: number;
  result?: Output;
};
export function sameProject(a: Project, b: Project) {
  const left = a.files ?? [];
  const right = b.files ?? [];
  return (
    a.entry === b.entry &&
    left.length === right.length &&
    left.every(({ path, code }, i) => right[i].path === path && right[i].code === code)
  );
}
export function snippetText(
  item: Pick<Entry, "code" | "entry" | "files" | "notes" | "stdin">,
) {
  return [
    item.notes,
    item.entry,
    item.code,
    ...(item.files?.flatMap((file) => [file.path, file.code]) ?? []),
    item.stdin,
  ].join("\n");
}
// Bindings only belong to a local draft. They must not cross backup,
// duplicate or Markdown export boundaries.
export type Draft = Entry & {
  repo?: { id: string; revision: string; dirty: boolean };
  origin?: { url: string; key: string; revision: string; dirty: boolean };
};
export function detached({ repo, origin, ...entry }: Draft): Entry {
  return entry;
}
const prefix = "brucey.lab.entry.";
function valid(row: Entry) {
  checkProject(row);
  return (
    row &&
    typeof row.id === "string" &&
    /^[a-f0-9-]{36}$/i.test(row.id) &&
    [row.code, row.title, row.stdin, row.notes, row.language].every(
      (value) => typeof value === "string",
    ) &&
    /^[A-Za-z0-9_+#.-]{1,40}$/.test(row.language) &&
    Number.isFinite(row.updated) &&
    (row.article === undefined || typeof row.article === "string") &&
    (row.source === undefined ||
      (typeof row.source === "string" &&
        /^(?:\/my-blog\/|\.\.\/\d{4}\/)[^\s\\]+$/.test(row.source))) &&
    (row.result === undefined ||
      (typeof row.result?.text === "string" &&
        typeof row.result.error === "boolean" &&
        Number.isFinite(row.result.elapsed)))
  );
}

// Never overwrite a local copy when importing an older backup.
export function restore(file: string) {
  const backup = JSON.parse(file);
  if (
    backup?.format !== "brucey-lab-v1" ||
    !Array.isArray(backup.entries) ||
    !backup.entries.every(valid)
  )
    throw new Error("Invalid backup");
  const existing = records();
  const content = (r: Entry) =>
    JSON.stringify([
      r.title,
      r.language,
      r.code,
      r.entry,
      r.files?.map(({ path, code }) => [path, code]),
      r.stdin,
      r.notes,
      r.source,
      r.result?.text,
    ]);
  const seen = new Set(existing.map(content));
  let added = 0;
  for (const entry of backup.entries as Entry[]) {
    if (seen.has(content(entry))) continue;
    // A backup must never be able to select an existing repository file.
    const draft = detached(entry);
    if (!save({ ...draft, id: crypto.randomUUID() })) return { added, full: true };
    seen.add(content(entry));
    added++;
  }
  return { added, full: false };
}
export function records(): Draft[] {
  const entries: Draft[] = [];
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix)) continue;
      try {
        const row = JSON.parse(localStorage.getItem(key)!);
        if (valid(row) && prefix + row.id === key) entries.push(row);
      } catch {
        /* One broken item should not hide the rest of the notebook. */
      }
    }
  } catch {
    /* A write failure will be announced when editing. */
  }
  return entries.sort((a, b) => b.updated - a.updated);
}
export function save(entry: Entry) {
  try {
    checkProject(entry);
    localStorage.setItem(prefix + entry.id, JSON.stringify(entry));
    return true;
  } catch {
    return false;
  }
}
export function discard(id: string) {
  localStorage.removeItem(prefix + id);
}
export function markdown(entry: Entry, output?: string) {
  return (
    [
      "## " + (entry.title || (entry.entry ? "未命名项目" : "未命名片段")),
      formatLab(
        {
          id: "snippet-" + entry.id.slice(0, 8),
          language: entry.language === "plaintext" ? "text" : entry.language,
          code: entry.code,
          entry: entry.entry,
          files: entry.files,
          stdin: entry.stdin,
          notes: entry.notes,
        },
        { allowShortcodes: true },
      ),
      output && "输出\n\n" + fenced("text", output),
      entry.source && "[原文](" + entry.source + ")",
    ]
      .filter(Boolean)
      .join("\n\n") + "\n"
  );
}
