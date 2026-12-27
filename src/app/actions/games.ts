"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ZodError } from "zod";
import { updateGame } from "@/lib/games";
import { getSession } from "@/lib/session";
import { gameSchema } from "@/lib/validation";

export type GameSettingsState = {
  error?: string;
  saved?: boolean;
};

function validationError(error: ZodError): GameSettingsState {
  const { fieldErrors, formErrors } = error.flatten();
  const firstField = Object.values(
    fieldErrors as Record<string, string[] | undefined>,
  ).find((messages) => messages?.[0])?.[0];
  return { error: formErrors[0] ?? firstField ?? "ข้อมูลไม่ถูกต้อง" };
}

export async function updateGameAction(
  gameId: number,
  _prev: GameSettingsState,
  formData: FormData,
): Promise<GameSettingsState> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!Number.isInteger(gameId)) return { error: "ไม่พบเกม" };

  const parsed = gameSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return validationError(parsed.error);

  const game = await updateGame(gameId, parsed.data);
  if (!game) return { error: "ไม่พบเกม" };
  revalidatePath("/settings/games");
  return { saved: true };
}
