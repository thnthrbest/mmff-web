import { beforeEach, describe, it, expect } from "vitest";
import { resetDb } from "./helpers/db";
import { prisma } from "@/lib/prisma";
import { createChild, listChildren, getChild, updateChild, deleteChild } from "@/lib/children";

const input = { child_name: "สมชาย ทดสอบ", child_nickname: "ชาย", child_weight: 18, child_height: 110, child_age: 6 };
let u1: number, u2: number;
beforeEach(async () => {
  await resetDb();
  u1 = (await prisma.user.create({ data: { teacher_code: "1", username: "a", classroom: "3/2", password_hash: "x" } })).user_id;
  u2 = (await prisma.user.create({ data: { teacher_code: "2", username: "b", classroom: "3/2", password_hash: "x" } })).user_id;
});

describe("children", () => {
  it("create + list", async () => {
    const c = await createChild(u1, input);
    expect(await listChildren(u1)).toHaveLength(1);
    expect(await listChildren(u2)).toHaveLength(0);
    expect(c.child_nickname).toBe("ชาย");
  });
  it("update own child persists", async () => {
    const c = await createChild(u1, input);
    const updated = await updateChild(u1, c.child_id, { ...input, child_nickname: "ใหม่" });
    expect(updated?.child_nickname).toBe("ใหม่");
    expect((await getChild(u1, c.child_id))?.child_nickname).toBe("ใหม่");
  });
  it("other teacher cannot read or update", async () => {
    const c = await createChild(u1, input);
    expect(await getChild(u2, c.child_id)).toBeNull();
    expect(await updateChild(u2, c.child_id, { ...input, child_nickname: "แก้" })).toBeNull();
    expect((await getChild(u1, c.child_id))?.child_nickname).toBe("ชาย");
  });
  it("soft delete hides child and blocks further edit", async () => {
    const c = await createChild(u1, input);
    expect(await deleteChild(u1, c.child_id)).toBe(true);
    expect(await listChildren(u1)).toHaveLength(0);
    expect(await getChild(u1, c.child_id)).toBeNull();
    expect(await updateChild(u1, c.child_id, input)).toBeNull();
    expect(await deleteChild(u1, c.child_id)).toBe(false);
    expect((await prisma.child.findUniqueOrThrow({ where: { child_id: c.child_id } })).deleted_at).not.toBeNull();
  });
});
