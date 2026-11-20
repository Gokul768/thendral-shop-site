"use client";

import { useState, useMemo } from "react";
import {
  ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE,
  formatCustomerVisibleRequestId,
  onlineTrackingRecordId,
} from "@/store/request.store";
import {
  FiFileText,
  FiDownload,
  FiZoomIn,
  FiZoomOut,
  FiRotateCw,
  FiX,
  FiCheckCircle,
  FiUpload,
  FiAlertCircle,
  FiMaximize2,
  FiMinimize2,
  FiLock,
  FiEye,
  FiCheck,
} from "react-icons/fi";
import { ServiceRequest } from "@/types/myrequest";
import toast from "react-hot-toast";
import OnlineReturnFileBanner from "./OnlineReturnFileBanner";
import { isCustomerUploadedDocument } from "./orderReviewHelpers";

interface ModalDocItem {
  id: string;
  name: string;
  label: string;
  fileName: string;
  fileSize: string;
  url: string | null;
  kind: string;
  isPdf: boolean;
  unavailableDetail: string | null;
}

interface Props {
  open: boolean;
  onClose: () => void;
  request: ServiceRequest;
  onUploadAcknowledgment?: (file: File, refNumber: string) => void | Promise<void>;
  onUploadDeliverable?: (file: File) => void;
}

