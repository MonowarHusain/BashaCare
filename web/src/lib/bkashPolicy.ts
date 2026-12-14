export const DEFAULT_BKASH_SANDBOX_BASE_URL =
  "https://tokenized.sandbox.bka.sh/v1.2.0-beta";

export interface BkashEnvironmentSnapshot {
  baseUrl: string;
  isSandbox: boolean;
  isProductionEnv: boolean;
  allowSandboxSimulator: boolean;
  forceSimulator: boolean;
}

export class BkashEnvironmentError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "BkashEnvironmentError";
    this.code = code;
  }
}

export function normalizeBkashBaseUrl(rawUrl?: string | null): string {
  const cleaned = String(rawUrl || "")
    .trim()
    .replace(/\/+$/, "")
    .replace(/\/tokenized$/i, "");
  return cleaned || DEFAULT_BKASH_SANDBOX_BASE_URL;
}

/**
 * Validates bKash gateway environment consistency so production deployments
 * never silently accept simulator/sandbox defaults.
 */
export function resolveBkashEnvironment(env: {
  BKASH_BASE_URL?: string;
  BKASH_ENVIRONMENT?: string;
  BKASH_FORCE_SIMULATOR?: string;
}): BkashEnvironmentSnapshot {
  const baseUrl = normalizeBkashBaseUrl(env.BKASH_BASE_URL);
  const explicitEnv = String(env.BKASH_ENVIRONMENT || "").trim().toLowerCase();
  const isProductionEnv = explicitEnv === "production";
  const forceSimulatorRaw =
    String(env.BKASH_FORCE_SIMULATOR || "").trim().toLowerCase() === "true";

  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new BkashEnvironmentError(
      "INVALID_BKASH_BASE_URL",
      "BKASH_BASE_URL is not a valid URL."
    );
  }

  const hostLower = parsed.hostname.toLowerCase();
  const isLoopback =
    hostLower === "localhost" ||
    hostLower === "127.0.0.1" ||
    hostLower === "::1";

  if (parsed.protocol !== "https:" && !(isLoopback && !isProductionEnv)) {
    throw new BkashEnvironmentError(
      "INSECURE_BKASH_URL",
      "BKASH_BASE_URL must use HTTPS."
    );
  }

  const isSandbox =
    baseUrl.toLowerCase().includes("sandbox") || (!isProductionEnv && isLoopback);

  if (isProductionEnv && isSandbox) {
    throw new BkashEnvironmentError(
      "PAYMENT_ENV_MISMATCH",
      "Production payment mode cannot point to a sandbox or localhost gateway."
    );
  }

  if (isProductionEnv && forceSimulatorRaw) {
    throw new BkashEnvironmentError(
      "SIMULATOR_FORBIDDEN_IN_PRODUCTION",
      "BKASH_FORCE_SIMULATOR cannot be enabled in production payment mode."
    );
  }

  const allowSandboxSimulator = !isProductionEnv && isSandbox;
  const forceSimulator = allowSandboxSimulator && forceSimulatorRaw;

  return {
    baseUrl,
    isSandbox,
    isProductionEnv,
    allowSandboxSimulator,
    forceSimulator,
  };
}

/**
 * Verifies gateway-reported settlement amount & merchant invoice match the
 * authoritative server session / Firestore service bill before marking paid.
 */
export function validateSettledBkashPayment(params: {
  expectedAmount: number;
  expectedInvoice?: string;
  gatewayAmountRaw?: string | number | null;
  gatewayInvoiceRaw?: string | null;
}): { ok: true } | { ok: false; code: string; reason: string } {
  const expectedAmount = Number(params.expectedAmount);
  if (!Number.isFinite(expectedAmount) || expectedAmount <= 0) {
    return {
      ok: false,
      code: "INVALID_EXPECTED_AMOUNT",
      reason: "Expected bill settlement amount is invalid.",
    };
  }

  if (
    params.gatewayAmountRaw !== undefined &&
    params.gatewayAmountRaw !== null &&
    String(params.gatewayAmountRaw).trim() !== ""
  ) {
    const gwAmount = Number(params.gatewayAmountRaw);
    if (!Number.isFinite(gwAmount) || gwAmount <= 0) {
      return {
        ok: false,
        code: "INVALID_GATEWAY_AMOUNT",
        reason: "Gateway reported an invalid transaction amount.",
      };
    }
    if (Math.abs(gwAmount - expectedAmount) > 0.5) {
      return {
        ok: false,
        code: "SETTLEMENT_AMOUNT_MISMATCH",
        reason: `Gateway amount (${gwAmount}) does not match expected bill due (${expectedAmount}).`,
      };
    }
  }

  const expectedInvoice = String(params.expectedInvoice || "").trim();
  const gatewayInvoice = String(params.gatewayInvoiceRaw || "").trim();
  if (expectedInvoice && gatewayInvoice && gatewayInvoice !== expectedInvoice) {
    return {
      ok: false,
      code: "SETTLEMENT_INVOICE_MISMATCH",
      reason: "Gateway merchantInvoiceNumber does not match initiated bill session.",
    };
  }

  return { ok: true };
}
