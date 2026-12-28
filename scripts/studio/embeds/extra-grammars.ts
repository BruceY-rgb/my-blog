import { StreamLanguage } from "@codemirror/language";
import type { Extension } from "@codemirror/state";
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

export const grammars: Record<string, () => Extension> = {
  c: () => StreamLanguage.define(c),
  cpp: cpp,
  java: () => StreamLanguage.define(java),
  go: go,
  html: html,
  css: css,
  json: json,
  sql: () => StreamLanguage.define(standardSQL),
  bash: () => StreamLanguage.define(shell),
  markdown: markdown,
  yaml: () => StreamLanguage.define(yaml),
  asm: () => StreamLanguage.define(gas),
  matlab: () => StreamLanguage.define(octave),
  sml: () => StreamLanguage.define(sml),
  pascal: () => StreamLanguage.define(pascal),
};
