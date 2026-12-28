// Shared by the editor, the library and the command palette. No editor runtime here.
export const languageInfo: Record<string, [string, string]> = {
  python: ["Python", "py"],
  javascript: ["JavaScript", "js"],
  c: ["C", "c"],
  cpp: ["C++", "cpp"],
  java: ["Java", "java"],
  go: ["Go", "go"],
  typescript: ["TypeScript", "ts"],
  jsx: ["JSX", "jsx"],
  tsx: ["TSX", "tsx"],
  html: ["HTML", "html"],
  css: ["CSS", "css"],
  json: ["JSON", "json"],
  sql: ["SQL", "sql"],
  bash: ["Shell", "sh"],
  markdown: ["Markdown", "md"],
  yaml: ["YAML", "yml"],
  asm: ["Assembly", "asm"],
  matlab: ["MATLAB", "m"],
  sml: ["Standard ML", "sml"],
  pascal: ["Pascal", "pas"],
  tiger: ["Tiger", "tig"],
  plaintext: ["纯文本", "txt"],
};
export function normalize(value: string) {
  const aliases: Record<string, string> = {
    js: "javascript",
    ts: "typescript",
    "c++": "cpp",
    py: "python",
    sh: "bash",
    shell: "bash",
    text: "plaintext",
    md: "markdown",
    ml: "sml",
    tig: "tiger",
    tifer: "tiger",
  };
  const lang = value.toLowerCase();
  return Object.hasOwn(aliases, lang)
    ? aliases[lang]
    : /^[a-z0-9_+#.-]{1,40}$/.test(lang)
      ? lang
      : "plaintext";
}
