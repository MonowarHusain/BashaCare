import { auth } from "@/lib/firebase";
import type { DocumentGenerateRequest } from "@/types/documents";

export interface GeneratedDocumentResult {
  blob: Blob;
  filename: string;
  docNumber: string;
  verifyToken: string;
}

export async function fetchGeneratedPdfDocument(
  request: DocumentGenerateRequest & { download?: boolean }
): Promise<GeneratedDocumentResult> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Please sign in to generate documents.");
  }

  const token = await user.getIdToken();
  const res = await fetch("/api/documents/pdf", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(request),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(
      errBody.error || errBody.code || `Document generation failed (HTTP ${res.status})`
    );
  }

  const blob = await res.blob();
  const disposition = res.headers.get("content-disposition") || "";
  const match = /filename="([^"]+)"/.exec(disposition);
  const filename = match?.[1] || `BashaCare_${request.type}.pdf`;
  const docNumber = res.headers.get("x-bashacare-document-id") || "";
  const verifyToken = res.headers.get("x-bashacare-verify-token") || "";

  return { blob, filename, docNumber, verifyToken };
}
