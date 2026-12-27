import Link from "next/link";
import { redirect } from "next/navigation";
import { listChildren } from "@/lib/children";
import { listGames } from "@/lib/games";
import { getSession } from "@/lib/session";

export default async function HomePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const [children, games] = await Promise.all([listChildren(session.userId), listGames()]);

  return (
    <section className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">หน้าแรก</h1>
      <div className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">เลือกเด็ก</h2>
        {children.length === 0 ? (
          <p className="text-zinc-600">
            <Link href="/children" className="underline">
              ยังไม่มีเด็กในระบบ — ไปเพิ่มที่หน้าจัดการเด็ก
            </Link>
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {children.map((child) => (
              <li key={child.child_id}>
                <Link
                  href={`/children/${child.child_id}`}
                  className="block rounded border border-zinc-200 p-4 hover:bg-zinc-50"
                >
                  <span className="block font-medium">{child.child_nickname}</span>
                  <span className="block text-sm text-zinc-600">{child.child_name}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">มินิเกม</h2>
        {games.length === 0 ? (
          <p className="text-zinc-600">ยังไม่มีเกมในระบบ</p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {games.map((game) => (
              <li key={game.game_id} className="rounded border border-zinc-200 p-4">
                <h3 className="font-medium">{game.game_name}</h3>
                <p className="text-sm text-zinc-600">{game.game_description}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
