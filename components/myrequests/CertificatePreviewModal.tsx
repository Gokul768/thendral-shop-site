"use client";

import React, { useState, useEffect } from "react";
import {
  FiShield,
  FiX,
  FiDownload,
  FiExternalLink,
  FiZoomIn,
  FiZoomOut,
  FiRotateCw,
} from "react-icons/fi";
import { normalizeDocumentUrl } from "@/store/request.store";

interface CertificatePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  certificateUrl: string | null;
  certificateName?: string;
  isPdf: boolean;
  onDownload: () => void;
}

export default function CertificatePreviewModal({
  isOpen,
  onClose,
  certificateUrl,
  certificateName,
  isPdf,
  onDownload,
}: CertificatePreviewModalProps) {
  const [loadError, setLoadError] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  useEffect(() => {
    setLoadError(false);
    setZoom(1);
    setRotation(0);
  }, [certificateUrl, isOpen]);

  if (!isOpen) return null;

  const normalizedUrl = normalizeDocumentUrl(certificateUrl) || certificateUrl;

  const handleZoomIn = () => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)));
  const handleZoomOut = () => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)));
  const handleRotate = () => setRotation((r) => (r + 90) % 360);

  return (
    <div className="fixed inset-0 z-[9999] bg-black/75 flex items-center justify-center p-2 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-4xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3.5 max-h-[94vh] flex flex-col">
        {/* Header with Title and Controls */}
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 gap-2 shrink-0">
          <div className="min-w-0 flex items-center gap-2 pr-2">
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-600 text-white shrink-0">
              {isPdf ? "PDF" : "CERT"}
            </span>
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
              {certificateName || "Official Certificate"}
            </h3>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isPdf && normalizedUrl && (
              <>
                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={zoom <= 0.5}
                  className="p-1 sm:p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-white disabled:opacity-30 cursor-pointer"
                  title="Zoom Out"
                >
                  <FiZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-mono px-0.5 text-slate-600 dark:text-slate-300 font-semibold">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  disabled={zoom >= 3.0}
                  className="p-1 sm:p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-white disabled:opacity-30 cursor-pointer"
                  title="Zoom In"
                >
                  <FiZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleRotate}
                  className="p-1 sm:p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-white cursor-pointer"
                  title="Rotate"
                >
                  <FiRotateCw className="w-3.5 h-3.5" />
                </button>
                <div className="h-4 w-[1px] bg-slate-300 dark:bg-slate-700 mx-0.5" />
              </>
            )}
            <button
              onClick={onClose}
              aria-label="Close"
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <FiX className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Document Render Area */}
        <div className="flex-1 w-full min-h-[350px] max-h-[68vh] overflow-auto flex items-center justify-center p-2 bg-slate-50 dark:bg-slate-950 rounded-xl relative border border-slate-200/60 dark:border-slate-800/60">
          {!normalizedUrl ? (
            <div className="text-center p-6 text-slate-400 text-xs">
              <FiShield className="w-10 h-10 mx-auto mb-2 text-slate-500 opacity-60" />
              <p className="font-semibold text-slate-300">No Document URL</p>
              <p className="mt-1">The certificate file path was not provided by the server.</p>
            </div>
          ) : loadError ? (
            <div className="text-center p-6 text-slate-400 text-xs space-y-3">
              <FiShield className="w-10 h-10 mx-auto text-amber-500" />
              <div>
                <p className="font-semibold text-slate-200 text-sm">Preview Unavailable</p>
                <p className="mt-1 max-w-xs mx-auto text-slate-400">
                  This document format or origin could not be rendered directly in the embedded frame.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2">
                <a
                  href={normalizedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1677FF] text-white font-semibold text-xs hover:bg-blue-600 cursor-pointer"
                >
                  <FiExternalLink className="w-3.5 h-3.5" />
                  <span>Open in Browser</span>
                </a>
              </div>
            </div>
          ) : isPdf ? (
            <iframe
              src={normalizedUrl}
              title="Certificate PDF Preview"
              className="w-full h-full min-h-[480px] rounded-lg border-0 bg-white"
            />
          ) : (
            <div
              style={{
                transform: `scale(${zoom}) rotate(${rotation}deg)`,
                transformOrigin: "center center",
                transition: "transform 0.15s ease-out",
              }}
              className="max-w-full max-h-full flex items-center justify-center select-none"
            >
              <img
                src={normalizedUrl}
                alt={certificateName || "Certificate Preview"}
                className="max-h-[62vh] max-w-full object-contain rounded-lg shadow-sm"
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-1 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 min-h-[42px] flex items-center justify-center cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={onDownload}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#059669] hover:bg-emerald-600 text-white min-h-[42px] cursor-pointer shadow-xs transition-colors"
          >
            <FiDownload className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Download Certificate</span>
          </button>
        </div>
      </div>
    </div>
  );
}
