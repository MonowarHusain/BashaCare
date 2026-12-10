import { isValidBdMobile, normalizeBdMobileInput } from "@/lib/phoneValidation";

const DEFAULT_ZENDSMS_API_URL = "https://api.zendsms.com";
const ZENDSMS_TIMEOUT_MS = 10_000;

let cachedSenderId: string | null = null;

interface ZendSmsEnvelope<T = Record<string, unknown>> {
  success?: boolean;
  code?: number;
  error_code?: number | string;
  message?: string;
  data?: T;
  request_id?: string;
}

export interface ZendSmsMappedError {
  status: number;
  code: string;
  message: string;
}

export class ZendSmsError extends Error {
  public readonly status: number;
  public readonly appCode: string;
  public readonly zendCode: number;
  public readonly requestId?: string;

  constructor(params: {
    status: number;
    appCode: string;
    zendCode: number;
    message: string;
    requestId?: string;
  }) {
    super(params.message);
    this.name = "ZendSmsError";
    this.status = params.status;
    this.appCode = params.appCode;
    this.zendCode = params.zendCode;
    this.requestId = params.requestId;
  }
}

export function isZendSmsConfigured(): boolean {
  return Boolean(
    (process.env.ZEND_SMS_API_KEY || process.env.ZENDSMS_API_KEY)?.trim()
  );
}

/**
 * Normalizes flexible BD mobile input (Bangla digits, spaces, dashes, optional +88/88 prefix)
 * into a strict 11-digit BD mobile number matching ^01[3-9]\d{8}$, or null if invalid.
 */
export function normalizeBdPhoneForAuth(raw: string): string | null {
  const ascii = raw
    .replace(/[০-৯]/g, (ch) => String(ch.charCodeAt(0) - 0x09e6))
    .replace(/[\s\-()]/g, "")
    .trim();
  const strippedPrefix = ascii.startsWith("+88")
    ? ascii.slice(3)
    : ascii.startsWith("8801")
    ? ascii.slice(2)
    : ascii;
  return /^01[3-9]\d{8}$/.test(strippedPrefix) ? strippedPrefix : null;
}

/**
 * Validates an 11-digit Bangladesh mobile number (013-019) and formats it as 8801XXXXXXXXX.
 */
export function toInternationalBdMsisdn(phone11: string): string {
  if (!isValidBdMobile(phone11)) {
    throw new ZendSmsError({
      status: 400,
      appCode: "INVALID_PHONE",
      zendCode: 0,
      message: "Enter a valid 11-digit Bangladesh mobile number (013-019).",
    });
  }
  return `88${normalizeBdMobileInput(phone11)}`;
}

export function mapZendSmsError(code: number): ZendSmsMappedError {
  switch (code) {
    case 2401:
      return {
        status: 400,
        code: "INVALID_OTP",
        message: "The OTP code you entered is incorrect.",
      };
    case 2402:
    case 2405:
    case 2406:
      return {
        status: 400,
        code: "OTP_EXPIRED",
        message: "Your OTP has expired or is no longer valid. Please request a new code.",
      };
    case 2403:
      return {
        status: 429,
        code: "OTP_MAX_ATTEMPTS",
        message: "Maximum OTP verification attempts exceeded. Please request a new code.",
      };
    case 2404:
    case 2408:
    case 2202:
    case 2203:
    case 2204:
      return {
        status: 429,
        code: "RATE_LIMITED",
        message: "Too many SMS requests. Please wait a moment and try again.",
      };
    case 2407:
      return {
        status: 400,
        code: "INVALID_OTP_FORMAT",
        message: "Invalid OTP format. Please enter numeric digits only.",
      };
    case 2201:
      return {
        status: 502,
        code: "SMS_PROVIDER_ERROR",
        message: "SMS gateway balance is low. Please contact your building administrator.",
      };
    case 2001:
    case 2002:
    case 2003:
    case 2004:
    case 2102:
    case 2103:
      return {
        status: 502,
        code: "SMS_PROVIDER_ERROR",
        message: "SMS gateway authorization or sender ID error.",
      };
    default:
      return {
        status: 502,
        code: "SMS_PROVIDER_ERROR",
        message: "Unable to process SMS request right now. Please try again.",
      };
  }
}

