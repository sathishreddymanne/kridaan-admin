/**
 * Signed session cookie (HMAC-SHA256 via Web Crypto) – works in proxy.ts and in server code.
 * The signing key mixes the session secret with the password, so changing
 * ADMIN_PASSWORD signs everybody out.
 */
export const SESSION_COOKIE = "kadmin";
export const SESSION_DAYS = 7;

const enc = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string): Uint8Array {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function key(secret: string, password: string) {
  return crypto.subtle.importKey("raw", enc.encode(`${secret}|${password}`), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

export async function createSessionToken(secret: string, password: string): Promise<string> {
  const payload = b64url(enc.encode(JSON.stringify({ v: 1, exp: Date.now() + SESSION_DAYS * 86_400_000 })));
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", await key(secret, password), enc.encode(payload)));
  return `${payload}.${b64url(sig)}`;
}

export async function verifySessionToken(token: string | undefined, secret: string, password: string): Promise<boolean> {
  if (!token || secret.length < 32 || password.length < 8) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  try {
    const ok = await crypto.subtle.verify(
      "HMAC",
      await key(secret, password),
      fromB64url(sig) as BufferSource,
      enc.encode(payload),
    );
    if (!ok) return false;
    const data = JSON.parse(new TextDecoder().decode(fromB64url(payload))) as { exp?: number };
    return typeof data.exp === "number" && data.exp > Date.now();
  } catch {
    return false;
  }
}
