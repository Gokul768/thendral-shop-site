"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { X, PlusCircle, ExternalLink } from "lucide-react";
import toast from "react-hot-toast";
import { checkShopWalletTopupStatus, extractApiErrorMessage, initiateShopWalletTopup } from "@/lib/api";
import { fieldClass } from "@/components/ui/workspace";

const PRESET_AMOUNTS = [50, 100, 200, 500];
const WALLET_TOPUP_ORDER_KEY = "tb.shop.wallet.topup.merchantOrderId";

function readStoredOrderId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const value = sessionStorage.getItem(WALLET_TOPUP_ORDER_KEY)?.trim() || "";
    return value || null;
  } catch {
    return null;
  }
}

function writeStoredOrderId(id: string) {
  try {
    sessionStorage.setItem(WALLET_TOPUP_ORDER_KEY, id);
  } catch {
    /* sessionStorage unavailable */
  }
}

function clearStoredOrderId() {
  try {
    sessionStorage.removeItem(WALLET_TOPUP_ORDER_KEY);
  } catch {
    /* sessionStorage unavailable */
  }
}

interface AddAmountModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentBalance?: number;
  onPaymentCompleted?: (result: { wallet_amount: number; message: string }) => void;
}

export default function AddAmountModal({
  isOpen,
  onClose,
  currentBalance,
  onPaymentCompleted,
}: AddAmountModalProps) {
  const [amount, setAmount] = useState("100");
  const [amountError, setAmountError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [merchantOrderId, setMerchantOrderId] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const verifyingRef = useRef(false);
  const merchantOrderIdRef = useRef<string | null>(null);
  const onCompletedRef = useRef(onPaymentCompleted);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    merchantOrderIdRef.current = merchantOrderId;
  }, [merchantOrderId]);

  useEffect(() => {
    onCompletedRef.current = onPaymentCompleted;
    onCloseRef.current = onClose;
  }, [onPaymentCompleted, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const stored = readStoredOrderId();
    if (stored) setMerchantOrderId(stored);
  }, [isOpen]);

  const verifyPayment = useCallback(async (manual: boolean) => {
    const id = merchantOrderIdRef.current || readStoredOrderId();
    if (!id || verifyingRef.current) return;
    verifyingRef.current = true;
    setVerifying(true);
    setMerchantOrderId(id);
    merchantOrderIdRef.current = id;
    if (manual) setStatusMessage(null);
    try {
      const res = await checkShopWalletTopupStatus(id);
      if (res.data.payment_status === "COMPLETED" && typeof res.data.wallet_amount === "number") {
        clearStoredOrderId();
        merchantOrderIdRef.current = null;
        setMerchantOrderId(null);
        setCheckoutUrl(null);
        setStatusMessage(null);
        toast.success(res.message);
        onCompletedRef.current?.({
          wallet_amount: res.data.wallet_amount,
          message: res.message,
        });
        onCloseRef.current();
        return;
      }
      setStatusMessage(res.message);
    } catch (err: unknown) {
      const message = extractApiErrorMessage(err, "Failed to check wallet top-up");
      setStatusMessage(message);
      if (manual) toast.error(message);
    } finally {
      verifyingRef.current = false;
      setVerifying(false);
    }
  }, []);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      const stored = readStoredOrderId();
      if (!stored || verifyingRef.current) return;
      setMerchantOrderId(stored);
      merchantOrderIdRef.current = stored;
      void verifyPayment(false);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [verifyPayment]);

  if (!isOpen) return null;

  const amountErrorFor = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed) return "Enter a top-up amount.";
    const num = Number(trimmed);
    if (!Number.isFinite(num) || num <= 0) return "Enter an amount greater than zero.";
    return null;
  };

  const closeModal = () => {
    onClose();
  };

  const cancelTopup = () => {
    clearStoredOrderId();
    merchantOrderIdRef.current = null;
    setMerchantOrderId(null);
    setCheckoutUrl(null);
    setStatusMessage(null);
    onClose();
  };

  const openCheckout = (url: string) => {
    const opened = window.open(url, "_blank", "noopener,noreferrer");
    if (!opened) {
      toast.error("Allow pop-ups to open PhonePe checkout, or use the checkout link.");
    }
  };

  const handleStart = async (event: React.FormEvent) => {
    event.preventDefault();
    const error = amountErrorFor(amount);
    if (error) {
      setAmountError(error);
      return;
    }
    setStarting(true);
    setStatusMessage(null);
    try {
      const res = await initiateShopWalletTopup(Number(amount));
      const orderId = res.data.merchant_order_id;
      writeStoredOrderId(orderId);
      merchantOrderIdRef.current = orderId;
      setMerchantOrderId(orderId);
      setCheckoutUrl(res.data.checkout_url);
      openCheckout(res.data.checkout_url);
      toast.success("PhonePe checkout opened. Verify payment after you return.");
    } catch (err: unknown) {
      toast.error(extractApiErrorMessage(err, "Failed to start wallet top-up"));
    } finally {
      setStarting(false);
    }
  };

  const handleVerify = () => {
    void verifyPayment(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2.5 sm:p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 p-3.5 sm:p-4 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-[#1677FF] flex items-center justify-center shrink-0">
              <PlusCircle className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">Add Money to Wallet</h3>
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[36px] min-w-[36px] flex items-center justify-center active:scale-95 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleStart} className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            PhonePe opens in a new tab. Returning here does not credit the wallet. Use Verify Payment after checkout.
            {typeof currentBalance === "number" ? ` Current total balance: ₹${currentBalance.toFixed(2)}.` : ""}
          </p>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Top-Up Amount (₹)
            </label>
            <input
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value);
                setAmountError(amountErrorFor(event.target.value));
              }}
              placeholder="Enter amount"
              className={`${fieldClass} text-lg sm:text-base font-bold tracking-tight h-12`}
            />
            {amountError ? <p className="mt-1 text-xs text-rose-600">{amountError}</p> : null}
            <div className="mt-2.5 grid grid-cols-4 gap-2">
              {PRESET_AMOUNTS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setAmount(String(preset));
                    setAmountError(null);
                  }}
                  className={`min-h-[40px] py-2 px-1 text-center font-bold text-xs sm:text-sm rounded-xl border transition-all active:scale-95 cursor-pointer ${
                    amount === String(preset)
                      ? "border-[#1677FF] bg-blue-50 text-[#1677FF] ring-2 ring-[#1677FF]/20 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-700"
                      : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  }`}
                >
                  ₹{preset}
                </button>
              ))}
            </div>
          </div>

          {merchantOrderId ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 space-y-2">
              {/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(merchantOrderId) ? null : (
                <p>
                  Checkout reference: <span className="font-mono font-semibold">{merchantOrderId}</span>
                </p>
              )}
              <p>Payment is confirmed only when verification returns COMPLETED.</p>
              {checkoutUrl ? (
                <button
                  type="button"
                  onClick={() => openCheckout(checkoutUrl)}
                  className="inline-flex items-center gap-1 font-semibold text-[#1677FF]"
                >
                  Open PhonePe checkout
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          ) : null}

          {statusMessage ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
              {statusMessage}
            </p>
          ) : null}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
            {merchantOrderId ? (
              <>
                <button
                  type="button"
                  onClick={cancelTopup}
                  disabled={verifying}
                  className="w-full sm:w-auto inline-flex items-center justify-center rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 min-h-[44px] active:scale-95 cursor-pointer"
                >
                  Cancel top-up
                </button>
                <button
                  type="button"
                  onClick={handleVerify}
                  disabled={verifying}
                  className="w-full sm:w-auto inline-flex items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60 min-h-[44px] active:scale-95 cursor-pointer shadow-xs"
                >
                  {verifying ? "Checking…" : "Verify Payment"}
                </button>
              </>
            ) : null}
            <button
              type="submit"
              disabled={starting}
              className="w-full sm:w-auto inline-flex items-center justify-center rounded-xl bg-[#1677FF] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#1366db] disabled:opacity-60 min-h-[44px] active:scale-95 cursor-pointer shadow-xs"
            >
              {starting ? "Starting…" : merchantOrderId ? "Start again" : "Continue to PhonePe"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
