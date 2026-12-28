import { useMemo, type ReactNode } from "react";
import type { Language, LanguageSupport } from "@codemirror/language";
import { classHighlighter, highlightCode } from "@lezer/highlight";
import { languages } from "./editor";

const parsers = new Map<string, Language["parser"] | undefined>();
function parserFor(language: string) {
  if (!Object.hasOwn(languages, language)) return;
  if (!parsers.has(language)) {
    // Some language packs resolve a separate copy of CodeMirror.
    const ext = languages[language][2]() as LanguageSupport | Language | [];
    const lang = "language" in ext ? ext.language : ext;
    parsers.set(language, "parser" in lang ? lang.parser : undefined);
  }
  return parsers.get(language);
}

function preview(code: string, language: string) {
  // Bound both the parser input and the number of React nodes per thumbnail.
  const lines: { number: number; text: string }[] = [];
  let number = 0;
  for (const [raw] of code.matchAll(/[^\r\n]*(?:\r\n?|\n|$)/g)) {
    number++;
    const text = raw.trimEnd();
    if (!text) continue;
    lines.push({ number, text: text.match(/^.{1,80}/su)![0] });
    if (lines.length === 4) break;
  }
  const parser = parserFor(language);
  const tokens: ReactNode[][] = lines.map(() => []);
  if (parser && lines.length) {
    const source = lines.map((line) => line.text).join("\n");
    let index = 0;
    highlightCode(
      source,
      parser.parse(source),
      classHighlighter,
      (text, classes) => {
        const row = tokens[index];
        row.push(
          classes ? (
            <span key={row.length} className={classes}>
              {text}
            </span>
          ) : (
            text
          ),
        );
      },
      () => index++,
    );
  }
  return lines.map(({ number, text }, i) => (
    <span key={number} data-line={number}>
      {parser ? tokens[i] : text}
    </span>
  ));
}

export function SnippetPreview({ code, language }: { code: string; language: string }) {
  const rows = useMemo(() => preview(code, language), [code, language]);
  return (
    <pre className="snippet-preview" aria-hidden="true">
      {rows}
    </pre>
  );
}
