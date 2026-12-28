import { languageInfo, normalize } from "./language-info";
import { sameProject, snippetText, type Draft, type Entry } from "./records";
import type { ArticleLab, RepoEntry, Snippet } from "./repository";

export type LibraryItem = Snippet &
  Pick<Entry, "article" | "source" | "title" | "language"> & {
    kind: "article" | "repo" | "local";
    id: string;
    href: string;
    label: string;
    key?: string;
    url?: string;
    dirty?: boolean;
  };

function sameSnippet(a: Snippet, b: Snippet) {
  return (
    a.code === b.code && a.notes === b.notes && a.stdin === b.stdin && sameProject(a, b)
  );
}

export function sameContent(a: Entry, b: Entry) {
  return a.title === b.title && a.language === b.language && sameSnippet(a, b);
}

export function articleQuery(url: string, key: string) {
  return new URLSearchParams({ article: url, lab: key }).toString();
}

// A restored record never controls a write target. A fresh edit of the
// repository version must also leave any unsaved browser copy untouched.
export function openArticle(lab: ArticleLab, drafts: Draft[]): Draft {
  const { url, key, revision, code, notes, stdin, title, language, article, anchor } =
    lab;
  const file = {
    code,
    entry: lab.entry,
    files: lab.files?.map((file) => ({ ...file })),
    notes,
    stdin,
    title,
    language: normalize(language),
    article,
    source: url + "#" + anchor,
  };
  const clean = drafts.find(
    (d) =>
      d.origin?.url === url &&
      d.origin.key === key &&
      d.origin.revision === revision &&
      !d.origin.dirty &&
      sameSnippet(d, lab),
  );
  return {
    ...file,
    id: clean?.id ?? crypto.randomUUID(),
    updated: clean?.updated ?? 0,
    result: clean?.result,
    origin: { url, key, revision, dirty: false },
  };
}

export function buildLibrary(
  labs: ArticleLab[],
  files: RepoEntry[],
  drafts: Draft[],
  home: string,
) {
  const base = home + "playground/?";
  const items: LibraryItem[] = [];
  const articleFiles = new Map<string, ArticleLab>();
  const notebooks = new Map(files.map((file) => [file.id, file]));
  function add(entry: Omit<LibraryItem, "label">) {
    const language = normalize(entry.language);
    const label = Object.hasOwn(languageInfo, language)
      ? languageInfo[language][0]
      : language;
    items.push({ ...entry, language, label });
  }
  for (const lab of labs) {
    const { url, key, anchor } = lab;
    const query = articleQuery(url, key);
    articleFiles.set(query, lab);
    add({
      ...lab,
      kind: "article",
      id: query,
      href: base + query,
      source: url + "#" + anchor,
    });
  }
  for (const file of files) {
    add({
      ...file,
      kind: "repo",
      id: "repo:" + file.id,
      href: base + "repo=" + file.id,
    });
  }
  for (const draft of drafts) {
    const { origin, repo } = draft;
    if (repo && !repo.dirty) {
      const saved = notebooks.get(repo.id);
      if (saved && sameContent(draft, saved)) continue;
    }
    if (origin && !origin.dirty) {
      const saved = articleFiles.get(articleQuery(origin.url, origin.key));
      if (saved && sameSnippet(draft, saved)) continue;
    }
    add({
      ...draft,
      kind: "local",
      id: "local:" + draft.id,
      href: base + "note=" + draft.id,
      url: origin?.url,
      key: origin?.key,
      dirty: origin?.dirty || repo?.dirty,
    });
  }
  return items;
}

export function searchLibrary(items: LibraryItem[], text: string) {
  const parts = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!parts.length) return items;
  return items.filter((item) => {
    const keywords = [
      item.title,
      item.article,
      item.key?.replace(/^lab:/, "lab="),
      item.label,
      item.language,
      languageInfo[item.language]?.[1],
      item.entry ? "项目 多文件 project" : "",
      snippetText(item),
    ]
      .join("\n")
      .toLowerCase();
    return parts.every((s) => keywords.includes(s));
  });
}
