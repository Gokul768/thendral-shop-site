"use client";

import { useEffect, useRef, useMemo } from "react";
import {
  FiCheck,
  FiChevronRight,
  FiPhone,
} from "react-icons/fi";
import { ServiceRequest } from "@/types/myrequest";
import {
  claimRequestId,
  queueActionId,
  QUEUE_ID_REQUIRED_MESSAGE,
  useServiceRequestStore,
} from "@/store/request.store";
import { onlineActiveOrderCount, onlineClaimLimit } from "@/lib/api";
import toast from "react-hot-toast";

interface RequestCardProps {
  request: ServiceRequest;
  isSelected: boolean;
  onSelect: () => void;
  onAccept: (id: string) => void;
  onReject: (id: string) => void;
}

/**
 * Returns the exact solid accent color for the vertical left accent line.
 */
function getStatusAccentColor(status: string, deliveryMode?: string): string {
  if (status === "completed") {
    return "bg-[#10B981]";
  }
  if (status === "active" || status === "in_progress") {
    if (deliveryMode === "direct_visit") {
      return "bg-[#1D63FF]";
    }
    return "bg-[#9333EA]";
  }
  if (status === "applied" || status === "acknowledgment_sent") {
    return "bg-[#9333EA]";
  }
  if (status === "accepted") {
    return "bg-[#1D63FF]";
  }
  if (status === "rejected" || status === "cancelled_by_shop") {
    return "bg-[#EF4444]";
  }
  // upcoming / pending acceptance
  return "bg-[#F59E0B]";
}

/**
 * Derives a clean, uppercase tag (e.g. VOTER, SCHEME, PAN) to display on the right of the service name.
 */
function getServiceTag(request: ServiceRequest): string {
  if (request.serviceType && request.serviceType.length <= 8) {
    return request.serviceType.toUpperCase();
  }
  const name = (request.serviceName || "").toLowerCase();
  if (name.includes("voter")) return "VOTER";
  if (name.includes("pan")) return "PAN";
  if (name.includes("aadhaar") || name.includes("aadhar")) return "AADHAAR";
  if (name.includes("scheme")) return "SCHEME";
  if (name.includes("ration")) return "RATION";
  if (name.includes("certificate") || name.includes("community") || name.includes("income")) return "CERT";
  if (name.includes("driving") || name.includes("licence") || name.includes("license")) return "RTO";
  if (request.serviceType) return request.serviceType.slice(0, 7).toUpperCase();
  return "E-SEVA";
}

