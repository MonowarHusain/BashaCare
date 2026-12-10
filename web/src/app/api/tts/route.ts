import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth } from "@/lib/firebaseAdmin";
import { jsonError } from "@/lib/serverAuth";
import {
  formatOtpForSpeech,
  normalizeForSpeech,
  SpeechLanguage,
} from "@/lib/speechNormalizer";

export const runtime = "nodejs";

const MAX_INPUT_CHARS = 1200;
const GEMINI_TTS_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite-tts:generateContent";

type VoicePersona = "female" | "male";
type SpeechRateMode = "slow" | "normal";

interface TtsRequestBody {
  text?: unknown;
  lang?: unknown;
  voice?: unknown;
  rate?: unknown;
  isOtp?: unknown;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function hasRiffHeader(buf: Buffer): boolean {
  return (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WAVE"
  );
}

function parseSampleRateFromMime(mimeType: string): number {
  const match = /rate=(\d+)/i.exec(mimeType);
  if (!match) return 24000;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed >= 8000 && parsed <= 96000
    ? parsed
    : 24000;
}

function wrapPcmAsWav(pcm: Buffer, sampleRate = 24000): Buffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);

  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcm.length, 40);

  return Buffer.concat([header, pcm]);
}

async function synthesizeWithAzure(params: {
  spokenText: string;
  lang: SpeechLanguage;
  voice: VoicePersona;
  rate: SpeechRateMode;
  subscriptionKey: string;
  region: string;
}): Promise<{ ok: true; audio: Buffer } | { ok: false; status: number }> {
  const { spokenText, lang, voice, rate, subscriptionKey, region } = params;
  const voiceName =
    lang === "bn"
      ? voice === "male"
        ? "bn-BD-PradeepNeural"
        : "bn-BD-NabanitaNeural"
      : voice === "male"
      ? "en-US-GuyNeural"
      : "en-US-JennyNeural";
  const xmlLang = lang === "bn" ? "bn-BD" : "en-US";
  const prosodyRate = rate === "slow" ? "-15%" : "0%";

  const ssml = `<speak version='1.0' xml:lang='${xmlLang}'><voice name='${voiceName}'><prosody rate='${prosodyRate}'>${escapeXml(
    spokenText
  )}</prosody></voice></speak>`;

  const cleanRegion = region.trim();
  const endpoint = `https://${encodeURIComponent(
    cleanRegion
  )}.tts.speech.microsoft.com/cognitiveservices/v1`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": subscriptionKey.trim(),
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
      "User-Agent": "BashaCare-Web",
    },
    body: ssml,
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    return { ok: false, status: response.status };
  }

  const arrayBuffer = await response.arrayBuffer();
  return { ok: true, audio: Buffer.from(arrayBuffer) };
}

interface GeminiInlinePart {
  inlineData?: {
    data?: string;
    mimeType?: string;
  };
}

interface GeminiGenerateResponse {
  candidates?: Array<{
    content?: {
      parts?: GeminiInlinePart[];
    };
  }>;
}

