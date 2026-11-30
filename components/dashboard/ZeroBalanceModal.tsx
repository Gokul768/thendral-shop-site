"use client";

import { useEffect } from "react";
import { FiCreditCard, FiX, FiInfo } from "react-icons/fi";

interface ZeroBalanceModalProps {
  open: boolean;
  onDismiss: () => void;
  minRequiredBalance?: number | null;
}

export default function ZeroBalanceModal({
  open,
  onDismiss,
  minRequiredBalance = null,
}: ZeroBalanceModalProps) {
  // Close on Escape key
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onDismiss]);

  if (!open) return null;

  const formattedMin =
    typeof minRequiredBalance === "number" && minRequiredBalance > 0
      ? `₹${minRequiredBalance.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="zero-balance-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3.5 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onDismiss}
    >
      <div
        className="relative flex flex-col w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1677FF] dark:text-blue-400 shrink-0 border border-blue-100 dark:border-blue-900">
              <FiCreditCard className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3
                id="zero-balance-title"
                className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate"
              >
                Wallet Balance Notice
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                Operating balance information
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close dialog"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer shrink-0"
          >
            <FiX className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 space-y-4">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60 p-4 text-center">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
              Current Operating Balance
            </span>
            <span className="text-3xl font-black tracking-tight text-slate-900 dark:text-white tabular-nums">
              ₹0.00
            </span>
            {formattedMin && (
              <span className="text-xs text-slate-500 dark:text-slate-400 block mt-1.5">
                Minimum operating buffer: <strong className="text-slate-700 dark:text-slate-300">{formattedMin}</strong>
              </span>
            )}
          </div>

          <div className="flex items-start gap-2.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 p-3 text-xs text-blue-900 dark:text-blue-200 leading-relaxed">
            <FiInfo className="w-4 h-4 text-[#1677FF] dark:text-blue-400 shrink-0 mt-0.5" />
            <p>
              Your shop operating balance is currently <strong>₹0.00</strong>. You can freely explore the portal and dashboard. When you are ready to claim and process customer service orders, you can visit the Wallet to add funds.
            </p>
          </div>
        </div>

        {/* Action Button: Simple OK / Got it to dismiss without pressure or navigation */}
        <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
          <button
            type="button"
            onClick={onDismiss}
            className="w-full inline-flex items-center justify-center min-h-[42px] px-5 py-2.5 rounded-xl bg-[#1677FF] hover:bg-[#1366db] active:scale-[0.99] text-white font-bold text-sm shadow-sm transition-all cursor-pointer"
          >
            OK, Got it
          </button>
        </div>
      </div>
    </div>
  );
}
