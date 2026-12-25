import type { Metadata } from "next";
import { MediaLibrary } from "@/components/admin/website/media-library";

export const metadata: Metadata = { title: "Media library" };

export default function Page() {
  return <MediaLibrary />;
}
