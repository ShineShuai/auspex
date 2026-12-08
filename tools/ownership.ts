/** Ownership checks for delivered patches. Pure functions; see tools/check-ownership.mjs. */

export interface Ownership {
  classes: Record<string, string[]>;
}

/** `*` within a path segment, `**` across segments, `?` one character. */
export function globToRegExp(glob: string): RegExp {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob.charAt(i);
    if (c === '*') {
      if (glob.charAt(i + 1) === '*') {
        i++;
        if (glob.charAt(i + 1) === '/') {
          i++;
          re += '(?:.*/)?';
        } else re += '.*';
      } else re += '[^/]*';
    } else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

/** The class of a path (first matching class in the file's order) or `unowned`. */
export function classify(path: string, o: Ownership): string {
  for (const [name, globs] of Object.entries(o.classes)) {
    if (globs.some((g) => globToRegExp(g).test(path))) return name;
  }
  return 'unowned';
}

/** Paths touched by a unified diff (both sides of renames; /dev/null ignored). */
export function patchPaths(patch: string): string[] {
  const out = new Set<string>();
  for (const line of patch.split('\n')) {
    const m = /^diff --git a\/(.+?) b\/(.+)$/.exec(line);
    if (m?.[1] && m[2]) {
      out.add(m[1]);
      out.add(m[2]);
    }
  }
  return [...out].sort();
}

export type Who = 'A' | 'B' | 'integrator';

export interface Report {
  who: Who;
  ok: boolean;
  /** Files in the developer's own area (or free docs). */
  own: string[];
  /** Files owned by the other developer: never allowed. */
  foreign: string[];
  /** Shared files: integrator only (allowed in a --hot patch). */
  shared: string[];
  /** Contract files: integrator only, announce and update the contract test. */
  frozen: string[];
  unowned: string[];
}

export function check(paths: string[], who: Who, o: Ownership, hot = false): Report {
  const r: Report = { who, ok: true, own: [], foreign: [], shared: [], frozen: [], unowned: [] };
  const other = who === 'A' ? 'B' : 'A';
  for (const p of paths) {
    const c = classify(p, o);
    if (c === 'free' || c === who) r.own.push(p);
    else if (c === 'A' || c === 'B') {
      if (who === 'integrator' || c === other) r.foreign.push(p);
    } else if (c === 'shared') r.shared.push(p);
    else if (c === 'frozen') r.frozen.push(p);
    else r.unowned.push(p);
  }
  const sharedAllowed = who === 'integrator' || hot;
  r.ok =
    r.foreign.length === 0 &&
    r.unowned.length === 0 &&
    (sharedAllowed || (r.shared.length === 0 && r.frozen.length === 0));
  return r;
}
