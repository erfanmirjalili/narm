import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/guards";
import { getPetView } from "@/server/services/pet";
import { PetStudio } from "@/components/pet-studio";

export const metadata: Metadata = {
  title: "اتاق پت",
};

export default async function PetPage() {
  const user = await requireUser("/pet");
  if (user.role === "ADMIN") redirect("/admin/moderation");

  const view = await getPetView(user.id, new Date(), user.timeZone);

  return <PetStudio initialView={view} />;
}
