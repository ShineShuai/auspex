// The built page carries a Content-Security-Policy that the page can live with: no inline script or style to allow.
import { build } from 'vite';
import { describe, expect, it } from 'vitest';
import { CSP } from '../../vite.config';

describe('Content-Security-Policy', () => {
  it("allows only the site's own files, and no inline script, style or eval", () => {
    const directives = new Map(
      CSP.split('; ').map((d) => [d.split(' ')[0], d.split(' ').slice(1)]),
    );
    for (const name of ['default-src', 'script-src', 'style-src', 'connect-src', 'worker-src']) {
      expect(directives.get(name), name).toEqual(["'self'"]);
    }
    expect(directives.get('object-src')).toEqual(["'none'"]);
    expect(CSP).not.toMatch(/unsafe-|\*|https?:/);
  });

  it('is in the built page once, before any script, and the page has nothing inline for it to block', async () => {
    const result = await build({
      configFile: new URL('../../vite.config.ts', import.meta.url).pathname,
      logLevel: 'silent',
      build: { write: false },
    });
    const outputs = (Array.isArray(result) ? result : [result]).flatMap((r) =>
      'output' in r ? r.output : [],
    );
    const page = outputs.find((o) => o.fileName === 'index.html');
    const html = page && 'source' in page ? String(page.source) : '';
    expect(html).toContain('<div id="app">');
    const tags = html.match(/<meta http-equiv="Content-Security-Policy"[^>]*>/g) ?? [];
    expect(tags).toHaveLength(1);
    expect(tags[0]).toContain(`content="${CSP}"`);
    expect(html.indexOf('Content-Security-Policy')).toBeLessThan(html.indexOf('<script'));
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)/); // no inline script
    expect(html).not.toMatch(/<style|\sstyle=/); // no inline style
    expect(html).not.toMatch(/\son[a-z]+=/); // no inline handler
  }, 60_000);
});
