"use server";

import { redirect } from "next/navigation";
import { registerSchema } from "@/lib/validation";
import { authenticateTeacher, registerTeacher } from "@/lib/users";
import { clearSessionCookie, setSessionCookie } from "@/lib/session";

export type AuthState = { error?: string };

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function loginAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const teacherCode = field(formData, "teacher_code").trim();
  const password = field(formData, "password");
  const user = await authenticateTeacher(teacherCode, password);
  if (!user) return { error: "รหัสครูหรือรหัสผ่านไม่ถูกต้อง" };
  await setSessionCookie(user.user_id);
  redirect("/");
}

export async function registerAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = registerSchema.safeParse({
    teacher_code: field(formData, "teacher_code"),
    username: field(formData, "username"),
    classroom: field(formData, "classroom"),
    password: field(formData, "password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const result = await registerTeacher(parsed.data);
  if (!result.ok) return { error: "รหัสครูนี้ถูกใช้แล้ว" };
  await setSessionCookie(result.user_id);
  redirect("/");
}

export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
  redirect("/login");
}
