"use client";

import React from "react";
import {
  FiClock,
  FiFileText,
  FiLayers,
  FiEye,
  FiCheckCircle,
  FiX,
  FiRadio,
  FiFolder,
  FiUserMinus,
} from "react-icons/fi";
import { ServiceRequest } from "@/types/myrequest";
import {
  queueActionId,
  QUEUE_ID_REQUIRED_MESSAGE,
} from "@/store/request.store";
import OnlineReturnFileBanner from "./OnlineReturnFileBanner";

export interface UpcomingWorkspaceDocItem {
  id: string;
  name: string;
  label: string;
  fileName?: string;
  fileSize?: string;
  url?: string | null;
  kind?: string;
  isPdf?: boolean;
  fileType?: string;
  uploadedAt?: string | null;
  unavailableDetail?: string | null;
  invoiceRequestId?: string | null;
}

export interface UpcomingWorkspaceViewProps {
  request: ServiceRequest;
  currentRequest: ServiceRequest;
  isOnlineUpload: boolean;
  documents: UpcomingWorkspaceDocItem[];
  isAccepting: boolean;
  onAccept: () => void;
  onReject: () => void;
  onViewDocument: (doc: UpcomingWorkspaceDocItem) => void;
  onCancelOrder?: () => void;
}

function formatOrderDate(dateVal?: string | Date | null): string {
  if (!dateVal) return "25 Nov 2026";
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return "25 Nov 2026";
    return d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "25 Nov 2026";
  }
}

