// Documents are per developer (docs/PROTOCOL.md, section 7). This test keeps the cross-references honest:
// links resolve, and every ID that is mentioned is defined once, in a file of the developer whose letter it carries.
import { describe, expect, it } from 'vitest';
import ownership from '../../docs/ownership.json';
import { classify } from '../../tools/ownership';

const raw = import.meta.glob(['/docs/**/*.md', '/*.md', '/data/*.md', '/tools/*.md'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const files = new Set(
  Object.keys(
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
      ],
      { query: '?url', import: 'default' },
    ),
  ).map((p) => p.slice(1)),
);
const docs = Object.entries(raw).map(([p, text]) => ({
  path: p.slice(1),
  owner: classify(p.slice(1), ownership),
  // Links and IDs are read from the prose: fenced blocks and inline code are examples.
  prose: text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, ''),
  text,
}));

const ID = /\b([AB])-([QPDRS])(\d+)\b/g;

describe('documents', () => {
  it('finds the documents', () => {
    expect(docs.length).toBeGreaterThan(10);
    expect(docs.map((d) => d.path)).toContain('docs/PROTOCOL.md');
  });

  it('every relative link points at an existing file', () => {
    const broken: string[] = [];
    for (const d of docs) {
      for (const m of d.prose.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
        const href = m[1] ?? '';
        if (/^(https?:|mailto:|#)/.test(href)) continue;
        const target = new URL(href.split('#')[0] ?? '', `http://x/${d.path}`).pathname.slice(1);
        if (!files.has(target)) broken.push(`${d.path} -> ${href}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it("no document links into the other developer's files (refer by ID: docs/PROTOCOL.md, section 7, rule 3)", () => {
    // A link breaks when its owner renames or merges the file, and then fails the other side's tests at merge time.
    const crossing: string[] = [];
    for (const d of docs) {
      for (const m of d.prose.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
        const href = m[1] ?? '';
        if (/^(https?:|mailto:|#)/.test(href)) continue;
        const target = new URL(href.split('#')[0] ?? '', `http://x/${d.path}`).pathname.slice(1);
        const owner = classify(target, ownership);
        if ((owner === 'A' || owner === 'B') && owner !== d.owner)
          crossing.push(`${d.path} -> ${href}`);
      }
    }
    expect(crossing).toEqual([]);
  });

  it("every developer's document names its owner", () => {
    const missing = docs
      .filter((d) => (d.owner === 'A' || d.owner === 'B') && !d.path.includes('/handoff-'))
      .filter((d) => !d.text.slice(0, 700).includes(`Owner: Dev ${d.owner}`))
      .map((d) => d.path);
    expect(missing).toEqual([]);
  });

  it('every ID that is mentioned is defined exactly once, in a file of the developer whose letter it carries', () => {
    // A definition is a table row or heading that starts with the ID, in a file owned by that letter (a wrapped prose line is not).
    const defined = new Map<string, string[]>();
    for (const d of docs) {
      for (const line of d.prose.split('\n')) {
        const m = /^\s*(?:\|\s*|#+\s*)([AB])-([QPDRS]\d+)\b/.exec(line);
        if (m && m[1] === d.owner) {
          const id = `${m[1]}-${m[2]}`;
          defined.set(id, [...(defined.get(id) ?? []), d.path]);
        }
      }
    }
    const problems: string[] = [];
    for (const [id, where] of defined)
      if (where.length > 1) problems.push(`${id} defined twice: ${where.join(', ')}`);
    for (const d of docs) {
      for (const m of d.prose.matchAll(ID)) {
        const id = `${m[1]}-${m[2]}${m[3]}`;
        if (!defined.has(id)) problems.push(`${d.path}: ${id} is not defined`);
      }
    }
    expect([...new Set(problems)]).toEqual([]);
  });
});
