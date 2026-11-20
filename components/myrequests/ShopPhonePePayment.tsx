"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { FiAlertCircle, FiExternalLink, FiRefreshCw } from "react-icons/fi";
import { ServiceRequest } from "@/types/myrequest";
import {
  PHONEPE_CHECKOUT_REQUEST_ID_REQUIRED_MESSAGE,
  PHONEPE_MERCHANT_ORDER_ID_REQUIRED_MESSAGE,
  PHONEPE_TRACKING_ID_REQUIRED_MESSAGE,
  onlineTrackingRecordId,
  phonePeCheckoutRequestId,
  resolvePhonePeMerchantOrderId,
  useServiceRequestStore,
} from "@/store/request.store";

interface Props {
  request: ServiceRequest;
}

export default function ShopPhonePePayment({ request }: Props) {
  const startPhonePeCheckout = useServiceRequestStore((s) => s.startPhonePeCheckout);
  const reconcilePhonePePayment = useServiceRequestStore((s) => s.reconcilePhonePePayment);
  const liveRequest =
    useServiceRequestStore((s) =>
      s.requests.find((row) => row.id === request.id || row.queueId === request.id),
    ) || request;

  const [isStarting, setIsStarting] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const pendingCheckRef = useRef(false);
  const retriesRef = useRef(0);

  const checkoutId = phonePeCheckoutRequestId(liveRequest);
  const trackingId = onlineTrackingRecordId(liveRequest);
  const merchantOrderId = resolvePhonePeMerchantOrderId(liveRequest);
  const alreadyPaid = liveRequest.payment_status === "paid";

  const checkStatus = useCallback(async () => {
    if (alreadyPaid) return;
    if (!merchantOrderId && !resolvePhonePeMerchantOrderId(liveRequest)) {
      toast.error(PHONEPE_MERCHANT_ORDER_ID_REQUIRED_MESSAGE);
      return;
    }
    setIsChecking(true);
    try {
      const result = await reconcilePhonePePayment(liveRequest.id);
      setInfo(result.message);
      if (result.confirmedPaid) {
        pendingCheckRef.current = false;
        retriesRef.current = 0;
        toast.success(result.message);
        return;
      }
      if (result.status.paymentState === "failed") {
        pendingCheckRef.current = false;
        toast.error(result.message);
        return;
      }
      if (result.status.paymentState === "cancelled") {
        pendingCheckRef.current = false;
        toast.error(result.message);
        return;
      }
      if (result.status.paymentState === "pending" || result.status.paymentState === "unknown") {
        toast(result.message);
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to check PhonePe payment status");
    } finally {
      setIsChecking(false);
    }
  }, [alreadyPaid, liveRequest, merchantOrderId, reconcilePhonePePayment]);

  useEffect(() => {
    if (!pendingCheckRef.current || alreadyPaid) return;

    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (retriesRef.current >= 3) {
        pendingCheckRef.current = false;
        setInfo("PhonePe payment is still pending. Use Check status after the customer finishes checkout.");
        return;
      }
      retriesRef.current += 1;
      void checkStatus();
    };

    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [alreadyPaid, checkStatus]);

  if (alreadyPaid) return null;

  const handleStartCheckout = async () => {
    if (!checkoutId) {
      toast.error(PHONEPE_CHECKOUT_REQUEST_ID_REQUIRED_MESSAGE);
      return;
    }
    setIsStarting(true);
    setInfo(null);
    try {
      const result = await startPhonePeCheckout(liveRequest.id);
      setCheckoutUrl(result.checkoutUrl);
      pendingCheckRef.current = true;
      retriesRef.current = 0;
      const opened = window.open(result.checkoutUrl, "_blank", "noopener,noreferrer");
      if (!opened) {
        setInfo("Checkout opened as a link because the browser blocked the popup. Payment is not marked paid until backend status is paid.");
      } else {
        setInfo("Complete payment in PhonePe. This screen will not mark the order paid from the redirect alone.");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to start PhonePe checkout");
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-4 dark:border-indigo-900/40 dark:bg-indigo-950/20 space-y-3">
      <div>
        <h4 className="text-sm font-bold text-slate-900 dark:text-white">Pay with PhonePe</h4>
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
          Checkout uses the service request id. Status uses merchantOrderId from checkout. Verify uses the tracking-record id. Success is taken only from backend payment status.
        </p>
      </div>

      {!checkoutId && (
        <p className="text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-1.5">
          <FiAlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          {PHONEPE_CHECKOUT_REQUEST_ID_REQUIRED_MESSAGE}
        </p>
      )}
      {checkoutId && !trackingId && (
        <p className="text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-1.5">
          <FiAlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          {PHONEPE_TRACKING_ID_REQUIRED_MESSAGE} Status can still be checked; verify-payment will wait until tracking id is available.
        </p>
      )}

      <div className="flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          onClick={() => void handleStartCheckout()}
          disabled={isStarting || !checkoutId}
          title={!checkoutId ? PHONEPE_CHECKOUT_REQUEST_ID_REQUIRED_MESSAGE : "Open PhonePe checkout"}
          className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-bold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FiExternalLink className="w-3.5 h-3.5" />
          {isStarting ? "Opening checkout..." : merchantOrderId ? "Retry PhonePe checkout" : "Open PhonePe checkout"}
        </button>
        <button
          type="button"
          onClick={() => void checkStatus()}
          disabled={isChecking || !merchantOrderId}
          title={!merchantOrderId ? PHONEPE_MERCHANT_ORDER_ID_REQUIRED_MESSAGE : "Check PhonePe status"}
          className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3 text-xs font-bold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300"
        >
          <FiRefreshCw className={`w-3.5 h-3.5 ${isChecking ? "animate-spin" : ""}`} />
          {isChecking ? "Checking..." : "Check status"}
        </button>
      </div>

      {checkoutUrl && (
        <a
          href={checkoutUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block text-[11px] font-semibold text-indigo-700 hover:underline truncate dark:text-indigo-300"
        >
          Open checkout URL
        </a>
      )}
      {merchantOrderId && (
        <p className="text-[10px] font-mono text-slate-400 truncate">merchantOrderId: {merchantOrderId}</p>
      )}
      {info && <p className="text-[11px] text-slate-600 dark:text-slate-300">{info}</p>}
    </div>
  );
}
