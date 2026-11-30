"use client";

import { useMemo, useState, useEffect, useCallback, Suspense } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Building,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  DollarSign,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  PlusCircle,
  RefreshCw,
  X,
} from "lucide-react";
import toast from "react-hot-toast";

import { useShopStore } from "@/store/shopStore";
import { useAuthStore } from "@/store/authStore";
import { useUIStore } from "@/store/ui.store";
import {
  emptyStateClass,
  fieldClass,
  pageShellClass,
} from "@/components/ui/workspace";
import {
  ShopBankDetails,
  UpdateShopBankDetailsDto,
  ShopTransactionItem,
  ShopWalletOverview,
  ShopPayoutMode,
  ShopPayoutResult,
  ShopPayoutItem,
} from "@/types/wallet";
import {
  getShopTransactions,
  getShopBankDetails,
  updateShopBankDetails,
  getShopWallet,
  requestShopPayout,
  getPlatformConfig,
  extractApiErrorMessage,
} from "@/lib/api";
import dynamic from "next/dynamic";
const AddAmountModal = dynamic(() => import("@/components/dashboard/AddAmountModal"), {
  ssr: false,
});

const INTERNAL_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function visibleLedgerRef(value?: string | null): string | null {
  const text = value?.trim() ?? "";
  if (!text || INTERNAL_UUID.test(text)) return null;
  return text;
}

// ─────────────────────────────────────────────────────────────
// HELPER COMPONENTS
// ─────────────────────────────────────────────────────────────
function TxCopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("ID copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy ID");
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-300 transition-colors cursor-pointer"
      title="Copy ID"
    >
      {copied ? (
        <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
      ) : (
        <Copy className="h-3 w-3" />
      )}
    </button>
  );
}

