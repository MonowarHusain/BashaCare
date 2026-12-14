import crypto from "crypto";
import type { NextRequest } from "next/server";
import {
  BkashEnvironmentError,
  resolveBkashEnvironment,
} from "@/lib/bkashPolicy";

export { BkashEnvironmentError };

export function timingSafeNonceEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const BKASH_TIMEOUT_MS = 8_000;
const BKASH_TOKEN_CACHE_TTL_MS = 50 * 60 * 1000; // 50 minutes (bKash id_token lifetime is 60 min)

let cachedTokenEntry: {
  idToken: string;
  cacheKey: string;
  expiresAt: number;
} | null = null;

export function clearBkashTokenCache(): void {
  cachedTokenEntry = null;
}

function getCurrentBkashEnv() {
  return resolveBkashEnvironment({
    BKASH_BASE_URL: process.env.BKASH_BASE_URL,
    BKASH_ENVIRONMENT: process.env.BKASH_ENVIRONMENT,
    BKASH_FORCE_SIMULATOR: process.env.BKASH_FORCE_SIMULATOR,
  });
}

export function isBkashSandboxMode(): boolean {
  try {
    return getCurrentBkashEnv().allowSandboxSimulator;
  } catch {
    return false;
  }
}

export function isBkashForceSimulator(): boolean {
  try {
    return getCurrentBkashEnv().forceSimulator;
  } catch {
    return false;
  }
}

/**
 * Detects transient upstream outages/timeouts from bKash's gateway (e.g., Envoy
 * connection timeouts or 502/503/504 responses) so sandbox mode can fall back
 * gracefully to the hosted simulator checkout.
 */
export function isBkashUpstreamFailure(err: unknown): boolean {
  if (!err) return false;

  if (err instanceof BkashGatewayError) {
    if ([408, 500, 502, 503, 504].includes(err.httpStatus)) {
      return true;
    }
  }

  const parts: string[] = [];
  if (err instanceof Error) {
    if (err.name === "AbortError" || err.name === "TimeoutError") return true;
    parts.push(err.name, err.message);
    const cause = (err as Error & { cause?: unknown }).cause;
    if (cause instanceof Error) {
      parts.push(cause.name, cause.message);
      const code = (cause as Error & { code?: unknown }).code;
      if (typeof code === "string") parts.push(code);
    } else if (cause && typeof cause === "object" && "code" in cause) {
      parts.push(String((cause as { code: unknown }).code));
    }
    const errCode = (err as Error & { code?: unknown }).code;
    if (typeof errCode === "string") parts.push(errCode);
  } else {
    parts.push(String(err));
  }

  const combined = parts.join(" ").toLowerCase();
  return (
    combined.includes("timeouterror") ||
    combined.includes("aborterror") ||
    combined.includes("aborted") ||
    combined.includes("timed out") ||
    combined.includes("connection timeout") ||
    combined.includes("upstream connect error") ||
    combined.includes("reset before headers") ||
    combined.includes("fetch failed") ||
    combined.includes("econnreset") ||
    combined.includes("etimedout") ||
    combined.includes("econnrefused") ||
    combined.includes("enotfound") ||
    combined.includes("und_err_connect_timeout") ||
    /\bhttp\s*(502|503|504)\b/.test(combined) ||
    /\b(502|503|504)\b/.test(combined)
  );
}

export interface BkashConfig {
  baseUrl: string;
  username: string;
  password: string;
  appKey: string;
  appSecret: string;
  isSandbox: boolean;
}

export interface BkashCreatePaymentResult {
  paymentID: string;
  bkashURL: string;
  statusCode?: string;
  statusMessage?: string;
}

export interface BkashPaymentStatusResult {
  ok: boolean;
  httpStatus: number;
  statusCode: string;
  statusMessage: string;
  transactionStatus: string;
  trxID: string;
  amount: string;
  merchantInvoiceNumber: string;
  raw: Record<string, unknown>;
}

