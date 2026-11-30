"use client";

import { useUIStore } from "@/store/ui.store";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FiAlertCircle, FiCheck, FiClock, FiFileText, FiShield, FiX } from "react-icons/fi";

interface Props {
  open: boolean;
  onClose: () => void;
  onCancel: () => void;
  onConfirm: (reason: string) => Promise<void> | void;
}

const REASON_PRESETS_CANCELLATION = [
  "Customer unreachable / no response after multiple attempts",
  "Customer documents / biometric details mismatch",
  "Government portal / scheme system technical downtime",
  "Counter service outside operational scope",
  "Incorrect details submitted by customer",
  "Other operational constraint",
] as const;

const REASON_PRESETS_PRE_ACCEPTANCE = [
  "Counter at full capacity / high active workload",
  "Required biometric / hardware device temporarily unavailable",
  "Service requirements outside counter capability",
  "Requested time slot or turnaround window unavailable",
  "Citizen uploaded documents incomplete / unclear",
  "Other operational reason",
] as const;

export default function RejectReasonModal({
  open,
  onClose,
  onCancel,
  onConfirm,
  customerName,
  serviceName,
  mode = "cancellation",
}: Props & {
  orderId?: string;
  customerName?: string;
  serviceName?: string;
  mode?: "cancellation" | "pre_acceptance";
}) {
  const isPreAcceptance = mode === "pre_acceptance";
  const presets = isPreAcceptance ? REASON_PRESETS_PRE_ACCEPTANCE : REASON_PRESETS_CANCELLATION;
  const [selectedPreset, setSelectedPreset] = useState<string>(presets[0]);
  const [customDetail, setCustomDetail] = useState("");
  const [workProgress, setWorkProgress] = useState("");
  const [loading, setLoading] = useState(false);
  const { openModal, closeModal } = useUIStore();

  useEffect(() => {
    setSelectedPreset(presets[0]);
  }, [mode]);

  useEffect(() => {
    if (open) openModal();
    return () => closeModal();
  }, [open, openModal, closeModal]);

  if (!open) return null;

  const handleSubmit = async () => {
    const fullReason = customDetail.trim()
      ? `${selectedPreset} — ${customDetail.trim()}${!isPreAcceptance && workProgress.trim() ? ` [Progress: ${workProgress.trim()}]` : ""}`
      : `${selectedPreset}${!isPreAcceptance && workProgress.trim() ? ` [Progress: ${workProgress.trim()}]` : ""}`;

    setLoading(true);
    try {
      await onConfirm(fullReason);
      setCustomDetail("");
      setWorkProgress("");
      onClose();
    } catch (err) {
      toast.error(isPreAcceptance ? "Failed to decline broadcast request" : "Failed to submit cancellation review case");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] bottom-18 md:bottom-0 bg-black/50 overscroll-none flex items-end md:items-center justify-center backdrop-blur-xs p-0 md:p-4">
      {/* Container */}
      <div className="w-full md:max-w-xl bg-white dark:bg-slate-900 rounded-t-2xl md:rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[92vh] overflow-y-auto animate-in slide-in-from-bottom duration-200">
        {/* Mobile Drag Handle */}
        <div className="md:hidden w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto my-3" />

        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                isPreAcceptance ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" : "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
              }`}>
                !
              </span>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {isPreAcceptance ? "Decline Broadcast Request" : "Unable to Complete Service"}
              </h3>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {isPreAcceptance
                ? "Decline this incoming service request to release and rebroadcast it to other eligible network shops."
                : "Submit cancellation case for Admin Review and Customer Refund resolution."}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
          >
            <FiX className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4 text-xs">
          {/* Order Snapshot if available */}
          {(serviceName || customerName) && (
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Target Request</span>
              <p className="mt-0.5 font-bold text-slate-900 dark:text-white truncate">
                {serviceName}
              </p>
              <p className="text-[11px] text-slate-500">
                Customer: {customerName}
              </p>
            </div>
          )}

          {/* Lifecycle Progression Tracker */}
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-3.5 dark:border-slate-800 dark:bg-slate-900/40">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              {isPreAcceptance ? "Broadcast Lifecycle Flow" : "Cancellation Lifecycle Stages"}
            </p>
            <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
              {isPreAcceptance ? (
                <>
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-amber-900 font-bold dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
                    <FiClock className="mx-auto mb-1 h-3.5 w-3.5" />
                    1. Declined
                    <p className="text-[9px] font-normal text-amber-700 dark:text-amber-300">Shop Passed</p>
                  </div>
                  <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-2 text-blue-900 font-medium dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200">
                    <FiShield className="mx-auto mb-1 h-3.5 w-3.5 text-blue-600" />
                    2. Rebroadcast
                    <p className="text-[9px] text-blue-600 dark:text-blue-400">Network Active</p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <FiCheck className="mx-auto mb-1 h-3.5 w-3.5 text-slate-400" />
                    3. Reassigned
                    <p className="text-[9px] text-slate-400">Nearby Shop</p>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-2 text-amber-900 font-bold dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
                    <FiClock className="mx-auto mb-1 h-3.5 w-3.5" />
                    1. Under Review
                    <p className="text-[9px] font-normal text-amber-700 dark:text-amber-300">Case Submitted</p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <FiShield className="mx-auto mb-1 h-3.5 w-3.5 text-slate-400" />
                    2. Admin Decision
                    <p className="text-[9px] text-slate-400">Approve or Waive</p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <FiCheck className="mx-auto mb-1 h-3.5 w-3.5 text-slate-400" />
                    3. Ledger Post
                    <p className="text-[9px] text-slate-400">Customer 100% Refund</p>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Policy Protection Banner */}
          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3 text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
            <div className="flex items-start gap-2">
              <FiAlertCircle className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" />
              <p className="leading-relaxed">
                {isPreAcceptance ? (
                  <>
                    <strong>Zero penalty deduction:</strong> Declining an incoming broadcast before acceptance carries zero penalty or penalty point deduction. The citizen request is automatically returned to the broadcast pool for other nearby centers.
                  </>
                ) : (
                  <>
                    <strong>No immediate penalty deduction:</strong> Submitting this case flags the request for Admin review. If the delay was caused by third-party systems or customer inaction, the cancellation penalty is waived. Customer funds are queued for 100% refund separately.
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Reason Preset Dropdown */}
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {isPreAcceptance ? "Primary Reason for Declining" : "Primary Reason for Inability to Complete"}
            </label>
            <select
              value={selectedPreset}
              onChange={(e) => setSelectedPreset(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white outline-none focus:border-blue-500"
              disabled={loading}
            >
              {presets.map((preset) => (
                <option key={preset} value={preset}>
                  {preset}
                </option>
              ))}
            </select>
          </div>

          {/* Additional details */}
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Specific Explanatory Notes
            </label>
            <textarea
              value={customDetail}
              onChange={(e) => setCustomDetail(e.target.value)}
              placeholder={isPreAcceptance ? "Provide optional notes on counter availability or device state..." : "Provide exact details (e.g. portal error code, dates contacted, missing document name)..."}
              className="w-full min-h-[75px] p-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              disabled={loading}
            />
          </div>

          {/* Work / Progress Done (only for cancellation) */}
          {!isPreAcceptance && (
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Work Completed Prior to Cancellation (for partial fee evaluation)
              </label>
              <input
                type="text"
                value={workProgress}
                onChange={(e) => setWorkProgress(e.target.value)}
                placeholder="e.g. Form filled on portal; biometric step pending"
                className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white outline-none focus:border-blue-500"
                disabled={loading}
              />
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-3 p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 rounded-b-2xl">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="w-full sm:flex-1 py-2.5 min-h-[42px] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-xl font-semibold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center justify-center"
          >
            Go Back
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading}
            className={`w-full sm:flex-1 py-2.5 min-h-[42px] text-white font-semibold text-xs rounded-xl shadow-xs transition-colors cursor-pointer flex items-center justify-center ${
              isPreAcceptance ? "bg-amber-600 hover:bg-amber-700" : "bg-rose-600 hover:bg-rose-700"
            }`}
          >
            {loading ? "Processing…" : isPreAcceptance ? "Decline & Rebroadcast" : "Submit Cancellation Case"}
          </button>
        </div>
      </div>
    </div>
  );
}