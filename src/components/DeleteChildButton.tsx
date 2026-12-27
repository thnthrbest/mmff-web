"use client";

import { deleteChildAction } from "@/app/actions/children";

export default function DeleteChildButton({ childId }: { childId: number }) {
  return (
    <form
      action={deleteChildAction.bind(null, childId)}
      onSubmit={(event) => {
        if (!window.confirm("ยืนยันลบเด็กคนนี้?")) event.preventDefault();
      }}
    >
      <button
        type="submit"
        className="rounded border border-zinc-300 px-3 py-1 text-sm hover:bg-zinc-100"
      >
        ลบ
      </button>
    </form>
  );
}
