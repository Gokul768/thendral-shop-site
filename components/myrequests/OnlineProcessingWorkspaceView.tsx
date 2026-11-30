"use client";

import React, { useRef } from "react";
import {
  FiCheckSquare,
  FiDownload,
  FiFileText,
  FiEye,
  FiCheck,
  FiZoomIn,
  FiZoomOut,
  FiMaximize2,
  FiRotateCw,
  FiCheckCircle,
  FiAlertCircle,
  FiExternalLink,
} from "react-icons/fi";
import toast from "react-hot-toast";
import { ServiceRequest } from "@/types/myrequest";
import { RequestDocItem } from "./DocumentVerificationChecklist";

export interface OnlineProcessingWorkspaceViewProps {
  request: ServiceRequest;
  currentRequest: ServiceRequest;
  documents: RequestDocItem[];
  activeDoc: RequestDocItem | undefined;
  activeDocIndex: number;
  reviewedDocIds: Record<string, boolean>;
  onSelectDoc: (doc: RequestDocItem, index: number) => void;
  onDownloadDoc: (doc: RequestDocItem) => void;
  onDownloadAllDocs: () => void;
  docZoom: number;
  docRotation: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onRotate: () => void;
  onResetZoom: () => void;
  onOpenFullscreen: () => void;
  onProceedToApplied: () => void;
  onAbandonOrder: () => void;
  // Backward-compatibility props (optional)
  verifiedDocs?: Record<string, boolean>;
  isDocAccessible?: (index: number) => boolean;
  onReviewDoc?: (docId: string, index: number) => void;
  onOpenPreview?: (doc: RequestDocItem, index: number) => void;
  onVerifyDoc?: (docId: string, docName: string, index: number) => void;
  onUnverifyDoc?: (docId: string, docName: string) => void;
}

