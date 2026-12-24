// Links between the Markdown documents must point at existing files.
import { describe, expect, it } from 'vitest';

const raw = import.meta.glob(['/docs/**/*.md', '/*.md', '/data/*.md', '/tools/**/*.md'], {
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
// Links are read from the prose: fenced blocks and inline code are examples.
const docs = Object.entries(raw).map(([p, text]) => ({
  path: p.slice(1),
  prose: text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, ''),
}));

describe('documents', () => {
  it('finds the documents', () => {
    expect(docs.map((d) => d.path)).toContain('docs/DESIGN.md');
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
});
