import { defineConfig } from "astro/config";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { markdownProcessor } from "./src/plugins/markdown-processor.mjs";

export default defineConfig({
  site: "https://brucey-rgb.github.io",
  base: "/my-blog",
  trailingSlash: "always",
  outDir: "./dist",
  publicDir: "./astro-public",
  integrations: [sitemap(), react()],
  vite: {
    plugins: [tailwindcss()],
  },
  markdown: {
    processor: markdownProcessor,
    shikiConfig: {
      themes: {
        light: "github-light",
        dark: "github-dark",
      },
      defaultColor: false,
      wrap: true,
    },
  },
});
