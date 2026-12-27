import { beforeEach, describe, it, expect } from "vitest";
import { resetDb } from "./helpers/db";
import { prisma } from "@/lib/prisma";
import { getSkillSumsForDate, listPlaysForDate } from "@/lib/plays";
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
describe("listPlaysForDate", () => {
  it("lists only that child's plays on that date, ordered by play_id, with game name", async () => {
    const u = await prisma.user.findFirstOrThrow();
    const otherChild = await prisma.child.create({
      data: { child_name: "ข", child_nickname: "ข", child_weight: 16, child_height: 110, child_age: 7, user_id: u.user_id },
    });
    await prisma.play.createMany({
      data: [
        { child_id: childId, game_id: gameA, play_date: toDateOnly("2026-12-27"), score: 10, time_spent: 60 },
        { child_id: otherChild.child_id, game_id: gameA, play_date: toDateOnly("2026-12-27"), score: 40, time_spent: 90 },
        { child_id: childId, game_id: gameA, play_date: toDateOnly("2026-12-26"), score: 30, time_spent: 80 },
        { child_id: childId, game_id: gameA, play_date: toDateOnly("2026-12-27"), score: 25, time_spent: 45 },
      ],
    });
    const rows = await listPlaysForDate(childId, "2026-12-27");
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => ({ game: r.game.game_name, score: r.score, time_spent: r.time_spent }))).toEqual([
      { game: "A", score: 10, time_spent: 60 },
      { game: "A", score: 25, time_spent: 45 },
    ]);
    expect(rows[0].play_id).toBeLessThan(rows[1].play_id);
    expect(await listPlaysForDate(childId, "2026-12-01")).toEqual([]);
  });
});
