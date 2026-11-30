"use client";

import React from "react";
import { FiAlertCircle, FiX } from "react-icons/fi";

interface WorkAbandonmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  reason: string;
  onReasonChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  isSubmitting: boolean;
}

export default function WorkAbandonmentModal({
  isOpen,
  onClose,
  reason,
  onReasonChange,
  onSubmit,
  isSubmitting,
}: WorkAbandonmentModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] bg-black/50 flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 dark:border-slate-800 p-4 sm:p-6 animate-in fade-in zoom-in-95 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <h3 className="text-sm sm:text-base font-bold text-rose-600 flex items-center gap-2">
            <FiAlertCircle className="w-5 h-5 shrink-0" />
            <span>Cancel / Abandon Order</span>
          </h3>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer shrink-0"
          >
            <FiX className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Cancelling or abandoning an accepted order requires a mandatory reason. Per platform policy, customer payment hold will be unlocked for 100% refund, and this cancellation will be submitted for Admin Review. An Admin-configured penalty may be debited from the shop wallet upon review.
          </p>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Cancellation Reason <span className="text-rose-500">*</span>
            </label>
            <textarea
              value={reason}
              onChange={(e) => onReasonChange(e.target.value)}
              placeholder="e.g. Citizen Aadhaar biometric authentication failed at state revenue portal; unresolvable demographic mismatch on documents."
              rows={4}
              required
              minLength={10}
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs outline-none focus:border-rose-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="rounded-xl bg-amber-50 p-3 border border-amber-200 text-[11px] text-amber-800 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-300">
            ⚠ Note: Customer funds are unlocked for withdrawal/refund. Any shop penalty follows the Admin-configured policy under Admin review and is kept separate from customer refunds.
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 min-h-[42px] flex items-center justify-center cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !reason.trim()}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50 min-h-[42px] flex items-center justify-center cursor-pointer"
            >
              {isSubmitting ? "Cancelling..." : "Confirm Cancellation"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