export class BkashConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BkashConfigError";
  }
}

export class BkashGatewayError extends Error {
  httpStatus: number;
  statusCode: string;
  statusMessage: string;
  raw: Record<string, unknown>;

  constructor(params: {
    message: string;
    httpStatus: number;
    statusCode?: string;
    statusMessage?: string;
    raw?: Record<string, unknown>;
  }) {
    super(params.message);
    this.name = "BkashGatewayError";
    this.httpStatus = params.httpStatus;
    this.statusCode = params.statusCode ?? "";
    this.statusMessage = params.statusMessage ?? params.message;
    this.raw = params.raw ?? {};
  }
}

function isLocalhostOrigin(value: string): boolean {
  const lower = value.toLowerCase();
  return (
    lower.includes("localhost") ||
    lower.includes("127.0.0.1") ||
    lower.includes("0.0.0.0")
  );
}

/**
 * Resolves the public HTTPS origin for bKash callback URLs and post-callback redirects.
 * Prefers `x-forwarded-host` (when non-local) or a non-local `NEXT_PUBLIC_APP_URL`
 * so a local `.env` `http://localhost:3000` never hijacks deployed production callbacks.
 */
export function resolvePublicOrigin(request: NextRequest): string {
  const forwardedHost = (request.headers.get("x-forwarded-host") || "")
    .split(",")[0]
    .trim();
  const forwardedProto = (
    request.headers.get("x-forwarded-proto") || "https"
  )
    .split(",")[0]
    .trim()
    .toLowerCase();

  if (forwardedHost && !isLocalhostOrigin(forwardedHost)) {
    const scheme = forwardedProto === "http" ? "https" : forwardedProto || "https";
    return `${scheme}://${forwardedHost}`.replace(/\/+$/, "");
  }

  const configured = (process.env.NEXT_PUBLIC_APP_URL || "")
    .trim()
    .replace(/\/+$/, "");
  if (configured && !isLocalhostOrigin(configured)) {
    if (configured.startsWith("http://")) {
      return `https://${configured.slice("http://".length)}`;
    }
    return configured;
  }

  const origin = request.nextUrl.origin.replace(/\/+$/, "");
  if (origin.startsWith("http://") && !isLocalhostOrigin(origin)) {
    return `https://${origin.slice("http://".length)}`;
  }

  return configured || origin;
}

/**
 * Strips `"Bearer "` if accidentally present; bKash Tokenized Checkout expects the raw `id_token`.
 */
function normalizeBkashAuthHeader(idToken: string): string {
  return idToken.trim().replace(/^Bearer\s+/i, "");
}

export function formatBkashAmount(amount: number): string {
  const rounded = Math.round((Number(amount) + Number.EPSILON) * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

export function getBkashConfig(): BkashConfig {
  let envState;
  try {
    envState = getCurrentBkashEnv();
  } catch (err) {
    throw new BkashConfigError(
      err instanceof Error ? err.message : "Invalid bKash gateway configuration."
    );
  }
  const baseUrl = envState.baseUrl;

  const username = (process.env.BKASH_USERNAME || "").trim();
  const password = (process.env.BKASH_PASSWORD || "").trim();
  const appKey = (process.env.BKASH_APP_KEY || "").trim();
  const appSecret = (process.env.BKASH_APP_SECRET || "").trim();

  if (!username || !password || !appKey || !appSecret) {
    throw new BkashConfigError(
      "Missing bKash credentials (BKASH_USERNAME, BKASH_PASSWORD, BKASH_APP_KEY, BKASH_APP_SECRET)."
    );
  }

  return {
    baseUrl,
    username,
    password,
    appKey,
    appSecret,
    isSandbox: envState.isSandbox,
  };
}

function isTokenExpiredResponse(
  status: number,
  data: Record<string, unknown>,
  rawText: string
): boolean {
  if (status === 401) return true;
  const msg = String(data.message || data.msg || data.statusMessage || rawText || "")
    .toLowerCase();
  return msg.includes("incoming token has expired") || msg.includes("unauthorized");
}

async function postBkashJson(
  url: string,
  headers: Record<string, string>,
  payload: Record<string, unknown>
): Promise<{ status: number; data: Record<string, unknown>; rawText: string }> {
  const maxAttempts = 2; // Initial request + 1 fast retry on network/5xx errors
  let lastError: unknown = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...headers,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(BKASH_TIMEOUT_MS),
      });

      const rawText = await res.text().catch(() => "");
      let data: Record<string, unknown> = {};
      if (rawText) {
        try {
          const parsed = JSON.parse(rawText);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            data = parsed as Record<string, unknown>;
          }
        } catch {
          data = {};
        }
      }

      if (isTokenExpiredResponse(res.status, data, rawText)) {
        clearBkashTokenCache();
      }

      if (res.status >= 500 && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 250));
        continue;
      }

      return { status: res.status, data, rawText };
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 250));
        continue;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("bKash HTTP request failed after retry.");
}

