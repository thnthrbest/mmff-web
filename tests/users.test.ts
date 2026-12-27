import { beforeEach, describe, it, expect } from "vitest";
import { resetDb } from "./helpers/db";
import { registerTeacher, authenticateTeacher } from "@/lib/users";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/passwords";

beforeEach(resetDb);
const reg = { teacher_code: "1", username: "ครูยุ้ย", classroom: "3/2", password: "123456789" };

describe("users", () => {
  it("registers with hashed password", async () => {
    const r = await registerTeacher(reg);
    expect(r.ok).toBe(true);
    const u = await prisma.user.findUniqueOrThrow({ where: { teacher_code: "1" } });
    expect(u.password_hash).not.toBe("123456789");
    expect(await verifyPassword("123456789", u.password_hash)).toBe(true);
  });
  it("rejects duplicate teacher_code", async () => {
    await registerTeacher(reg);
    expect(await registerTeacher(reg)).toEqual({ ok: false, error: "DUPLICATE_CODE" });
  });
  it("authenticate right/wrong/unknown", async () => {
    await registerTeacher(reg);
    expect((await authenticateTeacher("1", "123456789"))?.username).toBe("ครูยุ้ย");
    expect(await authenticateTeacher("1", "wrong")).toBeNull();
    expect(await authenticateTeacher("999", "123456789")).toBeNull();
  });
});
