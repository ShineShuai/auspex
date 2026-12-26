/** Passphrase encryption: PBKDF2-SHA-256 key, AES-256-GCM. Passphrase and key are never stored. */
export interface VaultKey {
  key: CryptoKey;
  salt: string;
  iterations: number;
}

const ITERATIONS = 600_000;
const toBase64 = (b: Uint8Array) => btoa(Array.from(b, (c) => String.fromCharCode(c)).join(''));
const fromBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));

// tolerant of white space: an editor may have re-indented the file
export const isSealed = (text: string | null): boolean =>
  /^\s*\{\s*"vault"\s*:\s*1\s*,/.test(text ?? '');

export async function createKey(
  passphrase: string,
  salt = toBase64(random(16)),
  iterations = ITERATIONS,
): Promise<VaultKey> {
  const bytes = new TextEncoder().encode(passphrase.normalize('NFC'));
  const base = await crypto.subtle.importKey('raw', bytes, 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64(salt), iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  return { key, salt, iterations };
}

export async function seal({ key, salt, iterations }: VaultKey, text: string): Promise<string> {
  const iv = random(12);
  const bytes = new TextEncoder().encode(text);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
  return JSON.stringify({
    vault: 1,
    iterations,
    salt,
    iv: toBase64(iv),
    data: toBase64(new Uint8Array(data)),
  });
}

/** The plain text, or null for a wrong key or damaged data. */
export async function decrypt({ key }: VaultKey, sealed: string): Promise<string | null> {
  try {
    const { iv, data } = JSON.parse(sealed);
    const alg = { name: 'AES-GCM', iv: fromBase64(iv) };
    return new TextDecoder().decode(await crypto.subtle.decrypt(alg, key, fromBase64(data)));
  } catch {
    return null;
  }
}

export async function unseal(sealed: string, passphrase: string) {
  try {
    const { salt, iterations } = JSON.parse(sealed);
    if (!(iterations <= 2_000_000)) return null; // an imported file must not freeze the page
    const key = await createKey(passphrase, salt, iterations);
    const text = await decrypt(key, sealed);
    return text === null ? null : { key, text };
  } catch {
    return null;
  }
}
