import React, { Suspense } from "react";
import { notFound } from "next/navigation";
import DevTicketChatPreviewClient from "@/components/dev/DevTicketChatPreviewClient";

export const dynamic = "force-dynamic";

export default function DevTicketChatPreviewPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  return (
    <Suspense fallback={null}>
      <DevTicketChatPreviewClient />
    </Suspense>
  );
}