function getZendBaseUrl(): string {
  const rawUrl = (
    process.env.ZEND_SMS_API_URL?.trim() ||
    process.env.ZENDSMS_API_URL?.trim() ||
    DEFAULT_ZENDSMS_API_URL
  ).replace(/\/+$/, "");
  return rawUrl.replace(/\/api\/v1\/send-sms$/, "");
}

function getZendConfig(): { apiUrl: string; apiKey: string; envSenderId: string } {
  const apiUrl = getZendBaseUrl();
  const apiKey =
    process.env.ZEND_SMS_API_KEY?.trim() ||
    process.env.ZENDSMS_API_KEY?.trim() ||
    "";
  const envSenderId =
    process.env.ZEND_SMS_SENDER_ID?.trim() ||
    process.env.ZENDSMS_SENDER_ID?.trim() ||
    "";
  if (!apiKey) {
    throw new ZendSmsError({
      status: 503,
      appCode: "SMS_NOT_CONFIGURED",
      zendCode: 0,
      message: "ZEND_SMS_API_KEY is missing on server.",
    });
  }
  return { apiUrl, apiKey, envSenderId };
}

function extractActiveSenderId(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const root = body as Record<string, unknown>;
  const data = root.data ?? root.sender_ids ?? root.items ?? root;

  let list: unknown[] = [];
  if (Array.isArray(data)) {
    list = data;
  } else if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.sender_ids)) list = obj.sender_ids;
    else if (Array.isArray(obj.items)) list = obj.items;
    else if (Array.isArray(obj.list)) list = obj.list;
    else if (typeof obj.sender_id === "string" && obj.sender_id.trim()) {
      list = [obj];
    }
  }

  for (const entry of list) {
    if (typeof entry === "string" && entry.trim()) {
      return entry.trim();
    }
    if (entry && typeof entry === "object") {
      const item = entry as Record<string, unknown>;
      const rawStatus =
        typeof item.status === "string" ? item.status.trim().toLowerCase() : "";
      const explicitlyInactive =
        item.active === false ||
        item.is_active === false ||
        (rawStatus !== "" &&
          !["active", "approved", "verified", "enabled"].includes(rawStatus));
      if (explicitlyInactive) continue;

      const candidate =
        (typeof item.sender_id === "string" && item.sender_id.trim()) ||
        (typeof item.senderId === "string" && item.senderId.trim()) ||
        (typeof item.name === "string" && item.name.trim()) ||
        (typeof item.id === "string" && item.id.trim()) ||
        "";
      if (candidate) return candidate;
    }
  }

  return null;
}

async function fetchJsonWithTimeout(
  url: string,
  init: RequestInit
): Promise<{ httpStatus: number; json: unknown }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ZENDSMS_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    let json: unknown = {};
    try {
      json = await res.json();
    } catch {
      json = {};
    }
    return { httpStatus: res.status, json };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new ZendSmsError({
        status: 504,
        appCode: "SMS_PROVIDER_ERROR",
        zendCode: 0,
        message: "SMS gateway request timed out.",
      });
    }
    throw new ZendSmsError({
      status: 502,
      appCode: "SMS_PROVIDER_ERROR",
      zendCode: 0,
      message: "Could not reach SMS gateway.",
    });
  } finally {
    clearTimeout(timeout);
  }
}

