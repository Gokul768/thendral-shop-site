"use client";

import { useRouter } from "next/navigation";
import { FiCreditCard, FiArrowUpRight, FiPlusCircle, FiAlertTriangle } from "react-icons/fi";

interface WalletOverviewCardProps {
  availableBalance?: number | string | null;
  minRequiredBalance?: number | null;
  withdrawableAmount?: number | null;
  loading?: boolean;
}

export default function WalletOverviewCard({
  availableBalance,
  minRequiredBalance = null,
  withdrawableAmount = null,
  loading = false,
}: WalletOverviewCardProps) {
  const router = useRouter();

  const numericBalance =
    availableBalance !== null && availableBalance !== undefined && !isNaN(Number(availableBalance))
      ? Number(availableBalance)
      : null;
  const minBalance =
    typeof minRequiredBalance === "number" && Number.isFinite(minRequiredBalance)
      ? minRequiredBalance
      : null;
  const isLowBalance =
    numericBalance !== null && minBalance !== null && numericBalance < minBalance;

  const formattedBalance = loading
    ? "..."
    : numericBalance !== null
    ? `₹${numericBalance.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : "₹0.00";
  const formattedMin =
    minBalance !== null
      ? `₹${minBalance.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
      : "—";

  return (
    <div
      onClick={() => router.push("/dashboard/wallet")}
      className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs hover:border-[#1677FF]/60 hover:shadow-xs transition-all cursor-pointer dark:border-slate-800 dark:bg-slate-900"
    >
      <div>
        {/* Card Header */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1677FF] text-white shadow-xs shrink-0">
              <FiCreditCard className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#1E293B] dark:text-white truncate">
                Wallet Overview
              </h3>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                Service eligibility buffer
              </p>
            </div>
          </div>

          {/* Status Badge */}
          {loading ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-500 dark:bg-slate-800">
              Loading...
            </span>
          ) : minBalance === null ? (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 shrink-0">
              Min pending
            </span>
          ) : isLowBalance ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800 shrink-0">
              <FiAlertTriangle className="w-2.5 h-2.5" />
              Low Balance (&lt; {formattedMin})
            </span>
          ) : (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 shrink-0">
              Active (&ge; {formattedMin})
            </span>
          )}
        </div>

        {/* Balance Display */}
        <div className="mt-3">
          <div className="flex items-baseline gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block shrink-0">
              TOTAL BALANCE:
            </span>
            <span className="text-2xl font-black tracking-tight text-[#1677FF] tabular-nums">
              {formattedBalance}
            </span>
          </div>
          <p className="text-[11px] text-[#64748B] dark:text-slate-400 leading-relaxed mt-1">
            {typeof withdrawableAmount === "number"
              ? `Available to withdraw: ₹${withdrawableAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}.`
              : "Wallet balance from GET /v2/shop/wallet."}
            {minBalance !== null ? ` Minimum required: ${formattedMin}.` : ""}
          </p>

          {isLowBalance && minBalance !== null && (
            <div className="mt-2 rounded-lg bg-amber-50/80 border border-amber-200/90 p-2 text-[11px] text-amber-800 dark:bg-amber-950/30 dark:border-amber-900/50 dark:text-amber-300 flex items-start gap-1.5">
              <FiAlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <span>
                Maintain at least <strong>{formattedMin}</strong> to receive new customer service requests.
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-3.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            router.push("/dashboard/wallet?action=topup");
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1677FF] hover:bg-[#1264db] text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
        >
          <FiPlusCircle className="w-3.5 h-3.5" />
          <span>Top-Up Buffer</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            router.push("/dashboard/wallet");
          }}
          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 text-xs font-bold transition-colors cursor-pointer shadow-2xs"
        >
          <span>View Wallet</span>
          <FiArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
