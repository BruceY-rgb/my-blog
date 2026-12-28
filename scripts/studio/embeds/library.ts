import { canWrite, listLabs, listNotes } from "./repository";
import { records } from "./records";
import { buildLibrary } from "./library-data";
export { searchLibrary, type LibraryItem } from "./library-data";

// The palette and library share a fresh snapshot. A failed source should
// never hide the other two or prevent an offline draft from being opened.
export async function loadLibrary() {
  const [articles, notes] = await Promise.allSettled([
    listLabs(),
    canWrite ? listNotes() : Promise.resolve([]),
  ]);
  const warning = [
    articles.status === "rejected" && "文章实验暂时无法加载",
    notes.status === "rejected" && "独立笔记暂时无法加载",
  ]
    .filter(Boolean)
    .join(" · ");
  const items = buildLibrary(
    articles.status === "fulfilled" ? articles.value : [],
    notes.status === "fulfilled" ? notes.value : [],
    records(),
    document.body.dataset.home!,
  );
  return { items, warning };
}
