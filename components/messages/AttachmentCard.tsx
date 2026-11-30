"use client";

/* eslint-disable @next/next/no-img-element */

import { useState } from "react";
import { FiDownload, FiEye, FiFileText, FiImage, FiShare2 } from "react-icons/fi";
import toast from "react-hot-toast";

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
  const [imageError, setImageError] = useState(false);
  const isPdf = type === "pdf" || name.toLowerCase().endsWith(".pdf");
  const isSent = variant === "chat-sent";

  const isImage =
    !isPdf &&
    !imageError &&
    Boolean(url && url !== "#") &&
    (type === "image" ||
      /\.(jpe?g|png|webp|gif|svg|avif)(\?.*)?$/i.test(name) ||
      /\.(jpe?g|png|webp|gif|svg|avif)(\?.*)?$/i.test(url) ||
      url.startsWith("data:image/") ||
      url.startsWith("blob:"));

  const handleDownload = () => {
    if (!url || url === "#") {
      toast.error("This document is not available. The link may have expired.");
      return;
    }
    if (onDownload) {
      onDownload();
      return;
    }
    try {
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.warn("Download failed", err);
      toast.error("This document could not be opened.");
    }
  };

  // Build clean metadata text showing only real available size and file type
  const metaText = [
    size ? size.trim() : null,
    isPdf ? "PDF Document" : "Image File",
  ]
    .filter(Boolean)
    .join(" • ");

  // Real Image Thumbnail Card
  if (isImage) {
    return (
      <div
        className={`overflow-hidden rounded-2xl border transition ${
          isSent
            ? "border-blue-400/30 bg-blue-700/25 text-white"
            : variant === "drawer"
            ? "border-slate-200/80 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-800"
            : "border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-xs"
        }`}
      >
        <div
          onClick={onPreview}
          className="relative group cursor-pointer overflow-hidden rounded-t-2xl bg-black/5 dark:bg-black/20"
        >
          <img
            src={url}
            alt={name}
            loading="lazy"
            onError={() => setImageError(true)}
            className="block w-full max-w-full max-h-56 sm:max-h-64 object-contain transition-transform duration-200 group-hover:scale-[1.02]"
          />
          <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-[1px]">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-medium text-white shadow-lg">
              <FiEye className="h-3.5 w-3.5" />
              <span>Click to preview</span>
            </span>
          </div>
        </div>

        <div className="p-2 sm:p-2.5 flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0 flex-1">
            <p className="break-all font-semibold text-[11px] sm:text-xs" title={name}>
              {name}
            </p>
            {metaText && (
              <p
                className={`text-[10px] sm:text-[11px] truncate mt-0.5 ${
                  isSent ? "opacity-80 text-blue-100" : "text-slate-500 dark:text-slate-400"
                }`}
              >
                {metaText}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleDownload}
              className={`flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full transition cursor-pointer ${
                isSent
                  ? "bg-white/20 text-white hover:bg-white/30"
                  : "bg-slate-100 text-[#0E63D8] hover:bg-blue-50 dark:bg-slate-800 dark:text-blue-400"
              }`}
              title="Download image"
              aria-label="Download image"
            >
              <FiDownload className="h-3.5 w-3.5" />
            </button>
            {onShare && (
              <button
                type="button"
                onClick={onShare}
                className="rounded-md p-1.5 hover:bg-white text-[#1677FF] transition cursor-pointer dark:hover:bg-slate-800"
                title="Send in chat"
                aria-label="Send in chat"
              >
                <FiShare2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {timestamp && (
          <div className="px-2.5 pb-1 text-right">
            <span
              className={`text-[10px] tabular-nums ${
                isSent ? "text-blue-50" : "text-slate-500 dark:text-slate-300"
              }`}
            >
              {timestamp}
            </span>
          </div>
        )}
      </div>
    );
  }

  // Document / PDF Card (Preserved with existing preview and download behavior)
  return (
    <div
      className={`overflow-hidden rounded-2xl border text-xs transition ${
        isSent
          ? "border-blue-400/40 bg-blue-700/40 text-white p-2.5 sm:p-3"
          : variant === "drawer"
          ? "border-blue-50 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800 p-2.5 sm:p-3"
          : "border-blue-100/80 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-xs p-2.5 sm:p-3"
      }`}
    >
      {/* Top Section / Inner Box */}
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
          className={`flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 flex-col items-center justify-center rounded-xl font-bold text-[9px] ${
            isPdf
              ? "bg-[#FFE8EC] border border-rose-200 text-rose-600 dark:bg-rose-950/60 dark:border-rose-900"
              : "bg-blue-100 border border-blue-200 text-[#0E63D8] dark:bg-blue-950/60 dark:border-blue-900"
          }`}
        >
          {isPdf ? <FiFileText className="h-4 w-4 mb-0.5" /> : <FiImage className="h-4 w-4 mb-0.5" />}
          <span>{isPdf ? "PDF" : "IMG"}</span>
        </div>

        <div className="min-w-0 flex-1">
          <p className="break-all font-bold text-xs text-slate-900 dark:text-white" title={name}>
            {name}
          </p>
          <p
            className={`text-[11px] truncate mt-0.5 ${
              isSent ? "opacity-85 text-blue-100" : "text-slate-500 dark:text-slate-400"
            }`}
          >
            {metaText}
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
          aria-label="Download document"
        >
          <FiDownload className="h-4 w-4" />
        </button>

        {onShare && (
          <button
            type="button"
            onClick={onShare}
            className="rounded-md p-1.5 hover:bg-white text-[#1677FF] transition cursor-pointer dark:hover:bg-slate-800"
            title="Send in chat"
            aria-label="Send in chat"
          >
            <FiShare2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {imageError && (
        <p className={`mt-2 px-1 text-[11px] ${isSent ? "text-rose-100" : "text-rose-600 dark:text-rose-300"}`}>
          This document could not be opened. The link may have expired.
        </p>
      )}

      {/* Bottom Row: Actions & Timestamp */}
      <div className="mt-2 flex items-center justify-between text-xs px-1">
        <div>
          {onPreview && (
            <button
              type="button"
              onClick={onPreview}
              className={`font-bold text-[11px] transition cursor-pointer hover:underline ${
                isSent ? "text-sky-200 hover:text-white" : "text-[#0E63D8] dark:text-blue-400"
              }`}
            >
              Preview Document
            </button>
          )}
        </div>

        {timestamp && (
          <span
            className={`text-[10px] tabular-nums ${
              isSent ? "text-blue-200/80" : "text-slate-400 dark:text-slate-500"
            }`}
          >
            {timestamp}
          </span>
        )}
      </div>
    </div>
  );
}
