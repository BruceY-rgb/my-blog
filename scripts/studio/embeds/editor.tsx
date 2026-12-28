import { useLayoutEffect, useRef } from "react";
import { basicSetup } from "codemirror";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import {
  HighlightStyle,
  StreamLanguage,
  syntaxHighlighting,
} from "@codemirror/language";
import { tags as t } from "@lezer/highlight";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { cpp } from "@codemirror/lang-cpp";
import { go } from "@codemirror/lang-go";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { json } from "@codemirror/lang-json";
import { markdown } from "@codemirror/lang-markdown";
import { java, c } from "@codemirror/legacy-modes/mode/clike";
import { shell } from "@codemirror/legacy-modes/mode/shell";
import { standardSQL } from "@codemirror/legacy-modes/mode/sql";
import { yaml } from "@codemirror/legacy-modes/mode/yaml";
import { gas } from "@codemirror/legacy-modes/mode/gas";
import { octave } from "@codemirror/legacy-modes/mode/octave";
import { sml } from "@codemirror/legacy-modes/mode/mllike";
import { pascal } from "@codemirror/legacy-modes/mode/pascal";

export const languages: Record<string, [string, string, () => Extension]> = {
  python: ["Python", "py", python],
  javascript: ["JavaScript", "js", javascript],
  c: ["C", "c", () => StreamLanguage.define(c)],
  cpp: ["C++", "cpp", cpp],
  java: ["Java", "java", () => StreamLanguage.define(java)],
  go: ["Go", "go", go],
  typescript: ["TypeScript", "ts", () => javascript({ typescript: true })],
  jsx: ["JSX", "jsx", () => javascript({ jsx: true })],
  tsx: ["TSX", "tsx", () => javascript({ jsx: true, typescript: true })],
  html: ["HTML", "html", html],
  css: ["CSS", "css", css],
  json: ["JSON", "json", json],
  sql: ["SQL", "sql", () => StreamLanguage.define(standardSQL)],
  bash: ["Shell", "sh", () => StreamLanguage.define(shell)],
  markdown: ["Markdown", "md", markdown],
  yaml: ["YAML", "yml", () => StreamLanguage.define(yaml)],
  asm: ["Assembly", "asm", () => StreamLanguage.define(gas)],
  matlab: ["MATLAB", "m", () => StreamLanguage.define(octave)],
  sml: ["Standard ML", "sml", () => StreamLanguage.define(sml)],
  pascal: ["Pascal", "pas", () => StreamLanguage.define(pascal)],
  tiger: ["Tiger", "tig", () => []],
  plaintext: ["纯文本", "txt", () => []],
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

const colors = syntaxHighlighting(
  HighlightStyle.define([
    {
      tag: [t.comment, t.lineComment, t.blockComment],
      color: "var(--comment)",
      fontStyle: "italic",
    },
    {
      tag: [t.keyword, t.operatorKeyword, t.controlKeyword, t.modifier],
      color: "var(--keyword)",
    },
    { tag: [t.string, t.regexp, t.special(t.string)], color: "var(--string)" },
    {
      tag: [
        t.function(t.variableName),
        t.function(t.propertyName),
        t.typeName,
        t.className,
        t.tagName,
        t.standard(t.variableName),
      ],
      color: "var(--func)",
    },
    {
      tag: [t.number, t.bool, t.null, t.atom, t.constant(t.name)],
      color: "var(--number)",
    },
    { tag: t.invalid, textDecoration: "underline wavy var(--keyword)" },
  ]),
);
const lang = new Compartment(),
  mode = new Compartment();
function editing(reading: boolean, narrow: boolean) {
  return [
    EditorState.readOnly.of(reading),
    EditorView.editable.of(!reading),
    reading || narrow ? EditorView.lineWrapping : [],
    reading ? [] : keymap.of([indentWithTab]),
  ];
}
export function Editor({
  initial,
  language,
  reading,
  onEdit,
  wrap = false,
}: {
  wrap?: boolean;
  initial: string;
  language: string;
  reading: boolean;
  onEdit: (text: string) => void;
}) {
  const parent = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const onChange = useRef(onEdit);
  onChange.current = onEdit;
  useLayoutEffect(() => {
    const editor = new EditorView({
      parent: parent.current!,
      doc: initial,
      extensions: [
        lang.of([]),
        mode.of([]),
        colors,
        basicSetup,
        EditorView.contentAttributes.of({
          "aria-label": "代码编辑器",
          spellcheck: "false",
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) onChange.current(update.state.doc.toString());
        }),
      ],
    });
    view.current = editor;
    return () => editor.destroy();
  }, []);
  useLayoutEffect(() => {
    const ext = Object.hasOwn(languages, language) ? languages[language][2]() : [];
    view.current!.dispatch({ effects: lang.reconfigure(ext) });
  }, [language]);
  useLayoutEffect(() => {
    const screen = matchMedia("(max-width:990px)");
    const adapt = () =>
      view.current!.dispatch({
        effects: mode.reconfigure(editing(reading, wrap || screen.matches)),
      });
    adapt();
    screen.addEventListener("change", adapt);
    return () => screen.removeEventListener("change", adapt);
  }, [reading, wrap]);
  return <div className="lab-editor" ref={parent} />;
}
