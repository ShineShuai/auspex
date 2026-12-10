import type { Step } from '../receipt';

/** A receipt step: which rule was applied to which inputs, with which output. */
export const step = (
  id: string,
  rule: string,
  input: Record<string, unknown>,
  out: Record<string, unknown>,
): Step => ({ id, rule, in: input, out });
