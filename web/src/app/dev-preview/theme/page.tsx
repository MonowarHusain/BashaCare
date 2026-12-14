import { notFound } from "next/navigation";
import DevThemePreviewClient from "@/components/dev/DevThemePreviewClient";

export const dynamic = "force-dynamic";

export default function DevThemePreviewPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  return <DevThemePreviewClient />;
}
