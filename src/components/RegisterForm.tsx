"use client";

import { useActionState } from "react";
import { registerAction } from "@/app/actions/auth";

export default function RegisterForm() {
  const [state, formAction, pending] = useActionState(registerAction, {});
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm">
        รหัสครู
        <input
          name="teacher_code"
          required
          autoComplete="username"
          className="rounded border border-zinc-300 px-3 py-2"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        ชื่อครู
        <input
          name="username"
          required
          autoComplete="name"
          className="rounded border border-zinc-300 px-3 py-2"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        ห้องเรียน
        <input
          name="classroom"
          required
          className="rounded border border-zinc-300 px-3 py-2"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        รหัสผ่าน
        <input
          type="password"
          name="password"
          required
          minLength={6}
          autoComplete="new-password"
          className="rounded border border-zinc-300 px-3 py-2"
        />
      </label>
      {state.error && (
        <p role="alert" className="text-sm text-red-600">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded bg-zinc-900 px-4 py-2 text-white disabled:opacity-50"
      >
        สมัครสมาชิก
      </button>
    </form>
  );
}
