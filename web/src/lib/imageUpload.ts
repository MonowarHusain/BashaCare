"use client";

import { auth } from "@/lib/firebase";
import {
  compressImageToWebP,
  ImageCompressionProfile,
} from "@/lib/imageCompression";

const IMAGEKIT_UPLOAD_URL = "https://upload.imagekit.io/api/v1/files/upload";

export type TicketPhotoKind = "issue" | "proof" | "receipt";
export type UploadProgressStage = "compressing" | "signing" | "uploading" | "saving";

interface UploadSignResponse {
  token?: string;
  expire?: number;
  signature?: string;
  publicKey?: string;
  urlEndpoint?: string;
  folder?: string;
  code?: string;
  error?: string;
  message?: string;
}

interface ImageKitUploadResponse {
  url?: string;
  message?: string;
}

async function parseJsonSafe<T>(res: Response): Promise<{ data: T | null; rawText: string }> {
  const rawText = await res.text().catch(() => "");
  if (!rawText) return { data: null, rawText: "" };
  try {
    return { data: JSON.parse(rawText) as T, rawText };
  } catch {
    return { data: null, rawText };
  }
}

async function fetchImageKitSignature(params: {
  idToken: string;
  buildingId: string;
  ticketId: string;
}): Promise<{
  token: string;
  expire: number;
  signature: string;
  publicKey: string;
  folder: string;
}> {
  const { idToken, buildingId, ticketId } = params;

  const signRes = await fetch("/api/upload-sign", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${idToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ buildingId, ticketId }),
  });

  const { data: signData, rawText: signRaw } = await parseJsonSafe<UploadSignResponse>(signRes);
  if (
    signRes.ok &&
    signData?.token &&
    signData.expire != null &&
    signData.signature &&
    signData.publicKey
  ) {
    return {
      token: signData.token,
      expire: signData.expire,
      signature: signData.signature,
      publicKey: signData.publicKey,
      folder: signData.folder || `/bashacare/${buildingId}/tickets/${ticketId}`,
    };
  }

  const signErrDetail =
    signData?.message ||
    signData?.error ||
    signData?.code ||
    signRaw.slice(0, 160) ||
    "Failed to sign upload";
  console.error("[WebPhotoUpload]", "signing", {
    endpoint: "/api/upload-sign",
    status: signRes.status,
    detail: signErrDetail,
  });

  // Fallback to GET /api/imagekit/auth
  const authRes = await fetch("/api/imagekit/auth", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  const { data: authData, rawText: authRaw } = await parseJsonSafe<UploadSignResponse>(authRes);
  if (
    authRes.ok &&
    authData?.token &&
    authData.expire != null &&
    authData.signature &&
    authData.publicKey
  ) {
    return {
      token: authData.token,
      expire: authData.expire,
      signature: authData.signature,
      publicKey: authData.publicKey,
      folder: `/bashacare/${buildingId}/tickets/${ticketId}`,
    };
  }

  const authErrDetail =
    authData?.message ||
    authData?.error ||
    authData?.code ||
    authRaw.slice(0, 160) ||
    signErrDetail;
  console.error("[WebPhotoUpload]", "signing_fallback", {
    endpoint: "/api/imagekit/auth",
    status: authRes.status,
    detail: authErrDetail,
  });

  throw new Error(
    `Photo signing failed (/api/upload-sign HTTP ${signRes.status}: ${signErrDetail}; /api/imagekit/auth HTTP ${authRes.status}: ${authErrDetail}).`
  );
}

/**
 * Compresses an issue ("Before"), proof-of-work ("After"), or vendor receipt photo
 * client-side (WebP with JPEG/original File fallback), requests a short-lived HMAC
 * signature from `/api/upload-sign` (or `/api/imagekit/auth`), and uploads directly to ImageKit.
 */
export async function uploadTicketPhoto(params: {
  buildingId: string;
  ticketId: string;
  file: File;
  kind: TicketPhotoKind;
  onStageChange?: (stage: UploadProgressStage) => void;
}): Promise<{ url: string; sizeKb: number }> {
  const { buildingId, ticketId, file, kind, onStageChange } = params;
  const profile: ImageCompressionProfile =
    kind === "receipt" ? "receipt" : "issue";

  onStageChange?.("compressing");
  const compressed = await compressImageToWebP(file, profile);

  onStageChange?.("signing");
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    const err = new Error("Authentication required (no Firebase ID token). Please sign in again.");
    console.error("[WebPhotoUpload]", "signing", err);
    throw err;
  }

  const sig = await fetchImageKitSignature({ idToken, buildingId, ticketId });

  onStageChange?.("uploading");
  const ext = compressed.mimeType === "image/webp" ? "webp" : "jpg";
  const fileName = `${kind}_${ticketId}_${Date.now()}.${ext}`;

  const formData = new FormData();
  formData.append("file", compressed.blob, fileName);
  formData.append("fileName", fileName);
  formData.append("publicKey", sig.publicKey);
  formData.append("token", sig.token);
  formData.append("expire", String(sig.expire));
  formData.append("signature", sig.signature);
  formData.append("folder", sig.folder);

  const uploadRes = await fetch(IMAGEKIT_UPLOAD_URL, {
    method: "POST",
    body: formData,
  });

  const { data: uploadData, rawText: uploadRaw } =
    await parseJsonSafe<ImageKitUploadResponse>(uploadRes);
  if (!uploadRes.ok || !uploadData?.url) {
    const msg =
      uploadData?.message ||
      uploadRaw.slice(0, 180) ||
      `HTTP ${uploadRes.status}`;
    console.error("[WebPhotoUpload]", "uploading", {
      status: uploadRes.status,
      message: msg,
    });
    throw new Error(`ImageKit upload failed (HTTP ${uploadRes.status}): ${msg}`);
  }

  return {
    url: uploadData.url,
    sizeKb: compressed.sizeKb,
  };
}
