"use client";

import { useUIStore } from "@/store/ui.store";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { FiX, FiShield, FiUser, FiCheck } from "react-icons/fi";

interface Props {
  open: boolean;
  onCancel: () => void;
  onConfirm: (otp: string) => Promise<void>;
  onClose: () => void;
  customerName?: string;
  customerPhone?: string;
  serviceName?: string;
  amount?: number;
}

export default function VerifyOTPModal({
  open,
  onCancel,
  onConfirm,
  customerName,
  customerPhone,
  serviceName,
  amount,
}: Props) {
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [submitting, setSubmitting] = useState(false);
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const { openModal, closeModal } = useUIStore();

  useEffect(() => {
    if (open) {
      setDigits(["", "", "", "", "", ""]);
      openModal();
      window.setTimeout(() => inputs.current[0]?.focus(), 0);
    }
    return () => closeModal();
  }, [open, openModal, closeModal]);

  if (!open) return null;

  const otp = digits.join("");

  const setDigit = (index: number, value: string) => {
    const clean = value.replace(/\D/g, "");
    if (!clean) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      return;
    }
    const chars = clean.slice(0, 6 - index).split("");
    setDigits((prev) => {
      const next = [...prev];
      chars.forEach((char, offset) => {
        if (index + offset < 6) next[index + offset] = char;
      });
      return next;
    });
    const focusAt = Math.min(index + chars.length, 5);
    inputs.current[focusAt]?.focus();
  };

  const handleVerify = async () => {
    if (submitting) return;
    const enteredOtp = otp.trim();
    if (enteredOtp.length < 6) {
      toast.error("Enter OTP");
      return;
    }
    setSubmitting(true);
    try {
      await onConfirm(enteredOtp);
      setDigits(["", "", "", "", "", ""]);
    } catch {
      // The caller reports the server result and decides whether to close.
    } finally {
      setSubmitting(false);
    }
  };

  const fee = Number.isFinite(amount) ? `₹${Number(amount).toFixed(2)}` : null;

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overscroll-none animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 w-full max-w-[760px] max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl border border-slate-200/90 dark:border-slate-800 grid md:grid-cols-2 animate-in zoom-in-95 duration-150 overflow-hidden">
        <div className="p-6 border-b md:border-b-0 md:border-r border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/20">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1677FF] bg-blue-50 dark:bg-blue-950/60 dark:text-blue-300 px-2.5 py-1 rounded-full border border-blue-100/60 dark:border-blue-900/40">
            <FiShield className="w-3.5 h-3.5" />
            e-Sevai Authorization
          </div>
          <h3 className="mt-4 text-xl font-semibold text-slate-900 dark:text-white">Verify Citizen OTP</h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Authentication required to proceed with citizen service request.</p>

          <div className="mt-5 rounded-xl border border-slate-200/80 dark:border-slate-750 p-3.5 bg-white dark:bg-slate-850">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-full bg-blue-50 dark:bg-blue-950/60 text-[#1677FF] dark:text-blue-300 flex items-center justify-center shrink-0">
                <FiUser className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {customerName || "Customer"}
                  <FiCheck className="inline w-3.5 h-3.5 ml-1 text-emerald-500" />
                </p>
                {customerPhone && <p className="text-xs text-slate-500 dark:text-slate-400">{customerPhone}</p>}
              </div>
            </div>
            {(serviceName || fee) && (
              <div className="mt-3 flex items-center justify-between text-sm text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-700/60">
                <span className="truncate pr-3">{serviceName}</span>
                {fee && <span className="font-semibold text-slate-900 dark:text-white">{fee}</span>}
              </div>
            )}
          </div>
          <p className="mt-4 text-[11px] text-slate-400 dark:text-slate-500">256-bit Encrypted Government Auth</p>
        </div>

        <div className="p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold tracking-wide text-[#1677FF] dark:text-blue-400">ONE-TIME PASSWORD</p>
                <h4 className="mt-1 text-base font-semibold text-slate-900 dark:text-white">Enter 6-digit verification code</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Sent via SMS to customer&apos;s registered mobile number</p>
              </div>
              <button
                type="button"
                onClick={onCancel}
                aria-label="Close"
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded-lg transition"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 flex gap-1.5 sm:gap-2">
              {digits.map((digit, index) => (
                <input
                  key={index}
                  ref={(node) => { inputs.current[index] = node; }}
                  value={digit}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  aria-label={`OTP digit ${index + 1}`}
                  className="h-11 sm:h-12 min-w-0 flex-1 max-w-12 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-center text-lg font-semibold text-slate-900 dark:text-white outline-none focus:border-[#1677FF] focus:ring-2 focus:ring-[#1677FF]/20 transition"
                  onChange={(e) => setDigit(index, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Backspace" && !digits[index] && index > 0) {
                      inputs.current[index - 1]?.focus();
                    }
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleVerify();
                    }
                  }}
                />
              ))}
            </div>

            <p className="mt-4 text-xs text-slate-400 dark:text-slate-500">Resend is not available for this request. Enter the code the customer already received.</p>
          </div>

          <div className="mt-6 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onCancel}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleVerify}
              disabled={submitting || otp.length < 6}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#1677FF] hover:bg-[#0E63D8] text-white text-sm font-semibold shadow-xs disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
            >
              {submitting ? "Verifying..." : "Verify & Confirm"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