function readBkashError(
  status: number,
  data: Record<string, unknown>,
  rawText: string,
  fallback: string
): string {
  const statusMsg =
    typeof data.statusMessage === "string" ? data.statusMessage.trim() : "";
  const msg = typeof data.msg === "string" ? data.msg.trim() : "";
  const message =
    typeof data.message === "string" ? data.message.trim() : "";
  return (
    statusMsg ||
    msg ||
    message ||
    rawText.slice(0, 180).trim() ||
    `${fallback} (HTTP ${status})`
  );
}

/**
 * Grants a bKash tokenized checkout `id_token` using the 50-minute module cache.
 */
export async function grantBkashToken(forceRefresh = false): Promise<{
  idToken: string;
  config: BkashConfig;
}> {
  const config = getBkashConfig();
  const cacheKey = `${config.baseUrl}::${config.appKey}::${config.username}`;

  if (
    !forceRefresh &&
    cachedTokenEntry &&
    cachedTokenEntry.cacheKey === cacheKey &&
    Date.now() < cachedTokenEntry.expiresAt
  ) {
    return { idToken: cachedTokenEntry.idToken, config };
  }

  const { status, data, rawText } = await postBkashJson(
    `${config.baseUrl}/tokenized/checkout/token/grant`,
    {
      username: config.username,
      password: config.password,
    },
    {
      app_key: config.appKey,
      app_secret: config.appSecret,
    }
  );

  const idToken =
    typeof data.id_token === "string" ? data.id_token.trim() : "";
  const statusCode =
    typeof data.statusCode === "string" ? data.statusCode.trim() : "";
  const statusMessage = readBkashError(
    status,
    data,
    rawText,
    "bKash token grant failed"
  );

  if (status < 200 || status >= 300 || !idToken) {
    clearBkashTokenCache();
    throw new BkashGatewayError({
      message: statusMessage,
      httpStatus: status,
      statusCode,
      statusMessage,
      raw: data,
    });
  }

  cachedTokenEntry = {
    idToken,
    cacheKey,
    expiresAt: Date.now() + BKASH_TOKEN_CACHE_TTL_MS,
  };

  return { idToken, config };
}

/**
 * Initiates a bKash Tokenized Checkout payment (`mode: "0011"`).
 */
