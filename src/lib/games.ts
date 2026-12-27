import { prisma } from "@/lib/prisma";
import type { Game } from "@/generated/prisma/client";
import type { GameInput } from "@/lib/validation";

export function listGames(): Promise<Game[]> {
  return prisma.game.findMany({
    where: { active: true },
    orderBy: { game_id: "asc" },
  });
}

export function getGameBySlug(slug: string): Promise<Game | null> {
  return prisma.game.findUnique({ where: { slug } });
}

export async function updateGame(gameId: number, input: GameInput): Promise<Game | null> {
  const res = await prisma.game.updateMany({
    where: { game_id: gameId },
    data: input,
  });
  if (res.count === 0) return null;
  return prisma.game.findUnique({ where: { game_id: gameId } });
}