export default function CustomerDocumentWorkspaceModal({
  open,
  onClose,
  request,
  onUploadAcknowledgment,
  onUploadDeliverable,
}: Props) {
  const documents: ModalDocItem[] = useMemo(() => {
    const rawDocs = request.documents || [];
    const customerDocs = rawDocs.filter(isCustomerUploadedDocument);
    return customerDocs.map((doc, idx) => {
      const fileName = doc.fileName || doc.label || `Document_${idx + 1}`;
      const isPdf = /\.pdf$/i.test(fileName);
      return {
        id: doc.id || `doc-${request.id}-${idx}`,
        name: doc.label || fileName,
        label: doc.label || "Customer Document",
        fileName,
        fileSize: doc.fileSize || (isPdf ? "PDF Document" : "Attached File"),
        url: doc.url || null,
        kind: doc.kind || "document",
        isPdf,
        unavailableDetail: doc.unavailableDetail || null,
      };
    });
  }, [request.documents, request.id]);

  const [selectedDocId, setSelectedDocId] = useState<string>("");
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Sequential verification & review tracking
  const [verifiedDocs, setVerifiedDocs] = useState<Record<string, boolean>>({});
  const [reviewedDocIds, setReviewedDocIds] = useState<Record<string, boolean>>({});

  // Acknowledgment slip upload state
  const [ackFile, setAckFile] = useState<File | null>(null);
  const [ackRefNo, setAckRefNo] = useState<string>(request.referenceNumber || "");
  const [ackSubmitted, setAckSubmitted] = useState<boolean>(Boolean(request.referenceNumber));
  const [ackSubmitting, setAckSubmitting] = useState(false);

  // Deliverable file upload state
  const [deliverableFile, setDeliverableFile] = useState<File | null>(null);

  const activeDoc: ModalDocItem | undefined = documents.find((d) => d.id === selectedDocId) || documents[0];
  const activeDocIndex = documents.findIndex((d) => d.id === (activeDoc?.id || ""));

  const isDocAccessible = (index: number) => {
    if (index === 0) return true;
    return Boolean(verifiedDocs[documents[index - 1]?.id]);
  };

  const handleSelectDoc = (docId: string, index: number) => {
    if (!isDocAccessible(index)) {
      toast.error(`Please verify "${documents[index - 1]?.name}" before reviewing this document.`);
      return;
    }
    setSelectedDocId(docId);
    setReviewedDocIds((prev) => ({ ...prev, [docId]: true }));
    handleResetView();
  };

  const handleVerifyCurrentDoc = (docId: string, docName: string, index: number) => {
    if (!isDocAccessible(index)) {
      toast.error(`Please verify "${documents[index - 1]?.name}" first.`);
      return;
    }
    const isReviewed = Boolean(reviewedDocIds[docId]) || activeDoc?.id === docId;
    if (!isReviewed) {
      toast.error(`Please open and review "${docName}" before verifying.`);
      return;
    }
    setVerifiedDocs((prev) => ({ ...prev, [docId]: true }));
    toast.success(`Verified: ${docName}`);
    if (index + 1 < documents.length) {
      const nextDoc = documents[index + 1];
      toast(`Next document unlocked: ${nextDoc.name}`, { icon: "🔓" });
    }
  };

  const handleUnverifyCurrentDoc = (docId: string, docName: string) => {
    setVerifiedDocs((prev) => {
      const next = { ...prev };
      delete next[docId];
      return next;
    });
    toast(`Marked ${docName} as pending review`, { icon: "ℹ️" });
  };

  if (!open) return null;

  const handleZoomIn = () => setZoomLevel((prev) => Math.min(prev + 0.25, 2.5));
  const handleZoomOut = () => setZoomLevel((prev) => Math.max(prev - 0.25, 0.5));
  const handleRotate = () => setRotation((prev) => (prev + 90) % 360);
  const handleResetView = () => {
    setZoomLevel(1);
    setRotation(0);
  };

  const handleDownloadActiveDoc = () => {
    if (!activeDoc) return;
    if (!activeDoc.url) {
      toast.error(activeDoc.unavailableDetail || "Direct download URL not available from server");
      return;
    }
    try {
      const link = document.createElement("a");
      link.href = activeDoc.url;
      link.download = activeDoc.fileName;
      link.target = "_blank";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success(`Opening ${activeDoc.name}`);
    } catch {
      toast.error("Could not download file");
    }
  };

  const handleDownloadAllZip = () => {
    const downloadable = documents.filter((d) => Boolean(d.url));
    if (downloadable.length === 0) {
      toast.error("No downloadable file links provided for this request");
      return;
    }
    toast.success("Downloading document package for " + request.customerName);
    downloadable.forEach((doc, idx) => {
      setTimeout(() => {
        if (!doc.url) return;
        const link = document.createElement("a");
        link.href = doc.url;
        link.download = doc.fileName;
        link.target = "_blank";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }, idx * 250);
    });
  };

  const handleSaveAcknowledgment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (ackSubmitting) return;
    if (!ackRefNo.trim()) {
      toast.error("Please enter the Government Application / Reference Number");
      return;
    }
    if (!ackFile) {
      toast.error("Acknowledgment slip is required");
      return;
    }
    if (!onUploadAcknowledgment) {
      toast.error("Acknowledgment upload is not available for this order.");
      return;
    }
    const isOnlineUpload = request.deliveryMode === "online_upload";
    if (isOnlineUpload && !onlineTrackingRecordId(request)) {
      toast.error(ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE);
      return;
    }
    setAckSubmitting(true);
    try {
      await onUploadAcknowledgment(ackFile, ackRefNo.trim());
      setAckSubmitted(true);
    } catch {
      // Parent reports the API error and this form keeps the number and file.
    } finally {
      setAckSubmitting(false);
    }
  };

  const handleSaveDeliverable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliverableFile) {
      toast.error("Please select a completed Deliverable PDF");
      return;
    }
    if (onUploadDeliverable) {
      onUploadDeliverable(deliverableFile);
    }
    toast.success(`Deliverable "${deliverableFile.name}" attached successfully`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2 sm:p-4 backdrop-blur-xs animate-fadeIn"
    >
      <div
        className={`flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl transition-all dark:border-slate-800 dark:bg-slate-900 ${
          isFullscreen
            ? "fixed inset-2 z-50 h-[calc(100dvh-1rem)] w-[calc(100dvw-1rem)]"
            : "h-[92vh] max-h-[850px] w-full max-w-6xl"
        }`}
      >
        {/* Workspace Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-slate-50/70 px-4 py-3.5 sm:px-6 dark:border-slate-800 dark:bg-slate-950/40">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#1677FF] dark:bg-blue-950/80 dark:text-sky-300">
              <FiFileText className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                  Customer Document Workspace
                </h2>
                <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800 dark:bg-blue-950 dark:text-sky-300">
                  {documents.length} Files
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {request.customerName} • {request.serviceName} • #{formatCustomerVisibleRequestId(request)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadAllZip}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              title="Download all customer files"
            >
              <FiDownload className="h-3.5 w-3.5 text-[#1677FF]" />
              <span>Download All</span>
            </button>
            <button
              type="button"
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Workspace"}
              aria-label="Toggle Fullscreen"
            >
              {isFullscreen ? <FiMinimize2 className="h-4 w-4" /> : <FiMaximize2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              title="Close Workspace"
              aria-label="Close"
            >
              <FiX className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Workspace Body: Split Left Sidebar (Files) + Right Viewport */}
        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y md:grid-cols-[18rem_1fr] md:divide-x md:divide-y-0 divide-slate-100 dark:divide-slate-800">
          {/* Left Column: Document File List & Uploads */}
          <div className="flex flex-col overflow-y-auto bg-slate-50/40 p-3 sm:p-4 dark:bg-slate-950/20">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Customer Attachments
              </span>
              <span className="text-[11px] text-slate-500">{documents.length} on file</span>
            </div>
            {request.deliveryMode === "online_upload" ? (
              <OnlineReturnFileBanner request={request} />
            ) : null}

            <ul className="space-y-2.5">
              {documents.length === 0 ? (
                <li className="py-8 text-center text-xs text-slate-400">
                  <FiFileText className="mx-auto h-6 w-6 mb-1 text-slate-300 dark:text-slate-600" />
                  <p>
                    {request.deliveryMode === "online_upload" &&
                    (request.returnFileStatus === "loading" || request.returnFileStatus === "idle")
                      ? ""
                      : "No customer documents attached"}
                  </p>
                </li>
              ) : (
                documents.map((doc, idx) => {
                  const isActive = doc.id === activeDoc?.id;
                  const isVerified = Boolean(verifiedDocs[doc.id]);
                  const isAccessible = isDocAccessible(idx);
                  const isReviewed = Boolean(reviewedDocIds[doc.id]) || (isActive && isAccessible);

                  return (
                    <li key={doc.id}>
                      <div
                        className={`rounded-xl border p-2.5 transition-all ${
                          !isAccessible
                            ? "border-slate-200/60 bg-slate-100/50 opacity-60 dark:border-slate-800 dark:bg-slate-900/40 cursor-not-allowed"
                            : isActive
                            ? "border-[#1677FF] bg-blue-50/80 shadow-xs dark:bg-blue-950/40 dark:border-[#1677FF]"
                            : "border-slate-200/80 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900"
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              !isAccessible
                                ? "bg-slate-200 text-slate-400 dark:bg-slate-800 dark:text-slate-500"
                                : isVerified
                                ? "bg-emerald-500 text-white"
                                : isActive
                                ? "bg-[#1677FF] text-white"
                                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                            }`}
                          >
                            {!isAccessible ? (
                              <FiLock className="h-4 w-4" />
                            ) : isVerified ? (
                              <FiCheck className="h-4 w-4" />
                            ) : (
                              <FiFileText className="h-4 w-4" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <p
                                className={`text-xs font-bold truncate ${
                                  !isAccessible
                                    ? "text-slate-400 dark:text-slate-500"
                                    : isActive
                                    ? "text-[#1677FF] dark:text-sky-300"
                                    : "text-slate-900 dark:text-white"
                                }`}
                              >
                                {doc.name}
                              </p>
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-400 truncate">
                              {doc.label} • {doc.fileSize}
                            </p>

                            {/* Status and Action Buttons */}
                            <div className="mt-2 flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                              <div className="flex items-center gap-1.5">
                                {!isAccessible ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400">
                                    <FiLock className="h-3 w-3" />
                                    <span>Locked (Verify doc {idx} first)</span>
                                  </span>
                                ) : isVerified ? (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                                    <FiCheckCircle className="h-3 w-3" />
                                    <span>Verified</span>
                                  </span>
                                ) : isReviewed ? (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">
                                    <FiEye className="h-3 w-3" />
                                    <span>Reviewed</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400">
                                    <span>Pending Review</span>
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1">
                                {isAccessible && (
                                  <button
                                    type="button"
                                    onClick={() => handleSelectDoc(doc.id, idx)}
                                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold transition-colors ${
                                      isActive
                                        ? "bg-[#1677FF] text-white shadow-2xs"
                                        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                    }`}
                                    title="View document on canvas"
                                  >
                                    <FiEye className="h-3 w-3" />
                                    <span>View</span>
                                  </button>
                                )}

                                {isAccessible && (
                                  isVerified ? (
                                    <button
                                      type="button"
                                      onClick={() => handleUnverifyCurrentDoc(doc.id, doc.name)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-1.5 py-1 text-[10px] font-medium text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400"
                                      title="Undo verification"
                                    >
                                      Undo
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleVerifyCurrentDoc(doc.id, doc.name, idx)}
                                      disabled={!isReviewed}
                                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold transition-colors ${
                                        isReviewed
                                          ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-2xs cursor-pointer"
                                          : "bg-slate-100 text-slate-400 cursor-not-allowed dark:bg-slate-800 dark:text-slate-500"
                                      }`}
                                      title={isReviewed ? "Verify document" : "Review document first to verify"}
                                    >
                                      <FiCheck className="h-3 w-3" />
                                      <span>Verify</span>
                                    </button>
                                  )
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })
              )}
            </ul>

            {/* Application Deliverables & Acknowledgment Section */}
            <div className="mt-6 border-t border-slate-200/80 pt-4 dark:border-slate-800">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Application Receipts & Output
              </span>

              {/* 1. Government Acknowledgment Receipt */}
              <div className="mt-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Acknowledgment Slip
                  </span>
                  {ackSubmitted ? (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      Saved
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                      Required
                    </span>
                  )}
                </div>

                <form onSubmit={handleSaveAcknowledgment} className="mt-2 space-y-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-0.5">
                      Govt. Reference / Ack Number
                    </label>
                    <input
                      value={ackRefNo}
                      onChange={(e) => setAckRefNo(e.target.value)}
                      placeholder="e.g. TN-CAN-2026-99120"
                      className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900 outline-none focus:border-[#1677FF] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-300">
                      <FiUpload className="h-3.5 w-3.5 text-[#1677FF]" />
                      <span className="truncate">
                        {ackFile ? ackFile.name : "Attach Gov Slip (PDF/JPG)"}
                      </span>
                      <input
                        type="file"
                        accept="application/pdf,image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) setAckFile(file);
                        }}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={
                      ackSubmitting ||
                      (request.deliveryMode === "online_upload" && !onlineTrackingRecordId(request))
                    }
                    title={
                      request.deliveryMode === "online_upload" && !onlineTrackingRecordId(request)
                        ? ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE
                        : undefined
                    }
                    className="w-full rounded-lg bg-[#1677FF] py-1.5 text-xs font-semibold text-white hover:bg-[#0E63D8] transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {ackSubmitting ? "Uploading..." : "Save Acknowledgment"}
                  </button>
                </form>
              </div>

              {/* 2. Final Deliverable PDF */}
              <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Final Deliverable Document
                </span>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Completed certificate for customer collection
                </p>

                <form onSubmit={handleSaveDeliverable} className="mt-2 space-y-2">
                  <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-300">
                    <FiUpload className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="truncate">
                      {deliverableFile ? deliverableFile.name : "Upload Deliverable PDF"}
                    </span>
                    <input
                      type="file"
                      accept="application/pdf,.pdf"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) setDeliverableFile(file);
                      }}
                      className="sr-only"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={!deliverableFile}
                    className="w-full rounded-lg bg-emerald-600 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                  >
                    Attach Deliverable
                  </button>
                </form>
              </div>
            </div>
          </div>

          {/* Right Column: High Quality Document Viewport & Toolbar */}
          <div className="flex flex-col overflow-hidden bg-slate-100/60 dark:bg-slate-950">
            {/* Viewport Control Bar */}
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200/80 bg-white px-4 py-2 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2 min-w-0">
                <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                  {activeDoc?.name}
                </p>
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  {activeDoc?.fileName}
                </span>
              </div>

              {/* Zoom & Rotate Controls */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={zoomLevel <= 0.5}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  title="Zoom Out"
                >
                  <FiZoomOut className="h-4 w-4" />
                </button>
                <span className="min-w-12 text-center font-mono text-xs text-slate-600 dark:text-slate-300">
                  {Math.round(zoomLevel * 100)}%
                </span>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  disabled={zoomLevel >= 2.5}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  title="Zoom In"
                >
                  <FiZoomIn className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleRotate}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  title="Rotate 90 degrees"
                >
                  <FiRotateCw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleResetView}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={handleDownloadActiveDoc}
                  className="ml-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 shadow-2xs"
                  title="Download this file"
                >
                  <FiDownload className="h-3.5 w-3.5 text-[#1677FF]" />
                  <span>Download</span>
                </button>

                {activeDoc && isDocAccessible(activeDocIndex >= 0 ? activeDocIndex : 0) ? (
                  verifiedDocs[activeDoc.id] ? (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950 dark:border-emerald-800 dark:text-emerald-300">
                      <FiCheckCircle className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Verified</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        handleVerifyCurrentDoc(
                          activeDoc.id,
                          activeDoc.name,
                          activeDocIndex >= 0 ? activeDocIndex : 0
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 shadow-2xs transition-colors"
                      title="Mark active document as verified"
                    >
                      <FiCheck className="h-3.5 w-3.5" />
                      <span>Verify Document</span>
                    </button>
                  )
                ) : null}
              </div>
            </div>

            {/* Document Render Canvas */}
            <div className="relative flex flex-1 items-center justify-center overflow-auto p-4 sm:p-6">
              {!activeDoc ? (
                <div className="text-center text-slate-400">
                  <FiAlertCircle className="mx-auto h-8 w-8" />
                  <p className="mt-2 text-sm">Select a document from the left list to view.</p>
                </div>
              ) : !activeDoc.url ? (
                <div className="text-center p-8 max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                  <FiAlertCircle className="w-10 h-10 mx-auto mb-3 text-amber-500" />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{activeDoc.name}</h4>
                  <p className="text-xs text-slate-500 mt-1">
                    {activeDoc.unavailableDetail || "Direct preview link not provided by the server."}
                  </p>
                  {activeDoc.fileName && (
                    <p className="mt-3 text-[11px] font-mono text-slate-400 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-lg inline-block">
                      Filename: {activeDoc.fileName}
                    </p>
                  )}
                </div>
              ) : activeDoc.isPdf ? (
                <iframe
                  src={activeDoc.url}
                  title={activeDoc.name}
                  className="w-full h-[550px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white"
                />
              ) : (
                <div
                  className="flex items-center justify-center transition-transform duration-150 ease-out"
                  style={{
                    transform: `scale(${zoomLevel}) rotate(${rotation}deg)`,
                    transformOrigin: "center center",
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeDoc.url}
                    alt={activeDoc.name}
                    className="max-h-[600px] max-w-full rounded-lg shadow-xl shadow-slate-900/10 border border-slate-300 dark:border-slate-700"
                  />
                </div>
              )}
            </div>

            {/* Bottom Status Ribbon */}
            <div className="flex shrink-0 items-center justify-between border-t border-slate-200/80 bg-white px-4 py-2 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span>Customer Uploaded Document • Verified View</span>
              </span>
              <span className="text-[11px] text-slate-400">
                Type: {activeDoc?.kind || "Document"} • Format: {activeDoc?.isPdf ? "PDF" : "Image / Attachment"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

