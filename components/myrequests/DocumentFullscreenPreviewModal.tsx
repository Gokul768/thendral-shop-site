"use client";

import React from "react";
import {
  FiZoomOut,
  FiZoomIn,
  FiRotateCw,
  FiDownload,
  FiX,
} from "react-icons/fi";

export interface DocumentFullscreenPreviewDoc {
  name: string;
  fileType?: string;
  isPdf?: boolean;
  url?: string | null;
}

export interface DocumentFullscreenPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  doc: DocumentFullscreenPreviewDoc | null | undefined;
  docZoom: number;
  docRotation: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onRotate: () => void;
  onResetZoom: () => void;
  onDownload: () => void;
}

export default function DocumentFullscreenPreviewModal({
  isOpen,
  onClose,
  doc,
  docZoom,
  docRotation,
  onZoomIn,
  onZoomOut,
  onRotate,
  onResetZoom,
  onDownload,
}: DocumentFullscreenPreviewModalProps) {
  if (!isOpen || !doc) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex flex-col animate-in fade-in duration-200">
      <div className="flex items-center justify-between px-3 sm:px-4 py-2.5 sm:py-3 bg-slate-900/95 text-white border-b border-slate-800 gap-2 shrink-0">
        <div className="min-w-0 flex items-center gap-1.5 sm:gap-2">
          <span className="px-1.5 sm:px-2 py-0.5 rounded text-[10px] font-bold bg-[#1677FF] text-white shrink-0">
            {doc.fileType || (doc.isPdf ? "PDF" : "IMG")}
          </span>
          <h3 className="text-xs sm:text-sm font-bold truncate max-w-[90px] xs:max-w-xs sm:max-w-md">{doc.name}</h3>
        </div>
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onZoomOut}
            disabled={docZoom <= 0.5}
            className="p-1 sm:p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white disabled:opacity-30 cursor-pointer"
            title="Zoom Out"
          >
            <FiZoomOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
          <span className="text-[11px] sm:text-xs font-mono px-0.5 sm:px-1 font-semibold">{Math.round(docZoom * 100)}%</span>
          <button
            type="button"
            onClick={onZoomIn}
            disabled={docZoom >= 3.0}
            className="p-1 sm:p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white disabled:opacity-30 cursor-pointer"
            title="Zoom In"
          >
            <FiZoomIn className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
          <button
            type="button"
            onClick={onRotate}
            className="p-1 sm:p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
            title="Rotate"
          >
            <FiRotateCw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
          <button
            type="button"
            onClick={onResetZoom}
            className="hidden sm:block px-2 py-1 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
            title="Reset"
          >
            Reset
          </button>
          <div className="h-4 w-[1px] bg-slate-700 mx-0.5 sm:mx-1" />
          <button
            type="button"
            onClick={onDownload}
            className="p-1 sm:p-1.5 rounded-lg bg-[#1677FF] hover:bg-blue-600 text-white cursor-pointer flex items-center gap-1 text-xs font-semibold px-2 sm:px-2.5"
            title="Download Document"
          >
            <FiDownload className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Download</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 sm:p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-white cursor-pointer ml-0.5"
            title="Close"
          >
            <FiX className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 flex items-center justify-center">
        {doc.isPdf ? (
          <iframe
            src={doc.url || undefined}
            title={doc.name}
            className="w-full h-full min-h-[500px] rounded-xl border border-slate-800 bg-white"
          />
        ) : (
          <div
            style={{
              transform: `scale(${docZoom}) rotate(${docRotation}deg)`,
              transition: "transform 0.15s ease-out",
            }}
            className="max-w-full max-h-full flex items-center justify-center"
          >
            <img
              src={doc.url || undefined}
              alt={doc.name}
              className="max-h-[85vh] max-w-full object-contain shadow-2xl rounded-lg"
            />
          </div>
        )}
      </div>
    </div>
  );
}
