"use client";

import { useCallback, useEffect, useState } from "react";
import { FiCheck, FiCopy, FiLoader, FiShare2 } from "react-icons/fi";
import { Sparkles } from "lucide-react";
import toast from "react-hot-toast";
import { useAuthStore } from "@/store/authStore";
import { useShopStore } from "@/store/shopStore";
import {
  generateReferralCode,
  getReferralByReferee,
  getReferralsByReferrer,
  extractApiErrorMessage,
} from "@/lib/api";
import { ReferralRecord } from "@/types/referral";

function formatReferralDate(value?: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function referredByLabel(record: ReferralRecord): string {
  if (record.referrer_type === "SHOP") {
    return record.referrer_shop?.name || "Shop";
  }
  if (record.referrer_type === "CUSTOMER") {
    return record.referrer_user?.name || "Customer";
  }
  return record.referrer_shop?.name || record.referrer_user?.name || "Referrer";
}

export default function ShopReferralPanel() {
  const user = useAuthStore((state) => state.user);
  const shop = useShopStore((state) => state.shop);

  const [referralCode, setReferralCode] = useState("");
  const [codeLoading, setCodeLoading] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [copySuccess, setCopySuccess] = useState(false);

  const [history, setHistory] = useState<ReferralRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [referredBy, setReferredBy] = useState<ReferralRecord | null>(null);
  const [refereeLoading, setRefereeLoading] = useState(false);
  const [refereeError, setRefereeError] = useState<string | null>(null);

  const loadReferralCode = useCallback(async () => {
    if (!user?.id) return;
    setCodeLoading(true);
    setCodeError(null);
    try {
      const code = await generateReferralCode();
      setReferralCode(code);
    } catch (err: unknown) {
      setReferralCode("");
      setCodeError(extractApiErrorMessage(err, "Failed to load referral code"));
    } finally {
      setCodeLoading(false);
    }
  }, [user?.id]);

  const loadReferralHistory = useCallback(async () => {
    if (!shop?.id) return;
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const res = await getReferralsByReferrer("SHOP", shop.id);
      setHistory(res.data);
    } catch (err: unknown) {
      setHistory([]);
      setHistoryError(extractApiErrorMessage(err, "Failed to load referral history"));
    } finally {
      setHistoryLoading(false);
    }
  }, [shop?.id]);

  const loadReferredBy = useCallback(async () => {
    if (!user?.id) return;
    setRefereeLoading(true);
    setRefereeError(null);
    try {
      const res = await getReferralByReferee(user.id);
      setReferredBy(res.data);
    } catch (err: unknown) {
      setReferredBy(null);
      setRefereeError(extractApiErrorMessage(err, "Failed to load referral information"));
    } finally {
      setRefereeLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void loadReferralCode();
  }, [loadReferralCode]);

  useEffect(() => {
    void loadReferralHistory();
  }, [loadReferralHistory]);

  useEffect(() => {
    void loadReferredBy();
  }, [loadReferredBy]);

  const copyReferralCode = async () => {
    if (!referralCode) return;
    try {
      await navigator.clipboard.writeText(referralCode);
      setCopySuccess(true);
      toast.success("Referral code copied to clipboard!");
      setTimeout(() => setCopySuccess(false), 2000);
    } catch {
      toast.error("Failed to copy code");
    }
  };

  const shareReferral = async () => {
    if (!referralCode) return;
    const refLink = `${process.env.NEXT_PUBLIC_REFERRAL_URL || "https://thendralbooking.com/ref"}/${referralCode}`;
    const shareText = `Join Thendral Booking Merchant Portal! Use my referral code: ${referralCode}\n${refLink}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: "Join Thendral Booking Merchant Network",
          text: shareText,
          url: refLink,
        });
        toast.success("Referral shared!");
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== "AbortError") {
          await copyReferralCode();
        }
      }
    } else {
      await copyReferralCode();
    }
  };

  return (
    <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
            {codeLoading ? (
              "Loading referral code…"
            ) : referralCode ? (
              <>
                Referral Code:{" "}
                <code className="font-mono text-[#1677FF]">{referralCode}</code>
              </>
            ) : (
              "Referral code unavailable"
            )}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {codeLoading ? (
            <FiLoader className="w-3.5 h-3.5 text-[#1677FF] animate-spin" />
          ) : referralCode ? (
            <>
              <button
                type="button"
                onClick={copyReferralCode}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900"
                title="Copy Code"
              >
                {copySuccess ? (
                  <FiCheck className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <FiCopy className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={shareReferral}
                className="p-1.5 rounded-lg bg-[#1677FF] text-white hover:bg-[#0958d9]"
                title="Share Referral"
              >
                <FiShare2 className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => void loadReferralCode()}
              className="text-[11px] font-semibold text-[#1677FF] hover:underline"
            >
              Retry
            </button>
          )}
        </div>
      </div>

      {codeError && <p className="text-[11px] text-red-600 dark:text-red-400">{codeError}</p>}

      <div className="space-y-1.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Referred by</p>
        {refereeLoading ? (
          <p className="text-xs text-slate-400">Loading…</p>
        ) : refereeError ? (
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] text-red-600 dark:text-red-400">{refereeError}</p>
            <button
              type="button"
              onClick={() => void loadReferredBy()}
              className="text-[11px] font-semibold text-[#1677FF] hover:underline"
            >
              Retry
            </button>
          </div>
        ) : referredBy ? (
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {referredByLabel(referredBy)}
            {referredBy.referral_code ? (
              <span className="text-slate-400"> · {referredBy.referral_code}</span>
            ) : null}
          </p>
        ) : (
          <p className="text-xs text-slate-400">Not referred by anyone</p>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Referral history
            {!historyLoading && !historyError ? ` (${history.length})` : ""}
          </p>
          {historyError && (
            <button
              type="button"
              onClick={() => void loadReferralHistory()}
              className="text-[11px] font-semibold text-[#1677FF] hover:underline"
            >
              Retry
            </button>
          )}
        </div>
        {historyLoading ? (
          <p className="text-xs text-slate-400">Loading referral history…</p>
        ) : historyError ? (
          <p className="text-[11px] text-red-600 dark:text-red-400">{historyError}</p>
        ) : history.length === 0 ? (
          <p className="text-xs text-slate-400">No referred users yet.</p>
        ) : (
          <ul className="space-y-1">
            {history.map((item) => (
              <li
                key={item.id}
                className="text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2"
              >
                <span className="truncate">{item.referee?.name || item.referee_id || "User"}</span>
                <span className="text-slate-400 shrink-0">{formatReferralDate(item.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
