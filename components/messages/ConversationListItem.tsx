"use client";

import { FiCheck, FiShield } from "react-icons/fi";
import { SupportCategory, SupportTicketStatus } from "@/types/chat";

export type ConversationListItemProps =
  | {
      kind: "customer";
      id: string;
      customerName: string;
      orderId: string;
      serviceName: string;
      time: string;
      lastMessage: string;
      lastSender?: "shop" | "customer" | "system";
      isOnline?: boolean;
      unreadCount: number;
      isSelected: boolean;
      status?: string;
      onClick: () => void;
    }
  | {
      kind: "admin";
      id: string;
      ticketId: string;
      subject: string;
      category: SupportCategory;
      status: SupportTicketStatus;
      time: string;
      lastMessage: string;
      lastSender: "shop" | "admin" | "system";
      unreadCount: number;
      isSelected: boolean;
      onClick: () => void;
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

function getStatusBadge(status: SupportTicketStatus) {
  switch (status) {
    case "open":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-[#1677FF] dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-400">
          <span className="h-1.5 w-1.5 rounded-full bg-[#1677FF]" />
          Open
        </span>
      );
    case "in_progress":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-400">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
          In Progress
        </span>
      );
    case "resolved":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-400">
          <FiCheck className="h-2.5 w-2.5" />
          Resolved
        </span>
      );
  }
}

