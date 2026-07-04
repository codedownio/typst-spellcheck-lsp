# Vendored Typst syntax parser (WebAssembly)

These two files are the WebAssembly build of the official Typst parser:

- `typst_syntax_bg.wasm` — the [`typst-syntax`](https://crates.io/crates/typst-syntax) crate compiled to
  WebAssembly.
- `typst_syntax_bg.js` — the wasm-bindgen glue exposing `TypstWasmParser` (`.tree()`, `get_node_types()`).

They are vendored verbatim from [`codemirror-lang-typst`](https://github.com/kxxt/codemirror-lang-typst)
v0.4.0 (Apache-2.0, `LICENSE` here), which is where the WASM is produced with `wasm-pack`. We only need
this parser, not the CodeMirror integration, so rather than depend on the whole npm package at runtime we
instantiate these files directly (see `src/spellcheck-typst.ts`).

To update: `npm pack codemirror-lang-typst@<version>` and copy `package/wasm/typst_syntax_bg.{js,wasm}`
here. Re-check `src/spellcheck-typst.ts` if the wasm-bindgen glue contract changes.
