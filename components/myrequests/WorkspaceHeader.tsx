"use client";

import React from "react";
import {
  FiArrowLeft,
  FiMessageSquare,
  FiAlertTriangle,
  FiPhone,
} from "react-icons/fi";
import toast from "react-hot-toast";
import { ServiceRequest } from "@/types/myrequest";
import {
  isCustomerCancellationRequested,
} from "./orderReviewHelpers";

export interface WorkspaceHeaderProps {
  request: ServiceRequest;
  currentRequest: ServiceRequest;
  currentStage: "upcoming" | "accepted" | "processing" | "applied" | "completed" | "rejected";
  isOnlineUpload: boolean;
  onBack: () => void;
  onOpenChat: () => void;
  onCopy: (text: string, label: string) => void;
}

const WorkspaceHeader = React.memo(function WorkspaceHeader({
  request,
  currentRequest,
  currentStage,
  isOnlineUpload,
  onBack,
  onOpenChat,
}: WorkspaceHeaderProps) {
  const phone =
    currentRequest.customerPhone ||
    request.customerPhone ||
    "";

  const handleCall = () => {
    if (phone) {
      window.open(`tel:${phone}`, "_self");
    } else {
      toast.error("Customer phone number not available");
    }
  };

  return (
    <>
      {/* 1. TOP NAVIGATION & HEADER */}
      {isOnlineUpload ? (
        /* Online Upload Unified Header matching Reference UI */
        <div className="flex items-center justify-between gap-3 pb-2 pt-1 min-w-0">
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            {/* Back Button */}
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-sm hover:bg-slate-100 dark:border-slate-700/60 dark:bg-[#111726] dark:text-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Back"
            >
              <FiArrowLeft className="w-5 h-5 text-slate-800 dark:text-white" />
            </button>

            {/* Title & Subtitle */}
            <div className="min-w-0 space-y-0.5">
              <h1 className="text-base sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight leading-snug capitalize truncate max-w-[200px] xs:max-w-xs sm:max-w-md md:max-w-xl">
                {request.serviceName}
              </h1>
              <div className="flex items-center gap-1.5 text-xs sm:text-sm">
                <span className="text-[#2563EB] font-bold capitalize">
                  {currentStage === "accepted" ? "Upcoming" : currentStage}
                </span>
                <span className="text-slate-400 dark:text-slate-500">•</span>
                <span className="text-slate-500 dark:text-slate-400 font-medium">Online Upload</span>
                {isCustomerCancellationRequested(currentRequest) && (
                  <span className="ml-1 inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-950/80 dark:border-amber-800 dark:text-amber-300">
                    Cancellation Requested
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Top Right Quick Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Call Customer Button */}
            <button
              type="button"
              onClick={handleCall}
              className="inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl sm:rounded-2xl border border-slate-200 bg-white text-slate-700 hover:text-slate-900 hover:bg-slate-100 dark:border-slate-700/60 dark:bg-[#111726] dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800 transition-colors shadow-sm cursor-pointer"
              title={phone ? `Call ${phone}` : "Call Customer"}
            >
              <FiPhone className="w-5 h-5" />
            </button>

            {/* Live Chat Button */}
            <button
              type="button"
              onClick={onOpenChat}
              className="inline-flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl sm:rounded-2xl bg-[#2563EB] hover:bg-blue-600 active:scale-95 text-white transition-all shadow-md shadow-blue-500/25 cursor-pointer"
              title="Chat with Customer"
            >
              <FiMessageSquare className="w-5 h-5" />
            </button>
          </div>
        </div>
      ) : (
        /* Direct Visit Mobile: Request ID Strip & Status Badge (Reuses Primary MobileHeader) */
        <div className="sm:hidden pb-1 pt-0 min-w-0">
          <div className="flex items-center justify-between gap-2">
            {/* Request ID + Back Button */}
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700/60 dark:bg-[#111726] dark:text-slate-300 dark:hover:text-white transition-colors cursor-pointer"
                title="Back to Requests"
              >
                <FiArrowLeft className="w-4 h-4" />
              </button>

            </div>

            {/* Waiting for OTP Pill Badge */}
            <div className="shrink-0 flex items-center gap-1.5">
              {isCustomerCancellationRequested(currentRequest) && (
                <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-950/80 dark:border-amber-800 dark:text-amber-300 whitespace-nowrap">
                  Cancellation Requested
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-[#072418] px-3 py-1 text-xs font-semibold dark:text-emerald-400 shadow-xs">
                <span className="h-2 w-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse shrink-0" />
                <span>
                  {currentStage === "accepted"
                    ? "Waiting for OTP"
                    : currentStage === "processing"
                    ? "OTP Verified"
                    : currentStage === "applied"
                    ? "Stage: Applied"
                    : currentStage === "completed"
                    ? "Completed"
                    : currentStage}
                </span>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Top Header (For Direct Visit ONLY - Online Upload uses unified header above) */}
      {!isOnlineUpload && (
        <div className="hidden sm:flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              title="Return to Request List"
            >
              <FiArrowLeft className="w-4 h-4" />
              <span>Back to Requests</span>
            </button>

            <div className="h-5 w-[1px] bg-slate-200 dark:bg-slate-700 hidden sm:block" />

            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
                {request.serviceName}
              </h1>
            </div>
          </div>

          {/* Status Pill & Action */}
          <div className="flex items-center gap-2 self-start sm:self-auto">
            {isCustomerCancellationRequested(currentRequest) && (
              <div className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-950/60 dark:border-amber-800 dark:text-amber-300">
                <FiAlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Cancellation Requested</span>
              </div>
            )}
            <div
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider ${currentStage === "rejected"
                ? "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-400"
                : currentStage === "upcoming"
                  ? "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-400"
                  : currentStage === "accepted"
                    ? "bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-950/40 dark:border-teal-900 dark:text-teal-400"
                    : currentStage === "processing"
                      ? "bg-blue-50 text-[#1677FF] border border-blue-200 dark:bg-blue-950/40 dark:border-blue-900 dark:text-blue-400"
                      : currentStage === "applied"
                        ? "bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-950/40 dark:border-purple-900 dark:text-purple-400"
                        : "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-400"
                }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${currentStage === "rejected"
                  ? "bg-rose-500"
                  : currentStage === "upcoming"
                    ? "bg-amber-500 animate-pulse"
                    : currentStage === "accepted"
                      ? "bg-teal-500 animate-pulse"
                      : currentStage === "processing"
                        ? "bg-[#1677FF] animate-pulse"
                        : currentStage === "applied"
                          ? "bg-purple-500"
                          : "bg-emerald-500"
                  }`}
              />
              <span>
                {currentStage === "rejected"
                  ? "Status: Rejected / Cancelled"
                  : currentStage === "accepted"
                    ? isOnlineUpload
                      ? "Claimed — start processing"
                      : "Accepted — waiting for OTP"
                    : `Stage: ${currentStage}`}
              </span>
            </div>

            {isOnlineUpload ? (
              <button
                type="button"
                onClick={onOpenChat}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <FiMessageSquare className="w-3.5 h-3.5 text-[#1677FF]" />
                <span>Chat with Customer</span>
              </button>
            ) : null}
          </div>
        </div>
      )}
    </>
  );
});

export default WorkspaceHeader;
