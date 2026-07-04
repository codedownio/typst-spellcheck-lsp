
# Welcome to `typst-spellcheck-lsp`

![typst-spellcheck-lsp](https://github.com/codedownio/typst-spellcheck-lsp/workflows/ci/badge.svg)

This project is an [LSP server](https://microsoft.github.io/language-server-protocol/specifications/lsp/3.17/specification/) implementation which provides spellchecking suggestions on a [Typst](https://typst.app/) document. It's the Typst counterpart of [`markdown-spellcheck-lsp`](https://github.com/codedownio/markdown-spellcheck-lsp).

It parses the document with the *official* Typst parser — the [`typst-syntax`](https://crates.io/crates/typst-syntax) crate compiled to WebAssembly (vendored in [`wasm/`](wasm/README.md), taken from [`codemirror-lang-typst`](https://github.com/kxxt/codemirror-lang-typst)'s build) — and pulls out the prose the author actually wrote: `Text` nodes under `Markup`. That naturally covers headings, list items, emphasis, and the markup inside content blocks like `#strike[...]`, while ignoring everything that isn't prose: code mode (`#let ...`, `#foo(...)`), raw blocks (`` `...` ``), math (`$...$`), comments, labels (`<name>`), references (`@name`), and string arguments. It then looks for spelling mistakes using [Hunspell](https://github.com/hunspell/hunspell), the industry-standard spellchecking library used in many browsers and OSes.

The WASM is instantiated directly in Node (no editor, no bundler, no npm dependency), so it stays self-contained.

## Example

In the Typst below, `typst-spellcheck-lsp` will flag `Introductoin`, `wralso`, and `deleteed`, but leave the function names, the `#link` URL, the raw block, and the math alone.

```typst
= Introductoin

This is a #strong[wralso] misspelled word, plus a #strike[deleteed] one.

See #link("https://mispeld.example.com")[the project page] for more.

Inline `code_is_not(checked)` and math $a^2 + b^2$ are skipped.
```

## Usage

```
typst-spellcheck-lsp \
  --affix-file /path/to/en_US.aff \
  --dic-file /path/to/en_US.dic \
  [--personal-dic-file /path/to/personal.dic] \
  [--check-line-comments] \
  [--check-block-comments] \
  --stdio
```

Comments are opaque in Typst (their bodies aren't parsed as markup), so they're skipped by default.
Pass `--check-line-comments` and/or `--check-block-comments` to also spellcheck the prose inside
`// ...` and `/* ... */`.
