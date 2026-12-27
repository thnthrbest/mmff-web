import Link from "next/link";
import { redirect } from "next/navigation";
import DeleteChildButton from "@/components/DeleteChildButton";
import { listChildren } from "@/lib/children";
import { getSession } from "@/lib/session";

export default async function ChildrenPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const children = await listChildren(session.userId);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">จัดการเด็ก</h1>
        <Link href="/children/new" className="rounded bg-zinc-900 px-4 py-2 text-white">
          เพิ่มเด็ก
        </Link>
      </div>
      {children.length === 0 ? (
        <p className="text-zinc-600">ยังไม่มีเด็กในระบบ — เริ่มเพิ่มเด็กคนแรกได้เลย</p>
      ) : (
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-zinc-200">
              <th scope="col" className="py-2">
                ชื่อเล่น
              </th>
              <th scope="col" className="py-2">
                ชื่อ-สกุล
              </th>
              <th scope="col" className="py-2">
                อายุ (ปี)
              </th>
              <th scope="col" className="py-2 text-right">
                จัดการ
              </th>
            </tr>
          </thead>
          <tbody>
            {children.map((child) => (
              <tr key={child.child_id} className="border-b border-zinc-100">
                <td className="py-2">{child.child_nickname}</td>
                <td className="py-2">{child.child_name}</td>
                <td className="py-2">{child.child_age}</td>
                <td className="py-2">
                  <div className="flex items-center justify-end gap-3">
                    <Link href={`/children/${child.child_id}`} className="underline">
                      ดูข้อมูล
                    </Link>
                    <Link href={`/children/${child.child_id}/edit`} className="underline">
                      แก้ไข
                    </Link>
                    <DeleteChildButton childId={child.child_id} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
