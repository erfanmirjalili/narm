import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { requireUser } from "@/server/auth/guards";
import { getPetPresence } from "@/server/services/pet";
import { isFeatureEnabled } from "@/lib/features";

export const metadata: Metadata = {
  title: {
    default: "نارم",
    template: "%s | نارم",
  },
};

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  // Learners only: the chosen pet species feeds the small sidebar avatar.
  // Teachers and admins keep a clean console; a learner without a chosen pet
  // still gets the standard paw icon.
  const pet = user.role === "LEARNER" ? await getPetPresence(user) : null;

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:end-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-ink focus:shadow-pop"
      >
        پرش به محتوای اصلی
      </a>
      <AppShell
        user={user}
        caseFilesEnabled={isFeatureEnabled("caseFiles")}
        arenaEnabled={isFeatureEnabled("arena")}
        petSpecies={pet?.species ?? null}
        petStage={pet?.stage ?? null}
      >
        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
          {children}
        </main>
      </AppShell>
    </div>
  );
}
