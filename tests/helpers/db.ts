import { prisma } from "@/lib/prisma";
export async function resetDb() {
  if (!process.env.DATABASE_URL?.includes("_test")) throw new Error("tests must use *_test database");
  await prisma.play.deleteMany();
  await prisma.quizQuestion.deleteMany();
  await prisma.child.deleteMany();
  await prisma.game.deleteMany();
  await prisma.user.deleteMany();
}
