import { prisma } from "@/lib/prisma";
import type { Child } from "@/generated/prisma/client";
import type { ChildInput } from "@/lib/validation";

export function listChildren(userId: number): Promise<Child[]> {
  return prisma.child.findMany({
    where: { user_id: userId, deleted_at: null },
    orderBy: { child_id: "asc" },
  });
}

export function getChild(userId: number, childId: number): Promise<Child | null> {
  return prisma.child.findFirst({
    where: { child_id: childId, user_id: userId, deleted_at: null },
  });
}

export function createChild(userId: number, input: ChildInput): Promise<Child> {
  return prisma.child.create({ data: { ...input, user_id: userId } });
}

export async function updateChild(
  userId: number,
  childId: number,
  input: ChildInput,
): Promise<Child | null> {
  const res = await prisma.child.updateMany({
    where: { child_id: childId, user_id: userId, deleted_at: null },
    data: input,
  });
  if (res.count === 0) return null;
  return getChild(userId, childId);
}

export async function deleteChild(userId: number, childId: number): Promise<boolean> {
  const res = await prisma.child.updateMany({
    where: { child_id: childId, user_id: userId, deleted_at: null },
    data: { deleted_at: new Date() },
  });
  return res.count === 1;
}
