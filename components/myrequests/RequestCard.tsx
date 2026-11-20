"use client";

import { useEffect, useRef, useState } from "react";
import {
  FiCalendar,
  FiClock,
  FiCheckCircle,
  FiCheck,
  FiMapPin,
  FiPhone,
  FiTruck,
  FiUser,
  FiPackage,
  FiUploadCloud,
  FiAlertCircle,
  FiXCircle,
  FiChevronRight,
  FiCopy,
  FiFileText,
} from "react-icons/fi";
import { ServiceRequest } from "@/types/myrequest";
import {
  claimRequestId,
  customerVisibleRequestId,
  formatCustomerVisibleRequestId,
  queueActionId,
  QUEUE_ID_REQUIRED_MESSAGE,
  useServiceRequestStore,
} from "@/store/request.store";
import toast from "react-hot-toast";

interface RequestCardProps {
  request: ServiceRequest;
  isSelected: boolean;
  onSelect: () => void;
  onAccept: (id: string) => void;
  onReject: (id: string) => void;
}

function deliveryStageSnippet(status: string) {
  if (status === "delivered") return "Delivered to customer";
  if (status === "in_delivery") return "Out for delivery";
  if (status === "received_by_admin") return "At Admin hub";
  if (status === "handover_initiated") return "Handover initiated";
  if (status === "awaiting_handover") return "Ready for handover";
  return null;
}

