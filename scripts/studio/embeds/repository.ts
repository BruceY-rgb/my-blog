import type { Entry } from "./records";

export type RepoEntry = Entry & { revision: string };
export type Snippet = Pick<Entry, "code" | "stdin" | "notes" | "entry" | "files">;
export type Target = { key: string; revision: string };
export type ArticleLab = Snippet &
  Target & {
    url: string;
    anchor: string;
    title: string;
    article: string;
    language: string;
    date: string;
  };
export async function listLabs(): Promise<ArticleLab[]> {
  if (canWrite)
    return (await request<{ entries: ArticleLab[] }>({ action: "labs" })).entries;
  const response = await fetch(document.body.dataset.home + "embed/labs.json", {
    cache: "no-cache",
    mode: "same-origin",
  });
  if (!response.ok) throw new Error("无法加载文章实验");
  return response.json();
}

// Only a local Hugo server can provide this per-session capability. Never send
// drafts to a remote origin, even if a preview page was copied to another host.
const localPage =
  window.frameElement &&
  /^\/my-blog\/embed\/(?:use-state|mini-route|csr)\/$/.test(location.pathname)
    ? window.parent.document
    : document;
const endpoint =
  localPage.querySelector<HTMLMetaElement>('meta[name="studio-lab-endpoint"]')
    ?.content ?? "";
export const canWrite =
  location.hostname === "127.0.0.1" &&
  /^http:\/\/127\.0\.0\.1:\d+\/lab\/[0-9a-f]{64}$/.test(endpoint);

async function request<T>(payload: object): Promise<T> {
  if (!canWrite) throw new Error("在本机运行 bun run studio 后可保存到仓库。");
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error("无法连接本地保存服务。请先复制改动，再刷新预览。");
  }
  const data = await response.json();
  if (!response.ok)
    throw Object.assign(new Error(data.error || "写入失败"), {
      status: response.status,
    });
  return data;
}

export async function listNotes(): Promise<RepoEntry[]> {
  const { entries } = await request<{ entries: RepoEntry[] }>({ action: "list" });
  return entries.map((row) => ({ ...row, updated: 0 }));
}

export async function saveNote(
  { id, title, language, code, stdin, notes, entry, files }: Entry,
  revision?: string,
): Promise<RepoEntry> {
  const { entry: saved } = await request<{ entry: RepoEntry }>({
    action: "save",
    entry: { id, title, language, code, stdin, notes, entry, files },
    revision,
  });
  return { ...saved, updated: Date.now() };
}

export function saveArticle(
  { key, revision }: Target,
  { code, stdin, notes, entry, files }: Snippet,
  url = location.pathname,
) {
  return request<Target>({
    action: "article",
    url,
    key,
    revision,
    entry: { code, stdin, notes, entry, files },
  });
}
