"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ZodError } from "zod";
import { createChild, deleteChild, updateChild } from "@/lib/children";
import { getSession } from "@/lib/session";
import { childSchema } from "@/lib/validation";

export type ChildFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

function validationError(error: ZodError): ChildFormState {
  const { fieldErrors, formErrors } = error.flatten();
  const fields: Record<string, string> = {};
  for (const [name, messages] of Object.entries(
    fieldErrors as Record<string, string[] | undefined>,
  )) {
    if (messages?.[0]) fields[name] = messages[0];
  }
  return { fieldErrors: fields, ...(formErrors[0] ? { error: formErrors[0] } : {}) };
}

export async function createChildAction(
  _prev: ChildFormState,
  formData: FormData,
): Promise<ChildFormState> {
  const session = await getSession();
  if (!session) redirect("/login");

  const parsed = childSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);

  await createChild(session.userId, parsed.data);
  redirect("/children");
}

export async function updateChildAction(
  childId: number,
  _prev: ChildFormState,
  formData: FormData,
): Promise<ChildFormState> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!Number.isInteger(childId)) return { error: "ไม่พบข้อมูลเด็ก" };

  const parsed = childSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);

  const child = await updateChild(session.userId, childId, parsed.data);
  if (!child) return { error: "ไม่พบข้อมูลเด็ก" };
  redirect("/children");
}

export async function deleteChildAction(childId: number): Promise<void> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!Number.isInteger(childId)) return;

  if (await deleteChild(session.userId, childId)) revalidatePath("/children");
}
