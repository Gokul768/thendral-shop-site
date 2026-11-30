"use client";

import { useMemo, useState } from "react";
import { ServiceRequest } from "@/types/myrequest";
import { customerVisibleRequestId } from "@/store/request.store";
import { DashboardStatsData } from "@/lib/api";
import {
  FiRadio,
  FiUploadCloud,
  FiMapPin,
  FiClock,
  FiFileText,
  FiCheck,
  FiCheckCircle,
  FiChevronRight,
  FiChevronDown,
  FiUser,
  FiPower,
  FiAlertCircle,
  FiRefreshCw,
  FiTruck,
  FiSearch,
  FiX,
  FiArrowDown,
  FiArrowUp,
  FiLayers,
  FiTrendingUp,
} from "react-icons/fi";

const PAGE_SIZE = 14;

export type HomeSectionType =
  | "broadcast"
  | "online_pending"
  | "direct_visit_pending"
  | "earnings"
  | "pending"
  | "online_upload"
  | "direct_visit";
export type StatusFilterType = "pending" | "all";
export type SortOrderType = "newest" | "oldest";

interface BroadcastRequestsDashboardProps {
  requests: ServiceRequest[];
  broadcastRequests?: ServiceRequest[];
  acceptedRequests?: ServiceRequest[];
  dashboardStats?: DashboardStatsData | null;
  statsLoading?: boolean;
  todayEarnings?: number | null;
  shopName?: string;
  isOnline: boolean;
  onToggleOnline: () => Promise<void> | void;
  toggleLoading?: boolean;
  onSelectRequest: (requestId: string) => void;
  onAcceptRequest: (requestId: string) => Promise<void> | void;
  onDeclineRequest: (request: ServiceRequest) => void;
  onOpenDirectVisits?: () => void;
  pendingDirectVisitsCount?: number;
  onRefresh?: () => void;
  refreshing?: boolean;
  loading?: boolean;
  fetchError?: string | null;
  canClaim?: boolean | null;
  poolOrderCount?: number | null;
  activeOrdersCount?: number | null;
  capacityLimit?: number | null;
}

