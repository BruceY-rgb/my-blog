import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { basicSetup } from "codemirror";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { indentWithTab } from "@codemirror/commands";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { languageInfo } from "./language-info";

const core: Record<string, () => Extension> = {
  python,
  javascript,
  typescript: () => javascript({ typescript: true }),
  jsx: () => javascript({ jsx: true }),
  tsx: () => javascript({ jsx: true, typescript: true }),
  tiger: () => [],
  plaintext: () => [],
};

// Both executable languages already ship with the editor. Only fetch the
// larger grammar collection if a different language is actually displayed.
export function useGrammar(language: string) {
  const [extras, setExtras] = useState<typeof core>();
  const known = Object.hasOwn(languageInfo, language);
  const load = Object.hasOwn(core, language) ? core[language] : undefined;
  useEffect(() => {
    if (known && !load && !extras)
      import("./extra-grammars")
        .then(({ grammars }) => setExtras(grammars))
        .catch(() => {
          /* Offline plain text remains editable. */
        });
  }, [known, load, extras]);
  return known ? (load ?? extras?.[language]) : undefined;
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
  file = "",
  entry,
  files,
}: {
  wrap?: boolean;
  file?: string;
  entry?: string;
  files?: { path: string }[];
  initial: string;
  language: string;
  reading: boolean;
  onEdit: (text: string) => void;
}) {
  const grammar = useGrammar(language);
  const parent = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  // Keep one live view, with separate selections and undo histories per file.
  const buffers = useRef(new Map<string, EditorState>());
  const onChange = useRef(onEdit);
  onChange.current = onEdit;
  useLayoutEffect(() => {
    const state =
      buffers.current.get(file) ??
      EditorState.create({
        doc: initial,
        extensions: [
          lang.of([]),
          mode.of([]),
          colors,
          basicSetup,
          EditorView.contentAttributes.of({
            "aria-label": file ? "代码编辑器 " + file : "代码编辑器",
            spellcheck: "false",
          }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onChange.current(update.state.doc.toString());
          }),
        ],
      });
    const editor = new EditorView({ parent: parent.current!, state });
    view.current = editor;
    return () => {
      if (file) buffers.current.set(file, editor.state);
      editor.destroy();
    };
  }, [file]);
  useLayoutEffect(() => {
    for (const path of buffers.current.keys()) {
      if (path !== entry && !files?.some((f) => f.path === path))
        buffers.current.delete(path);
    }
  }, [entry, files]);
  useLayoutEffect(() => {
    const ext = grammar?.() ?? [];
    view.current!.dispatch({ effects: lang.reconfigure(ext) });
  }, [grammar, file]);
  useLayoutEffect(() => {
    const screen = matchMedia("(max-width:990px)");
    const adapt = () =>
      view.current!.dispatch({
        effects: mode.reconfigure(editing(reading, wrap || screen.matches)),
      });
    adapt();
    screen.addEventListener("change", adapt);
    return () => screen.removeEventListener("change", adapt);
  }, [reading, wrap, file]);
  return <div className="lab-editor" ref={parent} />;
}
