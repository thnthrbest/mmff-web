import { compare, hash } from "bcryptjs";

const ROUNDS = 10;

export function hashPassword(pw: string): Promise<string> {
  return hash(pw, ROUNDS);
}

export function verifyPassword(pw: string, hash: string): Promise<boolean> {
  return compare(pw, hash);
}
