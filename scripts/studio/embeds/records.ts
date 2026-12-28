export type Output = { text: string; error: boolean; elapsed: number };
export type Entry = {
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
const prefix = "brucey.lab.entry.";
function valid(row: Entry) {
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
      r.stdin,
      r.notes,
      r.source,
      r.result?.text,
    ]);
  const seen = new Set(existing.map(content));
  let added = 0;
  for (const entry of backup.entries as Entry[]) {
    if (seen.has(content(entry))) continue;
    if (!save({ ...entry, id: crypto.randomUUID() })) return { added, full: true };
    seen.add(content(entry));
    added++;
  }
  return { added, full: false };
}
export function records(): Entry[] {
  const entries: Entry[] = [];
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
  const fence = (body: string, language = "") => {
    const ticks = "`".repeat(
      (body.match(/`+/g) ?? []).reduce<number>(
        (max, run) => Math.max(max, run.length + 1),
        3,
      ),
    );
    return ticks + language + "\n" + body.replace(/\n$/, "") + "\n" + ticks;
  };
  return (
    [
      "## " + (entry.title || "未命名片段"),
      entry.notes,
      fence(entry.code, entry.language === "plaintext" ? "" : entry.language),
      entry.stdin && "输入\n\n" + fence(entry.stdin, "text"),
      output && "输出\n\n" + fence(output, "text"),
      entry.source && "[原文](" + entry.source + ")",
    ]
      .filter(Boolean)
      .join("\n\n") + "\n"
  );
}
