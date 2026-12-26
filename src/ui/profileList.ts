/** The stored profile list as text: reading it, and recovering what a damaged one still holds. */
import { isRecord } from '../engine/share';

export interface SavedProfile {
  id: string;
  /** Empty: the UI derives a label from the name. */
  label: string;
  data: Record<string, unknown>;
}

export interface Salvaged {
  profile: SavedProfile;
  /** Only its start survived: what is missing gets defaults. */
  cut: boolean;
}

/** The label, or else the name. */
export function nameOf({ label, data }: SavedProfile): string {
  const name = data.name as { surname?: string; given?: string } | undefined;
  return label || `${name?.surname ?? ''}${name?.given ?? ''}`;
}

/** The profiles in `text`, or null if none. `whole`: also null if one would be dropped. */
export function parseList(text: string | null, whole = false): SavedProfile[] | null {
  try {
    const list: unknown = JSON.parse(text ?? 'null');
    if (!Array.isArray(list)) return null;
    const ok = list.filter(
      (p): p is SavedProfile =>
        isRecord(p) && typeof p.id === 'string' && typeof p.label === 'string' && isRecord(p.data),
    );
    return ok.length && !(whole && ok.length < list.length) ? ok : null;
  } catch {
    return null;
  }
}

const tryParse = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

/** Walks JSON from an opening brace: where it closes, and where it can be cut and closed early. */
function scan(text: string) {
  const open: string[] = [];
  const cuts: { at: number; closers: string }[] = [];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '\\') i++;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === '{') open.unshift('}');
    else if (c === '[') open.unshift(']');
    else if (c === '}' || c === ']') {
      open.shift();
      if (open.length === 0) return { end: i + 1, cuts };
    } else if (c === ',') cuts.push({ at: i, closers: open.join('') });
  }
  return { end: -1, cuts };
}

const MAX_CUTS = 200; // far more commas than one profile has; bounds the work on garbage

/** The entry that starts `chunk`: whole if it parses, else as far as it can still be closed. */
function readEntry(chunk: string): { value: unknown; cut: boolean } | null {
  const { end, cuts } = scan(chunk);
  const whole = end < 0 ? undefined : tryParse(chunk.slice(0, end));
  if (whole !== undefined) return { value: whole, cut: false };
  for (const { at, closers } of cuts.slice(-MAX_CUTS).reverse()) {
    const value = tryParse(chunk.slice(0, at) + closers);
    if (value !== undefined) return { value, cut: true };
  }
  return null;
}

/**
 * The entries of a list that parses; else each is read on its own, from its `{"id"` to the next one,
 * so damage to one does not take the others with it.
 */
function entries(text: string): ({ value: unknown; cut: boolean } | null)[] {
  const list = tryParse(text);
  if (Array.isArray(list)) return list.map((value) => ({ value, cut: false }));
  const starts = [...text.matchAll(/\{\s*"(?:id|label)"\s*:/g)].map((m) => m.index);
  return starts.map((start, i) => readEntry(text.slice(start, starts[i + 1])));
}

/** Every entry still readable in damaged text. */
export function salvage(text: string): Salvaged[] {
  const found: Salvaged[] = [];
  const seen = new Map<string, string>(); // id -> content
  entries(text).forEach((entry, i) => {
    const value = entry?.value;
    if (!entry || !isRecord(value) || !isRecord(value.data) || Array.isArray(value.data)) return;
    const label = typeof value.label === 'string' ? value.label : '';
    const base = typeof value.id === 'string' ? value.id : `recovered-${i}`;
    const content = JSON.stringify([label, value.data]);
    let id = base;
    // a second copy of an id (joined sync versions): drop it if equal, else keep both
    for (let n = 2; seen.has(id); n++) {
      if (seen.get(id) === content) return;
      id = `${base}-${n}`;
    }
    seen.set(id, content);
    found.push({ profile: { id, label, data: value.data }, cut: entry.cut });
  });
  return found;
}

/** All that can be read from `text`, intact or damaged; a cut-off profile says so in its label. */
export function readable(text: string, cutMark: string): SavedProfile[] {
  return (
    parseList(text, true) ??
    salvage(text).map(({ profile, cut }) =>
      cut ? { ...profile, label: `${nameOf(profile)} ${cutMark}`.trim() } : profile,
    )
  );
}
