"use client";

import { useState, useId } from "react";
import {
  X,
  Check,
  Copy,
  PlusCircle,
  ArrowRight,
  ArrowLeft,
  AlertTriangle,
  CreditCard,
  Smartphone,
  Building,
  QrCode,
  Info,
  Lock,
} from "lucide-react";
import toast from "react-hot-toast";

import {
  fieldClass,
} from "@/components/ui/workspace";

// ─────────────────────────────────────────────────────────────
// CONFIGURATION & CONSTANTS
// ─────────────────────────────────────────────────────────────
const MAX_ELIGIBILITY_TOPUP = 10000;
const PRESET_AMOUNTS = [50, 100, 200, 500];

export type PaymentMethodType = "upi" | "bank" | "card";

/**
 * Platform Payment Configuration.
 * Read exclusively from authoritative environment variables or server config.
 * When null/undefined, UI presents a clear "Configuration Pending" state.
 * Strictly adheres to rule: No invented/fake bank or UPI credentials.
 */
const PLATFORM_PAYMENT_CONFIG = {
  upiId: process.env.NEXT_PUBLIC_PLATFORM_UPI_ID || null,
  upiQrImageUrl: process.env.NEXT_PUBLIC_PLATFORM_QR_URL || null,
  bankHolder: process.env.NEXT_PUBLIC_PLATFORM_BANK_HOLDER || null,
  bankName: process.env.NEXT_PUBLIC_PLATFORM_BANK_NAME || null,
  accountNumber: process.env.NEXT_PUBLIC_PLATFORM_BANK_ACCOUNT || null,
  ifscCode: process.env.NEXT_PUBLIC_PLATFORM_BANK_IFSC || null,
};

interface AddAmountModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentBalance?: number;
  minRequiredBalance?: number;
}

/**
 * Reusable Copy Button with transient feedback tooltip
 */
function CopyButton({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success(`Copied ${label || text} to clipboard`);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy to clipboard");
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300 transition-colors cursor-pointer shrink-0"
      title={`Copy ${label || text}`}
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
          <span className="text-emerald-600 dark:text-emerald-400">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3 text-slate-500" />
          <span>Copy</span>
        </>
      )}
    </button>
  );
}

