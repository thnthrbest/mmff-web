import Link from "next/link";
import LoginForm from "@/components/LoginForm";

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">เข้าสู่ระบบ</h1>
      <LoginForm />
      <p className="text-sm text-zinc-600">
        ยังไม่มีบัญชี?{" "}
        <Link href="/register" className="underline">
          สมัครสมาชิก
        </Link>
      </p>
    </main>
  );
}
