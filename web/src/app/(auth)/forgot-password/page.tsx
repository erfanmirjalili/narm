import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { getCurrentUser } from "@/server/auth/guards";

export const metadata: Metadata = {
  title: "فراموشی رمز عبور | نارم",
  robots: { index: false, follow: false },
};

export default async function ForgotPasswordPage() {
  const user = await getCurrentUser();
  if (user) redirect("/courses");

  return (
    <AuthShell
      title="فراموشی رمز عبور"
      subtitle="ایمیل حسابت را وارد کن تا اگر حسابی با این ایمیل وجود دارد، لینک تعیین رمز جدید برایت بفرستیم."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
