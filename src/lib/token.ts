import { SignJWT, jwtVerify } from "jose";

const encoder = new TextEncoder();
const DEFAULT_TTL_SECONDS = 7 * 24 * 60 * 60;

function secretKey(secret?: string): Uint8Array {
  const value = secret ?? process.env.SESSION_SECRET;
  if (!value) throw new Error("SESSION_SECRET is not set");
  return encoder.encode(value);
}

export async function createSessionToken(
  userId: number,
  secret?: string,
  ttlSeconds: number = DEFAULT_TTL_SECONDS,
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt(now)
    .setExpirationTime(now + ttlSeconds)
    .sign(secretKey(secret));
}

export async function verifySessionToken(
  token: string,
  secret?: string,
): Promise<{ userId: number } | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(secret));
    return { userId: Number(payload.uid) };
  } catch {
    return null;
  }
}
