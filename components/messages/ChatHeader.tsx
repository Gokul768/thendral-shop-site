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
      fromUrl?: string | null;
      onBackToSource?: () => void;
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
      fromUrl?: string | null;
      onBackToSource?: () => void;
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
      serviceName,
      isOnline,
      showOrderPanel,
      onToggleOrderPanel,
      fromUrl,
      onBackToSource,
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
      <div className="shrink-0 min-h-[56px] flex items-center justify-between border-b border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 sm:px-4 py-1.5 pt-[calc(var(--tb-safe-top,0px)+8px)] md:py-2 md:pt-2 z-20 sticky top-0">
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={fromUrl && onBackToSource ? onBackToSource : onBack}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-800 hover:bg-slate-100 hover:text-[#1677FF] dark:text-slate-100 dark:hover:bg-slate-800 dark:hover:text-white active:scale-95 md:hidden cursor-pointer shrink-0 transition-colors"
            title={fromUrl ? "Back to Customer Details" : "Back to conversation list"}
            aria-label={fromUrl ? "Back to Customer Details" : "Back to conversation list"}
          >
            <FiArrowLeft className="h-5 w-5" />
          </button>

          {/* Profile avatar with online indicator */}
          <div className="relative shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 dark:bg-slate-800 text-[#0E63D8] dark:text-blue-200 text-sm font-extrabold border border-blue-200/60 dark:border-slate-600 shadow-2xs">
              {initials}
            </div>
            {isOnline && (
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500 dark:border-[#1677FF] ring-1 ring-emerald-500/20" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
              {customerName}
            </h2>
            <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500 dark:text-slate-300">
              {serviceName || "Customer"}
            </p>

            {isOnline && (
              <div className="flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-200 font-semibold leading-tight">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span>Online</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Action Icons: Back to Order (if fromUrl) + Phone Call + Order Info */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 ml-1.5">
          {fromUrl && (
            <button
              type="button"
              onClick={onBackToSource || onBack}
              className="inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl border border-blue-200 dark:border-white/30 bg-blue-50/90 dark:bg-white/20 text-xs font-bold text-[#0E63D8] dark:text-white hover:bg-blue-100 dark:hover:bg-white/30 transition-colors shadow-2xs cursor-pointer mr-0.5"
              title="Return to Customer Details view"
              aria-label="Back to Customer Details"
            >
              <FiArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Back to Order</span>
              <span className="sm:hidden">Back</span>
            </button>
          )}
          {cleanPhone ? (
            <a
              href={`tel:${cleanPhone}`}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 dark:border-slate-600 text-slate-700 hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200 dark:text-slate-100 dark:hover:bg-slate-800 dark:hover:text-white transition-colors shadow-2xs"
              title={`Call ${customerPhone}`}
              aria-label={`Call ${customerName}`}
            >
              <FiPhone className="h-4 w-4" />
            </a>
          ) : (
            <button
              type="button"
              onClick={handlePhoneClick}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200/60 dark:border-slate-700 text-slate-300 dark:text-slate-500 transition-colors cursor-pointer"
              title="Phone number unavailable"
              aria-label="Customer phone number unavailable"
            >
              <FiPhone className="h-4 w-4 opacity-40" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleOrderPanel}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-full border transition-colors cursor-pointer shadow-2xs ${
              showOrderPanel
                ? "bg-blue-50 text-[#1677FF] border-blue-200 dark:bg-white dark:text-[#1677FF] dark:border-white"
                : "border-slate-200 dark:border-slate-600 text-slate-700 hover:bg-blue-50 hover:text-[#1677FF] hover:border-blue-200 dark:text-slate-100 dark:hover:bg-slate-800 dark:hover:text-white dark:hover:border-slate-500"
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
  const { subject, category, status, shopIdentifier, shopDisplayName, fromUrl, onBackToSource } = props;

  return (
    <div className="shrink-0 min-h-[56px] flex items-center justify-between border-b border-slate-200/80 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 sm:px-4 py-1.5 pt-[calc(var(--tb-safe-top,0px)+8px)] md:py-2 md:pt-2 z-20 sticky top-0">
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
        <button
          type="button"
          onClick={fromUrl && onBackToSource ? onBackToSource : onBack}
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-800 hover:bg-slate-100 hover:text-[#0E63D8] dark:text-slate-100 dark:hover:bg-slate-800 active:scale-95 md:hidden cursor-pointer shrink-0 transition-colors"
          title={fromUrl ? "Back to previous view" : "Back to tickets list"}
          aria-label={fromUrl ? "Back to previous view" : "Back to tickets list"}
        >
          <FiArrowLeft className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
        </button>

        <div className="flex h-8 w-8 sm:h-9.5 sm:w-9.5 items-center justify-center rounded-xl bg-gradient-to-tr from-[#1677FF] to-[#0E63D8] dark:bg-white/20 dark:border dark:border-white/30 text-white shadow-2xs shrink-0">
          <FiShield className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <h2 className="truncate text-xs sm:text-sm md:text-base font-extrabold text-slate-900 dark:text-white">
              Admin Support
            </h2>
            <span
              className={`hidden md:inline-block truncate rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${getCategoryBadgeClass(
                category
              )}`}
            >
              {category}
            </span>
            <span className="hidden md:inline capitalize text-[10px] text-slate-500 dark:text-blue-100 font-medium">
              ({status.replace("_", " ")})
            </span>
          </div>

          <p className="hidden md:block truncate text-xs text-slate-600 dark:text-blue-100 font-medium mt-0.5">
            {subject}
          </p>
        </div>
      </div>

      <div className="hidden sm:flex items-center gap-2 shrink-0 ml-2">
        <div className="rounded-xl border border-slate-200 dark:border-white/25 bg-slate-50 dark:bg-white/15 px-3 py-1 text-right shadow-2xs">
          <p className="text-[11px] font-mono font-bold text-[#0E63D8] dark:text-white">
            {shopIdentifier}
          </p>
          <p className="text-[10px] text-slate-500 dark:text-blue-100 truncate max-w-[140px]">
            {shopDisplayName}
          </p>
        </div>
      </div>
    </div>
  );
}