export async function resolveZendSenderId(): Promise<string> {
  const { apiUrl, apiKey, envSenderId } = getZendConfig();
  if (envSenderId) return envSenderId;
  if (cachedSenderId) return cachedSenderId;

  // 1. Primary JSON endpoint: GET /api/v1/sender-ids
  try {
    const primary = await fetchJsonWithTimeout(`${apiUrl}/api/v1/sender-ids`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
    });
    const primaryEnv =
      primary.json && typeof primary.json === "object"
        ? (primary.json as ZendSmsEnvelope)
        : {};
    const primaryCode = Number(primaryEnv.error_code ?? primaryEnv.code ?? 0);
    if (primary.httpStatus >= 200 && primary.httpStatus < 300) {
      const resolved = extractActiveSenderId(primary.json);
      if (resolved) {
        cachedSenderId = resolved;
        return resolved;
      }
    } else {
      console.error("[ZendSMS Error]", {
        endpoint: "/api/v1/sender-ids",
        httpStatus: primary.httpStatus,
        error_code: primaryEnv.error_code ?? primaryEnv.code ?? null,
        message: primaryEnv.message ?? null,
        request_id: primaryEnv.request_id ?? null,
      });
      if (primary.httpStatus === 402 || primaryCode === 2201) {
        throw new ZendSmsError({
          status: 502,
          appCode: "SMS_INSUFFICIENT_BALANCE",
          zendCode: primaryCode || 2201,
          message: "ZendSMS account balance is exhausted.",
          requestId: primaryEnv.request_id,
        });
      }
    }
  } catch (err) {
    if (
      err instanceof ZendSmsError &&
      (err.status === 504 || err.appCode === "SMS_INSUFFICIENT_BALANCE")
    ) {
      throw err;
    }
    console.error("[ZendSMS Error]", {
      endpoint: "/api/v1/sender-ids",
      error: err instanceof Error ? err.message : "Request failed",
    });
  }

  // 2. Fallback simple endpoint: GET /api/v1/simple/sender-ids?api_key=...
  try {
    const fallback = await fetchJsonWithTimeout(
      `${apiUrl}/api/v1/simple/sender-ids?api_key=${encodeURIComponent(apiKey)}`,
      {
        method: "GET",
        headers: { Accept: "application/json" },
      }
    );
    const fallbackEnv =
      fallback.json && typeof fallback.json === "object"
        ? (fallback.json as ZendSmsEnvelope)
        : {};
    const fallbackCode = Number(fallbackEnv.error_code ?? fallbackEnv.code ?? 0);
    if (fallback.httpStatus >= 200 && fallback.httpStatus < 300) {
      const resolved = extractActiveSenderId(fallback.json);
      if (resolved) {
        cachedSenderId = resolved;
        return resolved;
      }
    } else {
      console.error("[ZendSMS Error]", {
        endpoint: "/api/v1/simple/sender-ids",
        httpStatus: fallback.httpStatus,
        error_code: fallbackEnv.error_code ?? fallbackEnv.code ?? null,
        message: fallbackEnv.message ?? null,
        request_id: fallbackEnv.request_id ?? null,
      });
      if (fallback.httpStatus === 402 || fallbackCode === 2201) {
        throw new ZendSmsError({
          status: 502,
          appCode: "SMS_INSUFFICIENT_BALANCE",
          zendCode: fallbackCode || 2201,
          message: "ZendSMS account balance is exhausted.",
          requestId: fallbackEnv.request_id,
        });
      }
    }
  } catch (err) {
    if (
      err instanceof ZendSmsError &&
      (err.status === 504 || err.appCode === "SMS_INSUFFICIENT_BALANCE")
    ) {
      throw err;
    }
    console.error("[ZendSMS Error]", {
      endpoint: "/api/v1/simple/sender-ids",
      error: err instanceof Error ? err.message : "Request failed",
    });
  }

  throw new ZendSmsError({
    status: 503,
    appCode: "SENDER_ID_NOT_APPROVED",
    zendCode: 2103,
    message: "No approved sender ID found on ZendSMS account.",
  });
}

