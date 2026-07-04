# CHANGELOG

# 0.1.0

Initial release. A Typst spellchecker over LSP, forked from `markdown-spellcheck-lsp`.

* Prose is identified with the official Typst parser (`codemirror-lang-typst`, the `typst-syntax` crate compiled to WebAssembly, instantiated directly in Node): it checks `Text` nodes under `Markup` — headings, list items, emphasis and content-block markup — while skipping code, raw blocks, math, labels, references and string arguments. Contractions stay whole across Typst's SmartQuote nodes.
* `--check-line-comments` and `--check-block-comments` flags additionally spellcheck the prose inside `// ...` and `/* ... */` comments (off by default, since comment bodies are opaque in Typst).
