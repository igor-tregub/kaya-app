import { pinSchema } from '../../shared/schemas';
// The Workers Free plan allows about 10 ms CPU per request, and 20 000 iterations
// already use most of it, so a request derives at most once. A 4-digit PIN is
// protected by the 5-try lock, not by the iteration count.
const ITERATIONS = 20_000;
const SALT_BYTES = 16;

function toBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text), (ch) => ch.charCodeAt(0));
}

async function derive(pin: string, salt: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, key, 256);
  return new Uint8Array(bits);
}

export async function hashPin(pin: string, salt?: Uint8Array<ArrayBuffer>): Promise<{ hash: string; salt: string }> {
  const s = salt ?? crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  return { hash: toBase64(await derive(pin, s)), salt: toBase64(s) };
}

export async function verifyPin(pin: string, hash: string, salt: string): Promise<boolean> {
  const actual = await derive(pin, fromBase64(salt));
  const expected = fromBase64(hash);
  return constantTimeEqual(actual, expected);
}

export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!;
  return diff === 0;
}

/** A usable INITIAL_FATHER_PIN is exactly 4 digits; anything else counts as not set. */
export function initialPin(env: { INITIAL_FATHER_PIN?: string }): string | null {
  const parsed = pinSchema.safeParse({ pin: env.INITIAL_FATHER_PIN });
  return parsed.success ? parsed.data.pin : null;
}