export default function UpcomingWorkspaceView({
  request,
  currentRequest,
  isOnlineUpload,
  documents,
  isAccepting,
  onAccept,
  onReject,
  onViewDocument,
  onCancelOrder,
}: UpcomingWorkspaceViewProps) {
  if (isOnlineUpload) {
    const customerName =
      currentRequest.customerName ||
      request.customerName ||
      "Customer";
    const avatarInitial = (customerName.trim().charAt(0) || "C").toUpperCase();
    const phone =
      currentRequest.customerPhone ||
      request.customerPhone ||
      "";
    const formattedDate = formatOrderDate(
      currentRequest.createdAt || request.createdAt || currentRequest.requestedDate || request.requestedDate
    );
    const price =
      currentRequest.amount ??
      request.amount ??
      1;
    const category =
      request.serviceType ||
      currentRequest.serviceType ||
      "Voter Category";
    const address =
      currentRequest.location ||
      request.location ||
      "Coimbatore, Tamil Nadu";
    const noteText =
      request.serviceDetails ||
      currentRequest.serviceDetails ||
      (Array.isArray(request.notes) ? request.notes.join(", ") : "") ||
      (Array.isArray(currentRequest.notes) ? currentRequest.notes.join(", ") : "") ||
      "Need Aadhaar & Bank Passbook";

    // Documents list to display based on actual customer uploaded documents
    const customerDocs = documents;
    const totalDocCount = customerDocs.length;

    return (
      <div className="space-y-4 sm:space-y-5 animate-in fade-in duration-200">
        {/* 1. Customer & Order Card */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111726] p-4 sm:p-5 shadow-xs">
          {/* Left Vertical Blue Accent Line */}
          <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-[#2563EB]" />

          {/* Top Row: Avatar, Name + Verified Badge, Phone & Date, Price */}
          <div className="flex items-start justify-between gap-3 pl-1">
            <div className="flex items-center gap-3 min-w-0">
              {/* Avatar Circle */}
              <div className="h-11 w-11 rounded-full bg-blue-50 border border-blue-200 text-[#1677FF] dark:bg-[#1b2336] dark:border-slate-700/60 dark:text-white flex items-center justify-center font-bold text-base shrink-0">
                {avatarInitial}
              </div>

              {/* Name & Phone/Date */}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-slate-900 dark:text-slate-100 text-sm sm:text-base truncate">
                    {customerName}
                  </span>
                  <svg
                    className="w-4 h-4 text-[#2563EB] shrink-0"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {phone ? `${phone} • ` : ""}
                  {formattedDate}
                </p>
              </div>
            </div>

            {/* Price Pill */}
            <div className="rounded-xl bg-blue-50 border border-blue-200 text-[#1677FF] dark:bg-[#1e2a4a] dark:border-[#2563EB]/40 dark:text-[#3B82F6] px-3 py-1 text-sm font-bold shrink-0">
              ₹{price}
            </div>
          </div>

          {/* Middle: Category & Address */}
          <div className="mt-4 space-y-2 pl-1 border-t border-slate-200 dark:border-slate-800/80 pt-3">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="text-slate-500 dark:text-slate-400">Category</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{category}</span>
            </div>
            <div className="text-xs sm:text-sm">
              <span className="text-slate-500 dark:text-slate-400 block mb-0.5">Address</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200 block break-words">
                {address}
              </span>
            </div>
          </div>

          {/* Bottom Note Container */}
          {noteText ? (
            <div className="mt-3.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700/60 dark:bg-[#161d2d] dark:text-slate-300 px-3.5 py-2.5 flex items-center gap-2.5 text-xs">
              <FiFileText className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="break-words">
                <span className="font-semibold text-slate-800 dark:text-slate-200">Note: </span>
                {noteText}
              </span>
            </div>
          ) : null}
        </div>

        {/* 2. Documents Card */}
        <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111726] p-4 sm:p-5 shadow-xs">
          {/* Header */}
          <div className="flex items-center justify-between pb-3">
            <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              <FiFolder className="w-5 h-5 text-slate-400 dark:text-slate-300" />
              <span>Documents ({totalDocCount})</span>
            </div>
            <span className="rounded-full border border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700/50 dark:bg-[#1c2436] dark:text-slate-400 px-3 py-1 text-xs font-medium">
              Unlocks next
            </span>
          </div>

          {/* Document Items List */}
          <div className="space-y-2.5 pt-1">
            {customerDocs.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                No customer documents uploaded.
              </p>
            ) : (
              customerDocs.map((doc, idx) => {
                return (
                  <div
                    key={doc.id || idx}
                    className="rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#151c2c] p-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FiFileText className="w-5 h-5 text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {doc.name || `Customer Document ${idx + 1}`}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {doc.label || "Document file"}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onViewDocument(doc)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-[#1677FF] border border-blue-200 hover:bg-blue-100 dark:bg-[#1e2a4a] dark:text-[#3B82F6] dark:hover:bg-[#26355d] dark:border-[#2563EB]/40 text-xs font-semibold transition-colors shrink-0 cursor-pointer"
                    >
                      <FiEye className="w-3.5 h-3.5" />
                      <span>View</span>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* 3. Action Card */}
        <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111726] p-4 sm:p-5 space-y-3.5 shadow-xs">
          {/* Claim/Notice Text */}
          <div className="flex items-center gap-2 text-xs sm:text-sm text-amber-500 font-medium">
            <FiClock className="w-4 h-4 text-amber-500 shrink-0" />
            <span>
              {currentRequest.status === "accepted" || Boolean(currentRequest.trackingRecordId)
                ? "Claimed by your shop. Start processing to verify documents."
                : "New broadcast request. Start processing to verify documents."}
            </span>
          </div>

          {/* Primary Action Button: Start Processing */}
          <button
            type="button"
            onClick={onAccept}
            disabled={isAccepting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#2563EB] hover:bg-blue-600 active:scale-[0.99] text-white font-bold text-sm sm:text-base py-3.5 shadow-lg shadow-blue-500/25 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <FiCheckCircle className="w-5 h-5 stroke-[2.2]" />
            <span>{isAccepting ? "Starting..." : "Start Processing"}</span>
          </button>

          {/* Secondary Action Buttons Grid: Decline & Unassign */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onReject}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#8b1515] hover:bg-rose-700 text-white font-semibold text-xs sm:text-sm py-2.5 transition-colors border border-rose-800"
            >
              <FiX className="w-4 h-4" />
              <span>Decline</span>
            </button>
            <button
              type="button"
              onClick={onCancelOrder || onReject}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#1b2234] hover:bg-slate-800 text-slate-200 font-semibold text-xs sm:text-sm py-2.5 transition-colors border border-slate-700/60"
            >
              <FiUserMinus className="w-4 h-4" />
              <span>Unassign</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const ouDetailRowClass = isOnlineUpload
    ? "flex flex-col gap-1 py-2.5 border-b border-slate-100 dark:border-slate-800 sm:flex-row sm:justify-between sm:items-start sm:gap-3"
    : "flex justify-between py-2 border-b border-slate-100 dark:border-slate-800";
  const ouDetailValueClass = isOnlineUpload
    ? "font-semibold text-slate-900 dark:text-white break-words min-w-0 sm:text-right sm:max-w-[62%]"
    : "font-semibold text-slate-900 dark:text-white";

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-900/60 dark:bg-amber-950/20 flex items-start gap-3">
        <FiClock className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
        <div className={isOnlineUpload ? "min-w-0" : undefined}>
          <h3 className="text-sm font-bold text-amber-900 dark:text-amber-300">
            {isOnlineUpload && (currentRequest.status === "accepted" || Boolean(currentRequest.trackingRecordId))
              ? "Claimed Order • Ready to Start"
              : "New Request Awaiting Acceptance"}
          </h3>
          <p className="mt-0.5 text-xs text-amber-700 dark:text-amber-400">
            {isOnlineUpload && (currentRequest.status === "accepted" || Boolean(currentRequest.trackingRecordId))
              ? "This order has been claimed by your shop. Review customer requirements and documents below, then click Start Processing to enter Document Verification."
              : "Review citizen requirements and uploaded document checklist below. Accepting will allocate this request to your shop counter and unlock the Document Verification Workspace."}
          </p>
        </div>
      </div>

      <div className={`grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 ${isOnlineUpload ? "min-w-0" : ""}`}>
        <div className="lg:col-span-2 space-y-4 sm:space-y-6 min-w-0">
          {/* Service Scheme Details */}
          <div className={`rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 min-w-0 ${isOnlineUpload ? "p-3.5 sm:p-5" : "p-5"}`}>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FiFileText className="w-4 h-4 text-[#1677FF]" />
              Service Intake Details
            </h3>
            <div className="mt-4 space-y-0 text-sm min-w-0">
              <div className={ouDetailRowClass}>
                <span className="text-slate-500 shrink-0">Service Category</span>
                <span className={ouDetailValueClass}>{request.serviceType || "Revenue / E-Sevai"}</span>
              </div>
              <div className={ouDetailRowClass}>
                <span className="text-slate-500 shrink-0">Service Scheme</span>
                <span className={ouDetailValueClass}>{request.serviceName}</span>
              </div>
              <div className={ouDetailRowClass}>
                <span className="text-slate-500 shrink-0">Citizen Address</span>
                <span className={isOnlineUpload ? ouDetailValueClass : "font-semibold text-slate-900 dark:text-white text-right max-w-xs"}>{currentRequest.location || "Not provided"}</span>
              </div>
              <div className={isOnlineUpload ? "flex flex-col gap-1 py-2.5 sm:flex-row sm:justify-between sm:items-start sm:gap-3" : "flex justify-between py-2"}>
                <span className="text-slate-500 shrink-0">Fulfillment Mode</span>
                <span className={ouDetailValueClass}>
                  {request.deliveryMode === "doorstep_delivery"
                    ? "Doorstep Delivery by Admin Runner"
                    : request.deliveryMode === "online_upload"
                      ? "Online Upload"
                      : "Direct In-Shop Counter Visit"}
                </span>
              </div>
            </div>

            {request.serviceDetails && (
              <div className={`mt-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-600 dark:text-slate-300 ${isOnlineUpload ? "break-words" : ""}`}>
                <span className="font-semibold text-slate-700 dark:text-slate-200">Customer Note / Details: </span>
                {request.serviceDetails}
              </div>
            )}
          </div>

          {/* Uploaded Documents Inventory */}
          <div className={`rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 min-w-0 ${isOnlineUpload ? "p-3.5 sm:p-5" : "p-5"}`}>
            <div className={`flex ${isOnlineUpload ? "flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between" : "items-center justify-between"}`}>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-start sm:items-center gap-2 min-w-0">
                <FiLayers className="w-4 h-4 text-[#1677FF] shrink-0 mt-0.5 sm:mt-0" />
                <span className={isOnlineUpload ? "break-words" : ""}>
                  Customer Document Inventory ({documents.length} Files Attached)
                </span>
              </h3>
              <span className="text-xs bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-full text-slate-600 dark:text-slate-300 font-medium shrink-0">
                Inspection unlocks in Processing
              </span>
            </div>
            {isOnlineUpload ? <OnlineReturnFileBanner request={currentRequest} /> : null}

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {documents.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 sm:col-span-2">
                  {isOnlineUpload && (currentRequest.returnFileStatus === "loading" || currentRequest.returnFileStatus === "idle")
                    ? ""
                    : "No customer documents were returned for this request."}
                </p>
              ) : documents.map((doc) => {
                const canOpen = Boolean(doc.url) || Boolean(doc.invoiceRequestId);
                return (
                  <div
                    key={doc.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-start gap-3"
                  >
                    <div className="h-8 w-8 rounded-lg bg-blue-50 text-[#1677FF] flex items-center justify-center shrink-0">
                      <FiFileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {doc.name}
                      </p>
                      <p className={`text-[11px] text-slate-400 mt-0.5 ${isOnlineUpload ? "break-words" : ""}`}>
                        {doc.label} • {canOpen ? doc.fileSize : (doc.unavailableDetail || "File not included in the response")}
                      </p>
                      {canOpen && (
                        <button
                          type="button"
                          onClick={() => onViewDocument(doc)}
                          className={`mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1677FF] hover:underline ${isOnlineUpload ? "min-h-9" : ""}`}
                        >
                          <FiEye className="w-3 h-3" />
                          View
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Actions Card */}
        <div className="space-y-6 min-w-0">
          <div className={`rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 ${isOnlineUpload ? "p-3.5 sm:p-5" : "p-5"}`}>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Take Action on Request
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Accept to start document verification, or reject to release for rebroadcast to nearby shops.
            </p>

            <div className="mt-5 space-y-3">
              <button
                onClick={onAccept}
                disabled={isAccepting || (currentRequest.deliveryMode !== "online_upload" && !queueActionId(currentRequest))}
                title={
                  currentRequest.deliveryMode !== "online_upload" && !queueActionId(currentRequest)
                    ? QUEUE_ID_REQUIRED_MESSAGE
                    : undefined
                }
                className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1677FF] px-4 text-sm font-bold text-white shadow-md transition-all hover:bg-[#0E63D8] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 ${
                  isOnlineUpload ? "min-h-11 h-auto py-3" : "h-12"
                }`}
              >
                <FiCheckCircle className="w-4 h-4 shrink-0" />
                <span>
                  {isAccepting
                    ? isOnlineUpload
                      ? (currentRequest.status === "accepted" || Boolean(currentRequest.trackingRecordId))
                        ? "Starting..."
                        : "Claiming..."
                      : "Accepting..."
                    : currentRequest.deliveryMode === "direct_visit"
                      ? "Accept Request"
                      : isOnlineUpload && (currentRequest.status === "accepted" || Boolean(currentRequest.trackingRecordId))
                        ? "Start Processing"
                        : currentRequest.deliveryMode === "online_upload"
                          ? "Claim Order"
                          : "Accept Request & Start Processing"}
                </span>
              </button>

              <button
                onClick={onReject}
                className={`w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50/50 px-3 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100/60 dark:border-rose-900/50 dark:bg-rose-950/20 dark:text-rose-400 ${
                  isOnlineUpload ? "min-h-11 h-auto py-2.5 text-center whitespace-normal" : "h-10"
                }`}
              >
                <FiX className="w-3.5 h-3.5 shrink-0" />
                <span>{isOnlineUpload ? "Decline & rebroadcast" : <>Decline &amp; Rebroadcast to Network</>}</span>
              </button>
            </div>

            <div className="mt-5 border-t border-slate-100 dark:border-slate-800 pt-4 text-xs text-slate-400 space-y-1.5">
              <p className={`flex gap-1.5 text-emerald-600 font-medium ${isOnlineUpload ? "items-start" : "items-center"}`}>
                <FiRadio className={`w-3.5 h-3.5 shrink-0 ${isOnlineUpload ? "mt-0.5" : ""}`} />
                <span className={isOnlineUpload ? "break-words" : undefined}>Pre-acceptance rejection triggers automatic rebroadcast</span>
              </p>
              <p>
                {currentRequest.deliveryMode === "direct_visit"
                  ? "Customer request OTP is entered in the verification panel. Entering the 6-digit code unlocks the processing workspace."
                  : currentRequest.deliveryMode === "online_upload"
                    ? "Claiming assigns this broadcast order to your shop. Then use Start Processing (no customer OTP)."
                    : "✔ Direct transition without OTP"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
