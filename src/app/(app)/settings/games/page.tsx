import { redirect } from "next/navigation";
import { updateGameAction } from "@/app/actions/games";
import GameSettingsForm from "@/components/GameSettingsForm";
import { listGames } from "@/lib/games";
import { getSession } from "@/lib/session";

export default async function GameSettingsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const games = await listGames();

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">ตั้งค่าเกม</h1>
      {games.length === 0 ? (
        <p className="text-zinc-600">ยังไม่มีเกมในระบบ</p>
      ) : (
        games.map((game) => (
          <div key={game.game_id} className="rounded border border-zinc-200 p-4">
            <GameSettingsForm action={updateGameAction.bind(null, game.game_id)} game={game} />
          </div>
        ))
      )}
    </section>
  );
}
