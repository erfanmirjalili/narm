import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { getCurrentUser } from "@/server/auth/guards";
import { safeReturnTo } from "@/server/auth/redirects";

export const metadata: Metadata = {
  title: "ورود | نارم",
};

type LoginPageProps = {
  searchParams: Promise<{
    next?: string;
    registered?: string;
    reset?: string;
  }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const next = safeReturnTo(params.next);

  const user = await getCurrentUser();
  if (user) redirect(next);

  return (
    <AuthShell
      title="ورود به نارم"
      subtitle="برای ادامهٔ یادگیری وارد شو. پیشرفتت همان‌جاست که رهایش کردی."
    >
      <LoginForm
        next={next}
        registered={params.registered === "1"}
        reset={params.reset === "1"}
      />
    </AuthShell>
  );
}
