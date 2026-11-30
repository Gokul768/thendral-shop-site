"use client";

import React from "react";
import {
  FiLayers,
  FiLock,
  FiCheck,
  FiEye,
  FiDownload,
  FiAlertCircle,
  FiX,
} from "react-icons/fi";
import toast from "react-hot-toast";
import { ServiceRequest } from "@/types/myrequest";
import OnlineReturnFileBanner from "./OnlineReturnFileBanner";

export interface RequestDocItem {
  id: string;
  name: string;
  label: string;
  fileName: string;
  fileSize: string;
  url: string | null;
  kind: string;
  isPdf: boolean;
  fileType: string;
  uploadedAt?: string | null;
  unavailableDetail: string | null;
  invoiceRequestId: string | null;
}

export interface DocumentVerificationChecklistProps {
  mobileTab: "list" | "preview";
  documents: RequestDocItem[];
  activeDoc?: RequestDocItem;
  verifiedDocs: Record<string, boolean>;
  reviewedDocIds: Record<string, boolean>;
  isOnlineUpload: boolean;
  currentRequest: ServiceRequest;
  isDocAccessible: (index: number) => boolean;
  onReviewDoc: (docId: string, index: number) => void;
  onDownloadDoc: (doc: RequestDocItem) => void | Promise<void>;
  onVerifyDoc: (docId: string, docName: string, index: number) => void;
  onUnverifyDoc: (docId: string, docName: string) => void;
  onOpenAbandonModal: () => void;
}

