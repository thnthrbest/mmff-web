import { describe, it, expect } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/passwords";
import { createSessionToken, verifySessionToken } from "@/lib/token";

const SECRET = "test-secret-test-secret-test-secret-1234";
describe("passwords", () => {
  it("hash then verify", async () => {
    const h = await hashPassword("123456789");
    expect(h).not.toBe("123456789");
    expect(await verifyPassword("123456789", h)).toBe(true);
    expect(await verifyPassword("wrong", h)).toBe(false);
  });
});
describe("session token", () => {
  it("round-trip", async () => {
    const t = await createSessionToken(7, SECRET);
    expect(await verifySessionToken(t, SECRET)).toEqual({ userId: 7 });
  });
  it("wrong secret -> null", async () => {
    const t = await createSessionToken(7, SECRET);
    expect(await verifySessionToken(t, "another-secret-another-secret-1234567")).toBeNull();
  });
  it("expired -> null", async () => {
    const t = await createSessionToken(7, SECRET, -10);
    expect(await verifySessionToken(t, SECRET)).toBeNull();
  });
});
