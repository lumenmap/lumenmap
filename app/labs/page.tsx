import { notFound } from "next/navigation";
import { LabsGallery } from "@/components/labs/LabsGallery";
import { labsGalleryIsEnabled } from "@/lib/labs/feature-flag";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Experimental Labs · LumenMap",
  description: "Feature-flagged experimental visualization previews on fixture samples.",
};

export default function LabsPage() {
  if (!labsGalleryIsEnabled()) {
    notFound();
  }
  return <LabsGallery />;
}