export default function OnlineProcessingWorkspaceView({
  request,
  currentRequest,
  documents,
  activeDoc,
  activeDocIndex,
  reviewedDocIds,
  onSelectDoc,
  onDownloadDoc,
  onDownloadAllDocs,
  docZoom,
  docRotation,
  onZoomIn,
  onZoomOut,
  onRotate,
  onResetZoom,
  onOpenFullscreen,
  onProceedToApplied,
  onAbandonOrder,
}: OnlineProcessingWorkspaceViewProps) {
  // Use actual customer uploaded documents - no dummy or placeholder records
  const displayDocs = documents;
  const previewSectionRef = useRef<HTMLDivElement>(null);

  // Active document in the viewer
  const currentActiveDoc = activeDoc || displayDocs[0];
  const currentActiveIdx =
    activeDocIndex >= 0
      ? activeDocIndex
      : displayDocs.findIndex((d) => d.id === currentActiveDoc?.id);

  // Viewed count for subtle progress feedback (non-blocking client UI indicator)
  const viewedCount = displayDocs.filter((d) => Boolean(reviewedDocIds[d.id])).length;

  const handleViewClick = (doc: RequestDocItem, idx: number) => {
    onSelectDoc(doc, idx);
    // Smooth scroll down to viewer on mobile screens
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setTimeout(() => {
        previewSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5 animate-in fade-in duration-200">
      {/* 1. Verify Files Card */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111726] p-4 sm:p-5 space-y-4 shadow-xs">
        {/* Left Vertical Blue Accent Line matching Upcoming stage visual style */}
        <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-[#2563EB]" />

        {/* Card Header: Title + Viewed Count Badge + Download All Button */}
        <div className="flex items-center justify-between pb-1 pl-1">
          <div className="flex items-center gap-2.5">
            <FiCheckSquare className="w-5 h-5 text-slate-500 dark:text-slate-300 shrink-0" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
              Verify Files
            </h3>
            <span className="rounded-full border border-blue-200 bg-blue-50 text-[#1677FF] dark:border-blue-500/30 dark:bg-[#1e2a4a] px-2.5 py-0.5 text-xs font-bold dark:text-[#3B82F6]">
              {viewedCount}/{displayDocs.length}
            </span>
          </div>

          <button
            type="button"
            onClick={onDownloadAllDocs}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700/60 dark:bg-[#161d2d] px-3 py-1.5 text-xs font-semibold dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800 transition-colors cursor-pointer shadow-xs"
          >
            <FiDownload className="w-3.5 h-3.5" />
            <span>Download All</span>
          </button>
        </div>

        {/* Document Items List - All documents directly accessible immediately without lock or verify constraints */}
        <div className="space-y-3 pl-1">
          {displayDocs.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-[#141b2b] p-6 text-center dark:text-slate-400 text-xs">
              No customer documents attached to this order.
            </div>
          ) : (
            displayDocs.map((doc, idx) => {
              const isSelected = doc.id === currentActiveDoc?.id;
              const isViewed = Boolean(reviewedDocIds[doc.id]);

              return (
                <div
                  key={doc.id || idx}
                  className={`rounded-xl border p-3 sm:p-3.5 space-y-3 transition-all ${
                    isSelected
                      ? "border-[#1677FF] bg-blue-50/40 dark:border-blue-500/80 dark:bg-[#141b2b] ring-1 ring-blue-500/25 shadow-sm"
                      : isViewed
                      ? "border-emerald-200 bg-emerald-50/30 dark:border-slate-800/90 dark:bg-[#131926]"
                      : "border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#141b2b]"
                  }`}
                >
                  {/* Top Row: Icon + Name / Subtitle + Format Badge */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`h-9 w-9 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? "bg-blue-100 border-blue-300 text-[#1677FF] dark:bg-[#1e2a4a] dark:border-blue-500/40 dark:text-[#3B82F6]"
                            : isViewed
                            ? "bg-emerald-100 border-emerald-300 text-emerald-600 dark:bg-[#142320] dark:border-emerald-500/30 dark:text-emerald-400"
                            : "bg-slate-200 border-slate-300 text-slate-600 dark:bg-[#1a233a] dark:border-slate-700/50 dark:text-slate-400"
                        }`}
                      >
                        <FiFileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {doc.name || `Customer Document ${idx + 1}`}
                        </p>
                        <div className="text-xs mt-0.5 truncate flex items-center gap-2">
                          {isViewed ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold inline-flex items-center gap-1">
                              <FiCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                              <span>Viewed ✓</span>
                            </span>
                          ) : (
                            <span className="text-slate-500 dark:text-slate-400">
                              {doc.fileSize ? `${doc.fileSize} • ` : ""}Tap View to open
                            </span>
                          )}
                          {isSelected && (
                            <span className="rounded bg-blue-100 text-[#1677FF] dark:bg-blue-500/20 dark:text-[#60A5FA] px-1.5 py-0.5 text-[10px] font-bold">
                              Active in viewer
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <span className="rounded-md border border-slate-200 bg-white text-slate-700 dark:border-slate-700/50 dark:bg-[#1e2638] px-2.5 py-1 text-xs font-semibold dark:text-slate-300 shrink-0">
                      {doc.fileType || (doc.isPdf ? "PDF" : "IMG")}
                    </span>
                  </div>

                  {/* Bottom Row: Actions (View and Download - NO Verify button, no lock restriction) */}
                  <div className="flex items-center gap-2 pt-0.5">
                    {/* View Button - loads actual document directly inside in-page Document Preview section */}
                    <button
                      type="button"
                      onClick={() => handleViewClick(doc, idx)}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-full font-semibold text-xs py-2 px-5 transition-all cursor-pointer shrink-0 ${
                        isSelected
                          ? "bg-[#2563EB] text-white shadow-md shadow-blue-500/25 ring-2 ring-blue-400/40"
                          : "bg-[#2563EB] hover:bg-blue-600 active:scale-95 text-white shadow-sm"
                      }`}
                    >
                      <FiEye className="w-3.5 h-3.5" />
                      <span>{isSelected ? "Viewing" : "View"}</span>
                    </button>

                    {/* Download Button */}
                    <button
                      type="button"
                      onClick={() => onDownloadDoc(doc)}
                      className="h-8 w-8 rounded-full bg-[#1e2638] border border-slate-700/60 text-slate-300 hover:text-white hover:bg-slate-700 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                      title="Download document"
                    >
                      <FiDownload className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* 2. In-Page Document Preview Section - Renders the actual selected customer uploaded document */}
        {currentActiveDoc ? (
          <div ref={previewSectionRef} className="pt-2 space-y-2.5 pl-1 scroll-mt-6">
            {/* Preview Controls Bar */}
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs sm:text-sm font-semibold text-slate-200 truncate max-w-[200px] xs:max-w-xs sm:max-w-sm">
                Preview: {currentActiveDoc.name || `Document ${currentActiveIdx + 1}`}
              </span>

              <div className="flex items-center gap-2">
                {/* Zoom Controls Pill */}
                <div className="flex items-center gap-1 rounded-lg border border-slate-700/60 bg-[#161d2d] px-2 py-1 text-xs text-slate-300 font-mono">
                  <button
                    type="button"
                    onClick={onZoomOut}
                    disabled={docZoom <= 0.5}
                    className="p-0.5 hover:text-white disabled:opacity-30 cursor-pointer"
                    title="Zoom Out"
                  >
                    <FiZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onResetZoom}
                    className="px-1.5 font-semibold hover:text-blue-400 cursor-pointer text-[11px]"
                    title="Reset Zoom to 100%"
                  >
                    {Math.round(docZoom * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={onZoomIn}
                    disabled={docZoom >= 3.0}
                    className="p-0.5 hover:text-white disabled:opacity-30 cursor-pointer"
                    title="Zoom In"
                  >
                    <FiZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Rotate Button */}
                <button
                  type="button"
                  onClick={onRotate}
                  className="h-8 w-8 rounded-lg border border-slate-700/60 bg-[#161d2d] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                  title="Rotate 90°"
                >
                  <FiRotateCw className="w-3.5 h-3.5" />
                </button>

                {/* Fullscreen Icon Button */}
                <button
                  type="button"
                  onClick={onOpenFullscreen}
                  className="h-8 w-8 rounded-lg border border-slate-700/60 bg-[#161d2d] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                  title="Fullscreen Preview"
                >
                  <FiMaximize2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Preview Box Container */}
            <div className="rounded-xl border border-slate-800 bg-[#161d2d] p-3 sm:p-4 space-y-3">
              {/* Sub-header inside preview box */}
              <div className="flex items-center justify-between text-xs pb-1.5 border-b border-slate-800/80">
                <div className="flex items-center gap-2 text-white font-semibold min-w-0">
                  <FiFileText className="w-4 h-4 text-blue-400 shrink-0" />
                  <span className="truncate">
                    {currentActiveDoc.fileName || currentActiveDoc.name}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {currentActiveDoc.fileSize && (
                    <span className="text-slate-400 font-medium">
                      {currentActiveDoc.fileSize}
                    </span>
                  )}
                  {currentActiveDoc.url && (
                    <a
                      href={currentActiveDoc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-400 hover:text-blue-400 transition-colors p-1"
                      title="Open original file in new tab"
                    >
                      <FiExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

              {/* Real Document Content Display */}
              {currentActiveDoc.url ? (
                currentActiveDoc.isPdf ? (
                  /* PDF Viewer: Renders actual PDF pages inside responsive iframe */
                  <div className="w-full h-[480px] sm:h-[600px] rounded-lg overflow-hidden bg-slate-900 border border-slate-700/50 shadow-inner">
                    <iframe
                      src={`${currentActiveDoc.url}#toolbar=1&navpanes=0`}
                      title={currentActiveDoc.name}
                      className="w-full h-full border-0 bg-white"
                    />
                  </div>
                ) : (
                  /* Image Viewer: Renders actual uploaded image with zoom, rotation and scrolling */
                  <div className="w-full min-h-[380px] sm:min-h-[460px] max-h-[620px] overflow-auto rounded-lg bg-[#0b101b] border border-slate-700/50 p-4 flex items-center justify-center">
                    <div
                      style={{
                        transform: `scale(${docZoom}) rotate(${docRotation}deg)`,
                        transformOrigin: "center center",
                        transition: "transform 0.15s ease-out",
                      }}
                      className="max-w-full max-h-full flex items-center justify-center"
                    >
                      <img
                        src={currentActiveDoc.url}
                        alt={currentActiveDoc.name}
                        className="max-h-[440px] sm:max-h-[560px] max-w-full object-contain rounded shadow-lg select-none"
                      />
                    </div>
                  </div>
                )
              ) : (
                /* Informative server status message when direct file URL is unavailable */
                <div className="text-center py-12 px-4 rounded-lg bg-[#0b101b] border border-slate-700/50">
                  <FiFileText className="w-12 h-12 mx-auto mb-3 text-slate-500" />
                  <p className="text-sm font-semibold text-slate-200">
                    {currentActiveDoc.name}
                  </p>
                  <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                    {currentActiveDoc.unavailableDetail || "Direct preview URL not provided by the server response."}
                  </p>
                  {currentActiveDoc.fileName && (
                    <p className="text-[11px] font-mono text-slate-500 mt-2">
                      File: {currentActiveDoc.fileName}
                    </p>
                  )}
                  <div className="mt-4 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => onDownloadDoc(currentActiveDoc)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:text-white transition-colors cursor-pointer"
                    >
                      <FiDownload className="w-3.5 h-3.5" />
                      <span>Download File</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>

      {/* 3. Action Card: Move to Applied Stage */}
      <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111726] p-4 sm:p-5 space-y-3.5 shadow-xs">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
            Move to Applied Stage
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Enter government acknowledgment number and upload slip next.
          </p>
        </div>

        {/* Primary Button: Proceed to Applied */}
        <button
          type="button"
          onClick={onProceedToApplied}
          className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#2563EB] hover:bg-blue-600 active:scale-[0.99] text-white font-bold py-3.5 text-sm sm:text-base shadow-lg shadow-blue-500/25 transition-all cursor-pointer"
        >
          <FiCheckCircle className="w-5 h-5 stroke-[2.2]" />
          <span>Proceed to Applied</span>
        </button>

        {/* Secondary Button: Abandon Request (Admin Review) - NO Unassign */}
        <button
          type="button"
          onClick={onAbandonOrder}
          className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#8b1515] hover:bg-rose-700 active:scale-[0.99] text-white font-semibold py-2.5 text-xs sm:text-sm border border-rose-800 transition-colors cursor-pointer"
        >
          <FiAlertCircle className="w-4 h-4 shrink-0" />
          <span>Abandon Request (Admin Review)</span>
        </button>
      </div>
    </div>
  );
}