export default function RequestCard({
  request,
  isSelected,
  onSelect,
  onAccept,
}: RequestCardProps) {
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

  const isDoorstep = request.deliveryMode === "doorstep_delivery";
  const isDirectVisit = request.deliveryMode === "direct_visit";

  // Status Badge matching reference design
  const renderStatusBadge = () => {
    if (request.status === "completed") {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-[#064E3B] dark:text-[#6EE7B7] dark:border-[#047857]/60 shrink-0">
          Taken • Completed
        </span>
      );
    }
    if (request.status === "accepted") {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-[#1677FF] border border-blue-200/80 dark:bg-[#172554] dark:text-[#93C5FD] dark:border-[#1E40AF]/60 shrink-0">
          {isDirectVisit ? "Taken • Accepted" : "Taken • Upcoming"}
        </span>
      );
    }
    if (request.status === "active" || request.status === "in_progress") {
      return (
        <span
          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold shrink-0 ${
            !isDirectVisit
              ? "bg-purple-50 text-purple-700 border border-purple-200/80 dark:bg-[#2E1065] dark:text-[#D8B4FE] dark:border-[#581C87]/60"
              : "bg-blue-50 text-[#1677FF] border border-blue-200/80 dark:bg-[#172554] dark:text-[#93C5FD] dark:border-[#1E40AF]/60"
          }`}
        >
          {!isDirectVisit ? "Taken • Applied" : "Taken • Processing"}
        </span>
      );
    }
    if (request.status === "applied" || request.status === "acknowledgment_sent") {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200/80 dark:bg-[#2E1065] dark:text-[#D8B4FE] dark:border-[#581C87]/60 shrink-0">
          Taken • Applied
        </span>
      );
    }
    if (request.status === "rejected" || (request.status as string) === "cancelled_by_shop") {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200/80 dark:bg-[#4C0519] dark:text-[#FDA4AF] dark:border-[#9F1239]/60 shrink-0">
          {(request.status as string) === "cancelled_by_shop" ? "Cancelled by Shop" : "Rejected"}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#FEF9EE] text-[#D97706] border border-[#FDE68A]/70 dark:bg-[#451A03] dark:text-[#FCD34D] dark:border-[#78350F]/60 shrink-0">
        Pending Acceptance
      </span>
    );
  };

  // Delivery Badge matching reference design: Online (purple pill) / Direct Visit / Doorstep
  const renderDeliveryBadge = () => {
    if (isDirectVisit) {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60 shrink-0">
          Direct Visit
        </span>
      );
    }
    if (isDoorstep) {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200/80 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/60 shrink-0">
          Doorstep
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200/80 dark:bg-[#2D1B4E] dark:text-[#D8B4FE] dark:border-[#581C87]/60 shrink-0">
        Online
      </span>
    );
  };

  const isPendingAcceptance = request.status === "upcoming";
  const acceptQueueId =
    request.deliveryMode === "online_upload"
      ? claimRequestId(request)
      : queueActionId(request);
  const canAccept = isPendingAcceptance && Boolean(acceptQueueId);

  const canClaim = useServiceRequestStore((state) => state.availablePoolCanClaim);
  const capacityLimit = useServiceRequestStore((state) => state.availablePoolCapacityLimit);
  const storeRequests = useServiceRequestStore((state) => state.requests);
  const isClaimBlocked = useMemo(() => {
    if (request.deliveryMode !== "online_upload") return false;
    const activeCount = onlineActiveOrderCount(storeRequests);
    const limit = onlineClaimLimit(capacityLimit);
    return activeCount >= limit || canClaim === false;
  }, [request.deliveryMode, storeRequests, capacityLimit, canClaim]);
  const isWaitingForOtp =
    request.deliveryMode === "direct_visit" && request.status === "pending";

  const customerInitial = (request.customerName || "C").trim().charAt(0).toUpperCase();

  // Formatted Time matching reference: e.g. "06:02 pm"
  const formattedTime = useMemo(() => {
    if (request.createdAt) {
      try {
        const d = new Date(request.createdAt);
        if (!isNaN(d.getTime())) {
          return d
            .toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
            })
            .toLowerCase();
        }
      } catch {
        // fallback
      }
    }
    if (request.requestedTime) {
      return request.requestedTime.toLowerCase();
    }
    return "06:00 pm";
  }, [request.createdAt, request.requestedTime]);

  const serviceTag = getServiceTag(request);
  const accentColorClass = getStatusAccentColor(request.status, request.deliveryMode);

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
      className={`w-full request-card group relative overflow-hidden rounded-2xl border bg-white dark:bg-[#141A28] border-slate-200 dark:border-[#222D3E] p-3.5 sm:p-4 pl-4.5 sm:pl-5 cursor-pointer shadow-2xs hover:border-[#1D63FF]/50 transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D63FF] ${
        isSelected
          ? "border-[#1D63FF] ring-2 ring-[#1D63FF]/20 shadow-md shadow-blue-600/10 dark:border-[#1D63FF]"
          : "hover:shadow-sm"
      } ${isNew ? "new-request-highlight" : ""}`}
    >
      {/* 1. Left Vertical Accent Line matching reference design */}
      <div
        className={`absolute left-0 top-0 bottom-0 w-1 sm:w-1.5 rounded-l-2xl ${accentColorClass}`}
        aria-hidden="true"
      />

      {/* 2. Top Row: Status Badges (Left) & Time (Right) */}
      <div className="flex items-center justify-between gap-2">
        {/* Left: Status Badge & Delivery Mode Badge */}
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          {renderStatusBadge()}
          {renderDeliveryBadge()}
        </div>

        {/* Right: Time (e.g. "06:02 pm") */}
        <span className="text-xs text-slate-400 dark:text-slate-400 font-medium whitespace-nowrap ml-auto">
          {formattedTime}
        </span>
      </div>

      {/* 3. Service Row: Title & Tag */}
      <div className="mt-2.5 flex items-start justify-between gap-3">
        <h2 className="text-[15px] sm:text-base font-bold text-slate-900 dark:text-white leading-tight group-hover:text-[#1D63FF] transition-colors truncate">
          {request.serviceName || "Service Request"}
        </h2>

        {/* Service Tag (e.g. "VOTER", "SCHEME", "PAN") */}
        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider shrink-0 mt-0.5 whitespace-nowrap">
          {serviceTag}
        </span>
      </div>

      {/* 4. Fine Divider Line */}
      <div className="border-t border-slate-100 dark:border-[#222D3E]/80 my-3" />

      {/* 6. Customer Info & Actions Row */}
      <div className="flex items-center justify-between gap-2">
        {/* Left: Avatar + Customer Name + Verified Checkmark */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-[#1E293B] text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center justify-center shrink-0">
            {customerInitial}
          </div>

          <div className="flex items-center gap-1.5 min-w-0 truncate">
            <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
              {request.customerName || "Customer"}
            </span>
            {/* Verified Blue Badge */}
            <svg
              className="w-4 h-4 text-[#3B82F6] shrink-0"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clipRule="evenodd"
              />
            </svg>
          </div>
        </div>

        {/* Right: Phone Icon Button + Details Button (+ optional Accept / OTP if pending) */}
        <div className="flex items-center gap-2 shrink-0">
          {isWaitingForOtp && (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-emerald-950/60 text-emerald-300 border border-emerald-800/60 whitespace-nowrap">
              Waiting for OTP
            </span>
          )}

          {isPendingAcceptance && canAccept && (
            <button
              type="button"
              disabled={!canAccept || isClaimBlocked}
              title={
                isClaimBlocked
                  ? "This shop cannot claim another online upload order while an active order is in progress"
                  : !canAccept
                    ? QUEUE_ID_REQUIRED_MESSAGE
                    : undefined
              }
              onClick={(e) => {
                e.stopPropagation();
                if (!acceptQueueId || isClaimBlocked) return;
                onAccept(acceptQueueId);
              }}
              className="inline-flex items-center justify-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-xs cursor-pointer active:scale-95 disabled:opacity-50 whitespace-nowrap min-h-[34px]"
            >
              <FiCheck className="w-3.5 h-3.5" />
              <span>{request.deliveryMode === "online_upload" ? "Claim" : "Accept"}</span>
            </button>
          )}

          {/* Circular Phone Icon Button */}
          <a
            href={request.customerPhone ? `tel:${request.customerPhone}` : "#"}
            onClick={(e) => {
              e.stopPropagation();
              if (!request.customerPhone) {
                toast.error("Customer phone number not available");
              }
            }}
            title={request.customerPhone ? `Call ${request.customerPhone}` : "Customer phone"}
            className="w-9 h-9 rounded-full bg-slate-100 dark:bg-[#1E293B] hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <FiPhone className="w-4 h-4" />
          </a>

          {/* Details > Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
            }}
            className="inline-flex items-center gap-1 px-4.5 py-1.5 rounded-full bg-[#1D63FF] hover:bg-[#1655e0] active:scale-95 text-white text-xs font-bold transition-all shadow-xs cursor-pointer whitespace-nowrap min-h-[34px]"
          >
            <span>Details</span>
            <FiChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
