import { beforeEach, describe, it, expect } from "vitest";
import { resetDb } from "./helpers/db";
import { prisma } from "@/lib/prisma";
import { listGames, getGameBySlug, updateGame } from "@/lib/games";

beforeEach(async () => {
  await resetDb();
  await prisma.game.create({ data: { slug: "mosquito", game_name: "ยุง", game_description: "ตบยุง", part1: 20, part2: 20, part3: 20, part4: 20, part5: 20 } });
  await prisma.game.create({ data: { slug: "old", game_name: "เก่า", game_description: "ปิด", part1: 5, part2: 5, part3: 5, part4: 5, part5: 5, active: false } });
});
describe("games", () => {
  it("lists active only", async () => {
    const g = await listGames();
    expect(g.map((x) => x.slug)).toEqual(["mosquito"]);
  });
  it("getGameBySlug", async () => expect((await getGameBySlug("mosquito"))?.game_name).toBe("ยุง"));
  it("updateGame", async () => {
    const g = await getGameBySlug("mosquito");
    const up = await updateGame(g!.game_id, { game_name: "ยุงใหม่", game_description: "ตบยุงให้ไว", part1: 10, part2: 20, part3: 30, part4: 40, part5: 50 });
    expect(up?.part3).toBe(30);
    expect(await updateGame(99999, { game_name: "x", game_description: "x", part1: 0, part2: 0, part3: 0, part4: 0, part5: 0 })).toBeNull();
  });
});
