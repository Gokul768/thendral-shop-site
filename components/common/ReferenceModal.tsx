"use client";

import { useUIStore } from "@/store/ui.store";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FiX, FiFileText, FiArrowRight } from "react-icons/fi";

interface Props {
  open: boolean;
  onCancel: () => void;
  onClose: () => void;
  onConfirm: (refId: string, file: File) => Promise<void>;
  title?: string;
  placeholder?: string;
  showCloseButton?: boolean;
  serviceName?: string;
  customerName?: string;
  amount?: number;
}

export function ReferenceIdModal({
  open,
  onCancel,
  onConfirm,
  title = "Complete & Mark as Applied",
  placeholder = "Enter reference number (e.g. 154525544)",
  showCloseButton = true,
  serviceName,
  customerName,
  amount,
}: Props) {
  const [refId, setRefId] = useState("");
  const [slip, setSlip] = useState<File | null>(null);
  const [slipError, setSlipError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { openModal, closeModal } = useUIStore();

  useEffect(() => {
    if (open) {
      setRefId("");
      setSlip(null);
      setSlipError("");
      openModal();
    }
    return () => closeModal();
  }, [open, openModal, closeModal]);

  if (!open) return null;

  const handleSubmit = async () => {
    if (submitting) return;
    if (!refId.trim()) {
      toast.error("Enter the acknowledgment number");
      return;
    }
    if (!slip) {
      setSlipError("Acknowledgment slip is required");
      return;
    }
    setSubmitting(true);
    try {
      if (!slip) {
        setSlipError("Acknowledgment slip is required");
        return;
      }
      await onConfirm(refId.trim(), slip);
      setRefId("");
      setSlip(null);
      onCancel();
    } catch {
      // The request handler reports the failure and leaves this dialog open.
    } finally {
      setSubmitting(false);
    }
  };

  const fee = Number.isFinite(amount) ? `₹${Number(amount).toFixed(2)}` : null;

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overscroll-none animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-[560px] max-h-[90vh] overflow-y-auto border border-slate-200/90 dark:border-slate-800 animate-in zoom-in-95 duration-150 overflow-hidden">
        <div className="flex items-start justify-between gap-3 px-5 pt-5">
          <div className="flex items-start gap-3">
            <span className="h-9 w-9 rounded-xl bg-blue-50 text-[#1677FF] dark:bg-blue-950/60 dark:text-blue-300 flex items-center justify-center shrink-0">
              <FiFileText className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Enter the acknowledgment number and attach the slip. Both are sent together.</p>
            </div>
          </div>
          {showCloseButton && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Close"
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded-lg transition"
            >
              <FiX className="w-5 h-5" />
            </button>
          )}
        </div>

        {(serviceName || customerName || fee) && (
          <p className="px-5 mt-4 text-sm text-slate-600 dark:text-slate-300">
            {serviceName && <><span className="text-slate-400 dark:text-slate-400">Service</span> <span className="font-semibold text-slate-900 dark:text-white">{serviceName}</span></>}
            {customerName && <> <span className="text-slate-300 dark:text-slate-600">·</span> <span className="text-slate-400 dark:text-slate-400">Citizen</span> <span className="font-medium text-slate-900 dark:text-white">{customerName}</span></>}
            {fee && <> <span className="text-slate-300 dark:text-slate-600">·</span> <span className="text-slate-400 dark:text-slate-400">Fee</span> <span className="font-semibold text-[#1677FF] dark:text-blue-400">{fee}</span></>}
          </p>
        )}

        <div className="px-5 py-4">
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-750 bg-slate-50/40 dark:bg-slate-850/60 p-4">
            <p className="text-[10px] font-semibold tracking-[0.14em] text-slate-400 dark:text-slate-500 text-center">STATUS PROGRESSION</p>
            <div className="mt-3 flex items-center justify-center gap-4 text-sm">
              <div className="text-center">
                <p className="text-[11px] text-amber-500 font-semibold">CURRENT STATE</p>
                <p className="font-semibold text-slate-800 dark:text-white">Processing</p>
              </div>
              <div className="text-[#1677FF] dark:text-blue-400 text-center">
                <FiArrowRight className="w-4 h-4 mx-auto" />
                <p className="text-[10px] font-semibold">APPLY</p>
              </div>
              <div className="text-center">
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">TARGET STATE</p>
                <p className="font-semibold text-emerald-700 dark:text-emerald-300">Applied</p>
              </div>
            </div>
          </div>

          <label className="mt-4 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Acknowledgment number <span className="text-rose-500">*</span>
          </label>
          <input
            value={refId}
            onChange={(e) => setRefId(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder={placeholder}
            autoFocus
            className="mt-2 w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-xl px-3 py-2.5 text-sm outline-none focus:border-[#1677FF] focus:ring-2 focus:ring-[#1677FF]/20 transition"
          />

          <label className="mt-4 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Acknowledgment slip <span className="text-rose-500">*</span>
          </label>
          <div className="mt-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-850/40 p-3.5">
            <label className="inline-flex items-center justify-center min-h-10 px-3.5 py-2 rounded-xl bg-[#1677FF] hover:bg-[#0E63D8] text-white text-sm font-semibold shadow-xs cursor-pointer transition">
              {slip ? "Replace slip" : "Choose slip"}
              <input
                type="file"
                accept="image/*,.pdf,application/pdf"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  e.target.value = "";
                  setSlip(file);
                  setSlipError(file ? "" : "Acknowledgment slip is required");
                }}
                className="sr-only"
              />
            </label>
            <p className="mt-2 text-sm text-slate-700 dark:text-slate-200 break-all font-medium">
              {slip ? `Selected on this device: ${slip.name}` : "No file selected."}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">PDF or image. Required with the acknowledgment number.</p>
          </div>
          {slipError && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{slipError}</p>}
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 px-5 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/80">
          <button
            type="button"
            onClick={onCancel}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!refId.trim() || !slip || submitting}
            className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl bg-[#1677FF] hover:bg-[#0E63D8] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-xs disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
          >
            {submitting ? "Submitting..." : "Submit acknowledgment number"}
            <FiArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
