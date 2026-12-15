"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePreferences } from "@/context/PreferencesContext";
import { useToast } from "@/components/ToastProvider";
import { fetchGeneratedPdfDocument } from "@/lib/documents/documentClient";
import type {
  DocumentGenerateRequest,
  DocumentLocale,
  DocumentPaperSize,
} from "@/types/documents";
import {
  AlertCircle,
  Download,
  FileText,
  Loader2,
  Printer,
  RefreshCw,
  Share2,
  X,
} from "lucide-react";

interface DocumentPreviewModalProps {
  request: DocumentGenerateRequest | null;
  title?: string;
  onClose: () => void;
}

export default function DocumentPreviewModal({
  request,
  title,
  onClose,
}: DocumentPreviewModalProps) {
  const { lang: appLang } = usePreferences();
  const { toast } = useToast();

  const [docLang, setDocLang] = useState<DocumentLocale>(appLang);
  const [paperSize, setPaperSize] = useState<DocumentPaperSize>("a4");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string>("");
  const [blobFile, setBlobFile] = useState<Blob | null>(null);
  const [filename, setFilename] = useState<string>("document.pdf");
  const [docNumber, setDocNumber] = useState<string>("");
  const [verifyToken, setVerifyToken] = useState<string>("");
  const [retryCounter, setRetryCounter] = useState(0);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    if (request) {
      setDocLang(request.lang || appLang);
      setPaperSize(request.paperSize || "a4");
    }
  }, [request, appLang]);

  const loadPdf = useCallback(async () => {
    if (!request) return;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchGeneratedPdfDocument({
        ...request,
        lang: docLang,
        paperSize: request.type === "payment_receipt" ? paperSize : "a4",
      });
      const nextUrl = URL.createObjectURL(result.blob);
      setBlobUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
      setBlobFile(result.blob);
      setFilename(result.filename);
      setDocNumber(result.docNumber);
      setVerifyToken(result.verifyToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate PDF.");
    } finally {
      setLoading(false);
    }
  }, [request, docLang, paperSize]);

  useEffect(() => {
    if (!request) {
      setBlobUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return "";
      });
      setBlobFile(null);
      setError(null);
      return;
    }
    void loadPdf();
  }, [request, loadPdf, retryCounter]);

  useEffect(() => {
    if (!request) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [request, onClose]);

  if (!request) return null;

  const isBn = appLang === "bn";

  const handleDownload = () => {
    if (!blobUrl) return;
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handlePrint = () => {
    if (!blobUrl) return;
    try {
      const win = iframeRef.current?.contentWindow;
      if (win) {
        win.focus();
        win.print();
        return;
      }
    } catch {
      // Fallback for mobile / cross-browser PDF viewers
    }
    window.open(blobUrl, "_blank", "noopener,noreferrer");
  };

  const handleShare = async () => {
    if (!blobFile && !verifyToken) return;
    const verifyUrl = verifyToken
      ? `${window.location.origin}/verify/document/${verifyToken}`
      : window.location.href;

    try {
      if (typeof navigator !== "undefined" && navigator.share && blobFile) {
        const file = new File([blobFile], filename, { type: "application/pdf" });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: title || docNumber || "BashaCare Document",
            text: docNumber ? `Document ${docNumber}` : "BashaCare Official PDF",
            files: [file],
          });
          return;
        }
      }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(verifyUrl);
        toast.success(
          isBn ? "নথি যাচাইয়ের লিংক কপি হয়েছে।" : "Verification link copied to clipboard."
        );
      }
    } catch {
      // User dismissed share sheet
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-5 no-print"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title || (isBn ? "অফিশিয়াল পিডিএফ প্রিভিউ" : "Official PDF Preview")}
        className="w-full max-w-4xl h-[92vh] rounded-2xl border border-outline-variant bg-surface-container-lowest shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Toolbar */}
        <header className="px-4 py-3 border-b border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-secondary-container text-primary flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-on-surface truncate">
                {title || (isBn ? "অফিশিয়াল পিডিএফ প্রিভিউ" : "Official Document Preview")}
              </h3>
              <p className="text-[11px] font-mono text-on-surface-variant truncate">
                {docNumber || filename}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Language Toggle inside Modal */}
            <div className="inline-grid grid-cols-2 p-0.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs">
              {(["en", "bn"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setDocLang(l)}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-colors ${
                    docLang === l
                      ? "bg-primary text-on-primary"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  {l === "en" ? "EN" : "বাংলা"}
                </button>
              ))}
            </div>

            {/* Optional A4 / A5 switcher on Verified Payment Receipts */}
            {request.type === "payment_receipt" && (
              <div className="inline-grid grid-cols-2 p-0.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs">
                {(["a4", "a5"] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setPaperSize(sz)}
                    className={`px-2.5 py-1 rounded-md font-mono font-semibold uppercase transition-colors ${
                      paperSize === sz
                        ? "bg-primary text-on-primary"
                        : "text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              disabled={!blobUrl || loading}
              onClick={handlePrint}
              className="min-h-[40px] px-3 rounded-xl border border-outline-variant bg-surface-container-lowest hover:bg-secondary-container text-xs font-semibold text-on-surface inline-flex items-center gap-1.5 disabled:opacity-45"
            >
              <Printer className="w-3.5 h-3.5 text-primary" />
              <span className="hidden sm:inline">{isBn ? "প্রিন্ট" : "Print"}</span>
            </button>

            <button
              type="button"
              disabled={(!blobFile && !verifyToken) || loading}
              onClick={() => void handleShare()}
              className="min-h-[40px] px-3 rounded-xl border border-outline-variant bg-surface-container-lowest hover:bg-secondary-container text-xs font-semibold text-on-surface inline-flex items-center gap-1.5 disabled:opacity-45"
            >
              <Share2 className="w-3.5 h-3.5 text-primary" />
              <span className="hidden sm:inline">{isBn ? "শেয়ার" : "Share"}</span>
            </button>

            <button
              type="button"
              disabled={!blobUrl || loading}
              onClick={handleDownload}
              className="min-h-[40px] px-3.5 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isBn ? "পিডিএফ ডাউনলোড" : "Download PDF"}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={isBn ? "বন্ধ করুন" : "Close preview"}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-outline-variant text-on-surface-variant hover:text-on-surface"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="flex-1 bg-background flex flex-col min-h-0">
          {loading ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8 text-center">
              <Loader2 className="w-7 h-7 animate-spin text-primary" />
              <p className="text-sm font-semibold text-on-surface">
                {isBn
                  ? "অফিশিয়াল পিডিএফ তৈরি হচ্ছে..."
                  : "Rendering authoritative PDF document..."}
              </p>
              <p className="text-xs text-on-surface-variant">
                {docLang === "bn"
                  ? "Noto Sans Bengali ও A4/A5 প্রিন্ট লেআউট প্রস্তুত করা হচ্ছে"
                  : "Embedding Hedvig Letters Sans, Lato, Spline Sans Mono & Noto Sans Bengali"}
              </p>
            </div>
          ) : error ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8 text-center">
              <div className="w-12 h-12 rounded-2xl bg-danger-container text-on-danger-container flex items-center justify-center">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-md">
                <h4 className="text-base font-bold text-on-surface">
                  {isBn ? "পিডিএফ তৈরি করা যায়নি" : "Could not generate PDF"}
                </h4>
                <p className="text-xs text-on-surface-variant break-words">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => setRetryCounter((n) => n + 1)}
                className="min-h-[44px] px-4 rounded-xl bg-primary text-on-primary text-xs font-semibold inline-flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{isBn ? "আবার চেষ্টা করুন" : "Try again"}</span>
              </button>
            </div>
          ) : blobUrl ? (
            <iframe
              ref={iframeRef}
              src={blobUrl}
              title={title || filename}
              className="w-full h-full border-0 bg-white"
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
