#!/usr/bin/env node

import {spellcheckTypst} from './spellcheck-typst';

/*** This is a test main function for running the spellchecker on a file via "npm run check" ***/

import {Nodehun} from "nodehun";
const fs = require("fs");

const affix = fs.readFileSync("/usr/share/hunspell/en_US.aff");
const dictionary = fs.readFileSync("/usr/share/hunspell/en_US.dic");
const nodehun = new Nodehun(affix, dictionary);

const file = process.argv[2];

console.log("File", file);

let typst = `
= I've done a thing

Some prose with a *bold* word and a #strike[deleteted] one.

  `;

if (file) {
  typst = fs.readFileSync(file, "utf8");
}

spellcheckTypst(nodehun, typst).then((diagnostics) => {
  console.log("Diagnostics", JSON.stringify(diagnostics));
});
