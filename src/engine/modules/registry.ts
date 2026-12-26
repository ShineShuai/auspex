import { canonicalJson, hash53 } from '../hash';
import type { Pillars } from '../pillars';
import type { Step } from '../receipt';

export interface BoolSpec {
  type: 'boolean';
  default: boolean;
}
export interface NumSpec {
  type: 'number';
  min: number;
  max: number;
  step: number;
  default: number;
}
export interface EnumSpec<T extends string = string> {
  type: 'enum';
  options: readonly T[];
  default: T;
}
export type AnySpec = BoolSpec | NumSpec | EnumSpec;

/** One spec per parameter; the UI generates its controls from these. */
export type ParamSpecs<P> = {
  [K in keyof P]: P[K] extends boolean
    ? BoolSpec
    : P[K] extends number
      ? NumSpec
      : P[K] extends string
        ? EnumSpec<P[K]>
        : never;
};

export type NoParams = Record<never, never>;

export interface ModuleOutput<R = unknown> {
  value: R;
  trace: Step[];
}

/** Facts about the birth that some modules need beyond the four pillars (e.g. 起运 needs the instant). */
export interface BirthFacts {
  /** The physical instant (UTC ms). With an unknown hour this is the noon reading. */
  utcMs: number;
  /** The recorded wall clock read as UTC fields, for calendar arithmetic (start dates). */
  localMs: number;
  gender?: 'm' | 'f';
}

export interface ModuleContext {
  pillars: Pillars;
  hourKnown: boolean;
  /** Absent in contexts without a birth instant; modules that need it return null. */
  birth?: BirthFacts;
  /** Value of an already evaluated dependency (modules only read what they declare in `deps`). */
  get<R>(id: string): R | null;
  /** Resolved parameters of a module named in `reads`. */
  paramsOf(id: string): Record<string, boolean | number | string>;
}

export interface ModuleDef<P, R> {
  id: string;
  deps: readonly string[];
  /** Modules whose parameters this one reads, without enabling them. */
  reads?: readonly string[];
  params: ParamSpecs<P>;
  run(ctx: ModuleContext, params: P): ModuleOutput<R> | null;
}

export interface RegisteredModule {
  id: string;
  deps: readonly string[];
  reads: readonly string[];
  params: Record<string, AnySpec>;
  run(ctx: ModuleContext, raw: Record<string, unknown> | undefined): ModuleOutput | null;
}

/** Fill defaults and clamp or reject invalid values (selections come from URLs and storage). */
export function resolveParams(
  specs: Record<string, AnySpec>,
  raw: Record<string, unknown> | undefined,
): Record<string, boolean | number | string> {
  const out: Record<string, boolean | number | string> = {};
  for (const [key, spec] of Object.entries(specs)) {
    const v = raw?.[key];
    if (spec.type === 'boolean') {
      out[key] = typeof v === 'boolean' ? v : spec.default;
    } else if (spec.type === 'number') {
      const n = typeof v === 'number' && Number.isFinite(v) ? v : spec.default;
      out[key] = Math.min(spec.max, Math.max(spec.min, n));
    } else {
      out[key] = typeof v === 'string' && spec.options.includes(v) ? v : spec.default;
    }
  }
  return out;
}

export function defineModule<P, R>(def: ModuleDef<P, R>): RegisteredModule {
  const specs = def.params as Record<string, AnySpec>;
  return {
    id: def.id,
    deps: def.deps,
    reads: def.reads ?? [],
    params: specs,
    // The one unchecked cast: resolveParams returns exactly the keys declared by `specs`.
    run: (ctx, raw) => def.run(ctx, resolveParams(specs, raw) as P),
  };
}

export interface ModuleSelection {
  enabled: string[];
  params: Record<string, Record<string, unknown>>;
}

export interface EvalInput {
  pillars: Pillars;
  hourKnown: boolean;
  birth?: BirthFacts;
}

export interface EvalResult {
  /** Evaluation order: dependencies first. */
  order: string[];
  /** Enabled because another enabled module needs them. */
  auto: string[];
  /** null = unavailable (the module declined, or a dependency was unavailable). */
  results: Record<string, ModuleOutput | null>;
}

export interface Registry {
  modules: readonly RegisteredModule[];
  /** Evaluation order and automatically added dependencies, without running anything. */
  plan(selection: ModuleSelection): { order: string[]; auto: string[] };
  evaluate(input: EvalInput, selection: ModuleSelection): EvalResult;
}

const MEMO_LIMIT = 64;

export function createRegistry(modules: readonly RegisteredModule[]): Registry {
  const byId = new Map<string, RegisteredModule>();
  for (const m of modules) {
    if (byId.has(m.id)) throw new Error(`duplicate module id: ${m.id}`);
    byId.set(m.id, m);
  }
  for (const m of modules) {
    for (const d of m.deps) if (!byId.has(d)) throw new Error(`${m.id} depends on unknown ${d}`);
  }
  // Cycle check once, at registration.
  const state = new Map<string, 'visiting' | 'done'>();
  const visit = (id: string): void => {
    if (state.get(id) === 'done') return;
    if (state.get(id) === 'visiting') throw new Error(`dependency cycle through ${id}`);
    state.set(id, 'visiting');
    for (const d of byId.get(id)?.deps ?? []) visit(d);
    state.set(id, 'done');
  };
  for (const m of modules) visit(m.id);

  const memo = new Map<number, EvalResult>();

  function plan(selection: ModuleSelection): { order: string[]; auto: string[] } {
    const requested = [...new Set(selection.enabled)].filter((id) => byId.has(id));
    const order: string[] = [];
    const place = (id: string): void => {
      if (order.includes(id)) return;
      for (const d of byId.get(id)?.deps ?? []) place(d);
      order.push(id);
    };
    for (const id of requested) place(id);
    return { order, auto: order.filter((id) => !requested.includes(id)) };
  }

  function evaluate(input: EvalInput, selection: ModuleSelection): EvalResult {
    const { order, auto } = plan(selection);

    const paramsOf = (id: string) =>
      resolveParams(byId.get(id)?.params ?? {}, selection.params[id]);
    const used = [...order, ...order.flatMap((id) => byId.get(id)?.reads ?? [])];
    const resolved = used.map((id) => [id, paramsOf(id)]);
    const key = hash53(
      // `auto` is part of the result, and equal `resolved` lists can differ in it
      canonicalJson({
        p: input.pillars,
        h: input.hourKnown,
        b: input.birth,
        r: resolved,
        a: auto,
      }),
    );
    const hit = memo.get(key);
    if (hit) return hit;

    const results: Record<string, ModuleOutput | null> = {};
    const ctx: ModuleContext = {
      pillars: input.pillars,
      hourKnown: input.hourKnown,
      ...(input.birth ? { birth: input.birth } : {}),
      get: <R>(id: string): R | null => (results[id]?.value as R | undefined) ?? null,
      paramsOf,
    };
    for (const id of order) {
      const m = byId.get(id);
      if (!m) continue;
      const blocked = m.deps.some((d) => results[d] == null);
      results[id] = blocked ? null : m.run(ctx, selection.params[id]);
    }
    const out: EvalResult = { order, auto, results };
    if (memo.size >= MEMO_LIMIT) memo.delete(memo.keys().next().value as number);
    memo.set(key, out);
    return out;
  }

  return { modules, plan, evaluate };
}
