#!/usr/bin/env node
// Usage: node --disable-warning=ExperimentalWarning tools/check-ownership.mjs <A|B|integrator> <patch|-> [--hot]
// Checks that a unified diff only touches the files its author may edit (docs/ownership.json).
// Exit code 1 when it does not. `--hot`: the patch is the separate hotfiles.patch for shared files.
import { readFileSync } from 'node:fs';

const { check, patchPaths } = await import('./ownership.ts');
const [who, file, ...flags] = process.argv.slice(2);
if (!['A', 'B', 'integrator'].includes(who ?? '') || !file) {
  console.error('usage: check-ownership.mjs <A|B|integrator> <patch|-> [--hot]');
  process.exit(2);
}
const ownership = JSON.parse(
  readFileSync(new URL('../docs/ownership.json', import.meta.url), 'utf8'),
);
const patch = readFileSync(file === '-' ? 0 : file, 'utf8');
const report = check(patchPaths(patch), who, ownership, flags.includes('--hot'));

const show = (title, list) => {
  if (list.length > 0)
    console.log(`${title} (${list.length}):\n${list.map((p) => `  ${p}`).join('\n')}`);
};
show('own area / free docs', report.own);
show('FOREIGN: owned by the other developer (not allowed)', report.foreign);
show(
  report.who === 'integrator' || flags.includes('--hot')
    ? 'shared files (allowed here)'
    : 'SHARED: integrator only, send as hotfiles.patch',
  report.shared,
);
show(
  report.who === 'integrator' || flags.includes('--hot')
    ? 'frozen contract files (announce as a P item, see docs/PROTOCOL.md, update contracts.test.ts)'
    : 'FROZEN: integrator only',
  report.frozen,
);
show('UNOWNED: add to docs/ownership.json', report.unowned);
console.log(report.ok ? 'OK' : 'NOT OK');
process.exit(report.ok ? 0 : 1);
