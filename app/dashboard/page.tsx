"use client";

import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useShopStore } from "@/store/shopStore";
import { useAuthStore } from "@/store/authStore";
import {
  DETAIL_ID_UNRESOLVED_MESSAGE,
  ONLINE_CLAIM_QUEUE_ID_REQUIRED_MESSAGE,
  claimRequestId,
  customerVisibleRequestId,
  findRequestByAnyId,
  mapAvailablePoolItem,
  queueActionId,
  QUEUE_ID_REQUIRED_MESSAGE,
  requestDetailId,
  useServiceRequestStore,
} from "@/store/request.store";
import {
  fetchShopInbox,
  fetchShopInboxUnread,
  getDashboardStats,
  getAvailablePool,
  isAvailablePoolClaimEligible,
  onlineActiveOrderCount,
  onlineClaimLimit,
  getPlatformConfig,
  getShopWallet,
  getShopTransactions,
  DashboardStatsData,
} from "@/lib/api";
import { ShopWalletOverview } from "@/types/wallet";
import toast from "react-hot-toast";
import { FiMapPin, FiCheck, FiChevronDown, FiCopy } from "react-icons/fi";
import { Notifications } from "@/components/dashboard/Notification";
import BroadcastRequestsDashboard from "@/components/dashboard/BroadcastRequestsDashboard";
import RequestWorkspace from "@/components/myrequests/RequestWorkspace";
import RejectReasonModal from "@/components/common/RejectModal";
import PendingDirectVisitsModal from "@/components/dashboard/PendingDirectVisitsModal";
import MessagesPreviewCard, { LatestMessageInfo } from "@/components/dashboard/MessagesPreviewCard";
import WalletOverviewCard from "@/components/dashboard/WalletOverviewCard";
import ZeroBalanceModal from "@/components/dashboard/ZeroBalanceModal";
import { ServiceRequest } from "@/types/myrequest";

