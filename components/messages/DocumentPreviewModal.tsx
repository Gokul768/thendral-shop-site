"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import {
  FiDownload,
  FiFileText,
  FiRotateCw,
  FiX,
  FiZoomIn,
  FiZoomOut,
} from "react-icons/fi";
import toast from "react-hot-toast";

export interface PreviewDocState {
  name: string;
  url: string;
  type: string;
  size?: string;
}

export interface DocumentPreviewModalProps {
  doc: PreviewDocState | null;
  onClose: () => void;
}

export function DocumentPreviewModal({ doc, onClose }: DocumentPreviewModalProps) {
  const [zoomLevel, setZoomLevel] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    setLoadError(false);
    setZoomLevel(1);
    setRotation(0);
  }, [doc?.url]);

  if (!doc) return null;

  const isPdf =
    doc.type === "pdf" ||
    doc.name.toLowerCase().endsWith(".pdf") ||
    doc.url.toLowerCase().includes(".pdf");

  const handleDownload = () => {
    if (!doc.url || doc.url === "#") {
      toast.error("This document is not available. The link may have expired.");
      return;
    }
    try {
      const link = document.createElement("a");
      link.href = doc.url;
      link.download = doc.name;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      toast.error("This document could not be opened.");
    }
  };

  const handleClose = () => {
    setZoomLevel(1);
    setRotation(0);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-6 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="flex h-[90vh] max-h-[820px] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-in zoom-in-95 duration-150">
        {/* Top Control Bar */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-blue-50/60 to-white dark:from-slate-900 dark:to-slate-800 px-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1677FF]/10 text-[#1677FF] dark:bg-blue-950/60 dark:text-blue-400 shrink-0">
              <FiFileText className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                {doc.name}
              </h3>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{doc.size || "Document Preview"}</p>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.max(0.6, z - 0.2))}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition cursor-pointer"
              title="Zoom Out"
            >
              <FiZoomOut className="h-4 w-4" />
            </button>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 w-10 text-center select-none">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoomLevel((z) => Math.min(2.5, z + 0.2))}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition cursor-pointer"
              title="Zoom In"
            >
              <FiZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition cursor-pointer"
              title="Rotate"
            >
              <FiRotateCw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition cursor-pointer"
              title="Download"
            >
              <FiDownload className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition cursor-pointer"
              title="Close preview"
            >
              <FiX className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Canvas */}
        <div className="flex-1 overflow-auto no-scrollbar bg-slate-100/80 p-4 flex items-center justify-center dark:bg-slate-950">
          <div
            style={{
              transform: `scale(${zoomLevel}) rotate(${rotation}deg)`,
              transformOrigin: "center center",
            }}
            className="transition-transform duration-200 shadow-lg rounded-xl overflow-hidden bg-white max-w-full"
          >
            {loadError || !doc.url || doc.url === "#" ? (
              <div className="p-12 text-center text-slate-600 dark:text-slate-300">
                <FiFileText className="mx-auto h-12 w-12 text-slate-400" />
                <p className="mt-2 text-xs font-semibold">This document could not be opened.</p>
                <p className="mt-1 text-[11px] text-slate-500">The link may have expired or is inaccessible.</p>
              </div>
            ) : isPdf ? (
              <iframe
                src={doc.url}
                title={doc.name}
                className="w-[82vw] max-w-3xl h-[68vh] border-0 rounded-xl bg-white"
                onError={() => setLoadError(true)}
              />
            ) : (
              <img
                src={doc.url}
                alt={doc.name}
                className="max-h-[70vh] object-contain"
                onError={() => setLoadError(true)}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

