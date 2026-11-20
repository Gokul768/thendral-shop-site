"use client";

import { useState, useRef, useEffect } from "react";
import { FiShield, FiCheckCircle, FiArrowRight } from "react-icons/fi";
import { DETAIL_ID_UNRESOLVED_MESSAGE, useServiceRequestStore } from "@/store/request.store";
import { useShopStore } from "@/store/shopStore";
import toast from "react-hot-toast";

const CUSTOMER_REQUEST_OTP_LENGTH = 6;

interface CustomerRequestOtpPanelProps {
  requestId?: string;
  shopId?: string;
  isVerified?: boolean;
  onVerified?: () => void;
}

export default function CustomerRequestOtpPanel({
  requestId,
  shopId,
  isVerified = false,
  onVerified,
}: CustomerRequestOtpPanelProps) {
  const [digits, setDigits] = useState<string[]>(Array(CUSTOMER_REQUEST_OTP_LENGTH).fill(""));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const updateStatus = useServiceRequestStore((s) => s.updateStatus);
  const sessionShopId = useShopStore((s) => s.shop?.id);
  const resolvedShopId = shopId || sessionShopId;

  const otpCode = digits.join("");
  const isValidLength = otpCode.length === CUSTOMER_REQUEST_OTP_LENGTH;
  const missingDetailId = !requestId && !isVerified;

  // Auto-focus first input on mount if not verified
  useEffect(() => {
    if (!isVerified && !missingDetailId) {
      const timer = setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [isVerified, missingDetailId]);

  // Robust digit handler: handles single digits, typing over existing characters, and multi-digit autofill
  const handleDigitChange = (index: number, rawValue: string) => {
    setErrorMessage("");
    const cleaned = rawValue.replace(/\D/g, "");

    if (!cleaned) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      return;
    }

    // If multi-digit (pasted or SMS autofill or typing over)
    if (cleaned.length > 1) {
      // If 6-digit OTP autofill or paste
      if (cleaned.length >= CUSTOMER_REQUEST_OTP_LENGTH || (index === 0 && cleaned.length > 1)) {
        const chars = cleaned.slice(0, CUSTOMER_REQUEST_OTP_LENGTH).split("");
        const next = Array(CUSTOMER_REQUEST_OTP_LENGTH).fill("");
        chars.forEach((c, i) => {
          next[i] = c;
        });
        setDigits(next);
        const targetFocus = Math.min(chars.length, CUSTOMER_REQUEST_OTP_LENGTH - 1);
        inputRefs.current[targetFocus]?.focus();
        return;
      }

      // User typed a character over an existing digit (e.g. was '1', now '12')
      const latestChar = cleaned.slice(-1);
      setDigits((prev) => {
        const next = [...prev];
        next[index] = latestChar;
        return next;
      });
      if (index < CUSTOMER_REQUEST_OTP_LENGTH - 1) {
        inputRefs.current[index + 1]?.focus();
      }
      return;
    }

    // Normal single-digit entry
    setDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });

    if (index < CUSTOMER_REQUEST_OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  // Handle backspace navigation (including Android soft keyboard Backspace)
  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" || e.keyCode === 8 || e.which === 8) {
      if (!digits[index] && index > 0) {
        setDigits((prev) => {
          const next = [...prev];
          next[index - 1] = "";
          return next;
        });
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < CUSTOMER_REQUEST_OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  // Handle paste for full 6 digits
  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    setErrorMessage("");
    const paste = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, CUSTOMER_REQUEST_OTP_LENGTH);
    if (!paste) return;

    const chars = paste.split("");
    const newDigits = Array(CUSTOMER_REQUEST_OTP_LENGTH).fill("");
    chars.forEach((char, idx) => {
      newDigits[idx] = char;
    });
    setDigits(newDigits);

    const focusIndex = Math.min(chars.length, CUSTOMER_REQUEST_OTP_LENGTH - 1);
    inputRefs.current[focusIndex]?.focus();
  };

  // Render verified state if request is already active/processing
  if (isVerified) {
    return (
      <section className="rounded-3xl border border-[#B7F0D0] bg-[#EFFCF7] p-4 sm:p-5 shadow-2xs dark:border-emerald-900/60 dark:bg-emerald-950/20">
        <div className="flex items-center gap-3">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/60 dark:text-emerald-400">
            <FiCheckCircle className="h-4 w-4 stroke-[2.2]" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-slate-900 dark:text-emerald-300">
              Customer Request OTP Verified
            </h3>
            <p className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-400">
              Citizen presence verified. Processing workspace is active.
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (missingDetailId) {
    return (
      <section className="rounded-3xl border border-amber-200/90 bg-amber-50/40 p-4 sm:p-5 shadow-2xs dark:border-amber-900/40 dark:bg-amber-950/20">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-400">
            <FiShield className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-amber-950 dark:text-amber-300">
              Waiting for request details
            </h3>
            <p className="mt-0.5 text-xs text-amber-700 dark:text-amber-400">
              {DETAIL_ID_UNRESOLVED_MESSAGE}
            </p>
          </div>
        </div>
      </section>
    );
  }

  const handleVerifyOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!isValidLength || isSubmitting) return;

    if (!resolvedShopId) {
      toast.error("Shop session not found. Please log in.");
      return;
    }

    if (!requestId) {
      toast.error("Request detail ID is not available. OTP verification needs service_request_detail.id.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");

    try {
      await updateStatus({
        request_id: requestId,
        shop_id: resolvedShopId,
        status: "active",
        otp: otpCode,
      });

      toast.success("Customer OTP verified. Order moved to Processing.");
      setDigits(Array(CUSTOMER_REQUEST_OTP_LENGTH).fill(""));
      onVerified?.();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : (err as { message?: string })?.message || "Invalid OTP. Please check the code with the customer.";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendOtp = () => {
    toast.success("Please ask the citizen to check the 6-digit code on their Thendral citizen app.");
  };

  return (
    <section className="rounded-3xl border border-slate-100 bg-white p-4 sm:p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
      {/* Header: Shield Icon + Title + Subtitle */}
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-[#1677FF] dark:bg-blue-950/60 shadow-2xs">
          <FiShield className="h-5 w-5 stroke-[2]" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
            Customer Request OTP
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Ask the citizen for the 6-digit code on their app for this request. This is separate from the shop login OTP.
          </p>
        </div>
      </div>

      <form onSubmit={handleVerifyOtp} className="mt-4">
        {/* OTP Label */}
        <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
          OTP
        </label>

        <div className="grid grid-cols-6 gap-2 sm:gap-2.5 max-w-sm">
          {digits.map((digit, index) => (
            <div
              key={index}
              className={`tb-otp-digit relative h-12 w-full min-w-0 rounded-2xl border ${
                digit ? "is-filled" : ""
              } ${isSubmitting ? "opacity-60" : ""}`}
            >
              <input
                ref={(el) => {
                  inputRefs.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete={index === 0 ? "one-time-code" : "off"}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={digit}
                disabled={isSubmitting}
                onChange={(e) => handleDigitChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={handlePaste}
                aria-label={`Digit ${index + 1}`}
                onFocus={(e) => {
                  e.target.select();
                  if (window.matchMedia("(pointer: coarse)").matches) {
                    setTimeout(() => {
                      e.target.scrollIntoView({ behavior: "smooth", block: "center" });
                    }, 150);
                  }
                }}
                className="tb-otp-digit-input"
              />
              <span className="tb-otp-digit-value" aria-hidden="true">
                {digit}
              </span>
            </div>
          ))}
        </div>

        {/* Error message if invalid */}
        {errorMessage && (
          <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
            {errorMessage}
          </p>
        )}

        {/* Verify OTP Button with Right Arrow */}
        <button
          type="submit"
          disabled={!isValidLength || isSubmitting}
          aria-disabled={!isValidLength || isSubmitting}
          className={`w-full h-12 rounded-2xl font-semibold text-sm sm:text-base mt-3.5 flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer ${
            isValidLength && !isSubmitting
              ? "bg-[#1677FF] text-white hover:bg-[#0E63D8] active:scale-[0.99] shadow-blue-500/20 shadow-md"
              : "bg-slate-200 text-slate-400 cursor-not-allowed dark:bg-slate-800 dark:text-slate-500"
          }`}
        >
          {isSubmitting ? (
            <span className="flex items-center gap-2">
              <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              <span>Verifying...</span>
            </span>
          ) : (
            <>
              <span>Verify OTP</span>
              <FiArrowRight className="w-4 h-4 stroke-[2.5]" />
            </>
          )}
        </button>

        {/* Didn't receive code? Resend OTP footer */}
        <div className="mt-3 text-center">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Didn&apos;t receive code?{" "}
          </span>
          <button
            type="button"
            onClick={handleResendOtp}
            className="text-xs font-bold text-[#1677FF] hover:underline cursor-pointer transition-colors"
          >
            Resend OTP
          </button>
        </div>
      </form>
    </section>
  );
}
