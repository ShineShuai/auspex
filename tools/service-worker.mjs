// The Vite plugin that writes dist/sw.js: the template of tools/service-worker.template.js, filled in with the files of
// the build and a version. No dependency (workbox would add about a hundred packages for what is a page of code).
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

export const SW_FILE = 'sw.js';

/** Every file of a directory, as `{ path, bytes }` with a `/` path relative to it, sorted; the worker itself is left out. */
export function readBuild(dir) {
  const files = [];
  const walk = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else
        files.push({ path: relative(dir, full).split(sep).join('/'), bytes: readFileSync(full) });
    }
  };
  walk(dir);
  return files.filter((f) => f.path !== SW_FILE).sort((a, b) => (a.path < b.path ? -1 : 1));
}

/** The worker for these files: the version is a hash of every name and every byte, so it changes with any change. */
export function buildServiceWorker(template, files) {
  const hash = createHash('sha256');
  for (const f of files) {
    hash.update(f.path);
    hash.update(f.bytes);
  }
  return template
    .replace('__VERSION__', hash.digest('hex').slice(0, 12))
    .replace('__FILES__', JSON.stringify(files.map((f) => f.path)));
}

/**
 * Writes sw.js into the output directory when the build has finished (after the public files are copied). Only a build that
 * writes files has a directory to write into: a build in memory (`write: false`, as the test of the policy does) has none, and
 * a `dist` that an earlier build left behind is not its to touch.
 */
export function serviceWorker() {
  let root = process.cwd();
  let written = null;
  return {
    name: 'auspex:service-worker',
    apply: 'build',
    enforce: 'post',
    configResolved(config) {
      root = config.root;
    },
    writeBundle(options) {
      if (options.dir) written = resolve(root, options.dir);
    },
    closeBundle() {
      if (!written) return;
      const template = readFileSync(
        new URL('./service-worker.template.js', import.meta.url),
        'utf8',
      );
      writeFileSync(join(written, SW_FILE), buildServiceWorker(template, readBuild(written)));
    },
  };
}
