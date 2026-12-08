/**
 * Share links are assembled from, and applied to, every feature that registered a hook, so a
 * feature adds its fields to links without editing the share panel or the chart state.
 *
 *   registerShareHook({ collect, apply }) at module load, in the feature's own state file.
 */
import { decodeShared, type SharedState } from '../engine/share';

export interface ShareContext {
  /** True when the user opted into birth data. Features holding personal data honour it. */
  includeBirth: boolean;
}

export interface ShareHook {
  /**
   * The fields this feature contributes. Read signals here (it runs inside an effect, so the
   * link re-encodes when they change). Return `rules` only from the chart hook.
   */
  collect(ctx: ShareContext): Partial<Omit<SharedState, 'v'>> | undefined;
  /** Apply the fields this feature owns from a decoded link. */
  apply(state: SharedState): void;
}

const hooks: ShareHook[] = [];

export function registerShareHook(hook: ShareHook): void {
  hooks.push(hook);
}

/** The merged state of all hooks, or null when no hook supplies the rules. */
export function collectShared(ctx: ShareContext): SharedState | null {
  const merged: Partial<Omit<SharedState, 'v'>> = {};
  for (const hook of hooks) Object.assign(merged, hook.collect(ctx));
  return merged.rules ? { v: 1, ...merged, rules: merged.rules } : null;
}

export function applyShared(state: SharedState): void {
  for (const hook of hooks) hook.apply(state);
}

/** Apply a share link found in `#/<route>?s=<token>`; invalid tokens are ignored. */
export async function loadFromHash(hash: string): Promise<boolean> {
  const token = new URLSearchParams(hash.split('?')[1] ?? '').get('s');
  if (!token) return false;
  const state = await decodeShared(token);
  if (!state) return false;
  applyShared(state);
  return true;
}
