import { prisma } from "@/lib/prisma";
import { toDateOnly } from "@/lib/date";
import { sumSkills } from "@/lib/skills";

export async function getSkillSumsForDate(
  childId: number,
  ymd: string,
): Promise<[number, number, number, number, number]> {
  const rows = await prisma.play.findMany({
    where: { child_id: childId, play_date: toDateOnly(ymd) },
    include: { game: true },
  });
  return sumSkills(rows.map((r) => r.game));
}

export function listPlaysForDate(childId: number, ymd: string) {
  return prisma.play.findMany({
    where: { child_id: childId, play_date: toDateOnly(ymd) },
    include: { game: { select: { game_name: true } } },
    orderBy: { play_id: "asc" },
  });
}
