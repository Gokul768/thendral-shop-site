"use client";

import React from "react";
import { FiArrowLeft, FiInfo, FiPhone, FiShield } from "react-icons/fi";
import toast from "react-hot-toast";
import { SupportCategory, SupportTicketStatus } from "@/types/chat";

export type ChatHeaderProps =
  | {
      kind: "customer";
      customerName: string;
      customerPhone?: string;
      orderId: string;
      serviceName: string;
      isOnline?: boolean;
      showOrderPanel: boolean;
      onBack: () => void;
      onToggleOrderPanel: () => void;
    }
  | {
      kind: "admin";
      ticketId: string;
      subject: string;
      category: SupportCategory;
      status: SupportTicketStatus;
      shopIdentifier: string;
      shopDisplayName: string;
      onBack: () => void;
    };

function getCategoryBadgeClass(category: SupportCategory) {
  switch (category) {
    case "wallet":
    case "Wallet / Payments":
      return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800";
    case "delayed_request":
    case "status_update":
    case "Orders / Service Requests":
      return "bg-blue-50 text-[#1677FF] border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800";
    case "Account / Verification":
      return "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800";
    case "Technical Support":
      return "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
  }
}

export function ChatHeader(props: ChatHeaderProps) {
  const { kind, onBack } = props;

  if (kind === "customer") {
    const {
      customerName,
      customerPhone,
      orderId,
      serviceName,
      isOnline,
      showOrderPanel,
      onToggleOrderPanel,
    } = props;

    const initials = customerName
      .split(" ")
      .map((w) => w[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();

    const cleanPhone = customerPhone?.trim()
      ? customerPhone.trim().replace(/[^\d+]/g, "")
      : "";

    const handlePhoneClick = (e: React.MouseEvent) => {
      if (!cleanPhone) {
        e.preventDefault();
        toast.error("Customer phone number is not available.");
      }
    };

    return (
      <div className="shrink-0 min-h-[58px] flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs px-3 sm:px-4 py-2 pt-[calc(max(env(safe-area-inset-top,0px),44px)+4px)] md:py-2.5 md:pt-2.5 z-20 sticky top-0 transition-colors">
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 hover:text-[#1677FF] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-blue-400 active:scale-95 md:hidden cursor-pointer shrink-0 transition-colors"
            title="Back to conversation list"
            aria-label="Back to conversation list"
          >
            <FiArrowLeft className="h-5 w-5" />
          </button>

          {/* Profile avatar with online indicator */}
          <div className="relative shrink-0">
            <div className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-950/60 text-[#1677FF] dark:text-blue-300 text-xs sm:text-sm font-extrabold border border-blue-200/60 dark:border-blue-900/60 shadow-2xs">
              {initials}
            </div>
            {isOnline !== false && (
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-slate-900 ring-1 ring-emerald-500/20" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            {/* Contact Name & Order Tag Pill */}
            <div className="flex items-center gap-1.5 min-w-0">
              <h2 className="truncate text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                {customerName}
              </h2>

              <span className="inline-flex shrink-0 rounded-full bg-blue-50 dark:bg-blue-950/60 text-[#1677FF] dark:text-blue-300 border border-blue-200/50 dark:border-blue-900/50 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 max-w-[130px] sm:max-w-[200px] truncate">
                {orderId ? `#${orderId.slice(0, 8)} • ${serviceName}` : serviceName}
              </span>
            </div>

            {/* Online status */}
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Online</span>
            </div>
          </div>
        </div>

        {/* Right Action Icons: Phone Call + Order Info */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-2">
          {cleanPhone ? (
            <a
              href={`tel:${cleanPhone}`}
              className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-slate-200 dark:border-slate-800 text-slate-700 hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200 dark:text-slate-300 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-400 dark:hover:border-emerald-800 transition-colors shadow-2xs"
              title={`Call ${customerPhone}`}
              aria-label={`Call ${customerName}`}
            >
              <FiPhone className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
            </a>
          ) : (
            <button
              type="button"
              onClick={handlePhoneClick}
              className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-slate-200/60 dark:border-slate-800/60 text-slate-300 dark:text-slate-600 transition-colors cursor-pointer"
              title="Phone number unavailable"
              aria-label="Customer phone number unavailable"
            >
              <FiPhone className="h-4 w-4 sm:h-4.5 sm:w-4.5 opacity-40" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleOrderPanel}
            className={`inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border transition-colors cursor-pointer shadow-2xs ${
              showOrderPanel
                ? "bg-blue-50 text-[#1677FF] border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800"
                : "border-slate-200 dark:border-slate-800 text-slate-700 hover:bg-blue-50 hover:text-[#1677FF] hover:border-blue-200 dark:text-slate-300 dark:hover:bg-blue-950/40 dark:hover:text-blue-300 dark:hover:border-blue-800"
            }`}
            title="Order Details & Documents"
            aria-label="Order Details & Documents"
          >
            <FiInfo className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
          </button>
        </div>
      </div>
    );
  }

  // Kind: "admin"
  const { ticketId, subject, category, status, shopIdentifier, shopDisplayName } = props;

  return (
    <div className="shrink-0 min-h-[58px] flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs px-3 sm:px-4 py-2 pt-[calc(max(env(safe-area-inset-top,0px),44px)+4px)] md:py-2.5 md:pt-2.5 z-20 sticky top-0 transition-colors">
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 hover:text-[#1677FF] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-blue-400 active:scale-95 md:hidden cursor-pointer shrink-0 transition-colors"
          title="Back to tickets list"
          aria-label="Back to tickets list"
        >
          <FiArrowLeft className="h-5 w-5" />
        </button>

        <div className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-[#1677FF] to-[#3B82F6] text-white shadow-2xs shrink-0">
          <FiShield className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <h2 className="truncate text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
              Admin Support
            </h2>
            <span className="hidden md:inline font-mono text-xs text-slate-500 font-semibold">
              #{ticketId.slice(0, 8)}
            </span>
            <span
              className={`hidden md:inline-block truncate rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${getCategoryBadgeClass(
                category
              )}`}
            >
              {category}
            </span>
            <span className="hidden md:inline capitalize text-[10px] text-slate-500 font-medium">
              ({status.replace("_", " ")})
            </span>
          </div>

          <p className="hidden md:block truncate text-xs text-slate-600 dark:text-slate-300 font-medium mt-0.5">
            {subject}
          </p>
        </div>
      </div>

      <div className="hidden sm:flex items-center gap-2 shrink-0 ml-2">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 px-3 py-1 text-right shadow-2xs">
          <p className="text-[11px] font-mono font-bold text-[#1677FF] dark:text-blue-400">
            {shopIdentifier}
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[140px]">
            {shopDisplayName}
          </p>
        </div>
      </div>
    </div>
  );
}