export function ConversationListItem(props: ConversationListItemProps) {
  const { kind, isSelected, onClick, unreadCount, lastMessage, time } = props;
  const hasUnread = unreadCount > 0;

  if (kind === "customer") {
    const { customerName, serviceName, isOnline, status } = props;
    const initials = customerName
      .split(" ")
      .map((w) => w[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();

    // Determine status badge (matching Image 1 e.g. Paid, Filed, Confirmed)
    const isPaid =
      status === "paid" ||
      status === "applied" ||
      status === "completed" ||
      status === "acknowledgment_sent";
    const statusLabel =
      status === "completed"
        ? "Confirmed"
        : status === "applied" || status === "acknowledgment_sent"
        ? "Filed"
        : isPaid
        ? "✓ Paid"
        : null;

    return (
      <button
        type="button"
        onClick={onClick}
        className={`flex w-full items-start gap-3 p-3.5 sm:p-2.5 sm:w-[calc(100%-0.75rem)] sm:mx-1.5 sm:my-1 sm:rounded-xl text-left transition-all cursor-pointer border-b border-slate-100/90 dark:border-slate-800/80 sm:border-b-0 ${
          isSelected
            ? "bg-blue-50/80 dark:bg-blue-950/40 sm:border sm:border-blue-200/90 dark:sm:border-blue-800/80 shadow-xs sm:border-l-4 sm:border-l-[#1677FF]"
            : "hover:bg-slate-50 dark:hover:bg-slate-800/50 sm:border sm:border-transparent sm:hover:border-slate-200/70 dark:sm:hover:border-slate-800"
        }`}
      >
        {/* Avatar matching Image 1 */}
        <div className="relative shrink-0 mt-0.5">
          <div className="flex h-11 w-11 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-gradient-to-br from-blue-50 to-blue-100 dark:from-slate-800 dark:to-blue-950 text-[#1677FF] dark:text-blue-400 text-sm sm:text-xs font-extrabold shadow-2xs border border-blue-200/60 dark:border-blue-900/60">
            {initials}
          </div>
          {isOnline !== false && (
            <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500 dark:border-slate-900 ring-1 ring-emerald-500/20" />
          )}
        </div>

        {/* Content matching Image 1 */}
        <div className="min-w-0 flex-1">
          {/* Row 1: Name + Service Tag + Timestamp */}
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <span
                className={`truncate text-sm sm:text-xs ${
                  hasUnread
                    ? "font-extrabold text-slate-900 dark:text-white"
                    : "font-bold text-slate-800 dark:text-slate-200"
                }`}
              >
                {customerName}
              </span>
              <span className="shrink-0 rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate max-w-[120px]">
                {serviceName}
              </span>
            </div>
            <span
              className={`shrink-0 text-xs sm:text-[10px] font-mono tabular-nums ${
                hasUnread ? "font-bold text-[#1677FF] dark:text-blue-400" : "text-slate-400 font-normal"
              }`}
            >
              {time}
            </span>
          </div>

          {/* Row 2: Double checkmark + Last Message + (Unread badge OR Status badge) */}
          <div className="mt-1 flex items-center justify-between gap-2">
            <p
              className={`min-w-0 truncate text-xs sm:text-[11px] flex items-center ${
                hasUnread
                  ? "font-semibold text-slate-900 dark:text-white"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <span
                className={`font-bold text-xs mr-1 shrink-0 ${
                  statusLabel?.includes("Paid")
                    ? "text-emerald-500 dark:text-emerald-400"
                    : hasUnread
                    ? "text-[#1677FF] dark:text-blue-400"
                    : "text-slate-400"
                }`}
              >
                ✓✓
              </span>
              <span className="truncate">{lastMessage || "Click to open conversation"}</span>
            </p>

            {hasUnread ? (
              <span className="shrink-0 flex h-5 w-5 sm:h-4.5 sm:min-w-4.5 items-center justify-center rounded-full bg-[#1677FF] text-white text-[11px] sm:text-[10px] font-bold shadow-xs">
                {unreadCount}
              </span>
            ) : statusLabel ? (
              <span
                className={`shrink-0 text-[11px] sm:text-xs font-semibold ${
                  statusLabel.includes("Paid")
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                {statusLabel}
              </span>
            ) : null}
          </div>
        </div>
      </button>
    );
  }

  // Kind: "admin"
  const { ticketId, subject, category, status, lastSender } = props;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-start gap-3 p-3.5 sm:p-2.5 sm:w-[calc(100%-0.75rem)] sm:mx-1.5 sm:my-1 sm:rounded-xl text-left transition-all cursor-pointer border-b border-slate-100/90 dark:border-slate-800/80 sm:border-b-0 ${
        isSelected
          ? "bg-blue-50/80 dark:bg-blue-950/40 sm:border sm:border-blue-200/90 dark:sm:border-blue-800/80 shadow-xs sm:border-l-4 sm:border-l-[#1677FF]"
          : "hover:bg-slate-50 dark:hover:bg-slate-800/50 sm:border sm:border-transparent sm:hover:border-slate-200/70 dark:sm:hover:border-slate-800"
      }`}
    >
      <div className="relative shrink-0 mt-0.5">
        <div className="flex h-11 w-11 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-[#1677FF] to-[#3B82F6] text-white shadow-2xs">
          <FiShield className="h-5 w-5" />
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-1">
          <span className="font-mono text-[11px] font-bold text-[#1677FF] dark:text-blue-400">#{ticketId}</span>
          <span className="shrink-0 text-[10px] text-slate-400 font-mono">{time}</span>
        </div>

        <h3
          className={`mt-0.5 truncate text-xs ${
            hasUnread
              ? "font-bold text-slate-900 dark:text-white"
              : "font-semibold text-slate-800 dark:text-slate-200"
          }`}
        >
          {subject}
        </h3>

        <div className="mt-1 flex items-center justify-between gap-1">
          <span
            className={`inline-block truncate rounded-md border px-1.5 py-0.5 text-[9px] font-bold ${getCategoryBadgeClass(
              category
            )}`}
          >
            {category}
          </span>
          {getStatusBadge(status)}
        </div>

        <div className="mt-1 flex items-center justify-between gap-1.5">
          <p className="min-w-0 truncate text-[11px] text-slate-500 dark:text-slate-400">
            {lastSender === "shop" && <span className="font-bold text-[#1677FF] dark:text-blue-400 mr-1">You:</span>}
            {lastMessage}
          </p>
          {hasUnread && (
            <span className="shrink-0 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#1677FF] px-1 text-[9px] font-bold text-white shadow-2xs">
              {unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}