async function synthesizeWithGemini(params: {
  spokenText: string;
  lang: SpeechLanguage;
  voice: VoicePersona;
  rate: SpeechRateMode;
  apiKey: string;
}): Promise<{ ok: true; audio: Buffer } | { ok: false; status: number }> {
  const { spokenText, lang, voice, rate, apiKey } = params;
  const voiceName = voice === "male" ? "Charon" : "Kore";
  const style = `Speak clearly in natural, warm ${
    lang === "bn" ? "Bangladeshi Bangla" : "English"
  } at a ${
    rate === "slow" ? "slow, unhurried" : "calm, steady"
  } pace easy for senior listeners to understand.`;

  const response = await fetch(GEMINI_TTS_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey.trim(),
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            {
              text: spokenText,
              speechMetadata: { style },
            },
          ],
        },
      ],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    }),
    signal: AbortSignal.timeout(18000),
  });

  if (!response.ok) {
    return { ok: false, status: response.status };
  }

  const payload = (await response.json()) as GeminiGenerateResponse;
  const parts = payload.candidates?.[0]?.content?.parts ?? [];
  const audioPart = parts.find((p) => Boolean(p.inlineData?.data));
  const base64 = audioPart?.inlineData?.data;
  if (!base64) {
    return { ok: false, status: 502 };
  }

  const rawBuffer = Buffer.from(base64, "base64");
  const mimeType = String(audioPart?.inlineData?.mimeType || "");
  const isRawPcm =
    mimeType.toLowerCase().includes("audio/l16") && !hasRiffHeader(rawBuffer);
  const wavBuffer =
    isRawPcm || !hasRiffHeader(rawBuffer)
      ? wrapPcmAsWav(rawBuffer, parseSampleRateFromMime(mimeType))
      : rawBuffer;

  return { ok: true, audio: wavBuffer };
}

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return jsonError(401, "MISSING_AUTH_TOKEN", "Missing Bearer token.");
  }
  const idToken = authHeader.slice("Bearer ".length).trim();
  if (!idToken) {
    return jsonError(401, "EMPTY_AUTH_TOKEN", "Empty Bearer token.");
  }

  try {
    await getAdminAuth().verifyIdToken(idToken);
  } catch {
    return jsonError(
      401,
      "INVALID_AUTH_TOKEN",
      "Unauthorized: invalid or expired Firebase ID token."
    );
  }

  let body: TtsRequestBody;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonError(400, "INVALID_JSON", "Invalid JSON payload.");
    }
    body = parsed as TtsRequestBody;
  } catch {
    return jsonError(400, "INVALID_JSON", "Invalid JSON payload.");
  }

  const rawText = typeof body.text === "string" ? body.text.trim() : "";
  if (!rawText) {
    return jsonError(400, "EMPTY_TEXT", "text is required.");
  }

  const boundedText = rawText.slice(0, MAX_INPUT_CHARS);
  const lang: SpeechLanguage = body.lang === "bn" ? "bn" : "en";
  const voice: VoicePersona = body.voice === "male" ? "male" : "female";
  const rate: SpeechRateMode = body.rate === "slow" ? "slow" : "normal";
  const isOtp = body.isOtp === true;

  const spokenText = isOtp
    ? formatOtpForSpeech(boundedText, lang)
    : normalizeForSpeech(boundedText, lang);
  if (!spokenText) {
    return jsonError(400, "EMPTY_NORMALIZED_TEXT", "No speakable text provided.");
  }

  const azureKey = process.env.AZURE_SPEECH_KEY?.trim() || "";
  const azureRegion = process.env.AZURE_SPEECH_REGION?.trim() || "";
  const geminiKey = process.env.GEMINI_API_KEY?.trim() || "";

  if (!azureKey || !azureRegion) {
    if (!geminiKey) {
      return jsonError(
        503,
        "TTS_NOT_CONFIGURED",
        "No neural TTS provider is configured."
      );
    }
  }

  if (azureKey && azureRegion) {
    try {
      const azureRes = await synthesizeWithAzure({
        spokenText,
        lang,
        voice,
        rate,
        subscriptionKey: azureKey,
        region: azureRegion,
      });
      if (azureRes.ok) {
        return new NextResponse(new Uint8Array(azureRes.audio), {
          status: 200,
          headers: {
            "Content-Type": "audio/mpeg",
            "Cache-Control": "private, max-age=86400",
            "X-TTS-Provider": "azure",
          },
        });
      }
      if (!geminiKey) {
        return jsonError(
          azureRes.status === 429 ? 429 : 502,
          "AZURE_TTS_ERROR",
          `Azure TTS failed with status ${azureRes.status}.`
        );
      }
    } catch {
      if (!geminiKey) {
        return jsonError(502, "AZURE_TTS_FAILED", "Azure TTS request failed.");
      }
    }
  }

  if (geminiKey) {
    try {
      const geminiRes = await synthesizeWithGemini({
        spokenText,
        lang,
        voice,
        rate,
        apiKey: geminiKey,
      });
      if (geminiRes.ok) {
        return new NextResponse(new Uint8Array(geminiRes.audio), {
          status: 200,
          headers: {
            "Content-Type": "audio/wav",
            "Cache-Control": "private, max-age=86400",
            "X-TTS-Provider": "gemini",
          },
        });
      }
      return jsonError(
        geminiRes.status === 429 ? 429 : 502,
        "GEMINI_TTS_ERROR",
        `Gemini TTS failed with status ${geminiRes.status}.`
      );
    } catch {
      return jsonError(502, "GEMINI_TTS_FAILED", "Gemini TTS request failed.");
    }
  }

  return jsonError(
    503,
    "TTS_NOT_CONFIGURED",
    "No neural TTS provider is configured."
  );
}
