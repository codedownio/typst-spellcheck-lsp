
type Nodehun = import("nodehun").Nodehun;
type Diagnostic = import("vscode-languageserver").Diagnostic;

export const initialText = "Misspelling. Suggestions: ";

// We identify the prose to spellcheck using the real Typst parser — the official `typst-syntax` Rust crate
// compiled to WebAssembly (vendored in ./wasm; see wasm/README.md). We drive the WASM `TypstWasmParser`
// directly to get a positioned syntax tree, then collect the text the author actually wrote — `Text` nodes
// whose parent is a `Markup` node. That rule naturally covers headings, list items, emphasis/strong, and the
// markup inside content blocks like `#strike[...]`, while excluding code, raw blocks (`Text` under `Raw`),
// math (`MathText`), string arguments (`Str`), comments, labels and refs.
//
// Offsets from the parser are UTF-16 code units (they match JS string indices and LSP character positions),
// so no byte/char conversion is needed.

// The raw tree node shape returned by TypstWasmParser.tree(): `kind` is a numeric SyntaxKind id (mapped to a
// name via get_node_types()), `length` is the node's span, and `positions[i]` is child i's start offset
// relative to this node's start.
interface RawNode {
  kind: number;
  length: number;
  children?: RawNode[];
  positions?: number[];
}

interface Word {
  text: string;
  startLine: number;
  startChar: number;
  endLine: number;
  endChar: number;
}

// Which non-markup text to also check. Comments are opaque in Typst (their bodies aren't parsed as markup),
// so `// ...` and `/* ... */` are skipped by default; enable these to catch typos in author notes. The `//`
// and `/* */` delimiters aren't word characters, so they're naturally excluded from the words themselves.
export interface SpellcheckOptions {
  lineComments?: boolean;
  blockComments?: boolean;
}

// A word is a run of (Unicode) letters/digits/apostrophes/hyphens with at least one letter. Using \p{L}
// keeps accented words whole (e.g. "café", "naïve") instead of splitting on the accented character.
// Underscore and star are Typst emphasis/strong delimiters (their own syntax nodes), so they never appear
// inside a Text node.
const WORD_RE = /[\p{L}0-9'’-]+/gu;
const hasLetter = (s: string) => /\p{L}/u.test(s);

interface Bindings {
  TypstWasmParser: any;
  idToName: Record<number, string>;
}

let bindingsPromise: Promise<Bindings> | null = null;

// Import an ESM module by file path from this CommonJS module. Wrapping `import()` in a Function keeps
// TypeScript, Babel and webpack from rewriting it into a `require()`, which can't load the ESM wasm glue.
// tslint:disable-next-line:function-constructor
const importEsm: (url: string) => Promise<any> = new Function("url", "return import(url)") as any;

async function getBindings(): Promise<Bindings> {
  if (!bindingsPromise) {
    bindingsPromise = loadBindings().catch((err) => {
      // Don't cache a failed load; let a later diagnostics request retry.
      bindingsPromise = null;
      throw err;
    });
  }
  return bindingsPromise;
}

async function loadBindings(): Promise<Bindings> {
  const fs = require("fs");
  const path = require("path");
  const { pathToFileURL } = require("url");

  const wasmDir = findWasmDir(fs, path);

  // The wasm-pack "bundler" glue is separate from instantiation: it exposes __wbg_set_wasm(exports) so we
  // can instantiate the .wasm ourselves (no bundler, no --experimental-wasm-modules flag). The .wasm imports
  // its host functions from the "./typst_syntax_bg.js" module, which is exactly the glue namespace.
  const bg = await importEsm(pathToFileURL(path.join(wasmDir, "typst_syntax_bg.js")).href);
  const bytes = fs.readFileSync(path.join(wasmDir, "typst_syntax_bg.wasm"));
  const wasm: any = (globalThis as any).WebAssembly;
  const instance = await wasm.instantiate(await wasm.compile(bytes), {
    "./typst_syntax_bg.js": bg,
  });
  bg.__wbg_set_wasm(instance.exports);
  if (typeof (instance.exports as any).__wbindgen_start === "function") {
    (instance.exports as any).__wbindgen_start();
  }

  const idToName: Record<number, string> = {};
  for (const [name, id] of bg.TypstWasmParser.get_node_types() as [string, number][]) {
    idToName[id] = name;
  }

  return { TypstWasmParser: bg.TypstWasmParser, idToName };
}

// Locate the vendored wasm (see ./wasm). It sits next to the bundle (release tarball / dist) or one level up
// from the compiled source during dev (ts-node/jest run from src/).
function findWasmDir(fs: any, path: any): string {
  const candidates = [path.join(__dirname, "wasm"), path.join(__dirname, "..", "wasm")];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "typst_syntax_bg.wasm"))) return dir;
  }
  throw new Error(`Could not find the vendored Typst wasm; looked in: ${candidates.join(", ")}`);
}

