/**
 * The given names of one search, grouped by score without listing them all. Characters with the same
 * traits form a class and a pair of classes is scored once, so tens of millions of names need a few
 * hundred thousand scores. The names that their class pair does not stand for (a common `link`, a
 * whole-name record) are held one by one, as are all names of one character. Wishes are part of a
 * class, so a pair of classes grants them or not as a whole.
 */
import type { Candidate } from './suggest';
import type { NameUse } from './whole';

export interface SpaceRules {
  /** The characters to combine. */
  chars: readonly string[];
  length: 1 | 2;
  /** Bit i is set when the character grants the i-th wish. */
  wishesOf(ch: string): number;
  /** The wishes' bits (0: none): a name must be granted one of them, with `wantAll` each. */
  wanted: number;
  wantAll: boolean;
  traits(ch: string): { key: string; links: string[] };
  /** The total of a name, or null when no module can score it. */
  score(given: string): number | null;
  use(given: string): NameUse | undefined;
  /** A name whose record rules it out. */
  rejects(use: NameUse): boolean;
  /** The characters that whole-name records can consist of. */
  recorded: readonly string[];
  /** Best name first. Names of one score must be ordered by their characters, first one first. */
  order(x: Candidate, y: Candidate): number;
}

/** The names of one score. */
export interface Level {
  cell: number;
  total: number;
  count: number;
}

export interface NameSpace {
  /** Best first. */
  levels: readonly Level[];
  /** Names in all levels. */
  size: number;
  /** The name as the search lists it, or null when the search does not cover it. */
  get(given: string): Candidate | null;
  /** The names of a level, in order, generated as they are read. */
  walk(level: Level): Iterable<Candidate>;
  /** Every name with this character, in order. */
  containing(ch: string): Candidate[];
}

/** Scores that differ by less than this are the same score: sums in a different order differ by rounding. */
export const SAME_SCORE = 1e-9;
/** A score on a grid of SAME_SCORE: comparing grid cells is a transitive order, comparing distances is not. */
export const cell = (x: number): number => Math.round(x / SAME_SCORE);

interface Member {
  ch: string;
  index: number;
  links: string[];
  wishes: number;
  group: Group;
}

/** Characters with the same traits, in the order of names. */
interface Group {
  id: number;
  /** Groups with equal traits (they differ in wishes) share their scores. */
  traits: number;
  wishes: number;
  members: Member[];
}

/** The names of two groups that are not held one by one. */
interface Block {
  first: Group;
  second: Group;
  total: number;
}

interface Bucket extends Level {
  listed: Candidate[];
  sorted: boolean;
  blocks: Block[];
}

interface Node {
  name: Candidate;
  block: Block;
  i: number;
  j: number;
}

class Heap<T> {
  private readonly items: T[] = [];
  constructor(private readonly order: (a: T, b: T) => number) {}

  push(item: T): void {
    const { items } = this;
    let i = items.length;
    while (i > 0) {
      const up = (i - 1) >> 1;
      const parent = items[up] as T;
      if (this.order(parent, item) <= 0) break;
      items[i] = parent;
      i = up;
    }
    items[i] = item;
  }

  pop(): T | undefined {
    const { items } = this;
    const top = items[0];
    const last = items.pop();
    if (last === undefined || items.length === 0) return top;
    let i = 0;
    for (;;) {
      let down = 2 * i + 1;
      if (down >= items.length) break;
      const right = items[down + 1];
      if (right !== undefined && this.order(right, items[down] as T) < 0) down++;
      if (this.order(last, items[down] as T) <= 0) break;
      items[i] = items[down] as T;
      i = down;
    }
    items[i] = last;
    return top;
  }
}

