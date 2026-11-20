"use client";

import { useState, useEffect } from "react";
import { ServiceRequest } from "@/types/myrequest";
import { formatCustomerVisibleRequestId, queueActionId, QUEUE_ID_REQUIRED_MESSAGE } from "@/store/request.store";
import {
  FiMapPin,
  FiX,
  FiUser,
  FiPhone,
  FiCheck,
  FiCalendar,
  FiFileText,
  FiChevronRight,
} from "react-icons/fi";

interface PendingDirectVisitsModalProps {
  open: boolean;
  onClose: () => void;
  pendingRequests: ServiceRequest[];
  onAcceptRequest: (requestId: string) => Promise<void> | void;
  onSelectRequest: (requestId: string) => void;
  onViewAllDirectVisits?: () => void;
}

export default function PendingDirectVisitsModal({
  open,
  onClose,
  pendingRequests,
  onAcceptRequest,
  onSelectRequest,
  onViewAllDirectVisits,
}: PendingDirectVisitsModalProps) {
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  // Close on Escape key
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleAccept = async (requestId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setAcceptingId(requestId);
    try {
      await onAcceptRequest(requestId);
    } finally {
      setAcceptingId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pending-direct-visits-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div
        className="relative flex flex-col w-full max-w-2xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 shrink-0 border border-teal-100 dark:border-teal-900">
              <FiMapPin className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3
                  id="pending-direct-visits-title"
                  className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate"
                >
                  Pending Direct Visits
                </h3>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-300">
                  {pendingRequests.length} pending
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                Counter bookings assigned specifically to your shop
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer shrink-0"
          >
            <FiX className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          {pendingRequests.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 sm:py-14 text-center px-4">
              <div className="w-14 h-14 rounded-2xl bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-3.5 border border-teal-100 dark:border-teal-900">
                <FiMapPin className="w-7 h-7" />
              </div>
              <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                No Pending Direct Visits
              </h4>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-sm mt-1 mb-5">
                You currently have no pending direct counter visit requests. When a citizen specifically books an appointment with your shop, it will appear here.
              </p>
              {onViewAllDirectVisits && (
                <button
                  type="button"
                  onClick={onViewAllDirectVisits}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-[#1677FF] text-white hover:bg-blue-600 transition shadow-xs cursor-pointer"
                >
                  <span>View All Direct Visit Orders in My Requests</span>
                  <FiChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          ) : (
            pendingRequests.map((req) => {
              const actionId = queueActionId(req);
              const isAccepting = Boolean(actionId) && (acceptingId === actionId || acceptingId === req.id);
              const isWaitingForOtp = req.status === "pending";
              const hasNotes = req.notes && req.notes.length > 0;

              return (
                <div
                  key={req.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 hover:bg-white dark:hover:bg-slate-800/60 hover:border-blue-300 dark:hover:border-blue-800 transition-all shadow-2xs"
                >
                  {/* Left Info */}
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono font-medium text-slate-500 dark:text-slate-400">
                        #{formatCustomerVisibleRequestId(req)}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800">
                        <FiMapPin className="w-3 h-3" />
                        Direct Visit
                      </span>
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        ₹{Number(req.amount || 0).toLocaleString("en-IN")}
                      </span>
                    </div>

                    <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                      {req.serviceName}
                    </h4>

                    <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400 flex-wrap">
                      <span className="flex items-center gap-1 truncate font-medium">
                        <FiUser className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {req.customerName}
                      </span>
                      {req.customerPhone && (
                        <span className="flex items-center gap-1 font-mono">
                          <FiPhone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          {req.customerPhone}
                        </span>
                      )}
                    </div>

                    {/* Appointment / Requested time */}
                    {(req.requestedDate || req.requestedTime) && (
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 pt-0.5">
                        <FiCalendar className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                        <span>Visit Scheduled:</span>
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {req.requestedDate} {req.requestedTime && `at ${req.requestedTime}`}
                        </span>
                      </div>
                    )}

                    {/* Customer Notes (if present) */}
                    {hasNotes && (
                      <div className="flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 p-2 rounded-lg border border-amber-200/80 dark:border-amber-900 mt-1">
                        <FiFileText className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span className="line-clamp-2">
                          <strong>Note:</strong> {req.notes?.join("; ")}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 sm:self-center shrink-0 pt-2 sm:pt-0 border-t border-slate-100 dark:border-slate-800 sm:border-t-0">
                    <button
                      type="button"
                      onClick={() => onSelectRequest(req.id)}
                      className="flex-1 sm:flex-none px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
                    >
                      View Details
                    </button>
                    {isWaitingForOtp ? (
                      <span className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-teal-700 bg-teal-50 border border-teal-200 dark:text-teal-300 dark:bg-teal-950/40 dark:border-teal-800">
                        Waiting for OTP
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          if (!actionId) return;
                          handleAccept(actionId, e);
                        }}
                        disabled={isAccepting || !actionId}
                        title={!actionId ? QUEUE_ID_REQUIRED_MESSAGE : undefined}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#1677FF] hover:bg-blue-600 transition disabled:opacity-50 shadow-xs cursor-pointer"
                      >
                        <FiCheck className="w-3.5 h-3.5" />
                        <span>{isAccepting ? "Accepting..." : "Accept"}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        {pendingRequests.length > 0 && onViewAllDirectVisits && (
          <div className="flex items-center justify-between p-3.5 sm:p-4 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-100 dark:border-slate-800 text-xs shrink-0">
            <span className="text-slate-500 dark:text-slate-400 hidden xs:inline">
              Accepted orders are managed in My Requests
            </span>
            <button
              type="button"
              onClick={onViewAllDirectVisits}
              className="inline-flex items-center gap-1 font-semibold text-[#1677FF] hover:text-blue-700 dark:text-blue-400 hover:underline cursor-pointer ml-auto"
            >
              <span>Go to My Requests (Direct Visits)</span>
              <FiChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
