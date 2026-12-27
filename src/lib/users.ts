import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/passwords";
import type { RegisterInput } from "@/lib/validation";

export type RegisterResult =
  | { ok: true; user_id: number }
  | { ok: false; error: "DUPLICATE_CODE" };

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

export async function registerTeacher(input: RegisterInput): Promise<RegisterResult> {
  const password_hash = await hashPassword(input.password);
  try {
    const user = await prisma.user.create({
      data: {
        teacher_code: input.teacher_code,
        username: input.username,
        classroom: input.classroom,
        password_hash,
      },
    });
    return { ok: true, user_id: user.user_id };
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, error: "DUPLICATE_CODE" };
    throw error;
  }
}

export async function authenticateTeacher(
  teacherCode: string,
  password: string,
): Promise<{ user_id: number; username: string } | null> {
  const user = await prisma.user.findUnique({ where: { teacher_code: teacherCode } });
  if (!user || !(await verifyPassword(password, user.password_hash))) return null;
  return { user_id: user.user_id, username: user.username };
}
