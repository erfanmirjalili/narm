import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { getCurrentUser } from "@/server/auth/guards";
import { safeReturnTo } from "@/server/auth/redirects";

export const metadata: Metadata = {
  title: "ثبت‌نام | نارم",
};

type RegisterPageProps = {
  searchParams: Promise<{ next?: string }>;
};

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const params = await searchParams;
  const next = safeReturnTo(params.next);

  const user = await getCurrentUser();
  if (user) redirect(next);

  return (
    <AuthShell
      title="ساخت حساب"
      subtitle="چند ثانیه وقت می‌گیرد؛ بعد از آن اولین درس و اولین XP منتظر توست."
    >
      <RegisterForm next={next} />
    </AuthShell>
  );
}