function formatPayoutDate(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  const day = d.toLocaleDateString("en-IN", {
    timeZone: IST_TIMEZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const time = d
    .toLocaleTimeString("en-IN", {
      timeZone: IST_TIMEZONE,
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
    .toUpperCase();
  return `${day} at ${time}`;
}

function PayoutStatusBadge({
  status,
  settledRef,
  settledAt,
  rejectReason,
  amount,
}: {
  status: string;
  settledRef?: string | null;
  settledAt?: string | null;
  rejectReason?: string | null;
  amount: number;
}) {
  const normalizedStatus = (status || "pending").toLowerCase();

  if (normalizedStatus === "completed" || normalizedStatus === "settled") {
    const formattedSettledDate = formatPayoutDate(settledAt);
    return (
      <div className="space-y-1">
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-400 dark:border-emerald-800">
          <span>✅</span>
          <span>Paid & Settled</span>
        </span>
        <div className="text-[11px] text-emerald-700 dark:text-emerald-400 leading-snug space-y-0.5">
          <p>Disbursed!</p>
          {settledRef && (
            <p className="font-mono font-semibold">
              Reference: <span className="underline">{settledRef}</span>
            </p>
          )}
          {formattedSettledDate && (
            <p className="text-slate-500 dark:text-slate-400">
              Settled on: {formattedSettledDate}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (normalizedStatus === "rejected") {
    return (
      <div className="space-y-1">
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-400 dark:border-rose-800">
          <span>❌</span>
          <span>Rejected & Refunded</span>
        </span>
        <p className="text-[11px] text-rose-700 dark:text-rose-400 leading-snug">
          {rejectReason ? `Reason: ${rejectReason}. ` : ""}
          ₹{formatInr(amount)} has been returned to your wallet balance.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-400 dark:border-amber-800">
        <span>⏳</span>
        <span>In Review / Processing</span>
      </span>
      <p className="text-[11px] text-amber-700 dark:text-amber-400 leading-snug">
        Admin is verifying and transferring funds to your account.
      </p>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// CONSTANTS & TYPES
// ─────────────────────────────────────────────────────────────
export type DateFilterType = "today" | "yesterday" | "last7days" | "last30days" | "custom";
export type TxTypeFilter = "all" | "credit" | "debit";

const IST_TIMEZONE = "Asia/Kolkata";

function formatInr(amount: number): string {
  return Number(amount).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function trimBankValue(value?: string): string {
  return (value || "").trim();
}

function meaningfulBankValue(value?: string): string {
  const trimmed = trimBankValue(value);
  const token = trimmed.toLowerCase();
  if (
    !trimmed ||
    token === "-" ||
    token === "—" ||
    token === "--" ||
    token === "n/a" ||
    token === "na" ||
    token === "null" ||
    token === "undefined" ||
    token === "none" ||
    token === "not provided" ||
    token === "not available"
  ) {
    return "";
  }
  return trimmed;
}

function maskAccountNumber(accountNumber?: string): string {
  const num = trimBankValue(accountNumber);
  if (!num) return "—";
  if (num.length <= 4) return "••••";
  return `•••• ${num.slice(-4)}`;
}

type BankFormErrors = Partial<
  Record<
    | "bank_account_holder_name"
    | "bank_account_number"
    | "confirm_account_number"
    | "bank_ifsc_code"
    | "bank_name"
    | "upi_id"
    | "gpay_number",
    string
  >
>;

const IFSC_PATTERN = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const UPI_PATTERN = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z][a-zA-Z0-9.-]+$/;
const GPAY_PATTERN = /^[6-9]\d{9}$/;
const ACCOUNT_NUMBER_PATTERN = /^\d{9,18}$/;

function hasSavedBankDetails(details: ShopBankDetails | null | undefined): boolean {
  if (!details) return false;
  const holder = meaningfulBankValue(details.bank_account_holder_name);
  const accountNumber = meaningfulBankValue(details.bank_account_number);
  const ifsc = meaningfulBankValue(details.bank_ifsc_code).toUpperCase();
  const bankName = meaningfulBankValue(details.bank_name);
  return (
    holder.length >= 2 &&
    ACCOUNT_NUMBER_PATTERN.test(accountNumber) &&
    IFSC_PATTERN.test(ifsc) &&
    bankName.length >= 2
  );
}

function istParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || "00";
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour: Number(get("hour")),
    minute: Number(get("minute")),
    second: Number(get("second")),
  };
}

function istIso(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  ms = 0
): string {
  const pad = (n: number, width = 2) => String(n).padStart(width, "0");
  return `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:${pad(second)}.${pad(ms, 3)}+05:30`;
}

function shiftIstDate(year: number, month: number, day: number, deltaDays: number) {
  const noonIstMs = Date.parse(istIso(year, month, day, 12, 0, 0, 0)) + deltaDays * 24 * 60 * 60 * 1000;
  const shifted = istParts(new Date(noonIstMs));
  return { year: shifted.year, month: shifted.month, day: shifted.day };
}

function formatTransactionDate(dateStr: string): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  const day = d.toLocaleDateString("en-IN", {
    timeZone: IST_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const time = d
    .toLocaleTimeString("en-IN", {
      timeZone: IST_TIMEZONE,
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
    .toUpperCase();
  return `${day}, ${time}`;
}

function getTransactionDetails(tx: ShopTransactionItem) {
  const type = String(tx.transaction_type || "").toLowerCase();
  const isCredit = type === "credit";
  const log = (tx.log || "").trim();

  return {
    isCredit,
    category: isCredit ? "Credit" : "Debit",
    statusText: isCredit ? "Credit" : "Debit",
    mobileStatusText: isCredit ? "CREDIT" : "DEBIT",
    statusColor: (isCredit ? "emerald" : "rose") as "emerald" | "rose",
    description: log || (isCredit ? "Credit" : "Debit"),
  };
}

const DATE_FILTER_OPTIONS: { key: DateFilterType; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "last7days", label: "Last 7 Days" },
  { key: "last30days", label: "Last 30 Days" },
  { key: "custom", label: "Custom Date" },
];

function calculateDateRange(filter: DateFilterType, customDateStr: string): { startDate: string; endDate: string } {
  const now = new Date();
  const current = istParts(now);
  const nowIso = now.toISOString();

  if (filter === "today") {
    return {
      startDate: istIso(current.year, current.month, current.day, 0, 0, 0, 0),
      endDate: nowIso,
    };
  }

  if (filter === "yesterday") {
    const y = shiftIstDate(current.year, current.month, current.day, -1);
    return {
      startDate: istIso(y.year, y.month, y.day, 0, 0, 0, 0),
      endDate: istIso(y.year, y.month, y.day, 23, 59, 59, 999),
    };
  }

  if (filter === "last7days") {
    const start = shiftIstDate(current.year, current.month, current.day, -6);
    return {
      startDate: istIso(start.year, start.month, start.day, 0, 0, 0, 0),
      endDate: nowIso,
    };
  }

  if (filter === "last30days") {
    const start = shiftIstDate(current.year, current.month, current.day, -29);
    return {
      startDate: istIso(start.year, start.month, start.day, 0, 0, 0, 0),
      endDate: nowIso,
    };
  }

  if (filter === "custom" && customDateStr) {
    const [year, month, day] = customDateStr.split("-").map(Number);
    if (year && month && day) {
      return {
        startDate: istIso(year, month, day, 0, 0, 0, 0),
        endDate: istIso(year, month, day, 23, 59, 59, 999),
      };
    }
  }

  const fallback = shiftIstDate(current.year, current.month, current.day, -6);
  return {
    startDate: istIso(fallback.year, fallback.month, fallback.day, 0, 0, 0, 0),
    endDate: nowIso,
  };
}

function WalletPageContent() {
  const searchParams = useSearchParams();
  const shop = useShopStore((state) => state.shop);
  const shopLoading = useShopStore((state) => state.loading);
  const fetchShopByUser = useShopStore((state) => state.fetchShopByUser);
  const userId = useAuthStore((state) => state.user?.id);
  const shopId = shop?.id;

  // ─────────────────────────────────────────────────────────────
  // 1. DATA STATES
  // ─────────────────────────────────────────────────────────────
  const [walletOverview, setWalletOverview] = useState<ShopWalletOverview | null>(null);
  const [walletLoading, setWalletLoading] = useState(true);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [shopCancelPenalty, setShopCancelPenalty] = useState<number | null>(null);
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutMode, setPayoutMode] = useState<ShopPayoutMode>("upi");
  const [payoutNotes, setPayoutNotes] = useState("");
  const [payoutSubmitting, setPayoutSubmitting] = useState(false);
  const [payoutNotice, setPayoutNotice] = useState<ShopPayoutResult | null>(null);

  // Transactions: full date-range list from the API, then type-filter + paginate locally.
  // The Shop transaction API has no type query param; tab totals must not reuse the unfiltered API total.
  const [transactions, setTransactions] = useState<ShopTransactionItem[]>([]);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [isLoadingTx, setIsLoadingTx] = useState<boolean>(true);
  const [txError, setTxError] = useState<string | null>(null);

  // Bank Details
  const [bankDetails, setBankDetails] = useState<ShopBankDetails | null>(null);
  const [isLoadingBank, setIsLoadingBank] = useState<boolean>(true);
  const [bankError, setBankError] = useState<string | null>(null);

  // Filters State
  const [typeFilter, setTypeFilter] = useState<TxTypeFilter>("all");
  const [dateFilter, setDateFilter] = useState<DateFilterType>("last7days");
  const [customDate, setCustomDate] = useState<string>(() => {
    const p = istParts();
    return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
  });

  const filteredTransactions = useMemo(() => {
    if (typeFilter === "all") return transactions;
    return transactions.filter(
      (tx) => String(tx.transaction_type || "").toLowerCase() === typeFilter
    );
  }, [transactions, typeFilter]);

  const totalTransactions = filteredTransactions.length;
  const totalPages = Math.max(1, Math.ceil(totalTransactions / pageSize));
  const hasPreviousPage = currentPage > 1;
  const hasNextPage = currentPage < totalPages;
  const startIndex = totalTransactions > 0 ? (currentPage - 1) * pageSize + 1 : 0;
  const endIndex = Math.min(currentPage * pageSize, totalTransactions);
  const pagedTransactions = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredTransactions.slice(start, start + pageSize);
  }, [filteredTransactions, currentPage, pageSize]);

  // Modals state
  const [showAddMoneyModal, setShowAddMoneyModal] = useState(
    () => searchParams.get("action") === "topup"
  );

  const [showBankModal, setShowBankModal] = useState<boolean>(false);
  const openModal = useUIStore((state) => state.openModal);
  const closeModal = useUIStore((state) => state.closeModal);

  useEffect(() => {
    if (!showBankModal) return;
    openModal();
    return () => closeModal();
  }, [showBankModal, openModal, closeModal]);

  // Bank Edit Form State
  const [bankForm, setBankForm] = useState<UpdateShopBankDetailsDto>({
    bank_account_holder_name: "",
    bank_account_number: "",
    bank_ifsc_code: "",
    bank_name: "",
    upi_id: "",
    gpay_number: "",
  });
  const [confirmAccountNumber, setConfirmAccountNumber] = useState("");
  const [bankFormErrors, setBankFormErrors] = useState<BankFormErrors>({});
  const [isSavingBank, setIsSavingBank] = useState<boolean>(false);
  const [showFullAccountNo, setShowFullAccountNo] = useState<boolean>(false);

  // ─────────────────────────────────────────────────────────────
  // 2. FETCH LIVE TRANSACTIONS WITH PAGINATION
  // ─────────────────────────────────────────────────────────────
  const fetchTransactions = useCallback(async (): Promise<boolean> => {
    if (!shopId) return false;

    setIsLoadingTx(true);
    setTxError(null);

    try {
      const { startDate, endDate } = calculateDateRange(dateFilter, customDate);
      const probe = await getShopTransactions(shopId, {
        limit: 10,
        offset: 0,
        startDate,
        endDate,
      });

      if (!probe?.success || !probe.data) {
        setTransactions([]);
        setTxError(probe?.message || "Unable to load transaction records from server.");
        return false;
      }

      const apiTotal = Number(probe.data.total ?? 0);
      let list = probe.data.transactions || [];
      if (Number.isFinite(apiTotal) && apiTotal > list.length) {
        const allRes = await getShopTransactions(shopId, {
          limit: apiTotal,
          offset: 0,
          startDate,
          endDate,
        });
        if (!allRes?.success || !allRes.data) {
          setTxError(allRes?.message || "Unable to load transaction records from server.");
          return false;
        }
        list = allRes.data.transactions || [];
      }

      setTransactions(list);
      return true;
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(err, "Unable to load transaction records from server.");
      setTxError(msg);
      toast.error(msg);
      setTransactions([]);
      return false;
    } finally {
      setIsLoadingTx(false);
    }
  }, [shopId, dateFilter, customDate]);

  useEffect(() => {
    if (shopId) return;
    setIsLoadingTx(Boolean(shopLoading));
    if (!shopLoading) setTransactions([]);
  }, [shopId, shopLoading]);

  useEffect(() => {
    if (!shopId) return;
    setCurrentPage(1);
    void fetchTransactions();
  }, [shopId, fetchTransactions]);

  useEffect(() => {
    setCurrentPage(1);
  }, [typeFilter, pageSize]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(1);
    }
  }, [currentPage, totalPages]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages || newPage === currentPage || isLoadingTx) {
      return;
    }
    setCurrentPage(newPage);
  };

  const handlePageSizeChange = (newSize: number) => {
    if (newSize === pageSize || isLoadingTx) return;
    setPageSize(newSize);
    setCurrentPage(1);
  };

  const handleRetryTransactions = () => {
    void fetchTransactions();
  };

  const loadWallet = useCallback(async (): Promise<boolean> => {
    setWalletLoading(true);
    setWalletError(null);
    try {
      const res = await getShopWallet();
      setWalletOverview(res.data);
      return true;
    } catch (err: unknown) {
      setWalletError(extractApiErrorMessage(err, "Unable to load wallet details."));
      return false;
    } finally {
      setWalletLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  // ─────────────────────────────────────────────────────────────
  // 3. FETCH LIVE BANK DETAILS
  // ─────────────────────────────────────────────────────────────
  const hydrateBankForm = (details: ShopBankDetails | null | undefined) => {
    const accountNumber = details?.bank_account_number || "";
    setBankForm({
      bank_account_holder_name: details?.bank_account_holder_name || "",
      bank_account_number: accountNumber,
      bank_ifsc_code: details?.bank_ifsc_code || "",
      bank_name: details?.bank_name || "",
      upi_id: details?.upi_id || "",
      gpay_number: details?.gpay_number || "",
    });
    setConfirmAccountNumber(accountNumber);
    setBankFormErrors({});
    setShowFullAccountNo(false);
  };

  const openBankForm = (details: ShopBankDetails | null | undefined = bankDetails) => {
    hydrateBankForm(details);
    setShowBankModal(true);
  };

  const loadBankDetails = useCallback(async (): Promise<boolean> => {
    setIsLoadingBank(true);
    setBankError(null);

    try {
      const res = await getShopBankDetails();
      if (res && res.success) {
        const details = res.data ?? null;
        setBankDetails(details);
        hydrateBankForm(details);
        return true;
      }

      setBankDetails(null);
      setBankError(res?.message || "Unable to retrieve saved bank details.");
      return false;
    } catch (err: unknown) {
      const msg = extractApiErrorMessage(err, "Unable to retrieve saved bank details.");
      setBankError(msg);
      setBankDetails(null);
      return false;
    } finally {
      setIsLoadingBank(false);
    }
  }, []);

  useEffect(() => {
    loadBankDetails();
  }, [loadBankDetails]);

  // ─────────────────────────────────────────────────────────────
  // 4. FETCH PLATFORM CONFIGURATION (DYNAMIC MINIMUM BALANCE)
  // ─────────────────────────────────────────────────────────────
  const loadPlatformConfig = useCallback(async (): Promise<boolean> => {
    try {
      const res = await getPlatformConfig();
      const penalty = res.data?.shop_cancel_penalty;
      setShopCancelPenalty(typeof penalty === "number" && Number.isFinite(penalty) ? penalty : null);
      return Boolean(res && res.success);
    } catch {
      setShopCancelPenalty(null);
      return false;
    }
  }, []);

  useEffect(() => {
    loadPlatformConfig();
  }, [loadPlatformConfig]);

  useEffect(() => {
    const id = shop?.user?.id || userId;
    if (id) {
      fetchShopByUser(id).catch(() => { });
    }
  }, [shop?.user?.id, userId, fetchShopByUser]);

  // ─────────────────────────────────────────────────────────────
  // 5. BALANCE & STATUS COMPUTATIONS
  // ─────────────────────────────────────────────────────────────
  const totalBalance = walletOverview?.wallet_amount ?? null;
  const withdrawableAmount = walletOverview?.withdrawable_amount ?? null;
  const requiredMinBalance = walletOverview?.min_wallet_balance ?? null;
  const isLowBalance =
    totalBalance !== null && requiredMinBalance !== null && totalBalance < requiredMinBalance;
  const balanceLabel = walletLoading && !walletOverview ? "..." : totalBalance !== null ? `₹${formatInr(totalBalance)}` : "—";

  const maskedBankAccount = maskAccountNumber(bankDetails?.bank_account_number);
  const hasRegisteredPayout = hasSavedBankDetails(bankDetails);

  // ─────────────────────────────────────────────────────────────
  // 6. ACTION HANDLERS
  // ─────────────────────────────────────────────────────────────
  const validateBankForm = (): boolean => {
    const holder = trimBankValue(bankForm.bank_account_holder_name);
    const accountNumber = trimBankValue(bankForm.bank_account_number);
    const confirmNumber = trimBankValue(confirmAccountNumber);
    const ifsc = trimBankValue(bankForm.bank_ifsc_code).toUpperCase();
    const bankName = trimBankValue(bankForm.bank_name);
    const upiId = trimBankValue(bankForm.upi_id);
    const gpayNumber = trimBankValue(bankForm.gpay_number);
    const errors: BankFormErrors = {};

    if (holder.length < 2) {
      errors.bank_account_holder_name = "Enter the account holder name.";
    }
    if (!ACCOUNT_NUMBER_PATTERN.test(accountNumber)) {
      errors.bank_account_number = "Enter a valid 9–18 digit account number.";
    }
    if (!confirmNumber) {
      errors.confirm_account_number = "Confirm the account number.";
    } else if (confirmNumber !== accountNumber) {
      errors.confirm_account_number = "Account numbers do not match.";
    }
    if (!IFSC_PATTERN.test(ifsc)) {
      errors.bank_ifsc_code = "Enter a valid IFSC code (e.g. HDFC0001234).";
    }
    if (bankName.length < 2) {
      errors.bank_name = "Enter the bank name.";
    }
    if (upiId && !UPI_PATTERN.test(upiId)) {
      errors.upi_id = "Enter a valid UPI ID (e.g. name@okhdfcbank).";
    }
    if (gpayNumber && !GPAY_PATTERN.test(gpayNumber)) {
      errors.gpay_number = "Enter a valid 10-digit GPay number.";
    }

    setBankFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveBankDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateBankForm() || isSavingBank) return;

    setIsSavingBank(true);

    try {
      const payload: UpdateShopBankDetailsDto = {
        bank_account_holder_name: trimBankValue(bankForm.bank_account_holder_name),
        bank_account_number: trimBankValue(bankForm.bank_account_number),
        bank_ifsc_code: trimBankValue(bankForm.bank_ifsc_code).toUpperCase(),
        bank_name: trimBankValue(bankForm.bank_name),
        upi_id: trimBankValue(bankForm.upi_id) || undefined,
        gpay_number: trimBankValue(bankForm.gpay_number) || undefined,
      };

      const res = await updateShopBankDetails(payload);
      if (!res?.success) {
        toast.error(res?.message || "Failed to update bank details.");
        return;
      }

      const refreshed = await loadBankDetails();
      if (!refreshed && res.data) {
        setBankError(null);
        setBankDetails(res.data);
        hydrateBankForm(res.data);
      }
      await loadWallet();

      toast.success(res.message || "Bank details saved successfully.");
      setShowBankModal(false);
      setShowFullAccountNo(false);
    } catch (err: unknown) {
      toast.error(extractApiErrorMessage(err, "Failed to update bank details."));
    } finally {
      setIsSavingBank(false);
    }
  };

  const handleWithdraw = () => {
    if (walletLoading) {
      toast.error("Please wait while wallet details are loading.");
      return;
    }
    if (!walletOverview?.is_payout_configured) {
      toast.error("Add your Bank Account or UPI ID to enable withdrawals.");
      openBankForm(bankDetails);
      return;
    }
    const preference = walletOverview.payout_preference;
    setPayoutMode(preference === "bank_transfer" ? "bank_transfer" : "upi");
    setPayoutAmount(
      walletOverview.withdrawable_amount > 0 ? String(walletOverview.withdrawable_amount) : "",
    );
    setPayoutNotes("");
    setShowPayoutModal(true);
  };

  const handleSubmitPayout = async (event: React.FormEvent) => {
    event.preventDefault();
    if (payoutSubmitting) return;
    const amount = Number(payoutAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Enter a withdrawal amount greater than zero.");
      return;
    }
    setPayoutSubmitting(true);
    try {
      const res = await requestShopPayout({
        amount,
        payout_mode: payoutMode,
        notes: payoutNotes,
      });
      setWalletOverview((current) =>
        current
          ? { ...current, wallet_amount: res.data.remaining_wallet_amount }
          : current,
      );
      setPayoutNotice(res.data);
      setShowPayoutModal(false);
      toast.success(
        res.data.payout_status
          ? `${res.message} Status: ${res.data.payout_status}.`
          : res.message,
      );
      void loadWallet();
      void fetchTransactions();
    } catch (err: unknown) {
      toast.error(extractApiErrorMessage(err, "Payout request failed"));
    } finally {
      setPayoutSubmitting(false);
    }
  };

  const handleRefreshAll = () => {
    handleRetryTransactions();
    loadBankDetails();
    loadPlatformConfig();
    void loadWallet();
    if (shop?.user?.id) {
      fetchShopByUser(shop.user.id);
    }
  };

  return (
    <div className={`${pageShellClass} px-0 py-4 pb-28 sm:pb-12 space-y-5 lg:max-w-7xl lg:mx-auto`}>
      {/* ─────────────────────────────────────────────────────────────
          SECTION 1: OPERATING BALANCE HERO CARD & SECONDARY STATS
      ───────────────────────────────────────────────────────────── */}
      <div className="rounded-2xl lg:rounded-3xl bg-gradient-to-br from-[#1877F2] via-[#1677FF] to-[#0E5FD6] text-white p-3.5 sm:p-5 lg:p-7 shadow-lg shadow-blue-500/10 relative overflow-hidden">
        {/* Subtle decorative background gradient blur circle */}
        <div className="absolute -top-12 -right-12 w-48 h-48 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-12 w-56 h-56 bg-sky-400/15 rounded-full blur-3xl pointer-events-none" />

        {/* Content row (Desktop, Tablet & Mobile) */}
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 lg:gap-5">
          {/* Balance info */}
          <div className="space-y-1 lg:space-y-1.5 min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0">
                <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-white/80">
                  TOTAL OPERATING BALANCE
                </span>
                <span className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold bg-white/15 backdrop-blur-md border border-white/20 text-white">
                  <span className={`h-1.5 w-1.5 rounded-full ${requiredMinBalance === null
                    ? "bg-slate-300"
                    : isLowBalance
                      ? "bg-amber-300 animate-pulse"
                      : "bg-emerald-300"
                    }`} />
                  {requiredMinBalance === null
                    ? "Min balance pending"
                    : isLowBalance
                      ? `Low Balance (<₹${requiredMinBalance.toFixed(0)})`
                      : `Active & Eligible (≥₹${requiredMinBalance.toFixed(0)})`}
                </span>
              </div>

              {/* Mobile Refresh Button */}
              <button
                type="button"
                onClick={handleRefreshAll}
                className="lg:hidden w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 text-white flex items-center justify-center border border-white/20 backdrop-blur-md cursor-pointer shrink-0 transition-all shadow-xs"
                title="Refresh wallet data"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoadingTx ? "animate-spin" : ""}`} />
              </button>
            </div>

            <div className="pt-0.5">
              <span className="text-2xl sm:text-3xl lg:text-[42px] font-black tracking-tight text-white tabular-nums drop-shadow-xs">
                {balanceLabel}
              </span>
            </div>

            <p className="text-xs text-white/85 leading-snug lg:leading-relaxed max-w-xl">
              Operating wallet balance for claiming online requests and managing service fees.
              {withdrawableAmount !== null ? (
                <> Available to withdraw: <strong className="text-white underline decoration-white/40">₹{formatInr(withdrawableAmount)}</strong>.</>
              ) : ""}
            </p>
          </div>

          {/* Desktop Right Action Buttons */}
          <div className="hidden lg:flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleRefreshAll}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm border border-white/20 backdrop-blur-md transition-all active:scale-[0.98] cursor-pointer min-h-[42px] shadow-2xs"
              title="Refresh wallet data"
            >
              <RefreshCw className={`h-4 w-4 ${isLoadingTx ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddMoneyModal(true)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-blue-50 text-[#1677FF] font-extrabold text-sm shadow-md transition-all active:scale-[0.98] cursor-pointer min-h-[42px]"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Add Amount</span>
            </button>

            {walletOverview && !walletOverview.is_payout_configured ? (
              <button
                type="button"
                onClick={() => openBankForm(bankDetails)}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-900 font-extrabold text-sm shadow-md transition-all active:scale-[0.98] cursor-pointer min-h-[42px]"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" />
                <span>Add Bank / UPI</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleWithdraw}
                disabled={withdrawableAmount !== null && withdrawableAmount <= 0}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm border border-white/20 backdrop-blur-md transition-all active:scale-[0.98] cursor-pointer min-h-[42px] disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs"
              >
                <ArrowUpRight className="h-4 w-4 stroke-[2.5]" />
                <span>Withdraw</span>
              </button>
            )}
          </div>

          {/* Mobile & Tablet Action Buttons */}
          <div className="lg:hidden pt-0.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setShowAddMoneyModal(true)}
              className="w-full inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 py-2 rounded-xl bg-white text-[#1677FF] font-extrabold text-xs sm:text-sm shadow-md transition-all active:scale-[0.98] cursor-pointer"
            >
              <Plus className="h-4 w-4 stroke-[2.5] shrink-0" />
              <span>Add Amount</span>
            </button>
            {walletOverview && !walletOverview.is_payout_configured ? (
              <button
                type="button"
                onClick={() => openBankForm(bankDetails)}
                className="w-full inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 py-2 rounded-xl bg-amber-400 text-slate-900 font-extrabold text-xs sm:text-sm shadow-md transition-all active:scale-[0.98] cursor-pointer"
              >
                <Plus className="h-4 w-4 stroke-[2.5] shrink-0" />
                <span className="hidden sm:inline">Add Bank Details</span>
                <span className="sm:hidden">Add Bank</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleWithdraw}
                disabled={withdrawableAmount !== null && withdrawableAmount <= 0}
                className="w-full inline-flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm border border-white/25 backdrop-blur-md shadow-2xs transition-all active:scale-[0.98] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ArrowUpRight className="h-4 w-4 stroke-[2.5] shrink-0" />
                <span>Withdraw</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 transition-all hover:border-slate-300 dark:hover:border-slate-700 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Withdrawable Balance
            </span>
            <div className="h-7 w-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <ArrowUpRight className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums tracking-tight">
            {walletLoading && !walletOverview ? "..." : withdrawableAmount !== null ? `₹${formatInr(withdrawableAmount)}` : "—"}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Funds eligible for withdrawal to your registered bank account or UPI ID.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 transition-all hover:border-slate-300 dark:hover:border-slate-700 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Reserve Minimum Balance
            </span>
            <div className="h-7 w-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#1677FF] dark:text-blue-400 flex items-center justify-center">
              <Building className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums tracking-tight">
            {requiredMinBalance !== null ? `₹${formatInr(requiredMinBalance)}` : "—"}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            ₹{requiredMinBalance !== null ? formatInr(requiredMinBalance) : "50"} must remain in your wallet to receive online order requests.
          </p>
        </div>
      </div>

      {walletError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
          {walletError}
        </div>
      ) : null}

      {walletOverview && walletOverview.is_payout_configured === false ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          Add your Bank Account or UPI ID to enable withdrawals.
        </div>
      ) : null}

      {payoutNotice ? (
        <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200">
          Payout {payoutNotice.payout_reference || payoutNotice.transaction_id} is {payoutNotice.payout_status || "initiated"}.
          {payoutNotice.destination ? ` Destination: ${payoutNotice.destination}.` : ""} This transfer is initiated, not completed.
        </div>
      ) : null}

      {/* ─────────────────────────────────────────────────────────────
          LOW-BALANCE WARNING NOTIFICATION (WHEN BELOW MINIMUM)
      ───────────────────────────────────────────────────────────── */}
      {isLowBalance && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900 shadow-xs dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="space-y-0.5 min-w-0">
                <h4 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                  Low wallet balance: {totalBalance !== null ? `₹${formatInr(totalBalance)}` : "—"}
                </h4>
                <p className="text-xs text-amber-800 dark:text-amber-300/90 leading-relaxed">
                  Maintain at least <strong>₹{requiredMinBalance !== null ? formatInr(requiredMinBalance) : "—"}</strong> to claim online orders.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowAddMoneyModal(true)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-amber-700 transition-colors shrink-0 cursor-pointer"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>Top-Up Buffer Now</span>
            </button>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SECTION 2: BANK ACCOUNT DETAILS
      ───────────────────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-slate-100 bg-white p-4 sm:p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3.5 sm:space-y-4">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#1677FF] dark:bg-blue-950 dark:text-blue-400 shrink-0">
              <Building className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white whitespace-nowrap truncate">
                  Bank Account Details
                </h3>
                {hasRegisteredPayout && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 shrink-0">
                    <Check className="h-2.5 w-2.5" />
                    <span>Saved</span>
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block truncate">
                Used for Admin settlement payouts.
              </p>
            </div>
          </div>

          {!isLoadingBank && hasRegisteredPayout ? (
            <button
              type="button"
              onClick={() => openBankForm(bankDetails)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 text-xs font-semibold shadow-2xs transition-colors cursor-pointer shrink-0 min-h-[34px] active:scale-95"
            >
              <Edit3 className="h-3.5 w-3.5 text-slate-500 shrink-0" />
              <span className="hidden sm:inline">Edit Account Details</span>
              <span className="sm:hidden">Edit</span>
            </button>
          ) : !isLoadingBank ? (
            <button
              type="button"
              onClick={() => openBankForm(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1677FF] hover:bg-[#1366db] text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer shrink-0 min-h-[34px] active:scale-95"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Add Bank Account Details</span>
              <span className="sm:hidden">Add Bank</span>
            </button>
          ) : null}
        </div>

        {isLoadingBank ? (
          <div className="py-6 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <RefreshCw className="h-4 w-4 animate-spin text-[#1677FF]" />
            <span>Loading bank details...</span>
          </div>
        ) : hasRegisteredPayout ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3 text-xs">
            <div className="rounded-xl bg-[#F8FAFC] dark:bg-slate-950/60 p-2.5 sm:p-3.5 space-y-0.5 sm:space-y-1 min-w-0">
              <span className="text-[10px] font-semibold uppercase text-slate-400 tracking-wider block truncate">
                ACCOUNT HOLDER
              </span>
              <p className="font-bold text-slate-900 dark:text-white truncate text-xs sm:text-sm">
                {bankDetails?.bank_account_holder_name || "—"}
              </p>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] dark:bg-slate-950/60 p-2.5 sm:p-3.5 space-y-0.5 sm:space-y-1 min-w-0">
              <span className="text-[10px] font-semibold uppercase text-slate-400 tracking-wider block truncate">
                ACCOUNT NUMBER
              </span>
              <p className="font-mono font-bold text-slate-900 dark:text-white text-xs sm:text-sm truncate">
                {maskedBankAccount}
              </p>
              <p className="font-bold text-slate-500 dark:text-slate-400 truncate text-xs">
                {bankDetails?.bank_name || "—"}
              </p>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] dark:bg-slate-950/60 p-2.5 sm:p-3.5 space-y-0.5 sm:space-y-1 min-w-0">
              <span className="text-[10px] font-semibold uppercase text-slate-400 tracking-wider block truncate">
                IFSC CODE
              </span>
              <p className="font-mono font-bold text-slate-900 dark:text-white text-xs sm:text-sm truncate">
                {bankDetails?.bank_ifsc_code || "—"}
              </p>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] dark:bg-slate-950/60 p-2.5 sm:p-3.5 space-y-0.5 sm:space-y-1 min-w-0">
              <span className="text-[10px] font-semibold uppercase text-slate-400 tracking-wider block truncate">
                UPI / GPAY
              </span>
              <p className="font-mono font-bold text-slate-900 dark:text-white truncate text-xs sm:text-sm">
                {bankDetails?.upi_id || "—"}
              </p>
              {bankDetails?.gpay_number ? (
                <p className="text-slate-400 text-xs truncate">
                  GPay {bankDetails.gpay_number}
                </p>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 p-6 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-dashed border-slate-200 dark:border-slate-800 text-center">
            {bankError ? (
              <div className="w-full rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs text-rose-900 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left">
                <span>{bankError}</span>
                <button
                  type="button"
                  onClick={() => void loadBankDetails()}
                  className="underline font-semibold cursor-pointer"
                >
                  Retry
                </button>
              </div>
            ) : null}
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              No bank account details saved
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
              Add your bank account so Admin can send settlement payouts to the correct destination.
            </p>
            <button
              type="button"
              onClick={() => openBankForm(null)}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1677FF] hover:bg-[#1366db] text-white text-sm font-bold shadow-xs transition-all active:scale-[0.98] cursor-pointer"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Add Bank Account Details</span>
            </button>
          </div>
        )}
      </div>

      {/* ─────────────────────────────────────────────────────────────
          SECTION 2.5: RECENT WITHDRAWAL / PAYOUT REQUESTS
      ───────────────────────────────────────────────────────────── */}
      {walletOverview?.recent_payouts && walletOverview.recent_payouts.length > 0 && (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 shrink-0">
                <ArrowUpRight className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  Withdrawal Requests &amp; Payout Status
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Track live status of your withdrawal transfers from submission to settlement.
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 shrink-0">
              {walletOverview.recent_payouts.length} recent
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {walletOverview.recent_payouts.map((payout) => {
              const displayId = visibleLedgerRef(payout.id);
              const dateStr = payout.created_at
                ? new Date(payout.created_at).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })
                : "—";

              return (
                <div key={payout.id} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
                        ₹{formatInr(payout.amount)}
                      </span>
                      {displayId ? (
                        <>
                          <span className="text-slate-300 dark:text-slate-700">•</span>
                          <span className="text-xs text-slate-600 dark:text-slate-300 font-mono bg-slate-50 dark:bg-slate-800/80 px-2 py-0.5 rounded flex items-center gap-1 border border-slate-200/60 dark:border-slate-700/60">
                            <span>{displayId}</span>
                            <TxCopyButton text={displayId} />
                          </span>
                        </>
                      ) : null}
                      <span className="text-slate-300 dark:text-slate-700">•</span>
                      <span className="text-xs text-slate-400 dark:text-slate-500">{dateStr}</span>
                    </div>

                    <div className="sm:text-right">
                      <PayoutStatusBadge
                        status={payout.status}
                        settledRef={payout.settled_reference}
                        settledAt={payout.settled_at}
                        rejectReason={payout.rejection_reason}
                        amount={payout.amount}
                      />
                    </div>
                  </div>

                  {payout.log && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono bg-slate-50 dark:bg-slate-950/60 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800/80 break-all leading-relaxed">
                      {payout.log}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SECTION 3: TRANSACTION HISTORY
      ───────────────────────────────────────────────────────────── */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
        {/* Desktop History Header */}
        <div className="hidden sm:flex sm:items-start sm:justify-between gap-3 sm:gap-4 border-b border-slate-100 dark:border-slate-800 pb-3.5 flex-wrap">
          <div className="flex items-center gap-3 flex-wrap min-w-0">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Transaction History
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-[#1677FF] border border-blue-100 dark:bg-blue-950/60 dark:text-blue-400 dark:border-blue-900">
              {totalTransactions} records
            </span>

            {/* Type Filters on Desktop */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl ml-2 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setTypeFilter("all")}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${typeFilter === "all"
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xs font-bold"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
                  }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter("credit")}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${typeFilter === "credit"
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xs font-bold"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
                  }`}
              >
                Credits
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter("debit")}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${typeFilter === "debit"
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xs font-bold"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
                  }`}
              >
                Debits
              </button>
            </div>
          </div>

          {/* Desktop Date Filter Pills */}
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {DATE_FILTER_OPTIONS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setDateFilter(f.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${dateFilter === f.key
                  ? "bg-[#1677FF] text-white shadow-xs font-bold"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile History Header */}
        <div className="sm:hidden space-y-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white whitespace-nowrap">
              Transaction History
            </h3>
            <span className="text-xs font-semibold text-slate-400">
              {totalTransactions} records
            </span>
          </div>

          {/* Mobile Filter Bar: All / Credit / Debit | Date dropdown */}
          <div className="flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar pt-1">
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl shrink-0">
              <button
                type="button"
                onClick={() => setTypeFilter("all")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all min-h-[34px] flex items-center justify-center whitespace-nowrap cursor-pointer active:scale-95 ${typeFilter === "all"
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold shadow-2xs"
                  : "text-slate-600 dark:text-slate-300"
                  }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter("credit")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all min-h-[34px] flex items-center justify-center whitespace-nowrap cursor-pointer active:scale-95 ${typeFilter === "credit"
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold shadow-2xs"
                  : "text-slate-600 dark:text-slate-300"
                  }`}
              >
                Credit
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter("debit")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all min-h-[34px] flex items-center justify-center whitespace-nowrap cursor-pointer active:scale-95 ${typeFilter === "debit"
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold shadow-2xs"
                  : "text-slate-600 dark:text-slate-300"
                  }`}
              >
                Debit
              </button>
            </div>

            <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 shrink-0" />

            {/* Mobile Date Dropdown */}
            <div className="relative inline-flex items-center shrink-0">
              <Calendar className="h-3.5 w-3.5 text-[#1677FF] absolute left-2 pointer-events-none" />
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value as DateFilterType)}
                className="pl-6.5 pr-6 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#1677FF] min-h-[34px]"
              >
                <option value="today">Today</option>
                <option value="yesterday">Yesterday</option>
                <option value="last7days">Last 7 Days</option>
                <option value="last30days">Last 30 Days</option>
                <option value="custom">Custom Date</option>
              </select>
              <ChevronRight className="h-3 w-3 text-slate-400 absolute right-1.5 pointer-events-none rotate-90" />
            </div>
          </div>
        </div>

        {/* Custom Date Input (When custom is selected) */}
        {dateFilter === "custom" && (
          <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 dark:bg-slate-950/40 dark:border-slate-800 text-xs">
            <Calendar className="h-4 w-4 text-[#1677FF] shrink-0" />
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Filter by Date:
            </span>
            <input
              type="date"
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
              className={`${fieldClass} h-8 text-xs py-1 px-2.5 w-auto cursor-pointer`}
            />
          </div>
        )}

        {/* Loading State */}
        {isLoadingTx ? (
          <div className="py-12 text-center text-xs text-slate-400 flex flex-col items-center justify-center gap-2">
            <RefreshCw className="h-5 w-5 animate-spin text-[#1677FF]" />
            <span>Fetching transaction records from backend...</span>
          </div>
        ) : txError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-xs text-rose-900 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
              <span>{txError}</span>
            </div>
            <button
              type="button"
              onClick={handleRetryTransactions}
              className="px-2.5 py-1 rounded bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 dark:bg-rose-900/40 dark:border-rose-700 dark:text-rose-200 dark:hover:bg-rose-900/60 text-xs font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className={emptyStateClass}>
            <DollarSign className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
            <p className="mt-2 font-semibold text-slate-700 dark:text-slate-300">
              {typeFilter === "all"
                ? "No transaction records found for this period."
                : `No ${typeFilter} transactions found for this period.`}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Top-up credits, service settlements, and cancellation penalty debits will appear here once recorded by the backend.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Cards List View (< sm) */}
            <div className="sm:hidden space-y-2.5">
              {pagedTransactions.map((tx, idx) => {
                const details = getTransactionDetails(tx);
                const isCredit = details.isCredit;
                const txKey = tx.id || `mobile-tx-${idx}`;
                const displayRef = visibleLedgerRef(tx.id);
                const dateText = formatTransactionDate(tx.created_at || "");

                return (
                  <div
                    key={txKey}
                    className="rounded-xl border border-slate-100 bg-white p-3 shadow-2xs dark:border-slate-800 dark:bg-slate-900 min-w-0"
                  >
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      {/* Left: Icon + Title + Status + Ref */}
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${isCredit
                            ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
                            : "bg-rose-50 text-rose-500 dark:bg-rose-950/60 dark:text-rose-400"
                            }`}
                        >
                          {isCredit ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </div>

                        <div className="space-y-1 min-w-0 flex-1">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {details.description}
                          </p>
                          <div>
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wide ${details.statusColor === "emerald"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300"
                                : "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300"
                                }`}
                            >
                              {details.mobileStatusText}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-400 pt-0.5 min-w-0 flex-wrap">
                            {displayRef ? (
                              <>
                                <span className="font-mono font-semibold text-slate-600 dark:text-slate-300">{displayRef}</span>
                                <TxCopyButton text={displayRef} />
                                <span className="text-slate-300 dark:text-slate-600">•</span>
                              </>
                            ) : null}
                            <span className="font-sans text-slate-400">{dateText}</span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Amount + Subtitle */}
                      <div className="text-right shrink-0 pl-1">
                        <span
                          className={`font-black text-sm sm:text-base tabular-nums whitespace-nowrap block ${isCredit
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                            }`}
                        >
                          {isCredit ? "+" : "-"}₹{formatInr(Number(tx.transaction_amount))}
                        </span>
                        <span className="text-[10px] text-slate-400 block truncate max-w-[90px]">
                          {details.category}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table View (sm+) */}
            <div className="hidden sm:block overflow-x-auto rounded-xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-2xs">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4 font-bold">TRANSACTION / DESCRIPTION</th>
                    <th className="py-3 px-3 font-bold">REFERENCE ID</th>
                    <th className="py-3 px-3 font-bold">CATEGORY</th>
                    <th className="py-3 px-3 font-bold">DATE &amp; TIME</th>
                    <th className="py-3 px-3 font-bold">STATUS</th>
                    <th className="py-3 px-4 font-bold text-right">AMOUNT (INR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {pagedTransactions.map((tx, idx) => {
                    const details = getTransactionDetails(tx);
                    const isCredit = details.isCredit;
                    const txKey = tx.id || `tx-${idx}`;
                    const displayRef = visibleLedgerRef(tx.id);
                    const dateText = formatTransactionDate(tx.created_at || "");

                    return (
                      <tr key={txKey} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                        {/* Transaction / Description */}
                        <td className="py-3.5 px-4 text-slate-900 dark:text-white">
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${isCredit
                                ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
                                : "bg-rose-50 text-rose-500 dark:bg-rose-950/60 dark:text-rose-400"
                                }`}
                            >
                              {isCredit ? (
                                <ArrowDownLeft className="h-4 w-4 stroke-[2.5]" />
                              ) : (
                                <ArrowUpRight className="h-4 w-4 stroke-[2.5]" />
                              )}
                            </div>
                            <div>
                              <p className="font-bold text-xs text-slate-900 dark:text-white leading-snug">
                                {details.description}
                              </p>
                              <p className="text-[11px] text-slate-400 leading-snug">
                                {details.category}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Reference ID */}
                        <td className="py-3.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                          {displayRef ? (
                            <div className="flex items-center gap-1">
                              <span>{displayRef}</span>
                              <TxCopyButton text={displayRef} />
                            </div>
                          ) : (
                            <span>—</span>
                          )}
                        </td>

                        {/* Category */}
                        <td className="py-3.5 px-3 text-slate-600 dark:text-slate-300 font-medium">
                          {details.category}
                        </td>

                        {/* Date & Time */}
                        <td className="py-3.5 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {dateText}
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${details.statusColor === "emerald"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300"
                              }`}
                          >
                            {details.statusColor === "emerald" && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
                            {details.statusText}
                          </span>
                        </td>

                        {/* Amount */}
                        <td className="py-3.5 px-4 text-right font-extrabold text-sm tabular-nums">
                          <span
                            className={
                              isCredit
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            }
                          >
                            {isCredit ? "+" : "-"}₹{formatInr(Number(tx.transaction_amount))}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {totalTransactions > 0 && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                {/* Left: Page Size Selector & Record Count */}
                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <span className="hidden sm:inline">Showing</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {`${startIndex}–${endIndex} of ${totalTransactions}`}
                  </span>
                  <span>transactions</span>
                  {totalTransactions > 10 && (
                    <select
                      value={pageSize}
                      onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                      disabled={isLoadingTx}
                      className="ml-1.5 h-7 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                    >
                      {[10, 20, 50].map((size) => (
                        <option key={size} value={size}>
                          {size} / page
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {/* Right: Page Navigation Controls */}
                <div className="flex items-center gap-2">
                  {/* Previous Button */}
                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={!hasPreviousPage || isLoadingTx}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-50 dark:hover:bg-slate-700/50 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-2xs cursor-pointer min-h-[40px] active:scale-95"
                    title="Previous Page"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Previous</span>
                  </button>

                  {/* Page Indicator */}
                  <div className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold tabular-nums min-h-[40px]">
                    {isLoadingTx && (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#1677FF] mr-1" />
                    )}
                    <span>{currentPage}</span>
                    <span className="text-slate-400 dark:text-slate-500">/</span>
                    <span>{totalPages}</span>
                  </div>

                  {/* Next Button */}
                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={!hasNextPage || isLoadingTx}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-50 dark:hover:bg-slate-700/50 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-2xs cursor-pointer min-h-[40px] active:scale-95"
                    title="Next Page"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ─────────────────────────────────────────────────────────────
          MODAL 1: ADD AMOUNT (3-STEP TOP-UP OPERATING BUFFER WIZARD)
      ───────────────────────────────────────────────────────────── */}
      <AddAmountModal
        isOpen={showAddMoneyModal}
        onClose={() => setShowAddMoneyModal(false)}
        currentBalance={totalBalance ?? undefined}
        onPaymentCompleted={(result) => {
          setWalletOverview((current) =>
            current ? { ...current, wallet_amount: result.wallet_amount } : current,
          );
          void loadWallet();
          void fetchTransactions();
        }}
      />

      {showPayoutModal &&
        createPortal(
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-2.5 sm:p-4 backdrop-blur-xs">
            <form
              onSubmit={handleSubmitPayout}
              className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-900 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Withdraw</h3>
                <button type="button" onClick={() => setShowPayoutModal(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Available to withdraw: {withdrawableAmount !== null ? `₹${formatInr(withdrawableAmount)}` : "—"}. A successful request is initiated, not completed.
              </p>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Amount
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={payoutAmount}
                  onChange={(event) => setPayoutAmount(event.target.value)}
                  className={`${fieldClass} mt-1`}
                  required
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Payout method
                <select
                  value={payoutMode}
                  onChange={(event) => setPayoutMode(event.target.value as ShopPayoutMode)}
                  className={`${fieldClass} mt-1`}
                >
                  <option value="upi">UPI</option>
                  <option value="bank_transfer">Bank transfer</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Notes
                <input
                  type="text"
                  value={payoutNotes}
                  onChange={(event) => setPayoutNotes(event.target.value)}
                  className={`${fieldClass} mt-1`}
                  placeholder="Optional"
                />
              </label>
              <button
                type="submit"
                disabled={payoutSubmitting}
                className="w-full rounded-xl bg-[#1677FF] py-2.5 text-sm font-bold text-white disabled:opacity-60"
              >
                {payoutSubmitting ? "Submitting…" : "Withdraw / Transfer to Bank"}
              </button>
            </form>
          </div>,
          document.body,
        )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 2: MANAGE BANK & UPI DETAILS (PUT /v2/shop/bank-details)
      ───────────────────────────────────────────────────────────── */}
      {showBankModal &&
        createPortal(
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-2.5 sm:p-4 backdrop-blur-xs">
            <div className="w-full max-w-md max-h-[92vh] sm:max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 animate-in zoom-in-95 duration-150 overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 p-3.5 sm:p-5 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <Building className="h-5 w-5 text-[#1677FF] shrink-0" />
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                    {hasRegisteredPayout ? "Edit Account Details" : "Add Bank Account Details"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBankModal(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleSaveBankDetails} className="p-3.5 sm:p-6 overflow-y-auto flex-1 space-y-3.5 overscroll-contain" autoComplete="off">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Account Holder Name
                  </label>
                  <input
                    type="text"
                    value={bankForm.bank_account_holder_name || ""}
                    onChange={(e) => {
                      setBankForm({ ...bankForm, bank_account_holder_name: e.target.value });
                      if (bankFormErrors.bank_account_holder_name) {
                        setBankFormErrors((prev) => ({ ...prev, bank_account_holder_name: undefined }));
                      }
                    }}
                    placeholder="e.g. Anand Kumar"
                    className={fieldClass}
                  />
                  {bankFormErrors.bank_account_holder_name ? (
                    <p className="mt-1 text-[11px] text-rose-600">{bankFormErrors.bank_account_holder_name}</p>
                  ) : null}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Account Number
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowFullAccountNo((prev) => !prev)}
                      className="inline-flex items-center gap-1 text-[11px] text-[#1677FF] hover:underline"
                    >
                      {showFullAccountNo ? (
                        <>
                          <EyeOff className="h-3 w-3" />
                          <span>Hide</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3 w-3" />
                          <span>Show</span>
                        </>
                      )}
                    </button>
                  </div>
                  <input
                    type={showFullAccountNo ? "text" : "password"}
                    inputMode="numeric"
                    autoComplete="off"
                    value={bankForm.bank_account_number || ""}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, "").slice(0, 18);
                      setBankForm({ ...bankForm, bank_account_number: value });
                      if (bankFormErrors.bank_account_number) {
                        setBankFormErrors((prev) => ({ ...prev, bank_account_number: undefined }));
                      }
                    }}
                    placeholder="Enter account number"
                    className={`${fieldClass} font-mono`}
                  />
                  {bankFormErrors.bank_account_number ? (
                    <p className="mt-1 text-[11px] text-rose-600">{bankFormErrors.bank_account_number}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Confirm Account Number
                  </label>
                  <input
                    type={showFullAccountNo ? "text" : "password"}
                    inputMode="numeric"
                    autoComplete="off"
                    value={confirmAccountNumber}
                    onChange={(e) => {
                      setConfirmAccountNumber(e.target.value.replace(/\D/g, "").slice(0, 18));
                      if (bankFormErrors.confirm_account_number) {
                        setBankFormErrors((prev) => ({ ...prev, confirm_account_number: undefined }));
                      }
                    }}
                    placeholder="Re-enter account number"
                    className={`${fieldClass} font-mono`}
                  />
                  {bankFormErrors.confirm_account_number ? (
                    <p className="mt-1 text-[11px] text-rose-600">{bankFormErrors.confirm_account_number}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    IFSC Code
                  </label>
                  <input
                    type="text"
                    value={bankForm.bank_ifsc_code || ""}
                    onChange={(e) => {
                      setBankForm({ ...bankForm, bank_ifsc_code: e.target.value.toUpperCase() });
                      if (bankFormErrors.bank_ifsc_code) {
                        setBankFormErrors((prev) => ({ ...prev, bank_ifsc_code: undefined }));
                      }
                    }}
                    placeholder="e.g. HDFC0001234"
                    maxLength={11}
                    className={`${fieldClass} font-mono uppercase`}
                  />
                  {bankFormErrors.bank_ifsc_code ? (
                    <p className="mt-1 text-[11px] text-rose-600">{bankFormErrors.bank_ifsc_code}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Bank Name
                  </label>
                  <input
                    type="text"
                    value={bankForm.bank_name || ""}
                    onChange={(e) => {
                      setBankForm({ ...bankForm, bank_name: e.target.value });
                      if (bankFormErrors.bank_name) {
                        setBankFormErrors((prev) => ({ ...prev, bank_name: undefined }));
                      }
                    }}
                    placeholder="e.g. HDFC Bank"
                    className={fieldClass}
                  />
                  {bankFormErrors.bank_name ? (
                    <p className="mt-1 text-[11px] text-rose-600">{bankFormErrors.bank_name}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    UPI ID
                  </label>
                  <input
                    type="text"
                    value={bankForm.upi_id || ""}
                    onChange={(e) => {
                      setBankForm({ ...bankForm, upi_id: e.target.value });
                      if (bankFormErrors.upi_id) {
                        setBankFormErrors((prev) => ({ ...prev, upi_id: undefined }));
                      }
                    }}
                    placeholder="e.g. merchant@okhdfcbank"
                    className={fieldClass}
                  />
                  {bankFormErrors.upi_id ? (
                    <p className="mt-1 text-[11px] text-rose-600">{bankFormErrors.upi_id}</p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    GPay Number
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={bankForm.gpay_number || ""}
                    onChange={(e) => {
                      setBankForm({
                        ...bankForm,
                        gpay_number: e.target.value.replace(/\D/g, "").slice(0, 10),
                      });
                      if (bankFormErrors.gpay_number) {
                        setBankFormErrors((prev) => ({ ...prev, gpay_number: undefined }));
                      }
                    }}
                    placeholder="e.g. 9876543210"
                    className={fieldClass}
                  />
                  {bankFormErrors.gpay_number ? (
                    <p className="mt-1 text-[11px] text-rose-600">{bankFormErrors.gpay_number}</p>
                  ) : null}
                </div>

                <p className="text-[11px] text-slate-400">
                  Confirm Account Number is validated in this form only and is not sent to the API.
                </p>

                <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-end sm:gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowBankModal(false)}
                    className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingBank}
                    className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#1677FF] hover:bg-[#1366db] text-white text-xs sm:text-sm font-bold shadow-sm shadow-blue-500/20 disabled:opacity-50 transition-all cursor-pointer"
                  >
                    {isSavingBank ? "Saving..." : "Save Bank Details"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

export default function SimpleShopWalletPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      }
    >
      <WalletPageContent />
    </Suspense>
  );
}
