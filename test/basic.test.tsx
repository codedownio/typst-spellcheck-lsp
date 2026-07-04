
import {spellcheckTypst, SpellcheckOptions} from "../src/spellcheck-typst";

test('Works for a basic sentence', async () => {
  await spell(`A basicq sentence`, [[0, 2, 8]]);
});

test('Works for a level 1 heading', async () => {
  await spell(`= A headingq level 1`, [[0, 4, 12]]);
});

test('Works for a level 1 heading on the second line', async () => {
  await spell(`\n= A headingq level 1`, [[1, 4, 12]]);
});

test('Works for a level 2 heading', async () => {
  await spell(`== This headingz is level 2`, [[0, 8, 16]]);
});

test('Works for strong (bold)', async () => {
  await spell(`A *boldz* word`, [[0, 3, 8]]);
});

test('Works for emphasis', async () => {
  await spell(`An _emphz_ test`, [[0, 4, 9]]);
});

test('Checks prose inside a content block but not the function name', async () => {
  await spell(`A #strike[deletez] here`, [[0, 10, 17]]);
});

test('Checks link text but not the URL argument', async () => {
  // "wrongg" lives inside the string argument and must not be flagged; only the [text] is prose.
  await spell(`See #link("http://wrongg.com")[the sitez]`, [[0, 35, 40]]);
});

test('Skips raw spans', async () => {
  await spell("A `wrongg` misspeld word", [[0, 11, 19]]);
});

test('Skips math', async () => {
  await spell(`Value $sum$ is misspeld`, [[0, 15, 23]]);
});

test('Skips line comments by default', async () => {
  await spell(`Realz text // wrongg`, [[0, 0, 5]]);
});

test('Checks line comments when enabled', async () => {
  await spell(`Realz text // wrongg`, [[0, 0, 5], [0, 14, 20]], { lineComments: true });
});

test('Skips block comments by default', async () => {
  await spell(`Textz /* wrongg */ end`, [[0, 0, 5]]);
});

test('Checks block comments when enabled', async () => {
  await spell(`Textz /* wrongg */ end`, [[0, 0, 5], [0, 9, 15]], { blockComments: true });
});

test('Line-comment flag does not check block comments', async () => {
  await spell(`Textz /* wrongg */ end`, [[0, 0, 5]], { lineComments: true });
});

test('Skips code statements', async () => {
  await spell(`#let x = "wrongg"\nThis is misspeld`, [[1, 8, 16]]);
});

test('Checks footnote body', async () => {
  await spell(`#footnote[a misspeld note] end`, [[0, 12, 20]]);
});

test('Skips labels', async () => {
  await spell(`Seez <mylabel> now`, [[0, 0, 4]]);
});

test('Skips references', async () => {
  await spell(`Textz @mylabel here`, [[0, 0, 5]]);
});

test('Works across list items on multiple lines', async () => {
  await spell(`= Title\n\n- First itemz\n- Second onez`, [
    [2, 8, 13],
    [3, 9, 13],
  ]);
});

test('Handles escaped markup characters', async () => {
  await spell(`A \\*literalz star`, [[0, 4, 12]]);
});

test(`Allows contractions`, async () => {
  await spell(`I've done a thing`, []);
  await spell(`I’ve done a thing`, []);
});

test(`Allows hyphens`, async () => {
  await spell(`The president is the commander-in-chief`, []);
});

test('Keeps accented words whole (does not split on the accent)', async () => {
  // With an ASCII-only word regex this would flag "rdz" (or "w"); the whole "wördz" should be one span.
  await spell(`A wördz here`, [[0, 2, 7]]);
});

test(`Tokenizes on punctuation`, async () => {
  await spell(`Oh good, it doesn't get confused by this`, []);
  await spell(`Oh good; it doesn't get confused by this`, []);
  await spell(`Oh good: it doesn't get confused by this`, []);
});


import {Nodehun} from "nodehun";
import * as fs from "fs";

const affix = fs.readFileSync(process.env.HUNSPELL_AFF);
const dictionary = fs.readFileSync(process.env.HUNSPELL_DIC);

const nodehun = new Nodehun(affix, dictionary);

/**
 * Return a list of spelling error locations as a tuple,
 * [line number, start ch, end ch]
 */
async function sp(input: string, options: SpellcheckOptions = {}): Array<[number, number, number]> {
  let diagnostics = await spellcheckTypst(nodehun, input, options);
  return diagnostics.map((x) =>
    [x.range.start.line, x.range.start.character, x.range.end.character]
  );
}

async function spell(input: string, locations: Array<[number, number, number]>, options: SpellcheckOptions = {}) {
  const locs = await sp(input, options);
  expect(locs).toStrictEqual(locations);
}
