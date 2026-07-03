# CHANGELOG

# 0.7.0

* Fork of `markdown-spellcheck-lsp` for Typst. Prose is identified with the official Typst parser (`codemirror-lang-typst`, the `typst-syntax` crate compiled to WebAssembly, instantiated directly in Node): it checks `Text` nodes under `Markup` — headings, list items, emphasis and content-block markup — while skipping code, raw blocks, math, comments, labels, references and string arguments. Contractions stay whole across Typst's SmartQuote nodes.

# 0.6.2

* Support "shutdown" request and "exit" notification.
