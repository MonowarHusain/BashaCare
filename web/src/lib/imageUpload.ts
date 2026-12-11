"use client";

import { auth } from "@/lib/firebase";
import {
  compressImageToWebP,
  ImageCompressionProfile,
} from "@/lib/imageCompression";

const IMAGEKIT_UPLOAD_URL = "https://upload.imagekit.io/api/v1/files/upload";

interface UploadSignResponse {
  token: string;
  expire: number;
  signature: string;
  publicKey: string;
  urlEndpoint: string;
  folder: string;
  error?: string;
}

interface ImageKitUploadResponse {
  url?: string;
  message?: string;
}

export type TicketPhotoKind = "issue" | "proof" | "receipt";

/**
 * Compresses an issue ("Before"), proof-of-work ("After"), or vendor receipt photo
 * client-side into WebP, requests a short-lived HMAC signature from `/api/upload-sign`,
 * and uploads directly to ImageKit.io.
 */
export async function uploadTicketPhoto(params: {
  buildingId: string;
  ticketId: string;
  file: File;
  kind: TicketPhotoKind;
}): Promise<{ url: string; sizeKb: number }> {
  const { buildingId, ticketId, file, kind } = params;
  const profile: ImageCompressionProfile =
    kind === "receipt" ? "receipt" : "issue";
  const compressed = await compressImageToWebP(file, profile);

  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error("Please sign in again before uploading photos.");
  }

  const signRes = await fetch("/api/upload-sign", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${idToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ buildingId, ticketId }),
  });

  const signData = (await signRes.json()) as UploadSignResponse;
  if (!signRes.ok || !signData.signature) {
    throw new Error(
      signData.error || "Could not authorize photo upload. Check ImageKit config."
    );
  }

  const ext = compressed.mimeType === "image/webp" ? "webp" : "jpg";
  const fileName = `${kind}_${ticketId}_${Date.now()}.${ext}`;

  const formData = new FormData();
  formData.append("file", compressed.blob, fileName);
  formData.append("fileName", fileName);
  formData.append("publicKey", signData.publicKey);
  formData.append("token", signData.token);
  formData.append("expire", String(signData.expire));
  formData.append("signature", signData.signature);
  formData.append("folder", signData.folder);

  const uploadRes = await fetch(IMAGEKIT_UPLOAD_URL, {
    method: "POST",
    body: formData,
  });

  const uploadData = (await uploadRes.json()) as ImageKitUploadResponse;
  if (!uploadRes.ok || !uploadData.url) {
    throw new Error(
      uploadData.message || `ImageKit upload failed (${uploadRes.status}).`
    );
  }

  return {
    url: uploadData.url,
    sizeKb: compressed.sizeKb,
  };
}