export async function createBkashPayment(params: {
  idToken: string;
  config: BkashConfig;
  amount: number;
  merchantInvoiceNumber: string;
  payerReference: string;
  callbackURL: string;
}): Promise<BkashCreatePaymentResult> {
  const {
    idToken,
    config,
    amount,
    merchantInvoiceNumber,
    payerReference,
    callbackURL,
  } = params;

  const { status, data, rawText } = await postBkashJson(
    `${config.baseUrl}/tokenized/checkout/create`,
    {
      Authorization: normalizeBkashAuthHeader(idToken),
      "X-APP-Key": config.appKey,
    },
    {
      mode: "0011",
      payerReference,
      callbackURL,
      amount: formatBkashAmount(amount),
      currency: "BDT",
      intent: "sale",
      merchantInvoiceNumber,
    }
  );

  const paymentID =
    typeof data.paymentID === "string" ? data.paymentID.trim() : "";
  const bkashURL =
    typeof data.bkashURL === "string" ? data.bkashURL.trim() : "";
  const statusCode =
    typeof data.statusCode === "string" ? data.statusCode.trim() : "";
  const statusMessage =
    typeof data.statusMessage === "string" ? data.statusMessage.trim() : "";

  if (
    status < 200 ||
    status >= 300 ||
    !paymentID ||
    !bkashURL ||
    (statusCode && statusCode !== "0000")
  ) {
    const resolvedMessage = readBkashError(
      status,
      data,
      rawText,
      "bKash payment creation failed"
    );
    throw new BkashGatewayError({
      message: resolvedMessage,
      httpStatus: status,
      statusCode,
      statusMessage: statusMessage || resolvedMessage,
      raw: data,
    });
  }

  return { paymentID, bkashURL, statusCode, statusMessage };
}

function normalizeStatusResult(
  httpStatus: number,
  data: Record<string, unknown>,
  rawText: string
): BkashPaymentStatusResult {
  const statusCode =
    typeof data.statusCode === "string" ? data.statusCode.trim() : "";
  const statusMessage =
    typeof data.statusMessage === "string" && data.statusMessage.trim()
      ? data.statusMessage.trim()
      : readBkashError(httpStatus, data, rawText, "bKash payment failed");
  const transactionStatus =
    typeof data.transactionStatus === "string"
      ? data.transactionStatus.trim()
      : "";
  const trxID = typeof data.trxID === "string" ? data.trxID.trim() : "";
  const amount =
    data.amount != null ? String(data.amount).trim() : "";
  const merchantInvoiceNumber =
    typeof data.merchantInvoiceNumber === "string"
      ? data.merchantInvoiceNumber.trim()
      : "";

  const isCompletedStatus = transactionStatus.toLowerCase() === "completed";
  const ok =
    httpStatus >= 200 &&
    httpStatus < 300 &&
    statusCode === "0000" &&
    (isCompletedStatus || trxID.length > 0);

  return {
    ok,
    httpStatus,
    statusCode,
    statusMessage,
    transactionStatus,
    trxID,
    amount,
    merchantInvoiceNumber,
    raw: data,
  };
}

/**
 * Executes an approved bKash Tokenized Checkout payment.
 */
export async function executeBkashPayment(params: {
  idToken: string;
  config: BkashConfig;
  paymentID: string;
}): Promise<BkashPaymentStatusResult> {
  const { idToken, config, paymentID } = params;
  const { status, data, rawText } = await postBkashJson(
    `${config.baseUrl}/tokenized/checkout/execute`,
    {
      Authorization: normalizeBkashAuthHeader(idToken),
      "X-APP-Key": config.appKey,
    },
    { paymentID }
  );

  return normalizeStatusResult(status, data, rawText);
}

/**
 * Queries bKash payment status as a timeout/idempotency fallback after `execute`.
 */
export async function queryBkashPayment(params: {
  idToken: string;
  config: BkashConfig;
  paymentID: string;
}): Promise<BkashPaymentStatusResult> {
  const { idToken, config, paymentID } = params;
  const { status, data, rawText } = await postBkashJson(
    `${config.baseUrl}/tokenized/checkout/payment/status`,
    {
      Authorization: normalizeBkashAuthHeader(idToken),
      "X-APP-Key": config.appKey,
    },
    { paymentID }
  );

  return normalizeStatusResult(status, data, rawText);
}
