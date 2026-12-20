#!/usr/bin/env node
/**
 * Generates data/chars-standard.json: the 8,105 characters of the 《通用规范汉字表》 (2013), the national list of
 * standard characters. The name suggestions draw their candidates from it.
 *
 * Source: data/chars-readings-tghz2013.txt (pinyin-data v0.16.2, MIT, unchanged), one line per character:
 * `U+4E00: yī  # 一`. The code point is read from the line, not the character after the `#`.
 *
 * Usage: node tools/gen_chars_standard.mjs [--check]
 *   --check  exits with an error when data/chars-standard.json differs from what the source gives
 * Deterministic output (no timestamps).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const source = join(root, 'data', 'chars-readings-tghz2013.txt');
const out = join(root, 'data', 'chars-standard.json');

export function standardChars(text) {
  const list = [];
  for (const line of text.split('\n')) {
    const m = /^U\+([0-9A-F]+):/.exec(line);
    if (m) list.push(String.fromCodePoint(Number.parseInt(m[1], 16)));
  }
  return list;
}

export function build() {
  const list = standardChars(readFileSync(source, 'utf8'));
  const doc = {
    meta: {
      source:
        'data/chars-readings-tghz2013.txt (pinyin-data v0.16.2, MIT): the characters of 《通用规范汉字表》 (2013)',
      generator: 'tools/gen_chars_standard.mjs',
      count: list.length,
    },
    c: list.join(''),
  };
  return `${JSON.stringify(doc, null, 2)}\n`; // the layout Biome gives this file
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = build();
  if (process.argv.includes('--check')) {
    if (readFileSync(out, 'utf8') !== text) {
      console.error('data/chars-standard.json is not what tools/gen_chars_standard.mjs gives');
      process.exit(1);
    }
  } else {
    writeFileSync(out, text);
    console.log(`wrote ${out}`);
  }
}
