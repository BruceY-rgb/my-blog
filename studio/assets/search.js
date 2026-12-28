// OINK emits section starts as UTF-8 byte offsets, including for CJK text.
const fold = (s) => s.normalize("NFKC").toLowerCase();
const encoder = new TextEncoder(),
  decoder = new TextDecoder();
function sections({ body = "", sections = [] }) {
  const bytes = encoder.encode(body);
  const headings = [...sections];
  if (!headings.length || headings[0].start > 0)
    headings.unshift({ id: "", start: 0, title: "" });
  return headings.map(({ id, title, start }, i) => {
    const raw = decoder.decode(bytes.subarray(start, headings[i + 1]?.start));
    return { id, raw, heading: fold(title), text: fold(raw) };
  });
}
async function read(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Search index HTTP " + response.status);
  return response.json();
}
export async function loadSearch({ index, body }, posts) {
  // Once the corpus grows past OINK's size limit the body is a separate file.
  const [rows, extra] = await Promise.all([read(index), body ? read(body) : []]);
  return createIndex(rows, extra, posts);
}
export function createIndex(rows, extra, posts) {
  const refs = new Map(rows.map((row) => [row.ref, row]));
  for (const item of extra) if (refs.has(item.ref)) refs.get(item.ref).body = item.body;
  return posts.map((post) => {
    const row = refs.get(post.url) ?? {};
    const tags = [post.topic, ...(row.tags || []), ...(row.categories || [])];
    return {
      post,
      title: fold(post.title),
      tags: fold(tags.join(" ")),
      chunks: sections(row),
    };
  });
}
export function match(index, query) {
  const words = fold(query).trim().split(/\s+/);
  const hits = [];
  for (const { post, title, tags, chunks } of index) {
    if (
      !words.every(
        (w) =>
          title.includes(w) ||
          tags.includes(w) ||
          chunks.some((c) => c.text.includes(w) || c.heading.includes(w)),
      )
    )
      continue;
    let best,
      rank = 0;
    for (const c of chunks) {
      const n = words.reduce(
        (n, w) => n + (c.heading.includes(w) ? 7 : c.text.includes(w) ? 2 : 0),
        0,
      );
      if (n > rank) {
        best = c;
        rank = n;
      }
    }
    const score = words.reduce(
      (n, w) =>
        n + (title === w ? 100 : title.includes(w) ? 27 : tags.includes(w) ? 13 : 0),
      rank,
    );
    if (title === fold(query).trim()) {
      hits.push({ post, score: score + 200, words });
      continue;
    }
    const text = best?.raw ?? "";
    const at = best
      ? Math.max(
          0,
          best.text.indexOf(words.find((w) => best.text.includes(w)) || "") - 23,
        )
      : 0;
    const snippet =
      (at ? "…" : "") + text.slice(at, at + 105) + (text.length > at + 105 ? "…" : "");
    hits.push({ post, score, anchor: best?.id, snippet, words });
  }
  return hits.sort((a, b) => b.score - a.score);
}
export function highlight(element, text, words = []) {
  const word = words.find((w) => fold(text).includes(w));
  if (!word) {
    element.textContent = text;
    return;
  }
  const i = fold(text).indexOf(word);
  const mark = document.createElement("mark");
  mark.textContent = text.slice(i, i + word.length);
  element.replaceChildren(text.slice(0, i), mark, text.slice(i + word.length));
}