async function zendPost<T>(
  path: string,
  payload: Record<string, unknown>
): Promise<{ httpStatus: number; envelope: ZendSmsEnvelope<T> }> {
  const { apiUrl, apiKey } = getZendConfig();
  const { httpStatus, json } = await fetchJsonWithTimeout(`${apiUrl}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  const envelope =
    json && typeof json === "object" ? (json as ZendSmsEnvelope<T>) : {};
  return { httpStatus, envelope };
}

function logCriticalGatewayError(
  httpStatus: number,
  code: number,
  requestId?: string
): void {
  if (httpStatus === 402 || code === 2201) {
    console.error(
      `[ZendSMS] Wallet balance low (http=${httpStatus}, code=${code}, request_id=${requestId || "n/a"})`
    );
  } else if (
    httpStatus === 401 ||
    httpStatus === 403 ||
    code === 2001 ||
    code === 2002 ||
    code === 2003 ||
    code === 2004 ||
    code === 2102 ||
    code === 2103
  ) {
    console.error(
      `[ZendSMS] Gateway auth/sender error (http=${httpStatus}, code=${code}, request_id=${requestId || "n/a"})`
    );
  }
}

export async function sendZendOtp(
  phone11: string,
  opts?: { expirySec?: number; brand?: string }
): Promise<{ otpId: string; messageId: string; expiresIn: number }> {
  const recipient = toInternationalBdMsisdn(phone11);
  const senderId = await resolveZendSenderId();

  const { httpStatus, envelope } = await zendPost<{
    otp_id?: string;
    message_id?: string;
    expires_in?: number;
  }>("/api/v1/otp/send", {
    recipient,
    sender_id: senderId,
    expiry: opts?.expirySec ?? 300,
    brand: opts?.brand ?? "BashaCare",
  });

  const code = Number(envelope.code || 0);
  if ((httpStatus !== 200 && httpStatus !== 202) || code !== 1000 || !envelope.data?.otp_id) {
    logCriticalGatewayError(httpStatus, code, envelope.request_id);
    const mapped = mapZendSmsError(code);
    throw new ZendSmsError({
      status: mapped.status,
      appCode: mapped.code,
      zendCode: code,
      message: mapped.message,
      requestId: envelope.request_id,
    });
  }

  return {
    otpId: String(envelope.data.otp_id),
    messageId: String(envelope.data.message_id || ""),
    expiresIn: Number(envelope.data.expires_in || opts?.expirySec || 300),
  };
}

export async function verifyZendOtp(
  otpId: string,
  otp: string
): Promise<{ verified: boolean; code: number; message?: string; requestId?: string }> {
  const { httpStatus, envelope } = await zendPost<{ verified?: boolean }>(
    "/api/v1/otp/verify",
    {
      otp_id: otpId,
      otp: otp.trim(),
    }
  );

  const code = Number(envelope.code || 0);
  const verified =
    (httpStatus === 200 || httpStatus === 202) &&
    code === 1000 &&
    envelope.data?.verified === true;

  if (!verified) {
    logCriticalGatewayError(httpStatus, code, envelope.request_id);
  }

  return {
    verified,
    code,
    message: envelope.message,
    requestId: envelope.request_id,
  };
}

export async function sendZendSms(
  phone11: string,
  message: string,
  clientRef?: string
): Promise<{ messageId: string | null; code: number }> {
  const recipient = toInternationalBdMsisdn(phone11);
  const senderId = await resolveZendSenderId();

  const payload: Record<string, unknown> = {
    recipient,
    sender_id: senderId,
    message,
  };
  if (clientRef) {
    payload.client_ref = clientRef;
  }

  const { httpStatus, envelope } = await zendPost<{
    message_id?: string;
    status?: string;
  }>("/api/v1/send-sms", payload);

  const rawErrorCode = envelope.error_code ?? envelope.code ?? null;
  const code = Number(rawErrorCode || 0);
  const isHttpSuccess = httpStatus === 200 || httpStatus === 202;
  const isBodySuccess =
    envelope.success === true ||
    envelope.data?.status === "QUEUED" ||
    code === 1000;

  if (!isHttpSuccess || !isBodySuccess) {
    if (httpStatus === 403 || code === 2103) {
      cachedSenderId = null;
    }
    console.error("[ZendSMS Error]", {
      endpoint: "/api/v1/send-sms",
      httpStatus,
      error_code: rawErrorCode,
      message: envelope.message ?? null,
      request_id: envelope.request_id ?? null,
    });
    if (httpStatus === 402 || code === 2201) {
      throw new ZendSmsError({
        status: 502,
        appCode: "SMS_INSUFFICIENT_BALANCE",
        zendCode: code || 2201,
        message: "ZendSMS account balance is exhausted.",
        requestId: envelope.request_id,
      });
    }
    throw new ZendSmsError({
      status: 502,
      appCode: "SMS_PROVIDER_ERROR",
      zendCode: code,
      message: "Failed to deliver SMS via ZendSMS.",
      requestId: envelope.request_id,
    });
  }

  return {
    messageId: envelope.data?.message_id ? String(envelope.data.message_id) : null,
    code,
  };
}