export default function RequestCard({
  request,
  isSelected,
  onSelect,
  onAccept,
}: RequestCardProps) {
  const [copiedId, setCopiedId] = useState(false);
  const newRequestIds = useServiceRequestStore((state) => state.newRequestIds);
  const highlightedRequestId = useServiceRequestStore(
    (state) => state.highlightedRequestId
  );
  const setHighlightedRequestId = useServiceRequestStore(
    (state) => state.setHighlightedRequestId
  );
  const clearNewRequestId = useServiceRequestStore(
    (state) => state.clearNewRequestId
  );

  const isNew =
    newRequestIds.has(request.id) || highlightedRequestId === request.id;
  const highlightTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isNew) {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = setTimeout(() => {
        clearNewRequestId(request.id);
        setHighlightedRequestId(null);
        highlightTimerRef.current = null;
      }, 5000);
    }
  }, [isNew, request.id, clearNewRequestId, setHighlightedRequestId]);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const handleCopyId = (e: React.MouseEvent) => {
    e.stopPropagation();
    const visibleId = customerVisibleRequestId(request);
    if (!visibleId) {
      toast.error("Customer request ID is not in this Shop payload");
      return;
    }
    navigator.clipboard.writeText(visibleId);
    setCopiedId(true);
    toast.success(`Copied Order #${formatCustomerVisibleRequestId(request)}`);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const hasAmount = Number.isFinite(request.amount);
  const feeLabel =
    request.status === "completed"
      ? "Eligible earnings"
      : request.payment_status === "paid"
      ? "Customer paid"
      : "Order fee";
  const displayAmount =
    request.status === "completed" && hasAmount
      ? Math.max(0, request.amount - 10)
      : request.amount;

  const isDoorstep = request.deliveryMode === "doorstep_delivery";
  const isDirectVisit = request.deliveryMode === "direct_visit";
  const stageSnippet =
    isDoorstep && request.status === "completed"
      ? deliveryStageSnippet(request.deliveryStatus)
      : null;

  // Status mapping for Mobile
  const renderMobileServiceStatusBadge = () => {
    if (request.status === "accepted") {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/80 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-900 shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
          <span>Taken • Accepted</span>
        </span>
      );
    }
    if (request.status === "active" || request.status === "in_progress") {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-[#1677FF] border border-blue-200/80 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-900 shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-[#1677FF]" />
          <span>Taken • Processing</span>
        </span>
      );
    }
    if (request.status === "applied" || request.status === "acknowledgment_sent") {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200/80 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-900 shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />
          <span>Taken • Applied</span>
        </span>
      );
    }
    if (request.status === "completed") {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]/70 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900 shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-[#059669]" />
          <span>Taken • Completed</span>
        </span>
      );
    }
    if (request.status === "rejected") {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900 shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
          <span>Rejected</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#FEF9EE] text-[#D97706] border border-[#FDE68A]/70 dark:bg-amber-950/40 dark:text-amber-300 shrink-0">
        <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />
        <span>Pending Acceptance</span>
      </span>
    );
  };

  // Delivery badge for Mobile
  const renderMobileDeliveryBadge = () => {
    if (isDirectVisit) {
      return (
        <span
          className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0]/70 bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#059669] dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300 shrink-0"
          title="Direct Visit: Customer visits counter at shop"
        >
          <FiMapPin className="w-3 h-3 text-[#059669] shrink-0" />
          <span>Direct Visit</span>
        </span>
      );
    }
    if (isDoorstep) {
      return (
        <span
          className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-800 dark:border-sky-900/80 dark:bg-sky-950/50 dark:text-sky-300 shrink-0"
          title="Doorstep Delivery: Document is handed over to Admin courier"
        >
          <FiTruck className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
          <span>Doorstep Delivery</span>
        </span>
      );
    }
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full border border-violet-200/80 bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700 dark:border-violet-900/80 dark:bg-violet-950/50 dark:text-violet-300 shrink-0"
        title="Online Upload: Customer uploaded documents"
      >
        <FiUploadCloud className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 shrink-0" />
        <span>Online Upload</span>
      </span>
    );
  };

  // Status mapping for Desktop (Refined pill style matching reference image)
  const renderDesktopStatusBadge = () => {
    if (request.status === "completed") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]/70 dark:bg-emerald-950/40 dark:text-emerald-300 shrink-0 whitespace-nowrap">
          <FiCheck className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
          <span className="whitespace-nowrap">Completed</span>
        </span>
      );
    }
    if (request.status === "active" || request.status === "in_progress") {
      const isInspectionReady =
        (request.documents && request.documents.length > 0) ||
        request.deliveryMode === "direct_visit";
      return (
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 whitespace-nowrap ${
            isInspectionReady
              ? "bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]/70 dark:bg-emerald-950/40 dark:text-emerald-300"
              : "bg-blue-50 text-[#1677FF] border border-blue-200/80 dark:bg-blue-950/40 dark:text-blue-300"
          }`}
        >
          <FiCheck className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
          <span className="whitespace-nowrap">{isInspectionReady ? "Inspection Ready" : "Processing"}</span>
        </span>
      );
    }
    if (request.status === "accepted") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/80 dark:bg-indigo-950/40 dark:text-indigo-300 shrink-0 whitespace-nowrap">
          <FiPackage className="w-3.5 h-3.5 shrink-0" />
          <span className="whitespace-nowrap">Accepted</span>
        </span>
      );
    }
    if (request.status === "applied" || request.status === "acknowledgment_sent") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200/80 dark:bg-purple-950/40 dark:text-purple-300 shrink-0 whitespace-nowrap">
          <FiCheckCircle className="w-3.5 h-3.5 shrink-0" />
          <span className="whitespace-nowrap">Applied</span>
        </span>
      );
    }
    if (request.status === "rejected") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200/80 dark:bg-rose-950/40 dark:text-rose-300 shrink-0 whitespace-nowrap">
          <FiXCircle className="w-3.5 h-3.5 shrink-0" />
          <span className="whitespace-nowrap">Rejected</span>
        </span>
      );
    }
    // upcoming / pending
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#FEF9EE] text-[#D97706] border border-[#FDE68A]/70 dark:bg-amber-950/40 dark:text-amber-300 shrink-0 whitespace-nowrap">
        <FiAlertCircle className="w-3.5 h-3.5 shrink-0" />
        <span className="whitespace-nowrap">Pending Acceptance</span>
      </span>
    );
  };

  const note = request.rejectionReason
    ? request.rejectionReason
    : request.referenceNumber
    ? `Ref: ${request.referenceNumber}`
    : request.notes?.filter(Boolean)[0];

  const isPendingAcceptance = request.status === "upcoming";
  const acceptQueueId =
    request.deliveryMode === "online_upload"
      ? claimRequestId(request)
      : queueActionId(request);
  const canAccept = isPendingAcceptance && Boolean(acceptQueueId);
  const isWaitingForOtp =
    request.deliveryMode === "direct_visit" && request.status === "pending";

  const customerInitial = (request.customerName || "C").trim().charAt(0).toUpperCase();

  const getFormattedDateTime = () => {
    if (request.createdAt) {
      try {
        const d = new Date(request.createdAt);
        if (!isNaN(d.getTime())) {
          const dateStr = d.toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          });
          const timeStr = d.toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
          });
          return `${dateStr}, ${timeStr}`;
        }
      } catch {
        // fallback
      }
    }
    const dateStr = request.requestedDate || "";
    const timeStr = request.requestedTime || "";
    if (dateStr && timeStr) return `${dateStr}, ${timeStr}`;
    return dateStr || timeStr || "Recent";
  };

  const formattedDateTime = getFormattedDateTime();

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${request.customerName}, ${request.serviceName}`}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a, button")) return;
        onSelect();
      }}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).closest("a, button")) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`w-full request-card group relative overflow-hidden rounded-2xl border bg-white p-4 sm:p-5 cursor-pointer shadow-2xs hover:shadow-md transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1677FF] dark:bg-slate-900 ${
        isSelected
          ? "border-[#1677FF] ring-2 ring-[#1677FF]/20 shadow-md shadow-blue-600/10"
          : "border-slate-200/80 hover:border-[#1677FF]/50 dark:border-slate-800 dark:hover:border-slate-700"
      } ${isNew ? "new-request-highlight" : ""}`}
    >
      {/* Top vibrant accent stripe matching reference design */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 via-[#1677FF] to-indigo-500" />

      {/* 1. TOP ROW: STATUS BADGE + DELIVERY BADGE (LEFT) & DATE/TIME (RIGHT) */}
      <div className="flex items-start justify-between gap-3 pt-0.5">
        {/* Left: Badges */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          {renderMobileServiceStatusBadge()}
          {renderMobileDeliveryBadge()}

          {stageSnippet && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-medium text-sky-700 dark:bg-sky-950/40 dark:text-sky-300 border border-sky-100 dark:border-sky-900 whitespace-nowrap">
              <FiPackage className="w-3 h-3 text-sky-500 shrink-0" />
              <span>{stageSnippet}</span>
            </span>
          )}
        </div>

        {/* Right: Date & Time */}
        <div className="flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-400 font-medium shrink-0 pt-0.5 whitespace-nowrap">
          <FiCalendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>{formattedDateTime}</span>
        </div>
      </div>

      {/* 2. SERVICE SECTION: TITLE + BADGE + CATEGORY SUBTITLE */}
      <div className="mt-3.5 space-y-1">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white group-hover:text-[#1677FF] transition-colors leading-snug">
            {request.serviceName || "Service Request"}
          </h2>

          {/* Service Type / E-SEVA Badge on Right */}
          {(request.serviceType || "E-SEVA") && (
            <span className="px-2.5 py-0.5 rounded-lg text-[10px] sm:text-xs font-bold uppercase tracking-wider bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200 border border-slate-200/60 dark:border-slate-700 shrink-0 mt-0.5 whitespace-nowrap">
              {request.serviceType || "E-SEVA"}
            </span>
          )}
        </div>

        {/* Category Subtitle */}
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Category: {request.serviceDetails || request.serviceType || "Identity & Certificate Services"}
        </p>
      </div>

      {/* 3. CUSTOMER INFO & CONTACT NUMBER ROW */}
      <div className="mt-3.5 flex items-center justify-between gap-3">
        {/* Left: Avatar + Name with Verified Badge + Token */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-slate-200 dark:bg-slate-800 border border-slate-300/60 dark:border-slate-700 text-slate-800 dark:text-white font-bold text-sm sm:text-base flex items-center justify-center shrink-0">
            {customerInitial}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-sm sm:text-[15px] text-slate-900 dark:text-white truncate">
                {request.customerName || "Customer"}
              </span>
              {/* Verified Blue Badge */}
              <svg className="w-3.5 h-3.5 text-[#1677FF] shrink-0" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            </div>

            {/* Token Line */}
            <p className="text-xs text-slate-400 dark:text-slate-500 font-medium truncate">
              {request.referenceNumber
                ? `Token #${request.referenceNumber}`
                : isDirectVisit
                ? `Token #DV-${(request.id || "1048").replace(/[^a-zA-Z0-9]/g, "").slice(-4).toUpperCase()}`
                : `Token #ON-${(request.id || "1048").replace(/[^a-zA-Z0-9]/g, "").slice(-4).toUpperCase()}`}
            </p>
          </div>
        </div>

        {/* Right: Phone Number Pill */}
        {request.customerPhone && (
          <a
            href={`tel:${request.customerPhone}`}
            onClick={(e) => e.stopPropagation()}
            title={`Call ${request.customerPhone}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-blue-200/90 dark:border-blue-900/60 bg-blue-50/50 hover:bg-blue-100/70 dark:bg-blue-950/30 text-xs font-mono font-bold text-[#1677FF] dark:text-blue-400 transition-colors shrink-0 whitespace-nowrap"
          >
            <FiPhone className="w-3.5 h-3.5 text-[#1677FF] dark:text-blue-400 shrink-0" />
            <span>{request.customerPhone}</span>
          </a>
        )}
      </div>

      {/* 4. FOOTER: AMBER WALK-IN/UPLOAD NOTE & ACTIONS */}
      <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3">
        {/* Left: Amber Note / Delivery Channel */}
        <div className="flex items-center gap-1.5 min-w-0 flex-1 truncate">
          {/* Ticket / ID Badge icon */}
          <svg
            className="w-4 h-4 text-amber-500 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="2" y="5" width="20" height="14" rx="2" />
            <line x1="2" y1="10" x2="22" y2="10" />
          </svg>
          <span className="text-amber-500 dark:text-amber-400 font-bold text-xs truncate">
            {note || (isDirectVisit ? "Direct walk-in visit" : "Online document upload")}
          </span>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {isWaitingForOtp && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 whitespace-nowrap">
              Waiting for OTP
            </span>
          )}

          {isPendingAcceptance && canAccept && (
            <button
              type="button"
              disabled={!canAccept}
              title={!canAccept ? QUEUE_ID_REQUIRED_MESSAGE : undefined}
              onClick={(e) => {
                e.stopPropagation();
                if (!acceptQueueId) return;
                onAccept(acceptQueueId);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition shadow-2xs cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <FiCheck className="w-3.5 h-3.5" />
              <span>Accept Request</span>
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
            }}
            className="inline-flex items-center gap-1.5 px-4.5 py-2 rounded-xl bg-[#1677FF] hover:bg-[#1264db] text-white text-xs font-bold transition-all shadow-xs active:scale-95 cursor-pointer group-hover:bg-[#1264db] whitespace-nowrap"
          >
            <span>View Details</span>
            <FiChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
