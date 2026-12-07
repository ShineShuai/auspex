/** One line of the receipt: which rule produced which output from which inputs. */
export interface Step {
  id: string;
  rule: string;
  in: Record<string, unknown>;
  out: unknown;
}
