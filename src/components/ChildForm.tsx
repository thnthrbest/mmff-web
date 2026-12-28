"use client";

import { useActionState } from "react";
import type { ChildFormState } from "@/app/actions/children";
import type { ChildInput } from "@/lib/validation";

type Props = {
  action: (prev: ChildFormState, formData: FormData) => Promise<ChildFormState>;
  initial?: ChildInput;
};

const inputClass = "rounded border border-zinc-300 px-3 py-2";
const errorClass = "text-sm text-red-600";

export default function ChildForm({ action, initial }: Props) {
  const [state, formAction, pending] = useActionState(action, {});

  const error = (field: keyof ChildInput) =>
    state.fieldErrors?.[field] ? (
      <span className={errorClass}>{state.fieldErrors[field]}</span>
    ) : null;

  return (
    <form action={formAction} noValidate className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm">
        ชื่อ-สกุล
        <input name="child_name" defaultValue={initial?.child_name} className={inputClass} />
        {error("child_name")}
      </label>
      <label className="flex flex-col gap-1 text-sm">
        ชื่อเล่น
        <input
          name="child_nickname"
          defaultValue={initial?.child_nickname}
          className={inputClass}
        />
        {error("child_nickname")}
      </label>
      <label className="flex flex-col gap-1 text-sm">
        น้ำหนัก (กก.)
        <input
          type="number"
          step="any"
          name="child_weight"
          defaultValue={initial?.child_weight}
          className={inputClass}
        />
        {error("child_weight")}
      </label>
      <label className="flex flex-col gap-1 text-sm">
        ส่วนสูง (ซม.)
        <input
          type="number"
          step="any"
          name="child_height"
          defaultValue={initial?.child_height}
          className={inputClass}
        />
        {error("child_height")}
      </label>
      <label className="flex flex-col gap-1 text-sm">
        อายุ (ปี)
        <input
          type="number"
          name="child_age"
          defaultValue={initial?.child_age}
          className={inputClass}
        />
        {error("child_age")}
      </label>
      {state.error && (
        <p role="alert" className={errorClass}>
          {state.error}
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
