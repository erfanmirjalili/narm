import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PetMistakeCard } from "@/components/pet-mistake-card";
import { isFeatureEnabled } from "@/lib/features";
import { requireUser } from "@/server/auth/guards";
import { getPetView } from "@/server/services/pet";
import { getPetLearningMirror } from "@/server/services/pet-mirror";
import { getOrCreateDailyPetMistake } from "@/server/services/pet-mistakes";
import { PetStudio } from "@/components/pet-studio";

export const metadata: Metadata = {
  title: "اتاق پت",
};

export default async function PetPage() {
  const user = await requireUser("/pet");
  if (user.role === "ADMIN") redirect("/admin/moderation");

  const now = new Date();
  const [view, petMistake, mirror] = await Promise.all([
    getPetView(user.id, now, user.timeZone),
    isFeatureEnabled("petMistakes")
      ? getOrCreateDailyPetMistake(user.id, now, user.timeZone)
      : Promise.resolve(null),
    getPetLearningMirror(user.id, now, user.timeZone),
  ]);

  return (
    <PetStudio
      initialView={view}
      mirror={mirror}
      petMistake={
        petMistake ? (
          <PetMistakeCard
            key={`${petMistake.dayKey}:${petMistake.mistakeId}`}
            initialView={petMistake}
          />
        ) : null
      }
    />
  );
}
