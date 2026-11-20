"use client";

import { FiDownload, FiFileText, FiImage, FiShare2 } from "react-icons/fi";

export interface AttachmentCardProps {
  name: string;
  size?: string;
  type: "image" | "pdf" | string;
  url: string;
  variant?: "chat-sent" | "chat-received" | "drawer";
  timestamp?: string;
  onPreview?: () => void;
  onDownload?: () => void;
  onShare?: () => void;
}

export function AttachmentCard({
  name,
  size,
  type,
  url,
  variant = "chat-received",
  timestamp,
  onPreview,
  onDownload,
  onShare,
}: AttachmentCardProps) {
  const isPdf = type === "pdf" || name.toLowerCase().endsWith(".pdf");
  const isSent = variant === "chat-sent";

  const handleDownload = () => {
    if (onDownload) {
      onDownload();
      return;
    }
    if (!url || url === "#") return;
    try {
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.warn("Download failed", err);
    }
  };

  return (
    <div
      className={`overflow-hidden rounded-2xl border text-xs transition ${
        isSent
          ? "border-blue-400/40 bg-blue-700/40 text-white p-3"
          : variant === "drawer"
          ? "border-blue-50 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-850 p-3"
          : "border-blue-100/80 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-xs p-2.5 sm:p-3"
      }`}
    >
      {/* Top Section / Inner Box (Matching Image 2) */}
      <div
        className={`flex items-center gap-2.5 rounded-xl p-2 sm:p-2.5 ${
          isSent
            ? "bg-white/10"
            : variant === "drawer"
            ? "bg-white dark:bg-slate-800"
            : "bg-[#F0F6FF] dark:bg-slate-800/80"
        }`}
      >
        <div
          className={`flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl font-bold text-[9px] ${
            isPdf
              ? "bg-[#FFE8EC] border border-rose-200 text-rose-600 dark:bg-rose-950/60 dark:border-rose-900"
              : "bg-blue-100 border border-blue-200 text-[#0E63D8] dark:bg-blue-950/60 dark:border-blue-900"
          }`}
        >
          {isPdf ? <FiFileText className="h-4 w-4 mb-0.5" /> : <FiImage className="h-4 w-4 mb-0.5" />}
          <span>{isPdf ? "PDF" : "IMG"}</span>
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-xs text-slate-900 dark:text-white">{name}</p>
          <p className={`text-[11px] truncate mt-0.5 ${isSent ? "opacity-80" : "text-slate-500"}`}>
            {size ? `${size} • ` : "1.4 MB • "}
            {isPdf ? "3 Pages • Form 8" : "Image File • Attached"}
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownload}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition cursor-pointer ${
            isSent
              ? "bg-white/20 text-white hover:bg-white/30"
              : "bg-white text-[#0E63D8] shadow-2xs hover:bg-blue-50 dark:bg-slate-700 dark:text-blue-400"
          }`}
          title="Download document"
        >
          <FiDownload className="h-4 w-4" />
        </button>

        {onShare && (
          <button
            type="button"
            onClick={onShare}
            className="rounded-md p-1.5 hover:bg-white text-[#1677FF] transition cursor-pointer dark:hover:bg-slate-800"
            title="Send in chat"
          >
            <FiShare2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Bottom Row (Matching Image 2): Verified status + Preview link + Timestamp */}
      <div className="mt-2.5 flex items-center justify-between text-xs px-1">
        <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold text-[11px]">
          <span className="font-bold">✓</span>
          <span>✓ Aadhaar Attached • Verified</span>
        </div>

        <div className="flex items-center gap-2">
          {onPreview && (
            <button
              type="button"
              onClick={onPreview}
              className={`font-bold text-[11px] transition cursor-pointer hover:underline ${
                isSent ? "text-sky-200" : "text-[#0E63D8] dark:text-blue-400"
              }`}
            >
              Preview
            </button>
          )}
          {timestamp && (
            <span className="text-[10px] text-slate-400 dark:text-slate-500 tabular-nums">
              {timestamp}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

