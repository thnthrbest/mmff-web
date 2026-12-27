"use client";

import { usePathname, useRouter } from "next/navigation";

export default function DatePicker({ value }: { value: string }) {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <label className="flex items-center gap-2 text-sm">
      เลือกวันที่
      <input
        key={value}
        type="date"
        defaultValue={value}
        onChange={(event) => {
          const v = event.target.value;
          router.push(pathname + (v ? "?date=" + v : "?"));
        }}
        className="rounded border border-zinc-300 px-3 py-2"
      />
    </label>
  );
}
