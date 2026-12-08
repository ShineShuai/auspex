/** Token codec for share links: deflate-raw + base64url, with hard limits for untrusted input. */

const toBase64Url = (bytes: Uint8Array): string => {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 8192)); // chunked: spreading a big array overflows the stack
  }
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
};

const fromBase64Url = (s: string): Uint8Array => {
  const b64 = s.replaceAll('-', '+').replaceAll('_', '/');
  const bin = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  const body = new Response(bytes as BodyInit).body;
  if (!body) throw new Error('no stream body');
  const stream = body.pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/**
 * Share links come from the URL, i.e. from anyone. Real states are a few hundred bytes, so refuse
 * long tokens and stop inflating at a hard cap (a 1 KB deflate stream can expand to gigabytes).
 */
export const MAX_TOKEN_CHARS = 4096;
export const MAX_INFLATED_BYTES = 32 * 1024;

async function inflateCapped(bytes: Uint8Array, limit: number): Promise<Uint8Array> {
  const body = new Response(bytes as BodyInit).body;
  if (!body) throw new Error('no stream body');
  const reader = body.pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > limit) {
      await reader.cancel();
      throw new RangeError('share token inflates beyond the limit');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

/** JSON text to token. */
export async function packToken(json: string): Promise<string> {
  return toBase64Url(await deflate(new TextEncoder().encode(json)));
}

/** Token to JSON text; throws on malformed or oversized input (callers treat that as "no state"). */
export async function unpackToken(token: string): Promise<string> {
  if (token.length > MAX_TOKEN_CHARS) throw new RangeError('share token too long');
  const raw = await inflateCapped(fromBase64Url(token), MAX_INFLATED_BYTES);
  return new TextDecoder().decode(raw);
}
