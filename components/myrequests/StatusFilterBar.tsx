"use client";

import { ServiceRequest } from "@/types/myrequest";
import { FiClock, FiCheckCircle, FiCheck, FiXCircle, FiPackage } from "react-icons/fi";

export type StatusFilterType = ServiceRequest["status"] | "all" | "upcoming" | "taken";
export type StatusFilterChannel = "online" | "direct_visit";

const TAKEN_STATUSES = new Set<ServiceRequest["status"]>([
  "accepted",
  "pending",
  "active",
  "in_progress",
  "applied",
  "acknowledgment_sent",
  "completed",
]);

export function matchesTakenFilter(
  request: ServiceRequest,
  _channel: StatusFilterChannel = "online",
): boolean {
  if (
    request.status === "upcoming" ||
    request.status === "rejected" ||
    (request.status as string) === "needs_reassignment" ||
    Boolean(request.unassigned_at) ||
    request.unserved_reason === "unassigned_by_shop"
  ) {
    return false;
  }
  return TAKEN_STATUSES.has(request.status);
}

export function matchesUpcomingFilter(
  request: ServiceRequest,
  channel: StatusFilterChannel = "online",
): boolean {
  if (channel === "direct_visit") {
    return request.status === "upcoming";
  }
  return request.status === "upcoming" || request.status === "accepted";
}

interface StatusFilterBarProps {
  filterStatus: StatusFilterType;
  setFilterStatus: (status: StatusFilterType) => void;
  setCurrentPage: (page: number) => void;
  requests: ServiceRequest[];
  channel?: StatusFilterChannel;
}

export default function StatusFilterBar({
  filterStatus,
  setFilterStatus,
  setCurrentPage,
  requests,
  channel = "online",
}: StatusFilterBarProps) {
  const isOnline = channel === "online";
  const statusCounts = {
    all: requests.length,
    upcoming: requests.filter((r) => matchesUpcomingFilter(r, channel)).length,
    taken: requests.filter((r) => matchesTakenFilter(r, channel)).length,
    active: requests.filter((r) => r.status === "active" || r.status === "in_progress").length,
    applied: requests.filter((r) => r.status === "applied" || r.status === "acknowledgment_sent").length,
    completed: requests.filter((r) => r.status === "completed").length,
    rejected: requests.filter((r) => r.status === "rejected").length,
  };

  // Main operational workflow stages (All Orders & Pending removed per request)
  const stageFilters = isOnline
    ? [
        {
          id: "upcoming" as const,
          label: "Upcoming",
          count: statusCounts.upcoming,
          icon: FiClock,
          highlight: statusCounts.upcoming > 0,
        },
        {
          id: "active" as const,
          label: "Processing",
          count: statusCounts.active,
          icon: FiClock,
        },
        {
          id: "applied" as const,
          label: "Applied",
          count: statusCounts.applied,
          icon: FiCheckCircle,
        },
        {
          id: "completed" as const,
          label: "Completed",
          count: statusCounts.completed,
          icon: FiCheck,
        },
        {
          id: "taken" as const,
          label: "All Taken",
          count: statusCounts.taken,
          icon: FiPackage,
        },
      ]
    : [
        {
          id: "taken" as const,
          label: "Taken Orders",
          count: statusCounts.taken,
          icon: FiPackage,
          highlight: true,
        },
        {
          id: "active" as const,
          label: "Processing",
          count: statusCounts.active,
          icon: FiClock,
        },
        {
          id: "applied" as const,
          label: "Applied",
          count: statusCounts.applied,
          icon: FiCheckCircle,
        },
        {
          id: "completed" as const,
          label: "Completed",
          count: statusCounts.completed,
          icon: FiCheck,
        },
      ];

  return (
    <div className="w-full min-w-0 mb-4">
      <div
        data-horizontal-scroll="true"
        className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {stageFilters.map((tab) => {
          const isSelected = filterStatus === tab.id;
          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setFilterStatus(tab.id);
                setCurrentPage(1);
              }}
              style={{ whiteSpace: "nowrap" }}
              className={`flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-2 text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1677FF] sm:text-sm transition-colors ${
                isSelected
                  ? "border-[#1677FF] bg-[#1677FF] text-white shadow-xs"
                  : tab.highlight && statusCounts.taken > 0
                  ? "border-blue-200 bg-blue-50/50 text-blue-800 hover:border-blue-300 hover:bg-blue-100/50 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-300"
                  : "border-slate-200 bg-white text-slate-700 hover:border-[#1677FF]/40 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              {Icon && <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? "text-white" : tab.highlight ? "text-blue-600 dark:text-blue-400" : "text-slate-500"}`} />}
              <span className="whitespace-nowrap shrink-0" style={{ whiteSpace: "nowrap" }}>{tab.label}</span>
              <span
                style={{ whiteSpace: "nowrap" }}
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  isSelected
                    ? "bg-blue-400/30 text-white"
                    : tab.highlight
                    ? "bg-blue-200/60 dark:bg-blue-900/50 text-blue-900 dark:text-blue-200"
                    : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}

        {/* Visual Divider: Separates Active/Taken from Rejected Section */}
        <div className="h-6 w-[1px] bg-slate-200 dark:bg-slate-700 mx-1 shrink-0" />

        {/* Separate Rejected Section */}
        <button
          type="button"
          onClick={() => {
            setFilterStatus("rejected");
            setCurrentPage(1);
          }}
          style={{ whiteSpace: "nowrap" }}
          className={`flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-2 text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 sm:text-sm transition-colors ${
            filterStatus === "rejected"
              ? "border-rose-500 bg-rose-600 text-white shadow-xs"
              : "border-rose-200/90 bg-rose-50/60 text-rose-700 hover:border-rose-400 hover:bg-rose-100/60 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
          }`}
          title="View Rejected & Cancelled Requests"
        >
          <FiXCircle className={`w-3.5 h-3.5 shrink-0 ${filterStatus === "rejected" ? "text-white" : "text-rose-600 dark:text-rose-400"}`} />
          <span className="whitespace-nowrap shrink-0" style={{ whiteSpace: "nowrap" }}>Rejected &amp; Cancelled</span>
          <span
            style={{ whiteSpace: "nowrap" }}
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
              filterStatus === "rejected"
                ? "bg-rose-800/40 text-white"
                : "bg-rose-100 dark:bg-rose-900/50 text-rose-800 dark:text-rose-200"
            }`}
          >
            {statusCounts.rejected}
          </span>
        </button>
      </div>
    </div>
  );
}
