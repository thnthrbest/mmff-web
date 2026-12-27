import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import DatePicker from "@/components/DatePicker";
import SkillChart from "@/components/SkillChart";
import { getChild } from "@/lib/children";
import { isValidDateParam, todayBangkok } from "@/lib/date";
import { getSkillSumsForDate, listPlaysForDate } from "@/lib/plays";
import { getSession } from "@/lib/session";

export default async function ChildPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ date?: string }>;
}) {
  const { id } = await params;
  const { date } = await searchParams;
  const session = await getSession();
  if (!session) redirect("/login");

  const childId = Number(id);
  if (!Number.isInteger(childId)) notFound();
  const ymd = date && isValidDateParam(date) ? date : todayBangkok();
  const child = await getChild(session.userId, childId);
  if (!child) notFound();
  const sums = await getSkillSumsForDate(child.child_id, ymd);
  const plays = await listPlaysForDate(child.child_id, ymd);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-zinc-500">ชื่อเล่น</p>
          <h1 className="text-2xl font-semibold">{child.child_nickname}</h1>
        </div>
        <Link
          href={`/children/${child.child_id}/edit`}
          className="rounded border border-zinc-300 px-3 py-1 text-sm hover:bg-zinc-100"
        >
          แก้ไข
        </Link>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-zinc-500">ชื่อ-สกุล</dt>
          <dd>{child.child_name}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">น้ำหนัก (กก.)</dt>
          <dd>{child.child_weight}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">ส่วนสูง (ซม.)</dt>
          <dd>{child.child_height}</dd>
        </div>
        <div>
          <dt className="text-zinc-500">อายุ (ปี)</dt>
          <dd>{child.child_age}</dd>
        </div>
      </dl>
      <DatePicker value={ymd} />
      <SkillChart parts={sums} />
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold">ประวัติการเล่นวันนั้น</h2>
        {plays.length === 0 ? (
          <p className="text-sm text-zinc-600">วันนี้ยังไม่มีการเล่น</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200">
                <th scope="col" className="py-2">
                  เกม
                </th>
                <th scope="col" className="py-2">
                  คะแนน
                </th>
                <th scope="col" className="py-2">
                  เวลา (วินาที)
                </th>
              </tr>
            </thead>
            <tbody>
              {plays.map((play) => (
                <tr key={play.play_id} className="border-b border-zinc-100">
                  <td className="py-2">{play.game.game_name}</td>
                  <td className="py-2">{play.score}</td>
                  <td className="py-2">{play.time_spent}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <Link href="/children" className="text-sm underline">
        กลับหน้าจัดการเด็ก
      </Link>
    </section>
  );
}
