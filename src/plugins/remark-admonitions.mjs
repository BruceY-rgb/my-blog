const TYPE_ALIASES = {
  attention: "warning",
  danger: "warning",
  error: "warning",
  example: "example",
  hint: "tip",
  info: "info",
  note: "note",
  question: "question",
  tip: "tip",
  tips: "tip",
  warning: "warning",
};

const DEFAULT_TITLES = {
  example: "示例",
  info: "说明",
  note: "提示",
  question: "思考",
  tip: "提示",
  warning: "注意",
};

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[
      character
    ];
  });
}

function getTitle(value, type) {
  const trimmed = value?.trim() ?? "";
  const quotePairs = {
    '"': '"',
    "'": "'",
    "“": "”",
    "‘": "’",
  };
  const firstCharacter = trimmed.at(0);
  const title =
    firstCharacter && quotePairs[firstCharacter] === trimmed.at(-1)
      ? trimmed.slice(1, -1).trim()
      : trimmed;

  return title || DEFAULT_TITLES[type];
}

function readStartMarker(paragraph) {
  const firstChild = paragraph.type === "paragraph" ? paragraph.children?.[0] : undefined;
  if (firstChild?.type !== "text") return null;

  const match = firstChild.value.match(/^!!!\s*([a-z][\w-]*)(?:\s+([^\n]*))?(?:\n|$)/i);
  if (!match) return null;

  const type = TYPE_ALIASES[match[1].toLowerCase()] ?? "note";
  firstChild.value = firstChild.value.slice(match[0].length);
  if (firstChild.value.length === 0) paragraph.children.shift();

  return { type, title: getTitle(match[2], type) };
}

function removeEndMarker(paragraph) {
  const lastChild = paragraph.type === "paragraph" ? paragraph.children?.at(-1) : undefined;
  if (lastChild?.type !== "text") return false;

  const match = lastChild.value.match(/(?:^|\n)(?:!!!|<\/aside>)\s*$/i);
  if (!match) return false;

  lastChild.value = lastChild.value.slice(0, match.index);
  if (lastChild.value.length === 0) paragraph.children.pop();
  return true;
}

function isLegacyHtmlEndMarker(node) {
  return node.type === "html" && /^<\/aside\s*>$/i.test(node.value.trim());
}

function hasContent(node) {
  return node.type !== "paragraph" || node.children.length > 0;
}

function transformChildren(parent) {
  if (!Array.isArray(parent.children)) return;

  for (const child of parent.children) transformChildren(child);

  const transformed = [];
  let activeAdmonition = null;

  for (const child of parent.children) {
    if (!activeAdmonition) {
      const marker = readStartMarker(child);
      if (marker) {
        activeAdmonition = marker;
        transformed.push({
          type: "html",
          value: `<aside class="admonition admonition--${marker.type}" role="note">`,
        });
        transformed.push({
          type: "html",
          value: `<p class="admonition__title">${escapeHtml(marker.title)}</p>`,
        });
        if (hasContent(child)) transformed.push(child);
        continue;
      }
    }

    if (activeAdmonition && (removeEndMarker(child) || isLegacyHtmlEndMarker(child))) {
      if (child.type !== "html" && hasContent(child)) transformed.push(child);
      transformed.push({ type: "html", value: "</aside>" });
      activeAdmonition = null;
      continue;
    }

    transformed.push(child);
  }

  parent.children = transformed;
}

/** Convert the legacy `!!! type "title"` … `!!!` syntax into semantic callouts. */
export default function remarkAdmonitions() {
  return (tree) => transformChildren(tree);
}
