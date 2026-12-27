import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { updateChildAction } from "@/app/actions/children";
import ChildForm from "@/components/ChildForm";
import { getChild } from "@/lib/children";
import { getSession } from "@/lib/session";

export default async function EditChildPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  if (!session) redirect("/login");

  const childId = Number(id);
  const child = Number.isInteger(childId) ? await getChild(session.userId, childId) : null;
  if (!child) notFound();

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">แก้ไขข้อมูลเด็ก</h1>
      <ChildForm action={updateChildAction.bind(null, child.child_id)} initial={child} />
      <Link href="/children" className="text-sm underline">
        กลับไปหน้ารายการเด็ก
      </Link>
    </section>
  );
}
