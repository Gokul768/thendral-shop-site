"use client";

import { useUIStore } from "@/store/ui.store";
import { useEffect } from "react";
import { FiX, FiRefreshCw, FiArrowRight } from "react-icons/fi";

interface Props {
  open: boolean;
  title?: string;
  description: string;
  confirmText?: string;
  rejectText?: string;
  currentLabel?: string;
  targetLabel?: string;
  onClose: () => void;
  onReject: () => void;
  onConfirm: () => void;
  showCloseButton?: boolean;
  variant?: "default" | "danger";
}

export default function ConfirmStatusModal({
  open,
  title = "Update Request Status",
  description,
  confirmText = "Confirm & Start Processing",
  rejectText = "Cancel",
  currentLabel = "Upcoming",
  targetLabel = "In Processing",
  onClose,
  onReject,
  onConfirm,
  showCloseButton = true,
  variant = "default",
}: Props) {
  const { openModal, closeModal } = useUIStore();

  useEffect(() => {
    if (open) {
      openModal();
      document.body.style.overflow = "hidden";
      document.body.style.touchAction = "none";
    }
    return () => {
      closeModal();
      document.body.style.overflow = "";
      document.body.style.touchAction = "";
    };
  }, [open, openModal, closeModal]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-[9999] flex items-center justify-center p-4 overscroll-none animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-[520px] border border-slate-200/90 dark:border-slate-800 animate-in zoom-in-95 duration-150 overflow-hidden">
        <div className="flex items-start justify-between gap-3 px-5 pt-5">
          <div className="flex items-start gap-3">
            <span className="h-9 w-9 rounded-xl bg-blue-50 text-[#1677FF] dark:bg-blue-950/60 dark:text-blue-400 flex items-center justify-center shrink-0">
              <FiRefreshCw className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{description}</p>
            </div>
          </div>
          {showCloseButton && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded-lg transition"
            >
              <FiX className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="px-5 py-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-750 p-4 bg-slate-50/30 dark:bg-slate-850/40">
            <p className="text-[10px] font-semibold tracking-[0.14em] text-slate-400 dark:text-slate-500 text-center">STATUS PROGRESSION</p>
            <div className="mt-3 flex items-stretch justify-center gap-2">
              <div className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-3">
                <p className="text-[11px] text-slate-400">Current</p>
                <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-white break-words">{currentLabel}</p>
              </div>
              <div className="shrink-0 self-center text-center text-[#1677FF] dark:text-blue-400">
                <FiArrowRight className="w-4 h-4 mx-auto" />
              </div>
              <div className="flex-1 min-w-0 rounded-xl border border-blue-200/80 bg-blue-50/70 dark:border-blue-900/50 dark:bg-blue-950/40 px-3 py-3">
                <p className="text-[11px] text-blue-500/80 dark:text-blue-400">Next</p>
                <p className="mt-1 text-sm font-semibold text-[#1677FF] dark:text-blue-300 break-words">{targetLabel}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 px-5 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/80">
          <button
            type="button"
            onClick={onReject}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            {rejectText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl text-sm font-semibold text-white inline-flex items-center gap-2 shadow-xs transition cursor-pointer ${
              variant === "danger"
                ? "bg-red-600 hover:bg-red-700"
                : "bg-[#1677FF] hover:bg-[#0E63D8]"
            }`}
          >
            {confirmText}
            <FiArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