export async function extractProseWords(source: string, options: SpellcheckOptions = {}): Promise<Word[]> {
  const { TypstWasmParser, idToName } = await getBindings();

  const parser = new TypstWasmParser(source);
  let tree: RawNode;
  try {
    tree = parser.tree();
  } finally {
    parser.free();
  }

  // Collect the character ranges that hold prose, then merge adjacent ones and run the word regex over
  // each merged span. Merging matters because Typst parses an apostrophe as its own SmartQuote node
  // between two Text nodes (e.g. "doesn't" -> "doesn" + "'" + "t"); bridging the span keeps contractions
  // whole instead of flagging the fragments.
  const ranges: Array<[number, number]> = [];
  collectProseRanges(tree, 0, "", idToName, ranges, options);
  ranges.sort((a, b) => a[0] - b[0]);

  const lineStarts = buildLineStarts(source);
  const words: Word[] = [];
  let spanStart = -1;
  let spanEnd = -1;
  for (const [s, e] of ranges) {
    if (spanEnd >= 0 && s <= spanEnd) {
      spanEnd = Math.max(spanEnd, e);
    } else {
      if (spanEnd >= 0) extractWords(source, spanStart, spanEnd, lineStarts, words);
      spanStart = s;
      spanEnd = e;
    }
  }
  if (spanEnd >= 0) extractWords(source, spanStart, spanEnd, lineStarts, words);

  return words;
}

// Prose lives in Text nodes whose parent is a Markup node. SmartQuote nodes (apostrophes and typographic
// quotes) under Markup are collected too so contractions stay whole after merging; they contribute only
// boundary/apostrophe characters, so including them can't turn non-prose into words.
function collectProseRanges(
  node: RawNode,
  start: number,
  parentName: string,
  idToName: Record<number, string>,
  ranges: Array<[number, number]>,
  options: SpellcheckOptions,
) {
  const name = idToName[node.kind];

  if (parentName === "Markup" && (name === "Text" || name === "SmartQuote")) {
    ranges.push([start, start + node.length]);
  } else if (name === "LineComment" && options.lineComments) {
    ranges.push([start, start + node.length]);
  } else if (name === "BlockComment" && options.blockComments) {
    ranges.push([start, start + node.length]);
  }

  const children = node.children || [];
  const positions = node.positions || [];
  for (let i = 0; i < children.length; i++) {
    collectProseRanges(children[i], start + (positions[i] || 0), name, idToName, ranges, options);
  }
}

function extractWords(source: string, start: number, end: number, lineStarts: number[], words: Word[]) {
  const text = source.slice(start, end);
  let match: RegExpExecArray | null;
  WORD_RE.lastIndex = 0;
  while ((match = WORD_RE.exec(text)) !== null) {
    if (!hasLetter(match[0])) continue;
    const absStart = start + match.index;
    const absEnd = absStart + match[0].length;
    const sp = offsetToPosition(lineStarts, absStart);
    const ep = offsetToPosition(lineStarts, absEnd);
    words.push({ text: match[0], startLine: sp.line, startChar: sp.character, endLine: ep.line, endChar: ep.character });
  }
}

function buildLineStarts(source: string): number[] {
  const starts = [0];
  for (let i = 0; i < source.length; i++) {
    if (source[i] === "\n") starts.push(i + 1);
  }
  return starts;
}

function offsetToPosition(lineStarts: number[], offset: number): { line: number; character: number } {
  let lo = 0;
  let hi = lineStarts.length - 1;
  let line = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lineStarts[mid] <= offset) { line = mid; lo = mid + 1; } else { hi = mid - 1; }
  }
  return { line, character: offset - lineStarts[line] };
}

export async function spellcheckTypst(nodehun: Nodehun, typst: string, options: SpellcheckOptions = {}): Promise<Diagnostic[]> {
  const words = await extractProseWords(typst, options);

  const diagnostics: Diagnostic[] = [];
  for (const word of words) {
    const suggestions = await nodehun.suggest(word.text);
    if (!suggestions) continue;

    diagnostics.push({
      range: {
        start: { line: word.startLine, character: word.startChar },
        end: { line: word.endLine, character: word.endChar },
      },
      severity: 2, // Warning
      source: "spellchecker",
      message: initialText + suggestions.join(", "),
    });
  }

  return diagnostics;
}