export default function AddAmountModal({
  isOpen,
  onClose,
  currentBalance = 0,
  minRequiredBalance,
}: AddAmountModalProps) {
  const uniqueId = useId();
  const minTopUp =
    typeof minRequiredBalance === "number" && minRequiredBalance > 0 ? minRequiredBalance : 1;

  // 3-Step Wizard Navigation State
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [paymentPendingNotice, setPaymentPendingNotice] = useState(false);

  // Step 1: Amount State
  const [amount, setAmount] = useState<string>("100");
  const [amountError, setAmountError] = useState<string | null>(null);

  const topUpAmountError = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed) return "Please enter a deposit amount.";
    const num = Number(trimmed);
    if (!Number.isFinite(num)) return "Please enter a valid deposit amount.";
    if (num === 0) return "Amount cannot be zero.";
    if (num < 0) return "Amount cannot be negative.";
    if (num < minTopUp) return `Minimum top-up amount is ₹${minTopUp}.`;
    if (num > MAX_ELIGIBILITY_TOPUP) {
      return `Maximum single top-up amount is ₹${MAX_ELIGIBILITY_TOPUP.toLocaleString("en-IN")}.`;
    }
    return null;
  };

  // Step 2: Payment Method & Details State
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>("upi");
  const [utrNumber, setUtrNumber] = useState<string>("");
  const [utrError, setUtrError] = useState<string | null>(null);

  if (!isOpen) return null;

  // Reset modal state upon closing
  const handleModalClose = () => {
    setStep(1);
    setPaymentPendingNotice(false);
    setAmount("100");
    setAmountError(null);
    setUtrNumber("");
    setUtrError(null);
    onClose();
  };

  // ─────────────────────────────────────────────────────────────
  // STEP 1 VALIDATION & PROGRESSION
  // ─────────────────────────────────────────────────────────────
  const numericAmount = Number(amount);
  const isAmountValid = topUpAmountError(amount) === null;

  const handleAmountChange = (val: string) => {
    setAmount(val);
    setPaymentPendingNotice(false);
    setAmountError(topUpAmountError(val));
  };

  const handleStep1Submit = (e: React.FormEvent) => {
    e.preventDefault();
    const error = topUpAmountError(amount);
    if (error) {
      setAmountError(error);
      setPaymentPendingNotice(false);
      return;
    }
    setAmountError(null);
    setPaymentPendingNotice(true);
  };

  // ─────────────────────────────────────────────────────────────
  // STEP 2 VALIDATION & PROGRESSION
  // ─────────────────────────────────────────────────────────────
  const handleStep2Submit = (e: React.FormEvent) => {
    e.preventDefault();

    if (paymentMethod === "card") {
      toast.error("Card and Net Banking gateway integration is awaiting backend deployment.");
      return;
    }

    // For manual UPI or Bank Transfer, validate UTR reference
    const trimmedUtr = utrNumber.trim();
    if (!trimmedUtr) {
      setUtrError("Please enter the 12-digit UTR / reference number from your payment receipt.");
      return;
    }

    if (trimmedUtr.length < 8) {
      setUtrError("UTR / Transaction Reference must be at least 8 alphanumeric characters.");
      return;
    }

    setUtrError(null);
    setStep(3);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2.5 sm:p-4 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-lg max-h-[92vh] sm:max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-in zoom-in-95 duration-150 overflow-hidden">
        
        {/* ───────────────────────────────────────────────────────────
            MODAL HEADER & 3-STEP PROGRESS INDICATOR
        ─────────────────────────────────────────────────────────── */}
        <div className="border-b border-slate-100 dark:border-slate-800 p-3.5 sm:p-5 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-[#1677FF] dark:bg-blue-950/60 dark:text-blue-400">
                <PlusCircle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-tight">
                  Top-Up Operating Buffer
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Current Balance: ₹ {Number(currentBalance).toFixed(2)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleModalClose}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Close modal"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Stepper Navigation Pills */}
          <div className="mt-3 sm:mt-4 grid grid-cols-3 gap-1.5 sm:gap-2">
            {/* Step 1 Pill */}
            <div
              className={`flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 p-1.5 sm:p-2 rounded-xl border text-[11px] sm:text-xs font-semibold transition-all min-w-0 ${
                step === 1
                  ? "border-[#1677FF] bg-blue-50/70 text-[#1677FF] dark:bg-blue-950/40 dark:border-blue-900"
                  : step > 1
                  ? "border-emerald-200 bg-emerald-50/50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-400"
                  : "border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-950/40"
              }`}
            >
              <div
                className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold shrink-0 ${
                  step === 1
                    ? "bg-[#1677FF] text-white"
                    : step > 1
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                }`}
              >
                {step > 1 ? <Check className="h-3 w-3" /> : "1"}
              </div>
              <span className="truncate">Amount</span>
            </div>

            {/* Step 2 Pill */}
            <div
              className={`flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 p-1.5 sm:p-2 rounded-xl border text-[11px] sm:text-xs font-semibold transition-all min-w-0 ${
                step === 2
                  ? "border-[#1677FF] bg-blue-50/80 text-[#1677FF] dark:bg-blue-950/50 dark:border-blue-700 shadow-2xs font-bold ring-1 ring-[#1677FF]/20"
                  : step > 2
                  ? "border-emerald-200 bg-emerald-50/50 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-400"
                  : "border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-950/40"
              }`}
            >
              <div
                className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold shrink-0 ${
                  step === 2
                    ? "bg-[#1677FF] text-white"
                    : step > 2
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                }`}
              >
                {step > 2 ? <Check className="h-3 w-3" /> : "2"}
              </div>
              <span className="truncate">Payment</span>
            </div>

            {/* Step 3 Pill */}
            <div
              className={`flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 p-1.5 sm:p-2 rounded-xl border text-[11px] sm:text-xs font-semibold transition-all min-w-0 ${
                step === 3
                  ? "border-[#1677FF] bg-blue-50/70 text-[#1677FF] dark:bg-blue-950/40 dark:border-blue-900"
                  : "border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-950/40"
              }`}
            >
              <div
                className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold shrink-0 ${
                  step === 3
                    ? "bg-[#1677FF] text-white"
                    : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                }`}
              >
                3
              </div>
              <span className="truncate">Status</span>
            </div>
          </div>
        </div>

        {/* ───────────────────────────────────────────────────────────
            MODAL BODY (SCROLLABLE CONTENT AREA)
        ─────────────────────────────────────────────────────────── */}
        <div className="p-3.5 sm:p-6 overflow-y-auto flex-1 space-y-4 overscroll-contain">
          
          {/* ═════════════════════════════════════════════════════════
              STEP 1: AMOUNT SELECTION & SUMMARY
          ═════════════════════════════════════════════════════════ */}
          {step === 1 && (
            <form onSubmit={handleStep1Submit} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor={`amount-${uniqueId}`}
                    className="text-xs font-bold text-slate-700 dark:text-slate-300"
                  >
                    Enter Top-Up Amount
                  </label>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Min ₹{minTopUp} • Max ₹{MAX_ELIGIBILITY_TOPUP.toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-base font-bold text-slate-500">
                    ₹
                  </span>
                  <input
                    id={`amount-${uniqueId}`}
                    type="number"
                    min={minTopUp}
                    max={MAX_ELIGIBILITY_TOPUP}
                    step="1"
                    value={amount}
                    onChange={(e) => handleAmountChange(e.target.value)}
                    required
                    placeholder="e.g. 100"
                    className={`${fieldClass} pl-8 font-bold text-lg tabular-nums ${
                      amountError ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20" : ""
                    }`}
                  />
                </div>

                {amountError && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1 font-medium">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>{amountError}</span>
                  </p>
                )}

                {/* Quick Amount Presets */}
                <div className="mt-3">
                  <span className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                    Quick Select
                  </span>
                  <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                    {PRESET_AMOUNTS.map((preset) => {
                      const isSelected = numericAmount === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => handleAmountChange(String(preset))}
                          className={`py-2 px-1 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer border min-h-[38px] flex items-center justify-center ${
                            isSelected
                              ? "bg-[#1677FF] border-[#1677FF] text-white shadow-xs"
                              : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300"
                          }`}
                        >
                          +₹{preset}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Informational Policy Notice */}
              <div className="rounded-xl bg-blue-50/80 border border-blue-100 p-3 text-xs text-blue-950 dark:bg-blue-950/30 dark:border-blue-900/50 dark:text-blue-300 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-[#1677FF] dark:text-blue-300">
                  <Info className="h-4 w-4 shrink-0" />
                  <span>Service Request Eligibility Buffer</span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                  This deposit replenishes your prepaid operating fee balance
                  {typeof minRequiredBalance === "number"
                    ? ` (minimum required buffer ₹${minRequiredBalance.toLocaleString("en-IN")})`
                    : ""}
                  . It ensures your shop is eligible to receive incoming customer service broadcasts.
                </p>
              </div>

              {/* Payment Summary Box */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:p-3.5 dark:border-slate-800 dark:bg-slate-950/50 space-y-2 text-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Payment Summary
                </span>
                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Recharge Amount</span>
                    <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                      ₹ {isAmountValid ? numericAmount.toFixed(2) : "0.00"}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 dark:border-slate-800 pt-2 font-bold text-sm text-slate-900 dark:text-white">
                    <span>Total Payable</span>
                    <span className="text-[#1677FF] tabular-nums">
                      ₹ {isAmountValid ? numericAmount.toFixed(2) : "0.00"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Step 1 Actions */}
              <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-end sm:gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleModalClose}
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#1677FF] hover:bg-[#1366db] text-white text-xs sm:text-sm font-bold shadow-sm shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  <span className="truncate">Confirm Amount</span>
                </button>
              </div>

              {paymentPendingNotice && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                  <p className="font-bold">Payment pending backend confirmation</p>
                  <p className="mt-1 leading-relaxed">
                    Amount ₹{Number(amount).toFixed(2)} is valid. No payment was started, no UTR was submitted, and the wallet was not credited.
                  </p>
                </div>
              )}
            </form>
          )}

          {/* ═════════════════════════════════════════════════════════
              STEP 2: PAYMENT METHOD & PAYMENT DETAILS UI
          ═════════════════════════════════════════════════════════ */}
          {step === 2 && (
            <form onSubmit={handleStep2Submit} className="space-y-3.5">
              
              {/* Compact Balance & Payable Amount Summary Card */}
              <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3 sm:p-3.5 dark:border-blue-900/40 dark:bg-blue-950/20">
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Current Balance:</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        ₹ {Number(currentBalance).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Payable Amount:
                      </span>
                      <span className="text-xl sm:text-2xl font-extrabold text-[#1677FF] dark:text-blue-400 tabular-nums">
                        ₹ {numericAmount.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 text-xs font-semibold shadow-2xs transition-colors cursor-pointer shrink-0"
                    title="Change deposit amount"
                  >
                    <span>Change Amount</span>
                  </button>
                </div>
              </div>

              {/* Payment Method Selector Cards */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Choose Payment Method
                </label>
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  {/* Option 1: UPI */}
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod("upi");
                      setUtrError(null);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between min-w-0 ${
                      paymentMethod === "upi"
                        ? "border-[#1677FF] bg-blue-50/60 text-[#1677FF] dark:bg-blue-950/50 shadow-2xs ring-1 ring-[#1677FF]/30"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <Smartphone className={`h-4.5 w-4.5 ${paymentMethod === "upi" ? "text-[#1677FF]" : "text-slate-500"}`} />
                      {paymentMethod === "upi" && (
                        <span className="h-2 w-2 rounded-full bg-[#1677FF]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="block text-xs font-bold truncate">UPI / QR</span>
                      <span className="block text-[10px] text-slate-400 mt-0.5 truncate">GPay, PhonePe</span>
                    </div>
                  </button>

                  {/* Option 2: Bank Transfer */}
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod("bank");
                      setUtrError(null);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between min-w-0 ${
                      paymentMethod === "bank"
                        ? "border-[#1677FF] bg-blue-50/60 text-[#1677FF] dark:bg-blue-950/50 shadow-2xs ring-1 ring-[#1677FF]/30"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <Building className={`h-4.5 w-4.5 ${paymentMethod === "bank" ? "text-[#1677FF]" : "text-slate-500"}`} />
                      {paymentMethod === "bank" && (
                        <span className="h-2 w-2 rounded-full bg-[#1677FF]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="block text-xs font-bold truncate">Bank Transfer</span>
                      <span className="block text-[10px] text-slate-400 mt-0.5 truncate">NEFT / IMPS</span>
                    </div>
                  </button>

                  {/* Option 3: Card / Net Banking */}
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod("card");
                      setUtrError(null);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between min-w-0 ${
                      paymentMethod === "card"
                        ? "border-[#1677FF] bg-blue-50/60 text-[#1677FF] dark:bg-blue-950/50 shadow-2xs ring-1 ring-[#1677FF]/30"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <CreditCard className={`h-4.5 w-4.5 ${paymentMethod === "card" ? "text-[#1677FF]" : "text-slate-500"}`} />
                      {paymentMethod === "card" && (
                        <span className="h-2 w-2 rounded-full bg-[#1677FF]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="block text-xs font-bold truncate">Cards / Gateway</span>
                      <span className="block text-[10px] text-slate-400 mt-0.5 truncate">Online Checkout</span>
                    </div>
                  </button>
                </div>
              </div>

              {/* ───────────────────────────────────────────────────────
                  PAYMENT DETAILS UI: CASE 1 (UPI)
              ─────────────────────────────────────────────────────── */}
              {paymentMethod === "upi" && (
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-950/60 space-y-3">
                  {/* Distinct UPI Section Header with Instant Verification */}
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950 text-[#1677FF] flex items-center justify-center shrink-0">
                        <QrCode className="h-4 w-4" />
                      </div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        UPI Payment Details
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 shrink-0">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span>Instant Verification</span>
                    </span>
                  </div>

                  {/* UPI ID & QR Display Area */}
                  {PLATFORM_PAYMENT_CONFIG.upiId || PLATFORM_PAYMENT_CONFIG.upiQrImageUrl ? (
                    <div className="space-y-2.5">
                      {PLATFORM_PAYMENT_CONFIG.upiQrImageUrl && (
                        <div className="flex justify-center p-2.5 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={PLATFORM_PAYMENT_CONFIG.upiQrImageUrl}
                            alt="Scan Platform UPI QR"
                            className="h-36 w-36 sm:h-44 sm:w-44 object-contain rounded-lg shadow-xs"
                          />
                        </div>
                      )}

                      {PLATFORM_PAYMENT_CONFIG.upiId && (
                        <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 min-w-0">
                          <div className="min-w-0 pr-2">
                            <span className="text-[10px] text-slate-500 uppercase font-semibold block truncate">
                              Platform UPI ID
                            </span>
                            <span className="text-xs font-bold text-slate-900 dark:text-white font-mono truncate block">
                              {PLATFORM_PAYMENT_CONFIG.upiId}
                            </span>
                          </div>
                          <CopyButton text={PLATFORM_PAYMENT_CONFIG.upiId} label="UPI ID" />
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Configuration Pending Notice (Compact panel, preserving exact text & meaning) */
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-900/50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span>Platform UPI Collection Awaiting Configuration</span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                        The platform UPI ID and dynamic QR collection endpoints are currently being set up by administration.
                        You can still register an existing transfer reference / UTR below for administrative review.
                      </p>
                    </div>
                  )}

                  {/* Payment Instructions - Compact Numbered List */}
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 space-y-2">
                    <span className="font-bold text-slate-800 dark:text-slate-200 block text-[11px] uppercase tracking-wider">
                      Instructions to Pay
                    </span>
                    <div className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                      <div className="flex items-start gap-2">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300 mt-0.5">
                          1
                        </span>
                        <span className="leading-snug">Open any UPI app (Google Pay, PhonePe, Paytm, BHIM).</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300 mt-0.5">
                          2
                        </span>
                        <span className="leading-snug">Scan the platform QR or enter the platform UPI ID above.</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300 mt-0.5">
                          3
                        </span>
                        <span className="leading-snug">
                          Transfer exact amount: <strong className="text-[#1677FF] font-bold">₹{numericAmount.toFixed(2)}</strong>.
                        </span>
                      </div>
                      <div className="flex items-start gap-2">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300 mt-0.5">
                          4
                        </span>
                        <span className="leading-snug">
                          Copy the <strong className="text-slate-900 dark:text-white font-bold">12-digit UPI Reference / UTR Number</strong> from the payment receipt.
                        </span>
                      </div>
                      <div className="flex items-start gap-2">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300 mt-0.5">
                          5
                        </span>
                        <span className="leading-snug">Enter the UTR below to confirm and record your submission.</span>
                      </div>
                    </div>
                  </div>

                  {/* UTR Input Field */}
                  <div>
                    <label
                      htmlFor={`utr-${uniqueId}`}
                      className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      12-Digit UPI Reference Number (UTR) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id={`utr-${uniqueId}`}
                      type="text"
                      maxLength={20}
                      value={utrNumber}
                      onChange={(e) => {
                        setUtrNumber(e.target.value.replace(/[^a-zA-Z0-9]/g, ""));
                        setUtrError(null);
                      }}
                      placeholder="e.g. 412389104567"
                      className={`${fieldClass} w-full h-11 sm:h-12 px-3 font-mono tracking-wider text-sm sm:text-base ${
                        utrError ? "border-rose-400 focus:border-rose-500" : ""
                      }`}
                    />
                    {utrError ? (
                      <p className="mt-1 text-xs text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>{utrError}</span>
                      </p>
                    ) : (
                      <p className="mt-1 text-[10px] text-slate-400">
                        Check your UPI transaction summary or SMS for the 12-digit reference number.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* ───────────────────────────────────────────────────────
                  PAYMENT DETAILS UI: CASE 2 (BANK TRANSFER)
              ─────────────────────────────────────────────────────── */}
              {paymentMethod === "bank" && (
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 dark:border-slate-800 dark:bg-slate-950/60 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950 text-[#1677FF] flex items-center justify-center shrink-0">
                        <Building className="h-4 w-4" />
                      </div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        Bank Deposit Details
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 shrink-0">
                      NEFT / IMPS / RTGS
                    </span>
                  </div>

                  {/* Bank Account Fields Area */}
                  {PLATFORM_PAYMENT_CONFIG.accountNumber ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {/* Account Holder */}
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between min-w-0">
                        <div className="min-w-0 pr-2">
                          <span className="text-[10px] text-slate-400 uppercase font-semibold block truncate">
                            Beneficiary Name
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white truncate block">
                            {PLATFORM_PAYMENT_CONFIG.bankHolder}
                          </span>
                        </div>
                        <CopyButton text={PLATFORM_PAYMENT_CONFIG.bankHolder || ""} label="Beneficiary" />
                      </div>

                      {/* Bank Name */}
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between min-w-0">
                        <div className="min-w-0 pr-2">
                          <span className="text-[10px] text-slate-400 uppercase font-semibold block truncate">
                            Bank Name
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white truncate block">
                            {PLATFORM_PAYMENT_CONFIG.bankName}
                          </span>
                        </div>
                        <CopyButton text={PLATFORM_PAYMENT_CONFIG.bankName || ""} label="Bank Name" />
                      </div>

                      {/* Account Number */}
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between min-w-0">
                        <div className="min-w-0 pr-2">
                          <span className="text-[10px] text-slate-400 uppercase font-semibold block truncate">
                            Account Number
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white font-mono truncate block">
                            {PLATFORM_PAYMENT_CONFIG.accountNumber}
                          </span>
                        </div>
                        <CopyButton text={PLATFORM_PAYMENT_CONFIG.accountNumber || ""} label="Account Number" />
                      </div>

                      {/* IFSC Code */}
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between min-w-0">
                        <div className="min-w-0 pr-2">
                          <span className="text-[10px] text-slate-400 uppercase font-semibold block truncate">
                            IFSC Code
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white font-mono truncate block">
                            {PLATFORM_PAYMENT_CONFIG.ifscCode}
                          </span>
                        </div>
                        <CopyButton text={PLATFORM_PAYMENT_CONFIG.ifscCode || ""} label="IFSC Code" />
                      </div>
                    </div>
                  ) : (
                    /* Configuration Pending Notice */
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-900/50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span>Platform Bank Account Awaiting Configuration</span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                        Official company NEFT/IMPS deposit account details are not yet published for this environment.
                        Please use the UPI option or await payment gateway activation.
                      </p>
                    </div>
                  )}

                  {/* Payment Instructions - Compact Numbered List */}
                  <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 space-y-2">
                    <span className="font-bold text-slate-800 dark:text-slate-200 block text-[11px] uppercase tracking-wider">
                      Bank Transfer Instructions
                    </span>
                    <div className="space-y-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                      <div className="flex items-start gap-2">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300 mt-0.5">
                          1
                        </span>
                        <span className="leading-snug">Add the platform account as a beneficiary in your net banking application.</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300 mt-0.5">
                          2
                        </span>
                        <span className="leading-snug">
                          Transfer exact amount: <strong className="text-[#1677FF] font-bold">₹{numericAmount.toFixed(2)}</strong>.
                        </span>
                      </div>
                      <div className="flex items-start gap-2">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300 mt-0.5">
                          3
                        </span>
                        <span className="leading-snug">Include your registered shop phone number in the transaction remarks.</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300 mt-0.5">
                          4
                        </span>
                        <span className="leading-snug">
                          Note down the <strong className="text-slate-900 dark:text-white font-bold">bank UTR / Reference ID</strong> from your bank statement or SMS.
                        </span>
                      </div>
                      <div className="flex items-start gap-2">
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300 mt-0.5">
                          5
                        </span>
                        <span className="leading-snug">Enter the UTR below to submit for account verification.</span>
                      </div>
                    </div>
                  </div>

                  {/* UTR Input Field */}
                  <div>
                    <label
                      htmlFor={`bank-utr-${uniqueId}`}
                      className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Bank Reference / UTR Number <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id={`bank-utr-${uniqueId}`}
                      type="text"
                      maxLength={25}
                      value={utrNumber}
                      onChange={(e) => {
                        setUtrNumber(e.target.value.replace(/[^a-zA-Z0-9]/g, ""));
                        setUtrError(null);
                      }}
                      placeholder="e.g. SBIN41238910456"
                      className={`${fieldClass} w-full h-11 sm:h-12 px-3 font-mono tracking-wider text-sm sm:text-base ${
                        utrError ? "border-rose-400 focus:border-rose-500" : ""
                      }`}
                    />
                    {utrError ? (
                      <p className="mt-1 text-xs text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>{utrError}</span>
                      </p>
                    ) : (
                      <p className="mt-1 text-[10px] text-slate-400">
                        Check your bank transaction confirmation or statement for the reference number.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* ───────────────────────────────────────────────────────
                  PAYMENT DETAILS UI: CASE 3 (CARD & NET BANKING GATEWAY)
              ─────────────────────────────────────────────────────── */}
              {paymentMethod === "card" && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center dark:border-slate-800 dark:bg-slate-950/60 space-y-3 py-6">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#1677FF] dark:bg-blue-950">
                    <Lock className="h-6 w-6" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Online Payment Gateway Pending
                    </h4>
                    <p className="mt-1.5 text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                      Debit card, credit card, and net banking transactions require Razorpay / Cashfree server checkout integration.
                      This API endpoint is awaiting backend contract deployment.
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold dark:bg-amber-950/40 dark:border-amber-900/60 dark:text-amber-300">
                    <AlertTriangle className="h-3 w-3" />
                    <span>Awaiting Server Webhook Contract</span>
                  </div>
                </div>
              )}

              {/* Step 2 Actions */}
              <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-between sm:gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4 shrink-0" />
                  <span className="truncate">Back to Amount</span>
                </button>

                <button
                  type="submit"
                  disabled={paymentMethod === "card"}
                  className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#1677FF] hover:bg-[#1366db] text-white text-xs sm:text-sm font-bold shadow-sm shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  <span className="truncate">Review Reference</span>
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
              </div>
            </form>
          )}

          {/* ═════════════════════════════════════════════════════════
              STEP 3: PAYMENT CONFIRMATION & STATUS UI
          ═════════════════════════════════════════════════════════ */}
          {step === 3 && (
            <div className="space-y-4 py-2 animate-in fade-in duration-200 text-center">
              <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 ring-8 ring-amber-50/50 dark:ring-amber-950/30">
                <AlertTriangle className="h-8 w-8" />
              </div>

              <div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800">
                  Backend API Missing
                </span>
                <h4 className="mt-2 text-base font-bold text-slate-900 dark:text-white">
                  Top-up was not submitted
                </h4>
                <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                  Swagger has no shop UTR / top-up submission endpoint. This reference was kept on this screen only. Wallet balance will change only after an Admin credit appears in transaction history.
                </p>
              </div>

              {/* Summary Card */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:p-3.5 text-left text-xs dark:border-slate-800 dark:bg-slate-950/40 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Deposit Amount:</span>
                  <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                    ₹ {numericAmount.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Method:</span>
                  <span className="font-semibold uppercase text-slate-700 dark:text-slate-300">
                    {paymentMethod === "upi" ? "UPI Transfer" : paymentMethod === "bank" ? "Bank Transfer (NEFT/IMPS)" : "Card / Net Banking"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Transaction Reference:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {utrNumber || "N/A"}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 dark:border-slate-800 pt-2 text-[11px]">
                  <span className="text-slate-400">Timestamp:</span>
                  <span className="text-slate-500">{new Date().toLocaleString("en-IN")}</span>
                </div>
              </div>

              <div className="rounded-lg bg-blue-50/70 border border-blue-100 p-2.5 text-[11px] text-blue-900 dark:bg-blue-950/30 dark:border-blue-900/50 dark:text-blue-300 text-left">
                <strong>Integrity Note:</strong> No wallet credit was posted. POST /v2/transactions/credit is not called from the Shop Site.
              </div>

              {/* Actions */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleModalClose}
                  className="w-full min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#1677FF] hover:bg-[#1366db] text-white text-xs sm:text-sm font-bold shadow-sm shadow-blue-500/20 transition-all cursor-pointer"
                >
                  Done / Back to Wallet
                </button>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}