const DocumentVerificationChecklist = React.memo(function DocumentVerificationChecklist({
  mobileTab,
  documents,
  activeDoc,
  verifiedDocs,
  reviewedDocIds,
  isOnlineUpload,
  currentRequest,
  isDocAccessible,
  onReviewDoc,
  onDownloadDoc,
  onVerifyDoc,
  onUnverifyDoc,
  onOpenAbandonModal,
}: DocumentVerificationChecklistProps) {
  return (
    <div
      className={`lg:col-span-4 space-y-4 ${
        mobileTab === "preview" ? "hidden sm:block" : "block"
      }`}
    >
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <FiLayers className="w-4 h-4 text-[#1677FF]" />
            Customer Documents
          </h3>
          <span className="text-xs text-slate-400">
            [{Object.values(verifiedDocs).filter(Boolean).length}/{documents.length} Verified]
          </span>
        </div>
        {isOnlineUpload ? <OnlineReturnFileBanner request={currentRequest} /> : null}
        {currentRequest.serviceDetails ? (
          <div className="mt-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5 text-xs text-slate-600 dark:text-slate-300 border border-slate-100 dark:border-slate-800">
            <span className="font-semibold text-slate-800 dark:text-slate-200">Customer Note: </span>
            <span>{currentRequest.serviceDetails}</span>
          </div>
        ) : null}

        <div className="mt-3 space-y-2">
          {documents.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-400">
              {isOnlineUpload && (currentRequest.returnFileStatus === "loading" || currentRequest.returnFileStatus === "idle")
                ? ""
                : "No uploaded documents attached to this order."}
            </div>
          ) : (
            documents.map((doc, idx) => {
              const isSelected = doc.id === activeDoc?.id;
              const isVerified = Boolean(verifiedDocs[doc.id]);
              const isAccessible = isDocAccessible(idx);
              const isReviewed = Boolean(reviewedDocIds[doc.id]) || (isSelected && isAccessible);
              const canOpen = Boolean(doc.url) || Boolean(doc.invoiceRequestId);

              return (
                <div
                  key={doc.id}
                  onClick={() => {
                    if (isAccessible) {
                      onReviewDoc(doc.id, idx);
                    } else {
                      toast.error(`Please verify "${documents[idx - 1]?.name}" before reviewing this document.`);
                    }
                  }}
                  className={`group relative p-3 rounded-xl border text-left transition-all ${
                    !isAccessible
                      ? "border-slate-200/60 bg-slate-100/50 opacity-60 dark:border-slate-800 dark:bg-slate-900/40 cursor-not-allowed"
                      : isSelected
                      ? "border-[#1677FF] bg-blue-50/60 dark:bg-blue-950/30 shadow-sm cursor-pointer"
                      : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold ${
                          !isAccessible
                            ? "bg-slate-200 text-slate-400 dark:bg-slate-800 dark:text-slate-500"
                            : isVerified
                            ? "bg-emerald-500 text-white"
                            : isSelected
                            ? "bg-[#1677FF] text-white"
                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {!isAccessible ? (
                          <FiLock className="w-3.5 h-3.5" />
                        ) : isVerified ? (
                          <FiCheck className="w-3.5 h-3.5" />
                        ) : doc.isPdf ? (
                          "PDF"
                        ) : (
                          doc.fileType || "DOC"
                        )}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-bold truncate ${
                            !isAccessible ? "text-slate-400" : "text-slate-900 dark:text-white"
                          }`}
                        >
                          {doc.name}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {!isAccessible ? (
                            <span className="text-amber-600 dark:text-amber-400 font-medium">
                              Locked • Verify doc {idx} first
                            </span>
                          ) : isVerified ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                              ✓ Verified
                            </span>
                          ) : isReviewed ? (
                            <span className="text-blue-600 dark:text-sky-400">
                              Reviewed • Ready to verify
                            </span>
                          ) : (
                            `${doc.fileSize} • Tap View to inspect`
                          )}
                        </p>
                        <div className="mt-2 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          {isAccessible && canOpen && (
                            <button
                              type="button"
                              onClick={() => onReviewDoc(doc.id, idx)}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold bg-blue-50 text-[#1677FF] hover:bg-blue-100 dark:bg-blue-950/60 dark:text-sky-300 cursor-pointer"
                            >
                              <FiEye className="w-3 h-3" />
                              View
                            </button>
                          )}
                          {isAccessible && canOpen && (
                            <button
                              type="button"
                              onClick={() => void onDownloadDoc(doc)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:underline cursor-pointer"
                            >
                              <FiDownload className="w-3 h-3" />
                              Download
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div onClick={(e) => e.stopPropagation()}>
                      {isAccessible && (
                        isVerified ? (
                          <button
                            type="button"
                            onClick={() => onUnverifyDoc(doc.id, doc.name)}
                            className="px-2 py-1 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                            title="Verified (click to undo)"
                          >
                            <FiCheck className="w-3 h-3" />
                            <span>Verified</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onVerifyDoc(doc.id, doc.name, idx)}
                            disabled={!isReviewed}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                              isReviewed
                                ? "bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer shadow-2xs"
                                : "bg-slate-100 text-slate-400 cursor-not-allowed dark:bg-slate-800 dark:text-slate-500"
                            }`}
                            title={isReviewed ? "Verify document" : "View and review this document before verifying"}
                          >
                            <FiCheck className="w-3 h-3" />
                            <span>Verify</span>
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Work Abandonment Action Card */}
      <div className="rounded-2xl border border-rose-200/80 bg-rose-50/40 p-4 dark:border-rose-900/40 dark:bg-rose-950/20">
        <div className="flex items-start gap-2">
          <FiAlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <h4 className="text-xs font-bold text-rose-900 dark:text-rose-200">
              Cannot Complete Request?
            </h4>
            <p className="text-[11px] text-rose-700 dark:text-rose-300 mt-0.5">
              If document or portal failures prevent completion, you can submit for work abandonment under Admin Review.
            </p>
          </div>
        </div>
        <button
          onClick={onOpenAbandonModal}
          className="mt-3 w-full inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3 text-xs font-bold text-rose-700 shadow-xs hover:bg-rose-100/50 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-300"
        >
          <FiX className="w-3.5 h-3.5" />
          <span>Abandon Request (Admin Review)</span>
        </button>
      </div>
    </div>
  );
});

export default DocumentVerificationChecklist;
