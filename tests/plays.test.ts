import { beforeEach, describe, it, expect } from "vitest";
import { resetDb } from "./helpers/db";
import { prisma } from "@/lib/prisma";
import { getSkillSumsForDate } from "@/lib/plays";
import { toDateOnly } from "@/lib/date";

let childId: number, gameA: number;
beforeEach(async () => {
  await resetDb();
  const u = await prisma.user.create({ data: { teacher_code: "1", username: "a", classroom: "3/2", password_hash: "x" } });
  childId = (await prisma.child.create({ data: { child_name: "ก", child_nickname: "ก", child_weight: 15, child_height: 105, child_age: 6, user_id: u.user_id } })).child_id;
  gameA = (await prisma.game.create({ data: { slug: "a", game_name: "A", game_description: "A", part1: 20, part2: 10, part3: 5, part4: 1, part5: 2 } })).game_id;
});
describe("getSkillSumsForDate", () => {
  it("sums only that Bangkok date", async () => {
    await prisma.play.createMany({ data: [
      { child_id: childId, game_id: gameA, play_date: toDateOnly("2026-12-27"), score: 10, time_spent: 60 },
      { child_id: childId, game_id: gameA, play_date: toDateOnly("2026-12-27"), score: 20, time_spent: 70 },
      { child_id: childId, game_id: gameA, play_date: toDateOnly("2026-12-26"), score: 30, time_spent: 80 },
    ] });
    expect(await getSkillSumsForDate(childId, "2026-12-27")).toEqual([40, 20, 10, 2, 4]);
    expect(await getSkillSumsForDate(childId, "2026-12-01")).toEqual([0, 0, 0, 0, 0]);
  });
});
