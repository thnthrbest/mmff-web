import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import LogoutButton from "@/components/LogoutButton";
import { getSession } from "@/lib/session";

export default async function AppLayout({ children }: { children: ReactNode }) {
  if (!(await getSession())) redirect("/login");

  return (
    <>
      <header className="border-b border-zinc-200 px-6 py-3">
        <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-6">
          <Link href="/" className="font-semibold">
            MoveMunFunFresh
          </Link>
          <Link href="/">หน้าแรก</Link>
          <Link href="/children">จัดการเด็ก</Link>
          <Link href="/settings/games">ตั้งค่าเกม</Link>
          <div className="ml-auto">
            <LogoutButton />
          </div>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 p-6">{children}</main>
    </>
  );
}