export default function BroadcastRequestsDashboard({
  requests,
  broadcastRequests,
  acceptedRequests = [],
  dashboardStats = null,
  statsLoading = false,
  todayEarnings = null,
  isOnline,
  onToggleOnline,
  toggleLoading = false,
  onSelectRequest,
  onAcceptRequest,
  onDeclineRequest: _onDeclineRequest,
  onOpenDirectVisits: _onOpenDirectVisits,
  pendingDirectVisitsCount: _pendingDirectVisitsCount,
  onRefresh,
  refreshing = false,
  loading = false,
  fetchError = null,
  canClaim = null,
  poolOrderCount = null,
  activeOrdersCount = null,
  capacityLimit = null,
}: BroadcastRequestsDashboardProps) {
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  // Active Section / Tab (Four Orders Sections)
  const [activeSection, setActiveSection] = useState<HomeSectionType>("broadcast");

  // Filters & Sorting
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilterType>("pending");
  const [sortOrder, setSortOrder] = useState<SortOrderType>("newest");
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);

  // 1. Broadcast Requests (New, unclaimed Online Upload requests from the Available Pool API)
  const broadcastPool = broadcastRequests || requests || [];
  const broadcastOrders = useMemo(() => {
    const map = new Map<string, ServiceRequest>();
    broadcastPool.forEach((r) => {
      if (r.deliveryMode === "direct_visit") return;
      if (r.status === "completed" || r.status === "rejected" || (r.status as string) === "cancelled") return;
      map.set(r.id, r);
    });
    return Array.from(map.values());
  }, [broadcastPool]);

  // 2. Helper to identify if an order is an unclaimed Online Upload broadcast
  const isUnclaimedOnlineBroadcast = (r: ServiceRequest): boolean => {
    return (
      (r.deliveryMode === "online_upload" || r.deliveryMode === "doorstep_delivery") &&
      r.status === "upcoming" &&
      !r.trackingRecordId &&
      Boolean(r.queueId)
    );
  };

  // Helper to identify accepted/claimed orders
  const isAcceptedOrder = (r: ServiceRequest): boolean => {
    if (isUnclaimedOnlineBroadcast(r)) return false;
    return true;
  };

  // Section 2: Pending Online Orders (All accepted Online Upload & Doorstep orders not completed)
  const pendingOnlineOrders = useMemo(() => {
    return acceptedRequests.filter((r) => {
      if (r.deliveryMode !== "online_upload" && r.deliveryMode !== "doorstep_delivery") {
        return false;
      }
      if (!isAcceptedOrder(r)) return false;
      if (r.status === "completed" || r.status === "rejected" || (r.status as string) === "cancelled") {
        return false;
      }
      return true;
    });
  }, [acceptedRequests]);

  // Section 3: Pending Walk-in Orders (All accepted Direct Visit orders not completed)
  const pendingDirectVisitOrders = useMemo(() => {
    return acceptedRequests.filter((r) => {
      if (r.deliveryMode !== "direct_visit") return false;
      if (!isAcceptedOrder(r)) return false;
      if (r.status === "completed" || r.status === "rejected" || (r.status as string) === "cancelled") {
        return false;
      }
      return true;
    });
  }, [acceptedRequests]);

  // Section 4: Completed Orders and Today's Completed Orders for Earnings
  const completedOrders = useMemo(() => {
    return acceptedRequests.filter((r) => r.status === "completed");
  }, [acceptedRequests]);

  const todayCompletedOrders = useMemo(() => {
    const now = new Date();
    return acceptedRequests.filter((r) => {
      if (r.status !== "completed") return false;
      const dateStr = r.createdAt || r.requestedDate;
      if (!dateStr) return false;
      const d = new Date(dateStr);
      return (
        !isNaN(d.getTime()) &&
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate()
      );
    });
  }, [acceptedRequests]);

  const todayCompletedEarnings = useMemo(() => {
    return todayCompletedOrders.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  }, [todayCompletedOrders]);

  const todayEarningsDisplay = useMemo(() => {
    if (typeof todayEarnings === "number" && Number.isFinite(todayEarnings) && todayEarnings >= 0) {
      return todayEarnings;
    }
    return todayCompletedEarnings;
  }, [todayEarnings, todayCompletedEarnings]);

  // General pending orders (fallback)
  const pendingOrders = useMemo(() => {
    return acceptedRequests.filter((r) => {
      if (!isAcceptedOrder(r)) return false;
      if (r.status === "completed" || r.status === "rejected" || (r.status as string) === "cancelled") {
        return false;
      }
      return true;
    });
  }, [acceptedRequests]);

  // Total Online Upload Orders
  const onlineUploadOrders = useMemo(() => {
    return acceptedRequests.filter((r) => {
      if (r.deliveryMode !== "online_upload" && r.deliveryMode !== "doorstep_delivery") {
        return false;
      }
      if (!isAcceptedOrder(r)) return false;
      return true;
    });
  }, [acceptedRequests]);

  // Total Direct Visit Orders
  const directVisitOrders = useMemo(() => {
    return acceptedRequests.filter((r) => {
      if (r.deliveryMode !== "direct_visit") return false;
      if (!isAcceptedOrder(r)) return false;
      return true;
    });
  }, [acceptedRequests]);

  // Selected Section dataset before secondary search/status filters
  const activeSectionOrders = useMemo(() => {
    switch (activeSection) {
      case "broadcast":
        return broadcastOrders;
      case "online_pending":
        return pendingOnlineOrders;
      case "direct_visit_pending":
        return pendingDirectVisitOrders;
      case "earnings":
        return todayCompletedOrders.length > 0 ? todayCompletedOrders : completedOrders;
      case "pending":
        return pendingOrders;
      case "online_upload":
        return onlineUploadOrders;
      case "direct_visit":
        return directVisitOrders;
      default:
        return broadcastOrders;
    }
  }, [
    activeSection,
    broadcastOrders,
    pendingOnlineOrders,
    pendingDirectVisitOrders,
    todayCompletedOrders,
    completedOrders,
    pendingOrders,
    onlineUploadOrders,
    directVisitOrders,
  ]);

  // Safely parse an integer count from API status_counts or return null
  const getSafeApiCount = (val: unknown): number | null => {
    if (typeof val === "number" && Number.isFinite(val) && val >= 0) {
      return Math.floor(val);
    }
    if (typeof val === "string") {
      const parsed = parseInt(val, 10);
      if (Number.isFinite(parsed) && parsed >= 0) return parsed;
    }
    return null;
  };

  const statusCounts = dashboardStats?.status_counts;
  const apiPendingCount = getSafeApiCount(statusCounts?.pending);
  const apiActiveCount = getSafeApiCount(
    statusCounts?.active ?? (statusCounts as Record<string, unknown> | undefined)?.in_progress
  );
  const apiAppliedCount = getSafeApiCount(statusCounts?.applied);
  const _apiCompletedCount = getSafeApiCount(statusCounts?.completed);

  // Section-specific counts for the 4 navigation tabs (KPI cards)
  const sectionCounts = useMemo(() => {
    // Card 1: Broadcast requests from available pool API count, fallback to local broadcastOrders.length
    const broadcastCount =
      typeof poolOrderCount === "number" && Number.isFinite(poolOrderCount) && poolOrderCount >= 0
        ? poolOrderCount
        : broadcastOrders.length;

    // Card 2: Pending Online Orders count
    const onlinePendingCount = pendingOnlineOrders.length;

    // Card 3: Pending Direct Visit Orders count
    const directVisitPendingCount = pendingDirectVisitOrders.length;

    // Card 4: Today's Earnings
    const earnings = todayEarningsDisplay;

    // Fallbacks
    const pendingCount = apiPendingCount !== null ? apiPendingCount : pendingOrders.length;
    const onlineUploadCount = onlineUploadOrders.length;
    const directVisitCount = directVisitOrders.length;

    return {
      broadcast: broadcastCount,
      online_pending: onlinePendingCount,
      direct_visit_pending: directVisitPendingCount,
      earnings: earnings,
      pending: pendingCount,
      online_upload: onlineUploadCount,
      direct_visit: directVisitCount,
    };
  }, [
    poolOrderCount,
    broadcastOrders.length,
    pendingOnlineOrders.length,
    pendingDirectVisitOrders.length,
    todayEarningsDisplay,
    apiPendingCount,
    pendingOrders.length,
    onlineUploadOrders.length,
    directVisitOrders.length,
  ]);

  // Tab badges for status filter controls ("Pending" vs "All")
  const { pendingFilterBadgeCount, allFilterBadgeCount } = useMemo(() => {
    if (activeSection === "broadcast") {
      const count = sectionCounts.broadcast;
      return { pendingFilterBadgeCount: count, allFilterBadgeCount: count };
    }

    if (activeSection === "online_pending" || activeSection === "online_upload") {
      return {
        pendingFilterBadgeCount: pendingOnlineOrders.length,
        allFilterBadgeCount: onlineUploadOrders.length,
      };
    }

    if (activeSection === "direct_visit_pending" || activeSection === "direct_visit") {
      return {
        pendingFilterBadgeCount: pendingDirectVisitOrders.length,
        allFilterBadgeCount: directVisitOrders.length,
      };
    }

    if (activeSection === "earnings") {
      return {
        pendingFilterBadgeCount: todayCompletedOrders.length,
        allFilterBadgeCount: completedOrders.length,
      };
    }

    if (activeSection === "pending") {
      const pendingCount = apiPendingCount !== null ? apiPendingCount : pendingOrders.length;
      const totalPending =
        apiPendingCount !== null
          ? apiPendingCount + (apiActiveCount ?? 0) + (apiAppliedCount ?? 0)
          : pendingOrders.length;
      return {
        pendingFilterBadgeCount: pendingCount,
        allFilterBadgeCount: Math.max(totalPending, pendingOrders.length),
      };
    }

    return {
      pendingFilterBadgeCount: 0,
      allFilterBadgeCount: 0,
    };
  }, [
    activeSection,
    sectionCounts.broadcast,
    pendingOnlineOrders.length,
    onlineUploadOrders.length,
    pendingDirectVisitOrders.length,
    directVisitOrders.length,
    todayCompletedOrders.length,
    completedOrders.length,
    apiPendingCount,
    apiActiveCount,
    apiAppliedCount,
    pendingOrders.length,
  ]);

  // Display names for header and badges
  const sectionDisplayName = useMemo(() => {
    switch (activeSection) {
      case "broadcast":
        return "Unclaimed Broadcast";
      case "online_pending":
      case "online_upload":
        return "Pending Online Orders";
      case "direct_visit_pending":
      case "direct_visit":
        return "Pending Walk-in Orders";
      case "earnings":
        return "Today's Earnings";
      case "pending":
        return "Pending Orders";
      default:
        return "Broadcast Requests";
    }
  }, [activeSection]);

  const sectionMetaTitle = useMemo(() => {
    switch (activeSection) {
      case "broadcast":
        return "UNCLAIMED BROADCAST REQUESTS";
      case "online_pending":
      case "online_upload":
        return "PENDING ONLINE UPLOAD ORDERS";
      case "direct_visit_pending":
      case "direct_visit":
        return "PENDING WALK-IN (DIRECT VISIT) ORDERS";
      case "earnings":
        return "TODAY'S COMPLETED ORDERS & EARNINGS";
      case "pending":
        return "ACTIVE PENDING ORDERS";
      default:
        return "AVAILABLE REQUESTS";
    }
  }, [activeSection]);

  // Base pool factoring in toolbar statusFilter ("pending" vs "all")
  const basePool = useMemo(() => {
    if (activeSection === "broadcast") {
      return activeSectionOrders;
    }
    if (activeSection === "online_pending" || activeSection === "online_upload") {
      return statusFilter === "pending" ? pendingOnlineOrders : onlineUploadOrders;
    }
    if (activeSection === "direct_visit_pending" || activeSection === "direct_visit") {
      return statusFilter === "pending" ? pendingDirectVisitOrders : directVisitOrders;
    }
    if (activeSection === "earnings") {
      return statusFilter === "pending"
        ? todayCompletedOrders.length > 0
          ? todayCompletedOrders
          : completedOrders
        : completedOrders;
    }
    if (activeSection === "pending") {
      return activeSectionOrders;
    }
    if (statusFilter === "pending") {
      return activeSectionOrders.filter(
        (r) => r.status !== "completed" && r.status !== "rejected" && (r.status as string) !== "cancelled"
      );
    }
    return activeSectionOrders;
  }, [
    activeSection,
    activeSectionOrders,
    statusFilter,
    pendingOnlineOrders,
    onlineUploadOrders,
    pendingDirectVisitOrders,
    directVisitOrders,
    todayCompletedOrders,
    completedOrders,
  ]);

  // Filtered and Sorted Request Stream
  const filteredAndSortedRequests = useMemo(() => {
    let result = [...basePool];

    // Compact Search by Request ID, Service Name, Customer Name
    const query = searchQuery.trim().toLowerCase();
    if (query) {
      result = result.filter((r) => {
        const idMatch = r.id?.toLowerCase().includes(query);
        const visibleIdMatch = customerVisibleRequestId(r)?.toLowerCase().includes(query);
        const serviceMatch = r.serviceName?.toLowerCase().includes(query);
        const typeMatch = r.serviceType?.toLowerCase().includes(query);
        const customerMatch = r.customerName?.toLowerCase().includes(query);
        return Boolean(idMatch || visibleIdMatch || serviceMatch || typeMatch || customerMatch);
      });
    }

    // Chronological Sorting by received timestamp
    const parseTime = (req: ServiceRequest): number => {
      if (req.requestedDate) {
        const combined = req.requestedTime ? `${req.requestedDate} ${req.requestedTime}` : req.requestedDate;
        const parsed = Date.parse(combined);
        if (!isNaN(parsed)) return parsed;
      }
      return 0;
    };

    result.sort((a, b) => {
      const timeA = parseTime(a);
      const timeB = parseTime(b);
      if (timeA !== timeB) {
        return sortOrder === "newest" ? timeB - timeA : timeA - timeB;
      }
      return 0;
    });

    return result;
  }, [basePool, searchQuery, sortOrder]);

  // Sliced View for High Performance on 1,000+ Items
  const visibleRequests = useMemo(() => {
    return filteredAndSortedRequests.slice(0, visibleCount);
  }, [filteredAndSortedRequests, visibleCount]);

  const hasMore = visibleCount < filteredAndSortedRequests.length;

  const handleLoadMore = () => {
    setVisibleCount((prev) => prev + PAGE_SIZE);
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setStatusFilter("pending");
    setSortOrder("newest");
    setVisibleCount(PAGE_SIZE);
  };

  const handleQuickAccept = async (requestId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (acceptingId) return;
    setAcceptingId(requestId);
    try {
      await onAcceptRequest(requestId);
    } finally {
      setAcceptingId(null);
    }
  };

  return (
    <section
      aria-label="Customer Requests"
      className="space-y-2.5 sm:space-y-3 md:space-y-4"
    >
      {/* ─────────────────────────────────────────────────────────────
          1. SECTION HEADER (DESKTOP DUAL VIEW)
      ───────────────────────────────────────────────────────────── */}
      {/* DESKTOP HEADER (Reference Design) */}
      <div className="shrink-0 hidden sm:flex sm:flex-row sm:items-start sm:justify-between gap-3 pb-0.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1E293B] dark:text-white">
              Customer Requests
            </h2>

            {/* Total available request count badge */}
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-bold bg-white text-slate-700 border border-slate-200/90 shadow-2xs dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700">
              {activeSection === "earnings" ? (
                `₹${sectionCounts.earnings.toLocaleString("en-IN")} Today (${todayCompletedOrders.length} Completed)`
              ) : (
                `${(sectionCounts[activeSection] ?? 0).toLocaleString("en-IN")} in ${sectionDisplayName}`
              )}
            </span>

            {/* Restrained live status indicator (Reference Design: light-green pill with dot) */}
            {isOnline ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                LIVE RADAR
              </span>
            ) : (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#F7F8FA] text-[#64748B] border border-[#E8ECF2] dark:bg-slate-800 dark:text-slate-400">
                OFFLINE
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 max-w-2xl leading-relaxed">
            Review and process citizen service requests across Broadcasts, Online Pending, Walk-in Pending, and Today's Earnings.
          </p>
        </div>

        {/* Right action group: Circular Refresh Button (Reference Design) */}
        <div className="flex items-center gap-2 shrink-0">
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing || loading}
              title="Refresh requests"
              className="w-9 h-9 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 flex items-center justify-center shadow-2xs cursor-pointer transition-colors disabled:opacity-50"
            >
              <FiRefreshCw className={`w-4 h-4 ${refreshing || loading ? "animate-spin text-[#1677FF]" : ""}`} />
            </button>
          )}
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          2. FOUR ORDER SECTIONS (2x2 on Mobile, 4-col on Desktop)
      ───────────────────────────────────────────────────────────── */}
      <div className="shrink-0 grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
        {/* Section 1: Unclaimed Broadcast Requests (Thendral Blue) */}
        <button
          type="button"
          onClick={() => {
            setActiveSection("broadcast");
            setVisibleCount(PAGE_SIZE);
          }}
          className={`flex flex-col justify-between p-2.5 sm:p-4 rounded-2xl border text-left cursor-pointer transition-all active:scale-[0.97] min-h-[86px] sm:min-h-[96px] ${
            activeSection === "broadcast"
              ? "border-[#1677FF] bg-[#F0F5FF]/80 dark:bg-blue-950/50 ring-2 ring-[#1677FF]/20 shadow-xs"
              : "border-blue-100/80 bg-white hover:border-[#1677FF]/50 hover:bg-blue-50/20 dark:border-slate-800 dark:bg-slate-900 shadow-2xs"
          }`}
        >
          {/* Top row: Label + Icon */}
          <div className="flex items-center justify-between w-full min-w-0">
            <span className="text-[10px] sm:text-[11px] font-bold text-blue-900/80 dark:text-blue-300 uppercase tracking-wider truncate mr-1">
              UNCLAIMED BROADCAST
            </span>
            <div className="h-6.5 w-6.5 sm:h-7 sm:w-7 rounded-lg bg-[#F0F5FF] dark:bg-blue-950/60 border border-blue-200/60 dark:border-blue-800/60 flex items-center justify-center text-[#1677FF] shrink-0">
              <FiRadio className="w-3.5 h-3.5" />
            </div>
          </div>
          {/* Middle: Big count */}
          <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tabular-nums block mt-1.5 sm:mt-1 truncate">
            {sectionCounts.broadcast.toLocaleString("en-IN")}
          </span>
          {/* Bottom on Desktop: Pill badge */}
          <div className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-blue-50 text-[#1677FF] border border-blue-100/90 dark:bg-blue-950/40 dark:text-blue-300 text-[10px] font-semibold mt-2 self-start">
            <span className="w-1.5 h-1.5 rounded-full bg-[#1677FF]" />
            <span>Unclaimed now</span>
          </div>
        </button>

        {/* Section 2: Online Orders Pending (Consistent Refined Violet Theme) */}
        <button
          type="button"
          onClick={() => {
            setActiveSection("online_pending");
            setVisibleCount(PAGE_SIZE);
          }}
          className={`flex flex-col justify-between p-2.5 sm:p-4 rounded-2xl border text-left cursor-pointer transition-all active:scale-[0.97] min-h-[86px] sm:min-h-[96px] ${
            activeSection === "online_pending" || activeSection === "online_upload"
              ? "border-violet-400 bg-violet-50/50 dark:border-violet-700/60 dark:bg-violet-950/30 ring-2 ring-violet-400/30 shadow-xs"
              : "border-violet-100/80 bg-white hover:border-violet-300 hover:bg-violet-50/20 dark:border-slate-800 dark:bg-slate-900 shadow-2xs"
          }`}
        >
          {/* Top row: Label + Icon */}
          <div className="flex items-center justify-between w-full min-w-0">
            <span className="text-[10px] sm:text-[11px] font-bold text-violet-900/80 dark:text-violet-300 uppercase tracking-wider truncate mr-1">
              ONLINE PENDING
            </span>
            <div className="h-6.5 w-6.5 sm:h-7 sm:w-7 rounded-lg bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400 border border-violet-200/70 dark:border-violet-800/60 flex items-center justify-center shrink-0">
              <FiUploadCloud className="w-3.5 h-3.5" />
            </div>
          </div>
          {/* Middle: Big count */}
          <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tabular-nums block mt-1.5 sm:mt-1 truncate">
            {sectionCounts.online_pending.toLocaleString("en-IN")}
          </span>
          {/* Bottom on Desktop: Pill badge */}
          <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200/70 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-800/60 text-[10px] font-medium mt-2 self-start">
            <span className="w-1.5 h-1.5 rounded-full bg-violet-500" />
            <span>Digital pending</span>
          </div>
        </button>

        {/* Section 3: Walk-in Orders Pending (Consistent Refined Emerald Green Theme) */}
        <button
          type="button"
          onClick={() => {
            setActiveSection("direct_visit_pending");
            setVisibleCount(PAGE_SIZE);
          }}
          className={`flex flex-col justify-between p-2.5 sm:p-4 rounded-2xl border text-left cursor-pointer transition-all active:scale-[0.97] min-h-[86px] sm:min-h-[96px] ${
            activeSection === "direct_visit_pending" || activeSection === "direct_visit"
              ? "border-emerald-400 bg-emerald-50/50 dark:border-emerald-700/60 dark:bg-emerald-950/30 ring-2 ring-emerald-400/30 shadow-xs"
              : "border-emerald-100/80 bg-white hover:border-emerald-300 hover:bg-emerald-50/20 dark:border-slate-800 dark:bg-slate-900 shadow-2xs"
          }`}
        >
          {/* Top row: Label + Icon */}
          <div className="flex items-center justify-between w-full min-w-0">
            <span className="text-[10px] sm:text-[11px] font-bold text-emerald-900/80 dark:text-emerald-300 uppercase tracking-wider truncate mr-1">
              WALK-IN PENDING
            </span>
            <div className="h-6.5 w-6.5 sm:h-7 sm:w-7 rounded-lg bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]/70 dark:bg-emerald-950/50 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <FiMapPin className="w-3.5 h-3.5" />
            </div>
          </div>
          {/* Middle: Big count */}
          <span className="text-xl sm:text-2xl font-black text-emerald-800 dark:text-emerald-300 tabular-nums block mt-1.5 sm:mt-1 truncate">
            {sectionCounts.direct_visit_pending.toLocaleString("en-IN")}
          </span>
          {/* Bottom on Desktop: Pill badge */}
          <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60 text-[10px] font-semibold mt-2 self-start">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>Counter queue</span>
          </div>
        </button>

        {/* Section 4: Today's Earnings (Refined Muted Amber/Gold Theme) */}
        <button
          type="button"
          onClick={() => {
            setActiveSection("earnings");
            setVisibleCount(PAGE_SIZE);
          }}
          className={`flex flex-col justify-between p-2.5 sm:p-4 rounded-2xl border text-left cursor-pointer transition-all active:scale-[0.97] min-h-[86px] sm:min-h-[96px] ${
            activeSection === "earnings"
              ? "border-amber-300 bg-amber-50/50 dark:border-amber-700/60 dark:bg-amber-950/30 ring-2 ring-amber-300/40 shadow-xs"
              : "border-amber-100/80 bg-white hover:border-amber-300 hover:bg-amber-50/20 dark:border-slate-800 dark:bg-slate-900 shadow-2xs"
          }`}
        >
          {/* Top row: Label + Icon */}
          <div className="flex items-center justify-between w-full min-w-0">
            <span className="text-[10px] sm:text-[11px] font-bold text-amber-900/80 dark:text-amber-300 uppercase tracking-wider truncate mr-1">
              TODAY&apos;S EARNINGS
            </span>
            <div className="h-6.5 w-6.5 sm:h-7 sm:w-7 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/60 flex items-center justify-center shrink-0">
              <FiTrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          {/* Middle: Big count */}
          <span className="text-lg sm:text-2xl font-black text-amber-700/90 dark:text-amber-400 tabular-nums block mt-1.5 sm:mt-1 truncate">
            ₹{sectionCounts.earnings.toLocaleString("en-IN")}
          </span>
          {/* Bottom on Desktop: Pill badge */}
          <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800/90 border border-amber-200/70 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60 text-[10px] font-medium mt-2 self-start">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            <span>
              {todayCompletedOrders.length > 0
                ? `${todayCompletedOrders.length} completed today`
                : "Earned today"}
            </span>
          </div>
        </button>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          3. SEARCH & CONTROLS (MOBILE STITCH & DESKTOP DUAL VIEW)
      ───────────────────────────────────────────────────────────── */}
      {/* MOBILE SEARCH & CONTROLS (Matches Stitch Design) */}
      <div className="shrink-0 flex sm:hidden flex-col gap-2">
        {/* Full-width Search Input */}
        <div className="relative w-full">
          <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            placeholder="Search by Request ID, customer, service..."
            className="w-full h-10 pl-10 pr-9 text-xs sm:text-sm bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden focus:border-[#1677FF] focus:ring-2 focus:ring-[#1677FF]/20 shadow-2xs transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setVisibleCount(PAGE_SIZE);
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <FiX className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Chips Row: Pending | Newest v | Refresh */}
        <div className="flex items-center justify-between gap-1.5 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Pending Filter Chip */}
            <button
              type="button"
              onClick={() => {
                setStatusFilter((prev) => (prev === "pending" ? "all" : "pending"));
                setVisibleCount(PAGE_SIZE);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer transition-colors min-h-[34px] active:scale-95 ${
                statusFilter === "pending"
                  ? "border-[#1677FF] bg-[#1677FF] text-white dark:bg-[#1677FF] dark:text-white dark:border-[#1677FF] font-bold"
                  : "border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${statusFilter === "pending" ? "bg-white" : "bg-slate-400"}`} />
              <span>Pending</span>
              <span
                className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  statusFilter === "pending"
                    ? "bg-white/25 text-white"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                }`}
              >
                {pendingFilterBadgeCount}
              </span>
            </button>

            {/* Sort Chip: Newest / Oldest */}
            <button
              type="button"
              onClick={() => {
                setSortOrder((prev) => (prev === "newest" ? "oldest" : "newest"));
                setVisibleCount(PAGE_SIZE);
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer hover:bg-slate-50 active:scale-95 transition-all min-h-[34px]"
            >
              <span>{sortOrder === "newest" ? "Newest" : "Oldest"}</span>
              <FiChevronDown className="w-3.5 h-3.5 text-slate-500" />
            </button>

            {/* Reset if active */}
            {(searchQuery || statusFilter !== "pending") && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs font-semibold text-[#1677FF] hover:underline px-1.5 py-1 cursor-pointer active:scale-95 transition-all min-h-[34px] inline-flex items-center"
              >
                Reset
              </button>
            )}
          </div>

          {/* Quick Refresh Chip */}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing || loading}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer hover:bg-slate-50 active:scale-95 transition-all shrink-0 disabled:opacity-50 min-h-[34px]"
            >
              <FiRefreshCw className={`w-3 h-3 ${refreshing || loading ? "animate-spin text-[#1677FF]" : ""}`} />
              <span>Refresh</span>
            </button>
          )}
        </div>
      </div>

      {/* DESKTOP SEARCH & CONTROLS TOOLBAR (Reference Design) */}
      <div className="shrink-0 hidden sm:flex items-center justify-between gap-3 p-2 sm:p-2.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs">
        {/* Search Field */}
        <div className="relative flex-1 min-w-0">
          <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            placeholder="Search by Request ID or Service Name..."
            className="w-full pl-10 pr-8 py-2 text-xs sm:text-sm bg-transparent border-0 text-[#1E293B] dark:text-white placeholder:text-slate-400 focus:outline-hidden"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setVisibleCount(PAGE_SIZE);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#1E293B] cursor-pointer"
              title="Clear search"
            >
              <FiX className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Toolbar Right: Filter Toggle (Pending / All) + Sort (Newest) */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100/80 dark:bg-slate-800 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setStatusFilter("pending");
                setVisibleCount(PAGE_SIZE);
              }}
              className={`px-3.5 py-1.5 rounded-lg cursor-pointer transition-all inline-flex items-center gap-1.5 ${
                statusFilter === "pending"
                  ? "bg-[#1677FF] text-white font-bold shadow-xs"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
              }`}
            >
              <span>Pending</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  statusFilter === "pending"
                    ? "bg-white/25 text-white"
                    : "bg-slate-200/90 text-slate-700 dark:bg-slate-700 dark:text-slate-300"
                }`}
              >
                {pendingFilterBadgeCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setStatusFilter("all");
                setVisibleCount(PAGE_SIZE);
              }}
              className={`px-3.5 py-1.5 rounded-lg cursor-pointer transition-all inline-flex items-center gap-1.5 ${
                statusFilter === "all"
                  ? "bg-[#1677FF] text-white font-bold shadow-xs"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
              }`}
            >
              <span>All</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  statusFilter === "all"
                    ? "bg-white/25 text-white"
                    : "bg-slate-200/90 text-slate-700 dark:bg-slate-700 dark:text-slate-300"
                }`}
              >
                {allFilterBadgeCount}
              </span>
            </button>
          </div>

          {/* Sort Button (Reference: ⇅ Newest) */}
          <button
            type="button"
            onClick={() => {
              setSortOrder((prev) => (prev === "newest" ? "oldest" : "newest"));
              setVisibleCount(PAGE_SIZE);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shadow-2xs transition-colors"
          >
            <span className="text-slate-400 font-bold">⇅</span>
            <span>{sortOrder === "newest" ? "Newest" : "Oldest"}</span>
          </button>

          {/* Reset Filters Shortcut (visible when active) */}
          {(searchQuery || statusFilter !== "pending") && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-2 py-1 text-xs font-medium text-[#1677FF] hover:underline cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          4. LIST META ROW (Pinned above scrolling cards)
      ───────────────────────────────────────────────────────────── */}
      <div className="shrink-0 flex items-center justify-between px-0.5 text-xs text-[#64748B]">
        <span className="font-bold uppercase tracking-wider text-[11px] text-slate-400">
          {sectionMetaTitle}
        </span>
        <span className="text-slate-400 text-xs">
          showing {visibleRequests.length.toLocaleString("en-IN")} of {filteredAndSortedRequests.length.toLocaleString("en-IN")}
        </span>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          5. REQUEST CARDS CONTAINER
      ───────────────────────────────────────────────────────────── */}
      <div className="space-y-3 md:space-y-4">
        {loading && basePool.length === 0 ? (
        /* SKELETON LOADING */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="p-4 rounded-xl border border-[#E8ECF2] bg-white dark:border-slate-800 dark:bg-slate-900 animate-pulse space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="h-4 w-44 bg-[#F7F8FA] dark:bg-slate-800 rounded" />
                <div className="h-4 w-16 bg-[#F7F8FA] dark:bg-slate-800 rounded" />
              </div>
              <div className="h-3 w-32 bg-[#F7F8FA] dark:bg-slate-800 rounded" />
              <div className="h-8 w-28 bg-[#F7F8FA] dark:bg-slate-800 rounded ml-auto" />
            </div>
          ))}
        </div>
      ) : fetchError && basePool.length === 0 ? (
        /* ERROR STATE */
        <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-6 text-center dark:border-rose-900 dark:bg-rose-950/20 space-y-2.5">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-900/60 dark:text-rose-300">
            <FiAlertCircle className="h-5 w-5" />
          </div>
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-[#1E293B] dark:text-white">
              {fetchError?.includes("404") || fetchError?.toLowerCase().includes("unavailable")
                ? "Broadcast Pool Feature Unavailable"
                : "Unable to load requests"}
            </h3>
            <p className="text-xs text-[#64748B] dark:text-slate-400 max-w-md mx-auto">
              {fetchError || "A network or server error occurred while retrieving latest requests."}
            </p>
          </div>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium cursor-pointer"
            >
              <FiRefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          )}
        </div>
      ) : basePool.length === 0 ? (
        /* EMPTY STATE: SHOP OFFLINE OR RADAR ACTIVE */
        <div className="rounded-xl border border-[#E8ECF2] bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          {!isOnline ? (
            <div className="max-w-md mx-auto space-y-3">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFFBEB] text-[#D97706] border border-[#FEF3C7]">
                <FiAlertCircle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-[#1E293B] dark:text-white">
                  Shop is Currently Offline
                </h3>
                <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
                  Turn your shop online to start receiving live citizen requests in your service area.
                </p>
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onToggleOnline}
                  disabled={toggleLoading}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs cursor-pointer min-h-[36px]"
                >
                  <FiPower className="w-3.5 h-3.5" />
                  <span>Turn Shop Online Now</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-md mx-auto space-y-3">
              <div className="relative mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#F0F5FF] text-[#1677FF] border border-[#D6E4FF]">
                <FiRadio className="h-5 w-5" />
                <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                </span>
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-[#1E293B] dark:text-white">
                  {activeSection === "broadcast"
                    ? "No new broadcast requests in the available pool"
                    : activeSection === "online_pending" || activeSection === "online_upload"
                      ? "No pending Online Upload orders"
                      : activeSection === "direct_visit_pending" || activeSection === "direct_visit"
                        ? "No pending Direct Visit orders"
                        : activeSection === "earnings"
                          ? "No completed orders recorded today"
                          : "No pending orders at this time"}
                </h3>
                <p className="text-xs text-[#64748B] dark:text-slate-400 leading-relaxed">
                  {activeSection === "broadcast"
                    ? "Live requests submitted by citizens in your area will appear here."
                    : activeSection === "online_pending" || activeSection === "online_upload"
                      ? "Claim online upload orders from the Broadcast Requests pool to start processing."
                      : activeSection === "direct_visit_pending" || activeSection === "direct_visit"
                        ? "Direct walk-in customer requests assigned to your center will appear here."
                        : activeSection === "earnings"
                          ? "Completed citizen requests and today's payouts will be listed here."
                          : "All accepted customer orders have been processed and completed."}
                </p>
              </div>
              <div className="pt-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Radar Listening
                </span>
              </div>
            </div>
          )}
        </div>
      ) : filteredAndSortedRequests.length === 0 ? (
        /* EMPTY SEARCH / FILTER RESULT */
        <div className="rounded-xl border border-[#E8ECF2] bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#F7F8FA] text-[#64748B]">
            <FiSearch className="h-5 w-5" />
          </div>
          <div className="space-y-0.5">
            <h3 className="text-sm font-semibold text-[#1E293B] dark:text-white">
              No matching orders found
            </h3>
            <p className="text-xs text-[#64748B] dark:text-slate-400 max-w-sm mx-auto">
              No orders match your current search query or filter in {sectionDisplayName}.
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1677FF] hover:bg-[#1464db] text-white text-xs font-medium cursor-pointer min-h-[34px]"
            >
              <span>Reset Filters & Search</span>
            </button>
          </div>
        </div>
      ) : (
        /* PREMIUM MINIMAL REQUEST CARDS GRID */
        <div className="space-y-3">
          {/* Cards Grid (Reference Design: Full-Width Horizontal Cards) */}
          <div className="grid grid-cols-1 gap-3">
            {visibleRequests.map((req) => {
              const isDirectVisit = req.deliveryMode === "direct_visit";
              const isDoorstep = req.deliveryMode === "doorstep_delivery";
              const isOnlineUpload = req.deliveryMode === "online_upload" || (!isDirectVisit && !isDoorstep);
              const docCount = req.documents?.length || 0;
              const isAccepting = acceptingId === req.id;
              const isPending = req.status === "upcoming" || req.status === "pending";

              return (
                <div key={req.id}>
                  {/* MOBILE CARD (Direct Visit emerald green highlight / Online Upload violet highlight) */}
                  <div
                    onClick={() => onSelectRequest(req.id)}
                    className={`flex sm:hidden flex-col justify-between rounded-2xl border p-3.5 shadow-2xs hover:border-[#1677FF]/40 active:scale-[0.99] transition-all cursor-pointer gap-2.5 dark:bg-slate-900 overflow-hidden ${
                      isDirectVisit
                        ? "border-emerald-200/90 dark:border-emerald-900/60 bg-emerald-50/20 dark:bg-emerald-950/20 border-l-4 border-l-emerald-500 dark:border-l-emerald-400 hover:border-emerald-300"
                        : "border-slate-200/90 dark:border-slate-800 bg-white border-l-4 border-l-violet-500 dark:border-l-violet-400"
                    }`}
                  >
                    {/* Top Row: Pills & Fee */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                        {/* Status Pill */}
                        {activeSection === "broadcast" || isPending ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FEF9EE] text-[#D97706] border border-[#FDE68A]/70 dark:bg-amber-950/40 dark:text-amber-300 whitespace-nowrap shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#D97706] shrink-0" />
                            <span className="whitespace-nowrap">{isDirectVisit ? "Pending" : "Pending Action"}</span>
                          </span>
                        ) : req.status === "completed" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]/80 dark:bg-emerald-950/40 dark:text-emerald-300 whitespace-nowrap shrink-0">
                            <FiCheck className="w-3 h-3 stroke-[2.5] shrink-0" />
                            <span className="whitespace-nowrap">Completed</span>
                          </span>
                        ) : req.status === "applied" || req.status === "acknowledgment_sent" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200/80 dark:bg-purple-950/40 dark:text-purple-300 whitespace-nowrap shrink-0">
                            <FiCheckCircle className="w-3 h-3 shrink-0" />
                            <span className="whitespace-nowrap">Applied</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]/60 dark:bg-blue-950/40 dark:text-blue-300 whitespace-nowrap shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#1D4ED8] shrink-0" />
                            <span className="whitespace-nowrap">Processing</span>
                          </span>
                        )}

                        {/* Delivery Mode Pill: Emerald for Direct Visit, Violet for Online Upload */}
                        {req.deliveryMode && (
                          isDirectVisit ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]/80 dark:bg-emerald-950/40 dark:text-emerald-300">
                              <FiMapPin className="w-2.5 h-2.5 text-[#059669]" />
                              <span>Direct Visit</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-violet-50 text-violet-700 border border-violet-200/80 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-800/60">
                              {isDoorstep ? <FiTruck className="w-2.5 h-2.5 text-violet-600" /> : <FiUploadCloud className="w-2.5 h-2.5 text-violet-600" />}
                              <span>{isDoorstep ? "Doorstep" : "Online Upload"}</span>
                            </span>
                          )
                        )}
                      </div>

                      {/* Fee Section on the Right */}
                      <div className="text-right shrink-0">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-tight">
                          FEE
                        </span>
                        <span className="text-base font-extrabold text-[#1E293B] dark:text-white tabular-nums block leading-tight mt-0.5">
                          ₹{req.amount !== undefined && req.amount !== null && !isNaN(Number(req.amount)) ? Number(req.amount).toLocaleString("en-IN") : "0"}
                        </span>
                      </div>
                    </div>

                    {/* Middle Row: Service Name */}
                    <div>
                      <h3 className="font-bold text-sm sm:text-[15px] text-[#1E293B] dark:text-white leading-snug line-clamp-2 break-words">
                        {req.serviceName || req.serviceType || "Government E-Sevai Service"}
                      </h3>

                      {/* Customer Name & Time */}
                      <div className="flex items-center gap-2.5 text-xs text-[#64748B] dark:text-slate-400 mt-1 flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <FiUser className="w-3 h-3 text-slate-400" />
                          <span className="truncate max-w-[150px]">
                            {req.customerName || "Citizen"}
                            {req.customerPhone ? ` (${req.customerPhone.slice(0, 7)}...)` : ""}
                          </span>
                        </span>
                        {(req.requestedTime || req.requestedDate) && (
                          <span className="inline-flex items-center gap-1">
                            <FiClock className="w-3 h-3 text-slate-400" />
                            <span>{req.requestedTime ? req.requestedTime : req.requestedDate}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Bottom Row: Actions */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      {activeSection === "broadcast" ? (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectRequest(req.id);
                            }}
                            className="inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all min-h-[40px] active:scale-95 cursor-pointer"
                          >
                            <span>Details</span>
                            <FiChevronRight className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => handleQuickAccept(req.id, e)}
                            disabled={isAccepting || (!isDirectVisit && (canClaim === false || pendingOnlineOrders.length > 0))}
                            title={
                              !isDirectVisit && (canClaim === false || pendingOnlineOrders.length > 0)
                                ? "This shop cannot claim another online upload order while an active order is in progress"
                                : isDirectVisit
                                  ? "Accept Request"
                                  : "Claim Order"
                            }
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#1677FF] hover:bg-[#1264db] text-white text-xs font-bold transition-all shadow-xs active:scale-95 disabled:opacity-50 cursor-pointer min-h-[40px]"
                          >
                            <FiCheck className="w-3.5 h-3.5" />
                            <span>{isDirectVisit ? "Accept Request" : "Claim Order"}</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="text-xs text-slate-400 dark:text-slate-500 truncate">
                            {isDirectVisit ? "Citizen scheduled" : "Standard SLA: 24 hrs"}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectRequest(req.id);
                            }}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#1677FF] hover:bg-[#1264db] text-white text-xs font-bold transition-all shadow-xs active:scale-95 cursor-pointer min-h-[40px]"
                          >
                            <span>View Details</span>
                            <FiChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* DESKTOP CARD (Direct Visit emerald green highlight / Online Upload violet highlight) */}
                  <div
                    onClick={() => onSelectRequest(req.id)}
                    className={`hidden sm:flex group relative items-center justify-between rounded-2xl border p-5 lg:px-6 lg:py-5.5 hover:shadow-xs transition-all cursor-pointer gap-5 lg:gap-8 dark:bg-slate-900 shadow-2xs ${
                      isDirectVisit
                        ? "border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/20 dark:bg-emerald-950/15 border-l-4 border-l-emerald-500 dark:border-l-emerald-400 hover:border-emerald-400"
                        : "border-slate-200/80 dark:border-slate-800 bg-white border-l-4 border-l-violet-500 dark:border-l-violet-400 hover:border-[#1677FF]/60"
                    }`}
                  >
                    {/* Left Details Block */}
                    <div className="flex flex-col gap-2.5 min-w-0 flex-1">
                      {/* Line 1: Service Name + Status Badge + Delivery Badge */}
                      <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                        <h3 className={`font-bold text-base lg:text-[16.5px] text-[#1E293B] ${isDirectVisit ? "group-hover:text-emerald-600" : "group-hover:text-[#1677FF]"} transition-colors leading-snug truncate dark:text-white`}>
                          {req.serviceName || req.serviceType || "Government E-Sevai Service"}
                        </h3>

                        {/* Status Badge */}
                        {activeSection === "broadcast" || isPending ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FEF9EE] text-[#D97706] border border-[#FDE68A]/70 dark:bg-amber-950/40 dark:text-amber-300 shrink-0 whitespace-nowrap">
                            <span className="whitespace-nowrap">{isDirectVisit ? "Pending" : "Pending Action"}</span>
                          </span>
                        ) : req.status === "completed" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]/80 dark:bg-emerald-950/40 dark:text-emerald-300 shrink-0 whitespace-nowrap">
                            <FiCheck className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
                            <span className="whitespace-nowrap">Completed</span>
                          </span>
                        ) : req.status === "applied" || req.status === "acknowledgment_sent" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200/80 dark:bg-purple-950/40 dark:text-purple-300 shrink-0 whitespace-nowrap">
                            <FiCheckCircle className="w-3.5 h-3.5 shrink-0" />
                            <span className="whitespace-nowrap">Applied</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]/60 dark:bg-blue-950/40 dark:text-blue-300 shrink-0 whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#1D4ED8] shrink-0" />
                            <span className="whitespace-nowrap">Processing</span>
                          </span>
                        )}

                        {/* Delivery Mode Badge: Violet for Online Upload, Emerald for Direct Visit */}
                        {isDirectVisit ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]/80 dark:bg-emerald-950/40 dark:text-emerald-300 shrink-0">
                            <FiMapPin className="w-3.5 h-3.5 text-[#059669]" />
                            <span>Direct Visit</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-violet-50 text-violet-700 border border-violet-200/80 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-800/60 shrink-0">
                            {isDoorstep ? <FiTruck className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" /> : <FiUploadCloud className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />}
                            <span>{isDoorstep ? "Doorstep" : "Online Upload"}</span>
                          </span>
                        )}
                      </div>

                      {/* Line 2: Request ID + Time + Document count + Fee */}
                      <div className="flex items-center gap-4 text-xs text-[#64748B] dark:text-slate-400 flex-wrap">
                        {/* Timestamp */}
                        {(req.requestedTime || req.requestedDate) && (
                          <span className="inline-flex items-center gap-1.5 font-medium text-slate-500 dark:text-slate-400">
                            <FiClock className="w-3.5 h-3.5 text-slate-400" />
                            <span>{req.requestedTime || req.requestedDate}</span>
                          </span>
                        )}

                        {/* Customer-uploaded documents */}
                        {docCount > 0 && (
                          <span className="inline-flex items-center gap-1.5 font-medium text-slate-500 dark:text-slate-400">
                            <FiFileText className="w-3.5 h-3.5" />
                            <span>{docCount} docs</span>
                          </span>
                        )}

                        {/* Earning / Fee */}
                        <span className="font-extrabold text-sm text-slate-900 dark:text-slate-100">
                          ₹{req.amount !== undefined && req.amount !== null && !isNaN(Number(req.amount)) ? Number(req.amount).toLocaleString("en-IN") : "0"}
                        </span>
                      </div>
                    </div>

                    {/* Right Action Buttons (Comfortably sized & accessible on laptop/desktop) */}
                    <div className="flex items-center gap-2.5 lg:gap-3 shrink-0">
                      {activeSection === "broadcast" ? (
                        <>
                          {/* Secondary Outlined Button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectRequest(req.id);
                            }}
                            className="inline-flex items-center gap-1.5 px-4.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 text-xs sm:text-sm font-bold transition-colors cursor-pointer shadow-2xs min-h-[42px] whitespace-nowrap"
                          >
                            <span className="whitespace-nowrap">{!isDirectVisit ? "Review Documents" : "View Details"}</span>
                            <FiChevronRight className="w-4 h-4 opacity-60 group-hover:translate-x-0.5 transition-transform shrink-0" />
                          </button>

                          {/* Primary Blue Button */}
                          <button
                            type="button"
                            onClick={(e) => handleQuickAccept(req.id, e)}
                            disabled={isAccepting || (!isDirectVisit && (canClaim === false || pendingOnlineOrders.length > 0))}
                            title={
                              !isDirectVisit && (canClaim === false || pendingOnlineOrders.length > 0)
                                ? "This shop cannot claim another online upload order while an active order is in progress"
                                : isDirectVisit
                                  ? "Accept Request"
                                  : "Claim online upload order"
                            }
                            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#1677FF] hover:bg-[#1264db] text-white text-xs sm:text-sm font-bold transition-all shadow-xs active:scale-95 cursor-pointer min-h-[42px] disabled:opacity-50 whitespace-nowrap"
                          >
                            <FiCheck className="w-4 h-4 shrink-0" />
                            <span className="whitespace-nowrap">{isDirectVisit ? "Accept Request" : "Claim Order"}</span>
                          </button>
                        </>
                      ) : (
                        <>
                          {!isDirectVisit && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectRequest(req.id);
                              }}
                              className="inline-flex items-center gap-1.5 px-4.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 text-xs sm:text-sm font-bold transition-colors cursor-pointer shadow-2xs min-h-[42px] whitespace-nowrap"
                            >
                              <span className="whitespace-nowrap">Review Documents</span>
                              <FiChevronRight className="w-4 h-4 opacity-60 group-hover:translate-x-0.5 transition-transform shrink-0" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectRequest(req.id);
                            }}
                            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#1677FF] hover:bg-[#1264db] text-white text-xs sm:text-sm font-bold transition-all shadow-xs active:scale-95 cursor-pointer min-h-[42px] whitespace-nowrap"
                          >
                            <span className="whitespace-nowrap">View Details</span>
                            <FiChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 shrink-0" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Scalable "Load More" Pagination Button */}
          {hasMore && (
            <div className="pt-2 pb-1 text-center">
              <button
                type="button"
                onClick={handleLoadMore}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg border border-[#E8ECF2] bg-white text-xs sm:text-sm font-medium text-[#1E293B] hover:bg-[#F7F8FA] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 cursor-pointer transition-colors min-h-[38px]"
              >
                <span>
                  Load More Requests ({visibleRequests.length} of {filteredAndSortedRequests.length.toLocaleString("en-IN")})
                </span>
                <FiChevronRight className="w-4 h-4 rotate-90" />
              </button>
            </div>
          )}

          {/* Showing all items indicator */}
          {!hasMore && filteredAndSortedRequests.length > PAGE_SIZE && (
            <p className="text-center text-xs text-[#64748B] pt-2 pb-1">
              Showing all {filteredAndSortedRequests.length.toLocaleString("en-IN")} requests
            </p>
          )}
        </div>
      )}
      </div>
    </section>
  );
}
