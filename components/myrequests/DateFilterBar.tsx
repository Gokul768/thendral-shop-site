"use client";

import { FiCalendar, FiClock, FiX } from "react-icons/fi";

export type DateFilterType = "all" | "today" | "yesterday" | "last7days" | "last30days" | "custom";

export const DATE_FILTER_PRESETS: { key: DateFilterType; label: string }[] = [
  { key: "all", label: "All Dates" },
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "last7days", label: "Last 7 Days" },
  { key: "last30days", label: "Last 30 Days" },
  { key: "custom", label: "Custom Date" },
];

interface DateFilterBarProps {
  dateFilter: DateFilterType;
  setDateFilter: (filter: DateFilterType) => void;
  customDate: string; // YYYY-MM-DD
  setCustomDate: (date: string) => void;
  matchingCount?: number;
  setCurrentPage?: (page: number) => void;
}

export default function DateFilterBar({
  dateFilter,
  setDateFilter,
  customDate,
  setCustomDate,
  matchingCount,
  setCurrentPage,
}: DateFilterBarProps) {
  const handleFilterSelect = (filter: DateFilterType) => {
    setDateFilter(filter);
    if (setCurrentPage) {
      setCurrentPage(1);
    }
  };

  const handleCustomDateChange = (date: string) => {
    setCustomDate(date);
    if (setCurrentPage) {
      setCurrentPage(1);
    }
  };

  const getFilterDescription = () => {
    switch (dateFilter) {
      case "today":
        return "Showing orders placed today";
      case "yesterday":
        return "Showing orders placed yesterday";
      case "last7days":
        return "Showing orders placed in the last 7 days";
      case "last30days":
        return "Showing orders placed in the last 30 days";
      case "custom":
        return customDate ? `Showing orders placed on ${customDate}` : "Select a specific date";
      case "all":
      default:
        return "Showing orders across all dates";
    }
  };

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3 sm:p-4 mb-4 shadow-2xs space-y-3">
      {/* Top row: Label + Description + Optional Reset */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-4 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-[11px]">
            <FiCalendar className="w-3.5 h-3.5 text-[#1677FF]" />
            Date Range
          </span>
          <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">•</span>
          <span className="text-slate-600 dark:text-slate-300 font-medium">
            {getFilterDescription()}
          </span>
        </div>

        {matchingCount !== undefined && (
          <span className="text-slate-500 dark:text-slate-400 text-[11px] font-medium self-start sm:self-auto">
            {matchingCount} {matchingCount === 1 ? "order" : "orders"} matching
          </span>
        )}
      </div>

      {/* Preset Buttons & Custom Calendar Control */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        {/* Preset Pills */}
        <div
          data-horizontal-scroll="true"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden min-w-0 flex-1"
        >
          {DATE_FILTER_PRESETS.map((preset) => {
            const isSelected = dateFilter === preset.key;
            return (
              <button
                key={preset.key}
                type="button"
                onClick={() => handleFilterSelect(preset.key)}
                style={{ whiteSpace: "nowrap" }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 min-h-[34px] flex items-center gap-1.5 ${
                  isSelected
                    ? "bg-[#1677FF] text-white shadow-2xs"
                    : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300"
                }`}
              >
                {preset.key === "custom" && <FiCalendar className="w-3.5 h-3.5 shrink-0" />}
                <span className="whitespace-nowrap shrink-0" style={{ whiteSpace: "nowrap" }}>{preset.label}</span>
              </button>
            );
          })}
        </div>

        {/* Custom Date Input (Active when "custom" is selected) */}
        {dateFilter === "custom" && (
          <div className="flex items-center gap-2 p-1.5 px-3 rounded-xl bg-blue-50/70 border border-blue-200 dark:bg-blue-950/40 dark:border-blue-900 shrink-0 self-start sm:self-auto animate-in fade-in duration-150">
            <FiClock className="w-3.5 h-3.5 text-[#1677FF] shrink-0" />
            <label htmlFor="custom-order-date" className="text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
              Pick Date:
            </label>
            <input
              id="custom-order-date"
              type="date"
              value={customDate}
              onChange={(e) => handleCustomDateChange(e.target.value)}
              max={new Date().toLocaleDateString("en-CA")}
              className="text-xs py-1 px-2 rounded-lg border border-blue-300 bg-white dark:bg-slate-900 dark:border-slate-700 text-slate-900 dark:text-white font-medium outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
            />
            {customDate && (
              <button
                type="button"
                onClick={() => handleFilterSelect("all")}
                title="Clear date filter"
                aria-label="Clear date filter"
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer rounded-md"
              >
                <FiX className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
