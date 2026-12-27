/**
 * One reader per saved value: the value to use, or undefined when it cannot be used. A bad entry of a
 * collection, or a bad field among options, is dropped or gets its default; only a wrong shape rejects
 * the whole value.
 */
export type Codec<T> = (x: unknown) => T | undefined;

export const when =
  <T>(ok: (x: unknown) => boolean): Codec<T> =>
  (x) =>
    ok(x) ? (x as T) : undefined;
