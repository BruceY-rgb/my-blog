import { unified } from "@astrojs/markdown-remark";
import remarkAdmonitions from "./remark-admonitions.mjs";

function normalizeLegacyAdmonitionBoundaries(content) {
  // Legacy posts often place the next Markdown block directly after `</aside>`.
  // A blank line lets remark emit the close tag as its own node, so the
  // admonition transformer can reliably close the current callout first.
  return content.replace(/<\/aside>[ \t]*\r?\n(?=\S)/g, "</aside>\n\n");
}

const baseProcessor = unified({
  remarkPlugins: [remarkAdmonitions],
});

export const markdownProcessor = {
  ...baseProcessor,
  async createRenderer(shared) {
    const renderer = await baseProcessor.createRenderer(shared);

    return {
      render(content, renderOptions) {
        return renderer.render(normalizeLegacyAdmonitionBoundaries(content), renderOptions);
      },
    };
  },
};
