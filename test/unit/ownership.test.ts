import { describe, expect, it } from 'vitest';
import ownership from '../../docs/ownership.json';
import { check, classify, globToRegExp, patchPaths } from '../../tools/ownership';

describe('globToRegExp', () => {
  it.each([
    ['src/*.ts', 'src/a.ts', true],
    ['src/*.ts', 'src/x/a.ts', false],
    ['src/**', 'src/x/y/a.ts', true],
    ['src/**/a.ts', 'src/a.ts', true],
    ['src/**/a.ts', 'src/x/y/a.ts', true],
    ['src/**/a.ts', 'src/x/b.ts', false],
    ['tools/gen_cities*', 'tools/gen_cities.py', true],
    ['tools/gen_cities*', 'tools/gen_chars.py', false],
    ['a.b', 'axb', false],
    ['x?.ts', 'xy.ts', true],
  ])('%s vs %s -> %s', (glob, path, expected) => {
    expect(globToRegExp(glob).test(path)).toBe(expected);
  });
});

describe('patchPaths', () => {
  it('reads both sides of every file header, once', () => {
    const patch = [
      'diff --git a/src/a.ts b/src/a.ts',
      '--- a/src/a.ts',
      'diff --git a/old.ts b/new.ts',
      'rename from old.ts',
      'diff --git a/src/a.ts b/src/a.ts',
    ].join('\n');
    expect(patchPaths(patch)).toEqual(['new.ts', 'old.ts', 'src/a.ts']);
  });
});

describe('check', () => {
  const o = ownership;
  it('classifies by priority: frozen beats the area it sits in', () => {
    expect(classify('src/engine/modules/registry.ts', o)).toBe('frozen');
    expect(classify('src/engine/modules/luck.ts', o)).toBe('A');
    expect(classify('src/engine/name/aggregate.ts', o)).toBe('B');
    expect(classify('src/engine/pillars.ts', o)).toBe('shared');
    expect(classify('docs/next-A.md', o)).toBe('A');
    expect(classify('docs/review-B-round1.md', o)).toBe('B');
    expect(classify('docs/handoff-A/dst-reading.md', o)).toBe('A');
    expect(classify('docs/PROTOCOL.md', o)).toBe('shared');
    expect(classify('data/PROVENANCE-B.md', o)).toBe('B');
    expect(classify('brand/new/dir/file.ts', o)).toBe('unowned');
  });

  it("A may edit A files and A's documents, not B files, B's documents, shared or frozen files", () => {
    expect(check(['src/ui/components/PlaceSearch.tsx', 'docs/next-A.md'], 'A', o).ok).toBe(true);
    const docs = check(['docs/next-B.md', 'docs/PROTOCOL.md', 'tools/README.md'], 'A', o);
    expect(docs.foreign).toEqual(['docs/next-B.md']);
    expect(docs.shared).toEqual(['docs/PROTOCOL.md', 'tools/README.md']);
    const bad = check(['src/engine/name/x.ts', 'src/ui/app.tsx', 'src/ui/shareHooks.ts'], 'A', o);
    expect(bad.ok).toBe(false);
    expect(bad.foreign).toEqual(['src/engine/name/x.ts']);
    expect(bad.shared).toEqual(['src/ui/app.tsx']);
    expect(bad.frozen).toEqual(['src/ui/shareHooks.ts']);
  });

  it("a hotfiles patch may touch shared files but never the other developer's files", () => {
    expect(check(['src/ui/app.tsx'], 'B', o, true).ok).toBe(true);
    expect(check(['src/ui/chartState.ts'], 'B', o, true).ok).toBe(false);
  });

  it('the integrator may touch shared and frozen files but not A or B files', () => {
    expect(check(['src/ui/app.tsx', 'src/engine/analysis.ts'], 'integrator', o).ok).toBe(true);
    expect(check(['src/engine/modules/luck.ts'], 'integrator', o).ok).toBe(false); // A's file
    expect(check(['src/engine/name/x.ts'], 'integrator', o).ok).toBe(false); // B's file
  });

  it('unowned paths are never ok', () => {
    expect(check(['somewhere/else.ts'], 'A', o).unowned).toEqual(['somewhere/else.ts']);
    expect(check(['somewhere/else.ts'], 'integrator', o).ok).toBe(false);
  });
});

describe('docs/ownership.json covers the repository', () => {
  const files = Object.keys(
    import.meta.glob(
      [
        '/src/**/*',
        '/test/**/*',
        '/tools/**/*',
        '/data/**/*',
        '/docs/**/*',
        '/.github/**/*',
        '/*.json',
        '/*.ts',
        '/*.md',
        '/*.html',
        '/.gitignore',
        '/.nvmrc',
      ],
      { query: '?url', import: 'default' },
    ),
  ).map((p) => p.slice(1));

  it('finds the repository files', () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it('every file belongs to a class (add new directories to docs/ownership.json)', () => {
    const unowned = files.filter((f) => classify(f, ownership) === 'unowned');
    expect(unowned).toEqual([]);
  });

  it('no file is claimed by both A and B patterns', () => {
    const claims = (f: string, who: 'A' | 'B') =>
      (ownership.classes[who] ?? []).some((g) => globToRegExp(g).test(f));
    expect(files.filter((f) => claims(f, 'A') && claims(f, 'B'))).toEqual([]);
  });
});
