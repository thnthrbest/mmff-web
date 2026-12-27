"use client";

import { useActionState } from "react";
import type { GameSettingsState } from "@/app/actions/games";
import { SKILL_LABELS } from "@/lib/skills";
import type { GameInput } from "@/lib/validation";

type Props = {
  action: (prev: GameSettingsState, formData: FormData) => Promise<GameSettingsState>;
  game: GameInput;
};

const PART_KEYS = ["part1", "part2", "part3", "part4", "part5"] as const;

const inputClass = "rounded border border-zinc-300 px-3 py-2";
const errorClass = "text-sm text-red-600";

export default function GameSettingsForm({ action, game }: Props) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form action={formAction} noValidate className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm">
        ชื่อเกม
        <input name="game_name" defaultValue={game.game_name} className={inputClass} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        คำอธิบาย
        <textarea
          name="game_description"
          defaultValue={game.game_description}
          rows={3}
          className={inputClass}
        />
      </label>
      {SKILL_LABELS.map((label, i) => (
        <label key={label} className="flex flex-col gap-1 text-sm">
          {label}
          <input
            type="number"
            name={PART_KEYS[i]}
            min={0}
            max={100}
            defaultValue={game[PART_KEYS[i]]}
            className={inputClass}
          />
          <span className="text-xs text-zinc-500">คะแนนทักษะที่ได้เมื่อเล่นจบ</span>
        </label>
      ))}
      {state.error && (
        <p role="alert" className={errorClass}>
          {state.error}
        </p>
      )}
      {state.saved && (
        <p role="status" className="text-sm text-green-700">
          บันทึกแล้ว
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded bg-zinc-900 px-4 py-2 text-white disabled:opacity-50"
      >
        บันทึก
      </button>
    </form>
  );
}