export default function DashboardPage() {
  const router = useRouter();
  const { shop, loading: shopLoading, fetchShopByUser, toggleOnline, toggleLoading } = useShopStore();
  const userId = useAuthStore((s) => s.user?.id);
  const user = useAuthStore((s) => s.user);

  const {
    requests,
    fetchRequests,
    startPolling,
    stopPolling,
    newRequestIds,
    accept,
    claimOnline,
    reject,
    loading: requestsLoading,
    fetchError: requestsFetchError,
  } = useServiceRequestStore();

  const [showNotifications, setShowNotifications] = useState(false);

  // Broadcast Requests Selection & Decline modal state
  const [selectedBroadcastId, setSelectedBroadcastId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const urlId = params.get("id");
      if (urlId) {
        setSelectedBroadcastId(urlId);
      }
    }
  }, []);
  const [declineTargetRequest, setDeclineTargetRequest] = useState<ServiceRequest | null>(null);
  const [isDeclineModalOpen, setIsDeclineModalOpen] = useState(false);
  const [isDirectVisitModalOpen, setIsDirectVisitModalOpen] = useState(false);
  const claimInFlightRef = useRef<Set<string>>(new Set());

  // 1. Dashboard Statistics State (GET /v2/service-request/shop/dashboard/:id)
  const [dashboardStats, setDashboardStats] = useState<DashboardStatsData | null>(null);
  const [statsLoading, setStatsLoading] = useState<boolean>(false);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [minShopWalletBalance, setMinShopWalletBalance] = useState<number | null>(null);

  const loadDashboardStats = useCallback(async (shopId: string) => {
    if (!shopId) return;
    setStatsLoading(true);
    setStatsError(null);
    try {
      const res = await getDashboardStats(shopId);
      if (res?.success && res.data?.status_counts) {
        setDashboardStats(res.data);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load dashboard metrics";
      console.warn("Could not load dashboard stats:", msg);
      setStatsError(msg);
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const [todayEarnings, setTodayEarnings] = useState<number | null>(null);

  const loadTodayEarnings = useCallback(async (shopId: string) => {
    try {
      const today = new Date();
      const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate()).toISOString();
      const res = await getShopTransactions(shopId, {
        startDate: startOfDay,
        limit: 100,
      });
      if (res?.success && res.data?.transactions) {
        let sum = 0;
        for (const tx of res.data.transactions) {
          if (tx.transaction_type === "credit" && typeof tx.transaction_amount === "number") {
            sum += tx.transaction_amount;
          }
        }
        setTodayEarnings(sum);
      }
    } catch (err: unknown) {
      console.warn("Could not load today's earnings:", err);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    getPlatformConfig()
      .then((res) => {
        if (cancelled) return;
        const min = res.data?.min_shop_wallet_balance;
        setMinShopWalletBalance(typeof min === "number" && Number.isFinite(min) ? min : null);
      })
      .catch(() => {
        if (!cancelled) setMinShopWalletBalance(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 2. Real Available Broadcast Pool State (GET /v2/service-request/shop/available-pool)
  const [availablePoolRequests, setAvailablePoolRequests] = useState<ServiceRequest[]>([]);
  const [availablePoolLoading, setAvailablePoolLoading] = useState<boolean>(false);
  const [availablePoolError, setAvailablePoolError] = useState<string | null>(null);
  const [canClaimPool, setCanClaimPool] = useState<boolean | null>(null);
  const [poolLowWallet, setPoolLowWallet] = useState<{
    currentBalance: number | null;
    minBalance: number | null;
  } | null>(null);
  const [walletOverview, setWalletOverview] = useState<ShopWalletOverview | null>(null);
  const [poolOrderCount, setPoolOrderCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    getShopWallet()
      .then((res) => {
        if (!cancelled) setWalletOverview(res.data);
      })
      .catch(() => {
        if (!cancelled) setWalletOverview(null);
      });
    return () => {
      cancelled = true;
    };
  }, [shop?.id]);

  const [showZeroBalanceModal, setShowZeroBalanceModal] = useState<boolean>(false);

  useEffect(() => {
    if (shopLoading) return;
    const balance =
      walletOverview?.wallet_amount ??
      (shop?.wallet_amount !== undefined && shop?.wallet_amount !== null && !isNaN(Number(shop.wallet_amount))
        ? Number(shop.wallet_amount)
        : null);

    if (balance !== null && Number(balance) === 0) {
      const storageKey = shop?.id ? `tb_zero_balance_popup_shown_${shop.id}` : "tb_zero_balance_popup_shown";
      try {
        const hasShown = sessionStorage.getItem(storageKey);
        if (!hasShown) {
          setShowZeroBalanceModal(true);
        }
      } catch {
        // Fallback if sessionStorage is not accessible
      }
    }
  }, [shopLoading, walletOverview?.wallet_amount, shop?.wallet_amount, shop?.id]);

  const handleDismissZeroBalanceModal = useCallback(() => {
    const storageKey = shop?.id ? `tb_zero_balance_popup_shown_${shop.id}` : "tb_zero_balance_popup_shown";
    try {
      sessionStorage.setItem(storageKey, "true");
    } catch {
      // ignore
    }
    setShowZeroBalanceModal(false);
  }, [shop?.id]);
  const [poolActiveOrdersCount, setPoolActiveOrdersCount] = useState<number | null>(null);
  const [poolCapacityLimit, setPoolCapacityLimit] = useState<number | null>(null);

  const loadAvailablePool = useCallback(async () => {
    setAvailablePoolLoading(true);
    setAvailablePoolError(null);
    try {
      const pool = await getAvailablePool();
      const localRequests = useServiceRequestStore.getState().requests;
      const localActive = onlineActiveOrderCount(localRequests);
      setPoolLowWallet(
        pool.reason === "LOW_WALLET_BALANCE"
          ? {
            currentBalance: pool.current_balance,
            minBalance: pool.min_wallet_balance,
          }
          : null,
      );
      setCanClaimPool(
        pool.reason === "LOW_WALLET_BALANCE"
          ? false
          : isAvailablePoolClaimEligible(
            pool,
            localRequests.length > 0 ? localActive : null,
          ),
      );
      setPoolOrderCount(pool.pool.length);
      setPoolActiveOrdersCount(localRequests.length > 0 ? localActive : pool.active_orders_count);
      setPoolCapacityLimit(onlineClaimLimit(pool.capacity_limit));
      useServiceRequestStore.getState().setAvailablePoolCapacity({
        can_claim: pool.can_claim,
        active_orders_count: pool.active_orders_count,
        capacity_limit: pool.capacity_limit,
      });
      const mapped = pool.pool
        .map((item) => mapAvailablePoolItem(item))
        .filter((row): row is ServiceRequest => Boolean(row));
      setAvailablePoolRequests(mapped);
    } catch (err: unknown) {
      const status = (err as { status?: number; response?: { status?: number } })?.status ?? (err as { response?: { status?: number } })?.response?.status;
      const msg = err instanceof Error ? err.message : "Failed to load broadcast pool";
      console.warn("Available pool fetch:", msg);
      setCanClaimPool(null);
      setPoolLowWallet(null);
      setPoolOrderCount(null);
      setPoolActiveOrdersCount(null);
      setPoolCapacityLimit(null);
      useServiceRequestStore.getState().setAvailablePoolCapacity({
        can_claim: null,
        active_orders_count: null,
        capacity_limit: null,
      });
      if (status === 401) {
        setAvailablePoolError("Shop session is unauthorized for the available pool (HTTP 401). Sign in again with a shop account.");
      } else if (status === 403) {
        setAvailablePoolError("This shop account does not have permission to view the available pool (HTTP 403).");
      } else {
        setAvailablePoolError(msg);
      }
      setAvailablePoolRequests([]);
    } finally {
      setAvailablePoolLoading(false);
    }
  }, []);

  // Pending Direct Visit Orders assigned to authenticated shop
  const pendingDirectVisitRequests = useMemo(() => {
    return requests.filter(
      (r) => r.deliveryMode === "direct_visit" && (r.status === "upcoming" || r.status === "pending")
    );
  }, [requests]);

  const onlineActiveCount = useMemo(() => onlineActiveOrderCount(requests), [requests]);
  const claimLimit = onlineClaimLimit(poolCapacityLimit);
  const canClaimNext = poolLowWallet
    ? false
    : requests.length > 0
      ? onlineActiveCount < claimLimit
      : canClaimPool;

  const directVisitStatusKey = useMemo(
    () =>
      requests
        .filter((r) => r.deliveryMode === "direct_visit")
        .map((r) => `${r.id}:${r.status}`)
        .sort()
        .join("|"),
    [requests],
  );

  useEffect(() => {
    if (!shop?.id || !directVisitStatusKey) return;
    void loadDashboardStats(shop.id);
  }, [shop?.id, directVisitStatusKey, loadDashboardStats]);

  // Broadcast Requests: ONLY unclaimed Online Upload requests from the Available Pool API.
  // Direct Visit requests must NEVER appear in Broadcast Requests; they arrive via MQTT popup flow.
  const displayBroadcastRequests = useMemo(() => {
    const map = new Map<string, ServiceRequest>();
    // Available pool items from GET /v2/service-request/shop/available-pool (Online Upload pool)
    availablePoolRequests.forEach((r) => {
      if (r.deliveryMode === "direct_visit") return;
      map.set(r.id, r);
    });
    // Unclaimed incoming Online Upload requests from requests store
    requests.forEach((r) => {
      if (r.deliveryMode === "direct_visit") return;
      const unclaimedOnlineBroadcast =
        (r.deliveryMode === "online_upload" || r.deliveryMode === "doorstep_delivery") &&
        r.status === "upcoming" &&
        Boolean(r.queueId) &&
        !r.trackingRecordId;
      if (unclaimedOnlineBroadcast) {
        map.set(r.id, r);
      }
    });
    return Array.from(map.values());
  }, [requests, availablePoolRequests]);

  // Customer & Admin Messages Notification Preview State
  const [unreadMessagesCount, setUnreadMessagesCount] = useState<number>(0);
  const [latestMessage, setLatestMessage] = useState<LatestMessageInfo | null>(null);
  const [messagesLoading, setMessagesLoading] = useState<boolean>(true);

  // 1. Initial user shop fetch
  useEffect(() => {
    if (userId) {
      fetchShopByUser(userId);
    }
  }, [userId, fetchShopByUser]);

  // 2. Initial broadcast requests, dashboard statistics, available pool fetch, and polling
  useEffect(() => {
    if (!shop?.id) return;

    loadDashboardStats(shop.id);
    loadAvailablePool();
    loadTodayEarnings(shop.id);

    if (requests.length === 0) {
      fetchRequests(shop.id, true);
    } else if (newRequestIds.size === 0) {
      fetchRequests(shop.id, false);
    }
    startPolling(shop.id);
    const poolTimer = window.setInterval(() => {
      void loadAvailablePool();
      if (shop?.id) {
        void loadDashboardStats(shop.id);
        void loadTodayEarnings(shop.id);
      }
    }, 15000);

    return () => {
      stopPolling();
      window.clearInterval(poolTimer);
    };
  }, [
    shop?.id,
    fetchRequests,
    requests.length,
    newRequestIds.size,
    startPolling,
    stopPolling,
    loadDashboardStats,
    loadAvailablePool,
    loadTodayEarnings,
  ]);

  // 3. Customer & Admin Messages Notification Preview fetch
  useEffect(() => {
    let active = true;

    const loadMessages = async () => {
      setMessagesLoading(true);
      try {
        const [inboxRes, unreadRes] = await Promise.all([
          fetchShopInbox().catch(() => null),
          fetchShopInboxUnread().catch(() => null),
        ]);

        if (!active) return;

        // Parse unread count
        const unreadCountNum = Number(unreadRes?.data?.unread_count);
        if (unreadRes?.success && Number.isFinite(unreadCountNum)) {
          setUnreadMessagesCount(unreadCountNum);
        } else {
          setUnreadMessagesCount(0);
        }

        // Parse latest conversation preview
        const rec = inboxRes && typeof inboxRes === "object" ? (inboxRes as Record<string, unknown>) : null;
        const data = rec?.data && typeof rec.data === "object" ? (rec.data as Record<string, unknown>) : rec;
        const items = Array.isArray(data?.items) ? (data.items as Array<Record<string, unknown>>) : [];

        if (items.length > 0) {
          const first = items[0];
          setLatestMessage({
            id: String(first.id || ""),
            sender: String(first.shop_name || "Customer Inquiry"),
            preview: String(first.last_message_preview || "New inquiry message"),
            time: first.last_message_at
              ? new Date(String(first.last_message_at)).toLocaleTimeString("en-IN", {
                hour: "numeric",
                minute: "2-digit",
              })
              : undefined,
            unread: Number(first.shop_unread_count ?? 0) > 0,
          });
        } else {
          setLatestMessage(null);
        }
      } catch {
        if (active) {
          setLatestMessage(null);
          setUnreadMessagesCount(0);
        }
      } finally {
        if (active) setMessagesLoading(false);
      }
    };

    loadMessages();

    return () => {
      active = false;
    };
  }, []);

  const isOnline = shop?.is_online ?? false;

  const merchantId = shop?.shop_id || (user?.user_id ? `USR-${user.user_id}` : "Merchant");

  const shopInitials = useMemo(() => {
    const name = shop?.name || user?.name || "Merchant";
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase() || "SH";
  }, [shop?.name, user?.name]);

  const locationArea = useMemo(() => {
    if (!shop?.address) return "Ram Nagar, Coimbatore";
    const parts = shop.address.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length >= 4) {
      return `${parts[parts.length - 3] || parts[parts.length - 2]}, ${parts[parts.length - 2] || parts[parts.length - 1]}`;
    }
    if (parts.length >= 2) {
      return `${parts[0]}, ${parts[1]}`;
    }
    return parts[0] || "Ram Nagar, Coimbatore";
  }, [shop?.address]);

  const handleCopyMerchantId = (id: string) => {
    if (!id) return;
    navigator.clipboard.writeText(id);
    toast.success(`Copied ID: ${id}`);
  };

  const handleToggleOnline = async () => {
    if (!shop?.id || toggleLoading) return;
    try {
      await toggleOnline(!isOnline);
      toast.success(isOnline ? "Shop is now offline" : "Shop is now online");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update online status";
      toast.error(message);
    }
  };

  // Selected Broadcast Request for Dedicated Workspace View
  const selectedBroadcastRequest = useMemo(() => {
    if (!selectedBroadcastId) return null;
    return (
      findRequestByAnyId(displayBroadcastRequests, selectedBroadcastId) ||
      findRequestByAnyId(requests, selectedBroadcastId)
    );
  }, [selectedBroadcastId, displayBroadcastRequests, requests]);

  const isWalletLow = useMemo(() => {
    if (poolLowWallet) return true;
    const balance =
      walletOverview?.wallet_amount ??
      (shop?.wallet_amount !== undefined && shop?.wallet_amount !== null && !isNaN(Number(shop.wallet_amount))
        ? Number(shop.wallet_amount)
        : null);
    const minBalance = walletOverview?.min_wallet_balance ?? minShopWalletBalance;
    if (balance !== null && minBalance !== null && balance < minBalance) {
      return true;
    }
    return false;
  }, [poolLowWallet, walletOverview, shop?.wallet_amount, minShopWalletBalance]);

  const checkAndWarnLowWallet = (): boolean => {
    const currentEligibilityBalance =
      walletOverview?.wallet_amount ??
      (shop?.wallet_amount !== undefined && shop?.wallet_amount !== null && !isNaN(Number(shop.wallet_amount))
        ? Number(shop.wallet_amount)
        : null);
    const minBalance = walletOverview?.min_wallet_balance ?? minShopWalletBalance;
    if (
      minBalance !== null &&
      currentEligibilityBalance !== null &&
      currentEligibilityBalance < minBalance
    ) {
      toast.error(
        `Low operating balance (₹${currentEligibilityBalance.toFixed(2)}). Maintain at least ₹${minBalance.toFixed(2)} to accept new customer service requests.`,
        { duration: 4500 }
      );
      return true;
    }
    return false;
  };

  // Order Claim Handler (POST /v2/service-request/{requestId}/shop-claim ONLY)
  const handleAcceptBroadcast = async (requestId: string) => {
    if (claimInFlightRef.current.has(requestId)) return;
    claimInFlightRef.current.add(requestId);
    try {
      const activeShopId = shop?.id;
      if (!activeShopId) {
        toast.error("Shop information not available");
        return;
      }

      if (checkAndWarnLowWallet()) return;

      const target = displayBroadcastRequests.find((r) => r.id === requestId) || requests.find((r) => r.id === requestId);
      if (target?.deliveryMode === "direct_visit") {
        return await handleAcceptDirectVisit(requestId);
      }

      if (target?.deliveryMode !== "online_upload") {
        const queueId = queueActionId(target);
        if (!queueId) {
          toast.error(QUEUE_ID_REQUIRED_MESSAGE);
          return;
        }
        try {
          await accept(queueId, activeShopId);
          toast.success("Request accepted by shop.");
          setTimeout(() => {
            if (shop?.id) {
              fetchRequests(shop.id, false);
              loadDashboardStats(shop.id);
            }
          }, 1200);
        } catch (err: unknown) {
          toast.error(err instanceof Error ? err.message : "Failed to accept request");
        }
        return;
      }

      const liveRequests = useServiceRequestStore.getState().requests;
      const activeCount = onlineActiveOrderCount(liveRequests);
      const claimLimit = onlineClaimLimit(poolCapacityLimit);
      const canClaimNext =
        liveRequests.length > 0 ? activeCount < claimLimit : canClaimPool !== false;
      if (!canClaimNext) {
        toast.error(
          `This shop cannot claim another online upload order (${activeCount}/${claimLimit} active).`
        );
        return;
      }

      const claimId = claimRequestId(target);
      if (!claimId) {
        toast.error(ONLINE_CLAIM_QUEUE_ID_REQUIRED_MESSAGE);
        return;
      }

      try {
        const claimed = await claimOnline(claimId);
        toast.success("Order claimed. Live chat is open.");

        setAvailablePoolRequests((prev) => prev.filter((r) => r.id !== requestId && r.queueId !== requestId));

        const openId = claimed.queueId || claimed.id || claimId;
        router.push(`/dashboard/requests?tab=online&status=upcoming&id=${encodeURIComponent(openId)}`);

        setTimeout(() => {
          if (shop?.id) {
            fetchRequests(shop.id, false);
            loadDashboardStats(shop.id);
            loadAvailablePool();
          }
        }, 1200);
      } catch (claimErr: unknown) {
        const status = (claimErr as { status?: number; response?: { status?: number } })?.status ?? (claimErr as { response?: { status?: number } })?.response?.status;
        const msg = claimErr instanceof Error ? claimErr.message : "Failed to claim order";

        if (status === 409 || msg.includes("already been claimed")) {
          toast.error("This order has already been claimed by another center.");
          setAvailablePoolRequests((prev) => prev.filter((r) => r.id !== requestId && r.queueId !== requestId));
          return;
        }

        toast.error(msg || "Failed to claim order. Please try again.");
      }
    } finally {
      claimInFlightRef.current.delete(requestId);
    }
  };

  // Direct Visit Accept Handler (POST /v2/service-request/accept for shop-assigned orders)
  const handleAcceptDirectVisit = async (requestId: string) => {
    const activeShopId = shop?.id;
    if (!activeShopId) {
      toast.error("Shop information not available");
      return;
    }
    if (checkAndWarnLowWallet()) return;

    try {
      const target =
        findRequestByAnyId(requests, requestId) ||
        findRequestByAnyId(displayBroadcastRequests, requestId);
      const queueId = queueActionId(target);
      if (!queueId) {
        toast.error(QUEUE_ID_REQUIRED_MESSAGE);
        return;
      }
      const accepted = await accept(queueId, activeShopId);
      toast.success("Direct visit request accepted. Waiting for customer OTP.");
      setIsDirectVisitModalOpen(false);

      if (!requestDetailId(accepted)) {
        toast.error(DETAIL_ID_UNRESOLVED_MESSAGE);
      }

      const detailsId = requestDetailId(accepted) || accepted.id || requestId;
      router.push(
        `/dashboard/requests?tab=direct_visit&status=taken&id=${encodeURIComponent(detailsId)}`,
      );

      if (shop?.id) {
        fetchRequests(shop.id, false);
        loadDashboardStats(shop.id);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to accept direct visit request";
      toast.error(msg);
    }
  };

  const handleDeclineClick = (req: ServiceRequest) => {
    setDeclineTargetRequest(req);
    setIsDeclineModalOpen(true);
  };

  const handleConfirmDecline = async (reason: string) => {
    const activeShopId = shop?.id;
    if (!declineTargetRequest || !activeShopId) return;
    try {
      const declineQueueId = queueActionId(declineTargetRequest);
      if (!declineQueueId) {
        toast.error(QUEUE_ID_REQUIRED_MESSAGE);
        return;
      }
      await reject(declineQueueId, activeShopId, reason, {
        source: "shop",
        type: "pre_acceptance",
        adminReviewStatus: "approved",
        penaltyStatus: "none",
        penaltyAmount: 0,
        rebroadcastStatus: "rebroadcast_active",
      });
      toast.success("Request declined. Rebroadcast to nearby eligible shops.");
      setIsDeclineModalOpen(false);
      // Remove from local available pool
      setAvailablePoolRequests((prev) => prev.filter((r) => r.id !== declineTargetRequest.id));
      setDeclineTargetRequest(null);
      setTimeout(() => {
        if (shop?.id) {
          fetchRequests(shop.id, false);
          loadDashboardStats(shop.id);
          loadAvailablePool();
        }
      }, 1200);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to decline request";
      toast.error(msg);
    }
  };

  if (shopLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#1677FF]" />
          <p className="text-slate-500 animate-pulse text-sm">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  // When a broadcast request is selected, render the dedicated Request Workspace
  if (selectedBroadcastRequest) {
    const isOnlineUploadDetails = selectedBroadcastRequest.deliveryMode === "online_upload";
    return (
      <div
        className={`max-w-7xl mx-auto py-2 min-w-0 w-full ${isOnlineUploadDetails
          ? "max-md:min-h-0 max-md:flex-1 max-md:overflow-y-auto max-md:overflow-x-hidden max-md:overscroll-contain md:h-full md:overflow-y-auto"
          : "h-full overflow-y-auto"
          }`}
      >
        <RequestWorkspace
          request={selectedBroadcastRequest}
          onBack={() => {
            setSelectedBroadcastId(null);
            if (typeof window !== "undefined" && window.location.search.includes("id=")) {
              const params = new URLSearchParams(window.location.search);
              params.delete("id");
              const qs = params.toString();
              router.replace(qs ? `/dashboard?${qs}` : "/dashboard");
            }
          }}
          onOtpVerified={(detailId) => {
            if (shop?.id) {
              fetchRequests(shop.id, false);
              loadDashboardStats(shop.id);
            }
            setSelectedBroadcastId(null);
            router.push(
              `/dashboard/requests?tab=direct_visit&status=active&id=${encodeURIComponent(detailId)}`,
            );
          }}
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl w-full mx-auto space-y-3 sm:space-y-4 md:space-y-6">
      {/* ─────────────────────────────────────────────────────────────
          TOP SECTION: Clean Location Strip & Merchant Details
      ───────────────────────────────────────────────────────────── */}
      <div>
        <div className="rounded-2xl bg-white lg:bg-[#EFF6FF]/70 dark:bg-slate-900 p-3 sm:p-3.5 lg:p-3.5 shadow-2xs border border-slate-200/80 lg:border-blue-100/90 dark:border-slate-800 flex items-center justify-between gap-3">
          {/* Left: Location Pin & Address */}
          <div className="flex items-center gap-2.5 lg:gap-3.5 min-w-0 flex-1">
            <div className="w-8 h-8 sm:w-9 sm:h-9 lg:w-10 lg:h-10 rounded-lg lg:rounded-xl bg-blue-50 lg:bg-white dark:bg-blue-950/60 lg:dark:bg-slate-800 text-[#1677FF] lg:border lg:border-blue-100/90 lg:dark:border-slate-700 lg:shadow-2xs flex items-center justify-center shrink-0">
              <FiMapPin className="w-4 h-4 lg:w-4.5 lg:h-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-xs sm:text-sm lg:text-[14px] font-bold text-[#1E293B] dark:text-white truncate">
                <span>{locationArea}</span>
                <FiChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </div>
              <div className="flex items-center gap-2 mt-0.5 min-w-0">
                <p className="text-[11px] sm:text-xs text-slate-400 dark:text-slate-500 truncate flex-1 min-w-0">
                  {shop?.address || "Address unavailable"}
                </p>
                <span className="lg:hidden text-[9px] font-mono font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded shrink-0">
                  {shop?.shop_id || (user?.user_id ? `USR-${user.user_id}` : "Merchant")}
                </span>
              </div>
            </div>
          </div>

          {/* Right on Desktop: Enclosed Merchant ID Card (Reference design) */}
          <div className="hidden lg:flex flex-col items-center justify-center bg-white dark:bg-slate-800 rounded-xl px-5 py-2 border border-blue-100/90 dark:border-slate-700 shadow-2xs shrink-0 text-center min-w-[130px]">
            <span className="text-[9px] font-bold tracking-wider uppercase text-slate-400 dark:text-slate-500 block leading-tight">
              MERCHANT ID
            </span>
            <span className="text-xs font-black text-slate-800 dark:text-slate-100 block font-mono mt-0.5">
              {shop?.shop_id || (user?.user_id ? `USR-${user.user_id}` : "Merchant")}
            </span>
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          TOP SECTION: 2 COMPACT SUMMARY CARDS (CHAT & WALLET OVERVIEW)
          Visible on Desktop Web only. Completely hidden on Mobile.
      ───────────────────────────────────────────────────────────── */}
      <div className="shrink-0 hidden md:grid md:grid-cols-2 gap-3 sm:gap-4">
        {/* Customer Chat / Messages Preview */}
        <MessagesPreviewCard
          unreadCount={unreadMessagesCount}
          latestMessage={latestMessage}
          loading={messagesLoading}
        />

        {/* Wallet Overview (Available Balance Shortcut) */}
        <WalletOverviewCard
          availableBalance={walletOverview?.wallet_amount ?? shop?.wallet_amount}
          minRequiredBalance={walletOverview?.min_wallet_balance ?? minShopWalletBalance}
          withdrawableAmount={walletOverview?.withdrawable_amount}
          loading={shopLoading && !walletOverview}
        />
      </div>

      {/* ─────────────────────────────────────────────────────────────
          MAIN CONTENT: FOUR ORDER SECTIONS DASHBOARD
      ───────────────────────────────────────────────────────────── */}
      {poolLowWallet ? (
        <div className="shrink-0 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 sm:p-4 text-amber-950 shadow-xs dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs sm:text-sm font-semibold leading-relaxed">
              Wallet balance is low (
              {poolLowWallet.currentBalance !== null
                ? `₹${poolLowWallet.currentBalance.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                : "—"}
              ). You need at least{" "}
              {poolLowWallet.minBalance !== null
                ? `₹${poolLowWallet.minBalance.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                : "—"}{" "}
              to accept new orders.
            </p>
            <button
              type="button"
              onClick={() => router.push("/dashboard/wallet?action=topup")}
              className="w-full sm:w-auto inline-flex items-center justify-center rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-700 active:scale-95 transition-all shrink-0 min-h-[40px]"
            >
              Top Up Wallet
            </button>
          </div>
        </div>
      ) : null}

      <BroadcastRequestsDashboard
        requests={displayBroadcastRequests}
        broadcastRequests={displayBroadcastRequests}
        acceptedRequests={requests}
        dashboardStats={dashboardStats}
        statsLoading={statsLoading}
        todayEarnings={todayEarnings}
        shopName={shop?.name || user?.name || "Merchant"}
        isOnline={isOnline}
        canClaim={canClaimNext}
        poolOrderCount={poolOrderCount}
        activeOrdersCount={requests.length > 0 ? onlineActiveCount : poolActiveOrdersCount}
        capacityLimit={claimLimit}
        onToggleOnline={handleToggleOnline}
        toggleLoading={toggleLoading}
        onSelectRequest={(id) => setSelectedBroadcastId(id)}
        onAcceptRequest={handleAcceptBroadcast}
        onDeclineRequest={handleDeclineClick}
        onOpenDirectVisits={() => setIsDirectVisitModalOpen(true)}
        pendingDirectVisitsCount={pendingDirectVisitRequests.length}
        onRefresh={() => {
          if (shop?.id) {
            fetchRequests(shop.id, false);
            loadDashboardStats(shop.id);
            loadAvailablePool();
            loadTodayEarnings(shop.id);
          }
        }}
        loading={requestsLoading || availablePoolLoading || statsLoading}
        fetchError={availablePoolError || requestsFetchError || statsError}
      />

      {/* ─────────────────────────────────────────────────────────────
          MODAL: PENDING DIRECT VISITS LIST & ACCEPTANCE
      ───────────────────────────────────────────────────────────── */}
      <PendingDirectVisitsModal
        open={isDirectVisitModalOpen}
        onClose={() => setIsDirectVisitModalOpen(false)}
        pendingRequests={pendingDirectVisitRequests}
        onAcceptRequest={handleAcceptDirectVisit}
        onSelectRequest={(id) => {
          setIsDirectVisitModalOpen(false);
          router.push(`/dashboard/requests?tab=direct_visit&id=${encodeURIComponent(id)}`);
        }}
        onViewAllDirectVisits={() => {
          setIsDirectVisitModalOpen(false);
          router.push("/dashboard/requests?tab=direct_visit");
        }}
      />

      {/* ─────────────────────────────────────────────────────────────
          MODAL: DECLINE BROADCAST REQUEST (PRE-ACCEPTANCE REBROADCAST)
      ───────────────────────────────────────────────────────────── */}
      {isDeclineModalOpen && declineTargetRequest && (
        <RejectReasonModal
          open={isDeclineModalOpen}
          mode="pre_acceptance"
          orderId={customerVisibleRequestId(declineTargetRequest) || ""}
          customerName={declineTargetRequest.customerName}
          serviceName={declineTargetRequest.serviceName}
          onClose={() => {
            setIsDeclineModalOpen(false);
            setDeclineTargetRequest(null);
          }}
          onCancel={() => {
            setIsDeclineModalOpen(false);
            setDeclineTargetRequest(null);
          }}
          onConfirm={handleConfirmDecline}
        />
      )}
      {/* ─────────────────────────────────────────────────────────────
          MODAL: ZERO OPERATING WALLET BALANCE INFORMATIVE NOTICE
      ───────────────────────────────────────────────────────────── */}
      <ZeroBalanceModal
        open={showZeroBalanceModal}
        onDismiss={handleDismissZeroBalanceModal}
        minRequiredBalance={walletOverview?.min_wallet_balance ?? minShopWalletBalance}
      />
    </div>
  );
}
