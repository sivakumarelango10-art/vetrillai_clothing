import type { Metadata } from "next";
import { SectionVisibility } from "@/components/admin/section-visibility";
import { requireDeveloperPage } from "@/server/session";

export const metadata: Metadata = { title: "Section visibility" };

export default async function Page() {
  await requireDeveloperPage();
  return <SectionVisibility />;
}
