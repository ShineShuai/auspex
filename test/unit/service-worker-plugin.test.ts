// The build step that writes dist/sw.js: the file list and the version of a build.
import { build } from 'vite';
import { describe, expect, it } from 'vitest';
import { buildServiceWorker, readBuild, SW_FILE } from '../../tools/service-worker.mjs';

// @types/node is not installed: the modules of Node go through a computed name, with the few functions typed here.
interface NodeFs {
  existsSync(path: string): boolean;
  mkdtempSync(prefix: string): string;
  mkdirSync(path: string): void;
  writeFileSync(path: string, data: string): void;
  readFileSync(path: URL, encoding: 'utf8'): string;
  rmSync(path: string, options: { recursive: boolean }): void;
}
const nodeFs = 'node:fs';
const nodeOs = 'node:os';
const nodePath = 'node:path';

const bytes = (s: string) => new TextEncoder().encode(s);
const TEMPLATE = "const VERSION = '__VERSION__';\nconst FILES = __FILES__;\n";

describe('buildServiceWorker', () => {
  const first = { path: 'assets/a.js', bytes: bytes('one') };
  const second = { path: 'index.html', bytes: bytes('<html>') };
  const files = [first, second];

  it('fills in the file list and a 12-digit version', () => {
    const sw = buildServiceWorker(TEMPLATE, files);
    expect(sw).toContain('const FILES = ["assets/a.js","index.html"];');
    expect(sw).toMatch(/const VERSION = '[0-9a-f]{12}';/);
    expect(sw).not.toContain('__');
  });

  it('is the same for the same build, and changes with a byte or a name', () => {
    const version = (f: typeof files) =>
      /VERSION = '(\w+)'/.exec(buildServiceWorker(TEMPLATE, f))?.[1];
    expect(version(files)).toBe(version(structuredClone(files)));
    expect(version([{ ...first, bytes: bytes('two') }, second])).not.toBe(version(files));
    expect(version([{ ...first, path: 'assets/b.js' }, second])).not.toBe(version(files));
  });

  it('is what the template of the repository needs: each placeholder once', async () => {
    const fs = (await import(nodeFs)) as NodeFs;
    const template = fs.readFileSync(
      new URL('../../tools/service-worker.template.js', import.meta.url),
      'utf8',
    );
    expect(template.match(/__VERSION__/g)).toHaveLength(1);
    expect(template.match(/__FILES__/g)).toHaveLength(1);
  });
});

describe('readBuild', () => {
  it('lists the files of a directory with / paths, sorted, without the worker itself', async () => {
    const fs = (await import(nodeFs)) as NodeFs;
    const os = (await import(nodeOs)) as { tmpdir(): string };
    const path = (await import(nodePath)) as { join(...parts: string[]): string };
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'auspex-build-'));
    fs.mkdirSync(path.join(dir, 'assets'));
    fs.writeFileSync(path.join(dir, 'index.html'), 'x');
    fs.writeFileSync(path.join(dir, 'assets', 'b.js'), 'b');
    fs.writeFileSync(path.join(dir, 'assets', 'a.js'), 'a');
    fs.writeFileSync(path.join(dir, SW_FILE), 'old worker');
    expect(readBuild(dir).map((f) => f.path)).toEqual([
      'assets/a.js',
      'assets/b.js',
      'index.html',
    ]);
    fs.rmSync(dir, { recursive: true });
  });
});

describe('the plugin in a real build', () => {
  const config = new URL('../../vite.config.ts', import.meta.url).pathname;

  it('writes nothing for a build in memory (the test of the policy builds like that, and there may be no dist)', async () => {
    const fs = (await import(nodeFs)) as NodeFs;
    const os = (await import(nodeOs)) as { tmpdir(): string };
    const path = (await import(nodePath)) as { join(...parts: string[]): string };
    const outDir = path.join(os.tmpdir(), 'auspex-never-written');
    await build({ configFile: config, logLevel: 'silent', build: { write: false, outDir } });
    expect(fs.existsSync(outDir)).toBe(false);
  });

  it('writes sw.js into the directory of the build, with the files of the page, the manifest and the icons', async () => {
    const fs = (await import(nodeFs)) as NodeFs & {
      readFileSync(path: string, encoding: 'utf8'): string;
    };
    const os = (await import(nodeOs)) as { tmpdir(): string };
    const path = (await import(nodePath)) as { join(...parts: string[]): string };
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'auspex-out-'));
    await build({ configFile: config, logLevel: 'silent', build: { outDir, emptyOutDir: true } });
    const worker = fs.readFileSync(path.join(outDir, SW_FILE), 'utf8');
    const files = JSON.parse(/const FILES = (\[.*\]);/.exec(worker)?.[1] ?? '[]') as string[];
    for (const file of [
      'index.html',
      'manifest.webmanifest',
      'favicon.svg',
      'icons/icon-192.png',
      'icons/icon-512.png',
    ]) {
      expect(files, file).toContain(file);
    }
    expect(files.some((f) => f.startsWith('assets/') && f.endsWith('.js'))).toBe(true);
    expect(files).not.toContain(SW_FILE);
    expect(worker).toMatch(/const VERSION = '[0-9a-f]{12}';/);
    fs.rmSync(outDir, { recursive: true });
  }, 60_000);
});
