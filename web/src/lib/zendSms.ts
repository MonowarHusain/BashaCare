import { isValidBdMobile, normalizeBdMobileInput } from "@/lib/phoneValidation";

const DEFAULT_ZENDSMS_API_URL = "https://api.zendsms.com";
const ZENDSMS_TIMEOUT_MS = 10_000;

interface ZendSmsEnvelope<T = Record<string, unknown>> {
  success?: boolean;
  code?: number;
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
        status: 503,
        code: "SMS_BALANCE_LOW",
        message: "SMS gateway balance is low. Please contact your building administrator.",
      };
    case 2001:
    case 2002:
    case 2003:
    case 2004:
    case 2102:
    case 2103:
      return {
        status: 503,
        code: "SMS_GATEWAY_CONFIG_ERROR",
        message: "SMS gateway configuration error. Please contact administrator.",
      };
    default:
      return {
        status: 502,
        code: "SMS_GATEWAY_ERROR",
        message: "Unable to process SMS request right now. Please try again.",
      };
  }
}

function getZendConfig(): { apiUrl: string; apiKey: string; senderId: string } {
  const apiUrl = (
    process.env.ZEND_SMS_API_URL?.trim() ||
    process.env.ZENDSMS_API_URL?.trim() ||
    DEFAULT_ZENDSMS_API_URL
  ).replace(/\/+$/, "");
  const apiKey =
    process.env.ZEND_SMS_API_KEY?.trim() ||
    process.env.ZENDSMS_API_KEY?.trim() ||
    "";
  const senderId =
    process.env.ZEND_SMS_SENDER_ID?.trim() ||
    process.env.ZENDSMS_SENDER_ID?.trim() ||
    "";
  if (!apiKey) {
    throw new ZendSmsError({
      status: 503,
      appCode: "SMS_NOT_CONFIGURED",
      zendCode: 0,
      message: "Zend SMS API key is not configured on server.",
    });
  }
  return { apiUrl, apiKey, senderId };
}

async function zendPost<T>(
  path: string,
  payload: Record<string, unknown>
): Promise<{ httpStatus: number; envelope: ZendSmsEnvelope<T> }> {
  const { apiUrl, apiKey } = getZendConfig();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ZENDSMS_TIMEOUT_MS);

  try {
    const res = await fetch(`${apiUrl}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    let envelope: ZendSmsEnvelope<T> = {};
    try {
      envelope = (await res.json()) as ZendSmsEnvelope<T>;
    } catch {
      envelope = {};
    }
    return { httpStatus: res.status, envelope };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new ZendSmsError({
        status: 504,
        appCode: "SMS_GATEWAY_TIMEOUT",
        zendCode: 0,
        message: "SMS gateway request timed out. Please try again.",
      });
    }
    throw new ZendSmsError({
      status: 502,
      appCode: "SMS_GATEWAY_ERROR",
      zendCode: 0,
      message: "Could not reach SMS gateway.",
    });
  } finally {
    clearTimeout(timeout);
  }
}

function logCriticalGatewayError(code: number, requestId?: string): void {
  if (code === 2201) {
    console.error(`[ZendSMS] Wallet balance low (code=2201, request_id=${requestId || "n/a"})`);
  } else if (
    code === 2001 ||
    code === 2002 ||
    code === 2003 ||
    code === 2004 ||
    code === 2102 ||
    code === 2103
  ) {
    console.error(
      `[ZendSMS] Gateway config/auth error (code=${code}, request_id=${requestId || "n/a"})`
    );
  }
}

export async function sendZendOtp(
  phone11: string,
  opts?: { expirySec?: number; brand?: string }
): Promise<{ otpId: string; messageId: string; expiresIn: number }> {
  const recipient = toInternationalBdMsisdn(phone11);
  const { senderId } = getZendConfig();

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
    logCriticalGatewayError(code, envelope.request_id);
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
    logCriticalGatewayError(code, envelope.request_id);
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
): Promise<{ messageId: string; code: number }> {
  const recipient = toInternationalBdMsisdn(phone11);
  const { senderId } = getZendConfig();

  const payload: Record<string, unknown> = {
    recipient,
    message,
  };
  if (senderId) {
    payload.sender_id = senderId;
  }
  if (clientRef) {
    payload.client_ref = clientRef;
  }

  const { httpStatus, envelope } = await zendPost<{ message_id?: string }>(
    "/api/v1/send-sms",
    payload
  );

  const code = Number(envelope.code || 0);
  if ((httpStatus !== 200 && httpStatus !== 202) || (code !== 0 && code !== 1000 && !envelope.success)) {
    logCriticalGatewayError(code, envelope.request_id);
    const mapped = mapZendSmsError(code);
    throw new ZendSmsError({
      status: mapped.status >= 500 && mapped.code !== "SMS_BALANCE_LOW" && mapped.code !== "SMS_GATEWAY_CONFIG_ERROR" ? 502 : mapped.status,
      appCode: mapped.status === 502 || mapped.code === "SMS_GATEWAY_ERROR" ? "SMS_PROVIDER_ERROR" : mapped.code,
      zendCode: code,
      message: envelope.message || mapped.message,
      requestId: envelope.request_id,
    });
  }

  return {
    messageId: String(envelope.data?.message_id || ""),
    code,
  };
}