export function createSpace(rules: SpaceRules): NameSpace {
  const { length, wanted, order } = rules;
  const single = (given: string): Candidate => ({ given, total: 0 });
  const chars = [...rules.chars].sort((a, b) => order(single(a), single(b)));

  const groups = new Map<string, Group>();
  const traits = new Map<string, number>();
  const members = new Map<string, Member>();
  for (const [index, ch] of chars.entries()) {
    const { key, links } = rules.traits(ch);
    const wishes = rules.wishesOf(ch);
    let group = groups.get(`${wishes} ${key}`);
    if (!group) {
      let same = traits.get(key);
      if (same === undefined) {
        same = traits.size;
        traits.set(key, same);
      }
      group = { id: groups.size, traits: same, wishes, members: [] };
      groups.set(`${wishes} ${key}`, group);
    }
    const member = { ch, index, links, wishes, group };
    group.members.push(member);
    members.set(ch, member);
  }

  const linked = (a: Member, b: Member): boolean => a.links.some((l) => b.links.includes(l));
  const pairId = (a: Member, b: Member): number => a.index * chars.length + b.index;
  const groupId = (a: Group, b: Group): number => a.id * groups.size + b.id;

  // One score per pair of traits (and one more for their linked names).
  const totals = new Map<number, number | null>();
  const totalOf = (name: readonly Member[]): number | null => {
    const [a, b] = name as [Member, Member?];
    const key = b
      ? 2 * (a.group.traits * traits.size + b.group.traits) + (linked(a, b) ? 1 : 0)
      : -1 - a.group.traits;
    let total = totals.get(key);
    if (total === undefined) {
      total = rules.score(name.map((m) => m.ch).join(''));
      totals.set(key, total);
    }
    return total;
  };

  /** Do characters with these wishes make a name the search wants? */
  const grants = (wishes: number): boolean => {
    if (wanted === 0) return true;
    return rules.wantAll ? (wishes & wanted) === wanted : (wishes & wanted) !== 0;
  };

  const get = (given: string): Candidate | null => {
    const name = Array.from(given, (ch) => members.get(ch));
    if (name.length !== length || !name.every((m) => m !== undefined)) return null;
    if (new Set(name).size !== length) return null;
    if (!grants(name.reduce((bits, m) => bits | m.wishes, 0))) return null;
    const use = rules.use(given);
    if (use && rules.rejects(use)) return null;
    const total = totalOf(name);
    return total === null ? null : { given, total, ...(use && { use }) };
  };

  const buckets = new Map<number, Bucket>();
  const bucket = (total: number): Bucket => {
    const at = cell(total);
    let found = buckets.get(at);
    if (!found) {
      found = { cell: at, total, count: 0, listed: [], sorted: false, blocks: [] };
      buckets.set(at, found);
    }
    return found;
  };
  const list = (name: Candidate | null): void => {
    if (!name) return;
    const at = bucket(name.total);
    at.listed.push(name);
    at.count++;
  };

  /** The pairs that are held one by one: their characters share a link, or the name has a record. */
  const special = new Set<number>();
  const byIndex: Member[] = [...members.values()];
  const pairOf = (id: number): [Member, Member] => [
    byIndex[Math.floor(id / chars.length)] as Member,
    byIndex[id % chars.length] as Member,
  ];
  const hold = (a: Member, b: Member): void => {
    if (a !== b && grants(a.wishes | b.wishes)) special.add(pairId(a, b));
  };

  function addBlocks(): void {
    const byLink = new Map<string, Member[]>();
    for (const m of members.values()) {
      for (const link of m.links) {
        const same = byLink.get(link);
        if (same) same.push(m);
        else byLink.set(link, [m]);
      }
    }
    for (const same of byLink.values()) for (const a of same) for (const b of same) hold(a, b);
    const recorded = rules.recorded.map((ch) => members.get(ch)).filter((m) => m !== undefined);
    for (const a of recorded) {
      for (const b of recorded) {
        if (grants(a.wishes | b.wishes) && rules.use(a.ch + b.ch)) hold(a, b);
      }
    }

    const held = new Map<number, number>();
    for (const pair of special) {
      const [a, b] = pairOf(pair);
      const id = groupId(a.group, b.group);
      held.set(id, (held.get(id) ?? 0) + 1);
    }
    // A name of the block that is not held; rare characters are the likeliest, so look from the end.
    const sample = (first: Group, second: Group): [Member, Member] | null => {
      for (let i = first.members.length - 1; i >= 0; i--) {
        const a = first.members[i] as Member;
        for (let j = second.members.length - 1; j >= 0; j--) {
          const b = second.members[j] as Member;
          if (a !== b && !special.has(pairId(a, b))) return [a, b];
        }
      }
      return null;
    };
    for (const first of groups.values()) {
      for (const second of groups.values()) {
        if (!grants(first.wishes | second.wishes)) continue;
        const count =
          first.members.length * second.members.length -
          (first === second ? first.members.length : 0) -
          (held.get(groupId(first, second)) ?? 0);
        const name = count > 0 ? sample(first, second) : null;
        const total = name && totalOf(name);
        if (total === null) continue;
        const at = bucket(total);
        at.blocks.push({ first, second, total });
        at.count += count;
      }
    }
    for (const pair of special) {
      const [a, b] = pairOf(pair);
      list(get(a.ch + b.ch));
    }
  }

  if (length === 1) {
    for (const ch of chars) list(get(ch));
  } else {
    addBlocks();
  }

  /** The names of the blocks, merged: each block is in order along both characters. */
  function* generate(blocks: readonly Block[]): Generator<Candidate> {
    const heap = new Heap<Node>((x, y) => order(x.name, y.name));
    const push = (block: Block, i: number, j: number): void => {
      const a = block.first.members[i];
      const b = block.second.members[j];
      if (a && b) heap.push({ name: { given: a.ch + b.ch, total: block.total }, block, i, j });
    };
    for (const block of blocks) push(block, 0, 0);
    for (let node = heap.pop(); node; node = heap.pop()) {
      const { block, i, j } = node;
      const a = block.first.members[i] as Member;
      const b = block.second.members[j] as Member;
      if (a !== b && !special.has(pairId(a, b))) yield node.name;
      push(block, i, j + 1);
      if (j === 0) push(block, i + 1, 0);
    }
  }

  function* walk(level: Level): Generator<Candidate> {
    const at = level as Bucket;
    if (!at.sorted) {
      at.listed.sort(order);
      at.sorted = true;
    }
    let next = 0;
    for (const name of generate(at.blocks)) {
      for (let own = at.listed[next]; own && order(own, name) < 0; own = at.listed[++next]) {
        yield own;
      }
      yield name;
    }
    yield* at.listed.slice(next);
  }

  const levels = [...buckets.values()].sort((a, b) => b.cell - a.cell);
  return {
    levels,
    size: levels.reduce((n, l) => n + l.count, 0),
    get,
    walk,
    containing(ch) {
      const names =
        length === 1
          ? [ch]
          : chars.flatMap((other) => (other === ch ? [] : [ch + other, other + ch]));
      return names
        .map(get)
        .filter((c) => c !== null)
        .sort(order);
    },
  };
}
