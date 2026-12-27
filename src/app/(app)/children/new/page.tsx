import Link from "next/link";
import { createChildAction } from "@/app/actions/children";
import ChildForm from "@/components/ChildForm";

export default function NewChildPage() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">เพิ่มเด็ก</h1>
      <ChildForm action={createChildAction} />
      <Link href="/children" className="text-sm underline">
        กลับไปหน้ารายการเด็ก
      </Link>
    </section>
  );
}
