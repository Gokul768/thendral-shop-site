"use client";

import { useEffect, useState, useMemo, useCallback, useRef, Suspense } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import {
  DETAIL_ID_UNRESOLVED_MESSAGE,
  customerVisibleRequestId,
  findRequestByAnyId,
  claimRequestId,
  ONLINE_CLAIM_QUEUE_ID_REQUIRED_MESSAGE,
  queueActionId,
  QUEUE_ID_REQUIRED_MESSAGE,
  requestDetailId,
  useServiceRequestStore,
} from "@/store/request.store";
import { useShopStore } from "@/store/shopStore";
import { ServiceRequest } from "@/types/myrequest";
import { onlineActiveOrderCount, onlineClaimLimit } from "@/lib/api";
import toast from "react-hot-toast";
import {
  FiUploadCloud,
  FiMapPin,
  FiCalendar,
  FiCheckCircle,
  FiCheck,
  FiChevronDown,
  FiPackage,
  FiXCircle,
} from "react-icons/fi";

import StatusFilterBar, {
  matchesTakenFilter,
  matchesUpcomingFilter,
} from "@/components/myrequests/StatusFilterBar";
import DateFilterBar, { DateFilterType, DATE_FILTER_PRESETS } from "@/components/myrequests/DateFilterBar";
import RequestList from "@/components/myrequests/RequestList";
import SearchBar from "@/components/myrequests/Searchbar";
const RequestWorkspace = dynamic(() => import("@/components/myrequests/RequestWorkspace"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[400px] w-full items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#1677FF] border-t-transparent" />
    </div>
  ),
});
import RejectedRequestsView from "@/components/myrequests/RejectedRequestsView";
import { pageShellClass } from "@/components/ui/workspace";

type RequestFilter = ServiceRequest["status"] | "all" | "upcoming" | "taken";
type ChannelTab = "online" | "direct_visit";

function statusFilterFromQuery(value: string | null): RequestFilter | null {
  switch (value?.trim().toLowerCase()) {
    case "taken":
    case "accepted":
      return "taken";
    case "upcoming":
      return "upcoming";
    case "processing":
    case "active":
      return "active";
    case "applied":
      return "applied";
    case "completed":
      return "completed";
    case "rejected":
      return "rejected";
    default:
      return null;
  }
}

function getOrderDate(request: ServiceRequest): Date | null {
  if (request.createdAt) {
    const d = new Date(request.createdAt);
    if (!isNaN(d.getTime())) return d;
  }
  if (request.requestedDate) {
    const d = new Date(request.requestedDate);
    if (!isNaN(d.getTime())) return d;
  }
  return null;
}

function matchesDateFilter(request: ServiceRequest, filter: DateFilterType, customDateString: string): boolean {
  if (filter === "all") return true;

  const orderDate = getOrderDate(request);
  if (!orderDate) return false;

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (filter === "today") {
    return orderDate >= todayStart && orderDate <= todayEnd;
  }

  if (filter === "yesterday") {
    const yesterdayStart = new Date(todayStart);
    yesterdayStart.setDate(yesterdayStart.getDate() - 1);
    const yesterdayEnd = new Date(todayEnd);
    yesterdayEnd.setDate(yesterdayEnd.getDate() - 1);
    return orderDate >= yesterdayStart && orderDate <= yesterdayEnd;
  }

  if (filter === "last7days") {
    const past7 = new Date(todayStart);
    past7.setDate(past7.getDate() - 6);
    return orderDate >= past7 && orderDate <= todayEnd;
  }

  if (filter === "last30days") {
    const past30 = new Date(todayStart);
    past30.setDate(past30.getDate() - 29);
    return orderDate >= past30 && orderDate <= todayEnd;
  }

  if (filter === "custom") {
    if (!customDateString) return true;
    const orderDateStr = orderDate.toLocaleDateString("en-CA");
    return orderDateStr === customDateString;
  }

  return true;
}

function MyRequestsContent() {
  const requests = useServiceRequestStore((s) => s.requests);
  const loading = useServiceRequestStore((s) => s.loading);
  const fetchError = useServiceRequestStore((s) => s.fetchError);
  const fetchRequests = useServiceRequestStore((s) => s.fetchRequests);
  const fetchOnlineTrackingList = useServiceRequestStore((s) => s.fetchOnlineTrackingList);
  const fetchRequestById = useServiceRequestStore((s) => s.fetchRequestById);
  const accept = useServiceRequestStore((s) => s.accept);
  const claimOnline = useServiceRequestStore((s) => s.claimOnline);
  const reject = useServiceRequestStore((s) => s.reject);
  const startPolling = useServiceRequestStore((s) => s.startPolling);
  const stopPolling = useServiceRequestStore((s) => s.stopPolling);

  const shopID = useShopStore((state) => state.shop?.id);
  const searchParams = useSearchParams();
  const router = useRouter();
  const statusQuery = searchParams.get("status");
  const requestIdQuery = searchParams.get("id");
  const tabQuery = searchParams.get("tab");

  // User selection & workspace state
  const [manualSelectedId, setManualSelectedId] = useState<string | null>(null);
  const [manualShowDetails, setManualShowDetails] = useState(false);

  const selectedId = requestIdQuery?.trim() || manualSelectedId;
  const selectedRequest = findRequestByAnyId(requests, selectedId);
  const showDetails = Boolean(selectedRequest && (Boolean(requestIdQuery?.trim()) || manualShowDetails));
  const acceptInFlightRef = useRef(false);

  // Derive active channel directly from URL (or matched request's deliveryMode)
  const channelTab: ChannelTab = useMemo(() => {
    if (tabQuery === "direct_visit") return "direct_visit";
    if (tabQuery === "online") return "online";
    if (selectedRequest?.deliveryMode === "direct_visit") return "direct_visit";
    return "online";
  }, [tabQuery, selectedRequest]);

  // Handle polling and initial fetch
  useEffect(() => {
    if (!shopID) return;

    fetchRequests(shopID, false);
    startPolling(shopID);

    return () => {
      stopPolling();
    };
  }, [shopID, fetchRequests, startPolling, stopPolling]);

  useEffect(() => {
    if (!shopID) return;
    void fetchOnlineTrackingList();
  }, [shopID, fetchOnlineTrackingList]);

  useEffect(() => {
    if (!selectedId) return;
    const row = findRequestByAnyId(useServiceRequestStore.getState().requests, selectedId);
    const detailId = row ? requestDetailId(row) : null;
    if (detailId) {
      void fetchRequestById(detailId);
    }
  }, [selectedId, fetchRequestById]);

  // Segregate orders by channel
  const onlineRequests = useMemo(() => {
    return requests.filter((r) => {
      if (r.deliveryMode === "direct_visit") return false;
      const unclaimedBroadcast =
        (r.deliveryMode === "online_upload" || r.deliveryMode === "doorstep_delivery") &&
        r.status === "upcoming" &&
        !r.trackingRecordId;
      return !unclaimedBroadcast;
    });
  }, [requests]);

  const directVisitRequests = useMemo(() => {
    return requests.filter((r) => r.deliveryMode === "direct_visit");
  }, [requests]);

  const onlineTakenCount = useMemo(
    () => onlineRequests.filter((r) => matchesTakenFilter(r, "online")).length,
    [onlineRequests],
  );
  const directVisitTakenCount = useMemo(
    () => directVisitRequests.filter((r) => matchesTakenFilter(r, "direct_visit")).length,
    [directVisitRequests],
  );

  // Tab 1: Online Orders State (Independent)
  const [onlineFilterStatus, setOnlineFilterStatus] = useState<RequestFilter>(
    () => statusFilterFromQuery(statusQuery) ?? "taken"
  );
  const [onlineDateFilter, setOnlineDateFilter] = useState<DateFilterType>("all");
  const [onlineCustomDate, setOnlineCustomDate] = useState<string>(() => new Date().toLocaleDateString("en-CA"));
  const [onlineSearchQuery, setOnlineSearchQuery] = useState("");
  const [onlineCurrentPage, setOnlineCurrentPage] = useState(1);
  const [onlineSortOrder, setOnlineSortOrder] = useState<"newest" | "oldest">("newest");

  // Tab 2: Direct Visit Orders State (Independent)
  const [directFilterStatus, setDirectFilterStatus] = useState<RequestFilter>(
    () => statusFilterFromQuery(statusQuery) ?? "taken"
  );
  const [directDateFilter, setDirectDateFilter] = useState<DateFilterType>("all");
  const [directCustomDate, setDirectCustomDate] = useState<string>(() => new Date().toLocaleDateString("en-CA"));
  const [directSearchQuery, setDirectSearchQuery] = useState("");
  const [directCurrentPage, setDirectCurrentPage] = useState(1);
  const [directSortOrder, setDirectSortOrder] = useState<"newest" | "oldest">("newest");

  const [itemsPerPage, setItemsPerPage] = useState(10);

  // Adjust state during render when URL status query changes (React recommended pattern)
  const [prevStatusQuery, setPrevStatusQuery] = useState(statusQuery);
  if (statusQuery !== prevStatusQuery) {
    setPrevStatusQuery(statusQuery);
    const next = statusFilterFromQuery(statusQuery);
    if (next) {
      if (channelTab === "direct_visit") {
        setDirectFilterStatus(next);
      } else {
        setOnlineFilterStatus(next);
      }
    }
  }

  // Active channel context bindings
  const activeChannelRequests = channelTab === "online" ? onlineRequests : directVisitRequests;
  const rawFilterStatus = channelTab === "online" ? onlineFilterStatus : directFilterStatus;
  const setFilterStatus = channelTab === "online" ? setOnlineFilterStatus : setDirectFilterStatus;
  const dateFilter = channelTab === "online" ? onlineDateFilter : directDateFilter;
  const setDateFilter = channelTab === "online" ? setOnlineDateFilter : setDirectDateFilter;
  const customDate = channelTab === "online" ? onlineCustomDate : directCustomDate;
  const setCustomDate = channelTab === "online" ? setOnlineCustomDate : setDirectCustomDate;
  const searchQuery = channelTab === "online" ? onlineSearchQuery : directSearchQuery;
  const setSearchQuery = channelTab === "online" ? setOnlineSearchQuery : setDirectSearchQuery;
  const currentPage = channelTab === "online" ? onlineCurrentPage : directCurrentPage;
  const setCurrentPage = channelTab === "online" ? setOnlineCurrentPage : setDirectCurrentPage;
  const sortOrder = channelTab === "online" ? onlineSortOrder : directSortOrder;
  const setSortOrder = channelTab === "online" ? setOnlineSortOrder : setDirectSortOrder;

  const handleTabChange = (tab: ChannelTab) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tab);
    router.replace(`/dashboard/requests?${params.toString()}`);
  };

  const [showMobileDatePicker, setShowMobileDatePicker] = useState(false);
  const [isMobileScreen, setIsMobileScreen] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobileScreen(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // On mobile screens, "taken" represents all shop-handled orders (there is no separate "all" tab)
  const filterStatus: RequestFilter =
    isMobileScreen && rawFilterStatus === "all" ? "taken" : rawFilterStatus;

  const statusCounts = useMemo(() => {
    return {
      all: activeChannelRequests.length,
      upcoming: activeChannelRequests.filter((r) => matchesUpcomingFilter(r, channelTab)).length,
      taken: activeChannelRequests.filter((r) => matchesTakenFilter(r, channelTab)).length,
      active: activeChannelRequests.filter((r) => r.status === "active" || r.status === "in_progress").length,
      applied: activeChannelRequests.filter((r) => r.status === "applied" || r.status === "acknowledgment_sent").length,
      completed: activeChannelRequests.filter((r) => r.status === "completed").length,
      rejected: activeChannelRequests.filter((r) => r.status === "rejected" || (r.status as string) === "cancelled_by_shop").length,
    };
  }, [activeChannelRequests, channelTab]);

  const mobileDateDescription = useMemo(() => {
    const today = new Date();
    if (dateFilter === "today") {
      return `${today.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} • Today`;
    }
    if (dateFilter === "yesterday") {
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      return `${yesterday.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} • Yesterday`;
    }
    if (dateFilter === "last7days") return "Last 7 Days";
    if (dateFilter === "last30days") return "Last 30 Days";
    if (dateFilter === "custom") {
      return customDate ? `${customDate} • Selected` : "Custom Date";
    }
    return "All Dates";
  }, [dateFilter, customDate]);

  // Filter requests within the active channel
  const filteredRequests = useMemo(() => {
    const list = activeChannelRequests.filter((request) => {
      let matchesStatus = false;
      if (filterStatus === "all") {
        matchesStatus = true;
      } else if (filterStatus === "taken") {
        matchesStatus = matchesTakenFilter(request, channelTab);
      } else if (filterStatus === "upcoming") {
        matchesStatus = matchesUpcomingFilter(request, channelTab);
      } else if (filterStatus === "active") {
        matchesStatus = request.status === "active" || request.status === "in_progress";
      } else if (filterStatus === "applied") {
        matchesStatus = request.status === "applied" || request.status === "acknowledgment_sent";
      } else if (filterStatus === "rejected") {
        matchesStatus = request.status === "rejected" || (request.status as string) === "cancelled_by_shop";
      } else {
        matchesStatus = request.status === filterStatus;
      }

      const matchesDate = matchesDateFilter(request, dateFilter, customDate);

      const query = searchQuery.trim().toLowerCase();
      const matchesSearch =
        query === "" ||
        request.customerName.toLowerCase().includes(query) ||
        request.serviceType.toLowerCase().includes(query) ||
        request.serviceDetails.toLowerCase().includes(query) ||
        request.id.toLowerCase().includes(query) ||
        (customerVisibleRequestId(request)?.toLowerCase().includes(query) ?? false) ||
        request.location.toLowerCase().includes(query) ||
        request.customerPhone.includes(query);

      return matchesStatus && matchesDate && matchesSearch;
    });

    return [...list].sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return sortOrder === "newest" ? timeB - timeA : timeA - timeB;
    });
  }, [activeChannelRequests, filterStatus, dateFilter, customDate, searchQuery, channelTab, sortOrder]);

  const totalPages = Math.ceil(filteredRequests.length / itemsPerPage);
  const safeCurrentPage = Math.min(currentPage, Math.max(1, totalPages));
  const indexOfLastItem = safeCurrentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentRequests = filteredRequests.slice(indexOfFirstItem, indexOfLastItem);

  const handleAcceptRequest = async (requestId: string) => {
    if (acceptInFlightRef.current) return;
    acceptInFlightRef.current = true;
    if (!shopID) {
      toast.error("Shop information not available");
      acceptInFlightRef.current = false;
      return;
    }

    try {
      const target = findRequestByAnyId(useServiceRequestStore.getState().requests, requestId);
      if (target?.deliveryMode === "online_upload") {
        const poolState = useServiceRequestStore.getState();
        const activeCount = onlineActiveOrderCount(poolState.requests);
        const claimLimit = onlineClaimLimit(poolState.availablePoolCapacityLimit);
        const blocked =
          poolState.requests.length > 0
            ? activeCount >= claimLimit
            : poolState.availablePoolCanClaim === false;
        if (blocked) {
          toast.error("This shop cannot claim another online upload order while an active order is in progress.");
          acceptInFlightRef.current = false;
          return;
        }

        const claimId = claimRequestId(target);
        if (!claimId) {
          toast.error(ONLINE_CLAIM_QUEUE_ID_REQUIRED_MESSAGE);
          return;
        }
        const claimed = await claimOnline(claimId);
        toast.success("Order claimed. Live chat is open.");
        const detailsId = claimed.queueId || claimed.id || claimId;
        setOnlineFilterStatus("upcoming");
        setManualSelectedId(detailsId);
        setManualShowDetails(true);
        const params = new URLSearchParams(searchParams.toString());
        params.set("tab", "online");
        params.set("status", "upcoming");
        params.set("id", detailsId);
        router.replace(`/dashboard/requests?${params.toString()}`);
        setTimeout(() => shopID && fetchRequests(shopID, false), 1200);
        return;
      }

      const queueId = queueActionId(target);
      if (!queueId) {
        toast.error(QUEUE_ID_REQUIRED_MESSAGE);
        return;
      }

      const accepted = await accept(queueId, shopID);
      if (accepted?.deliveryMode === "direct_visit") {
        toast.success("Request accepted. Waiting for customer OTP.");
        const resolvedDetailId = requestDetailId(accepted);
        if (!resolvedDetailId) {
          toast.error(DETAIL_ID_UNRESOLVED_MESSAGE);
        }
        const detailsId = resolvedDetailId || (accepted.id !== queueId ? accepted.id : null) || requestId;
        setDirectFilterStatus("taken");
        setManualSelectedId(detailsId);
        setManualShowDetails(true);
        const params = new URLSearchParams(searchParams.toString());
        params.set("tab", "direct_visit");
        params.set("status", "taken");
        params.set("id", detailsId);
        router.replace(`/dashboard/requests?${params.toString()}`);
        return;
      }
      toast.success("Request accepted by shop");
      setTimeout(() => shopID && fetchRequests(shopID, false), 1500);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to accept request";
      toast.error(message);
      console.error(err);
    } finally {
      acceptInFlightRef.current = false;
    }
  };

  const handleRejectRequest = async (requestId: string) => {
    if (!shopID) {
      toast.error("Shop information not available");
      return;
    }

    const reason = prompt("Please enter rejection reason:");
    if (!reason || !reason.trim()) {
      toast.error("Rejection cancelled or no reason provided");
      return;
    }

    try {
      const target = findRequestByAnyId(useServiceRequestStore.getState().requests, requestId);
      const queueId = queueActionId(target);
      if (!queueId) {
        toast.error(QUEUE_ID_REQUIRED_MESSAGE);
        return;
      }
      await reject(queueId, shopID, reason.trim());
      toast.success("Request rejected successfully");
      setTimeout(() => shopID && fetchRequests(shopID, false), 1500);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to reject request";
      toast.error(message);
      console.error(err);
    }
  };

  const handleSelect = (id: string | null) => {
    if (id === null) {
      setManualSelectedId(null);
      setManualShowDetails(false);
      return;
    }

    if (selectedId === id) {
      return;
    }

    setManualSelectedId(id);
    setManualShowDetails(true);
  };

  const handleCloseDetails = useCallback(() => {
    setManualSelectedId(null);
    setManualShowDetails(false);
    if (requestIdQuery) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("id");
      router.replace(params.toString() ? `/dashboard/requests?${params.toString()}` : `/dashboard/requests`);
    }
  }, [requestIdQuery, searchParams, router, setManualSelectedId, setManualShowDetails]);

  const handleOtpVerified = useCallback((detailId: string) => {
    setDirectFilterStatus("active");
    setManualSelectedId(detailId);
    setManualShowDetails(true);
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", "direct_visit");
    params.set("status", "active");
    params.set("id", detailId);
    router.replace(`/dashboard/requests?${params.toString()}`);
  }, [searchParams, router, setDirectFilterStatus, setManualSelectedId, setManualShowDetails]);

  return (
    <div className={`${pageShellClass} overflow-x-hidden lg:max-w-7xl lg:mx-auto`}>
      {selectedRequest && showDetails ? (
        <RequestWorkspace
          request={selectedRequest}
          onBack={handleCloseDetails}
          onOtpVerified={handleOtpVerified}
        />
      ) : (
        <>
          {/* ─────────────────────────────────────────────────────────────
              DESKTOP TOOLBAR & CHANNEL TABS (Consolidated Desktop Control Card)
          ───────────────────────────────────────────────────────────── */}
          <div className="hidden md:flex flex-col gap-3 p-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs">
            {/* Top Row: Channel Switcher on Left + SearchBar on Right */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 w-full lg:max-w-md">
                {/* Tab 1: Online Orders */}
                <button
                  type="button"
                  onClick={() => handleTabChange("online")}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2 px-3 text-xs font-bold transition cursor-pointer min-w-0 ${channelTab === "online"
                    ? "bg-[#1677FF] text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    }`}
                >
                  <FiUploadCloud className="h-4 w-4 shrink-0" />
                  <span className="truncate">Online Orders</span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${channelTab === "online"
                      ? "bg-white/20 text-white"
                      : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                      }`}
                  >
                    {onlineTakenCount}
                  </span>
                </button>

                {/* Tab 2: Direct Visit Orders */}
                <button
                  type="button"
                  onClick={() => handleTabChange("direct_visit")}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2 px-3 text-xs font-bold transition cursor-pointer min-w-0 ${channelTab === "direct_visit"
                    ? "bg-[#1677FF] text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    }`}
                >
                  <FiMapPin className="h-4 w-4 shrink-0" />
                  <span className="truncate">Direct Visit Orders</span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${channelTab === "direct_visit"
                      ? "bg-white/20 text-white"
                      : "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                      }`}
                  >
                    {directVisitTakenCount}
                  </span>
                </button>
              </div>

              {/* Search Bar on Right */}
              <div className="flex-1 lg:max-w-md">
                <SearchBar
                  searchQuery={searchQuery}
                  setSearchQuery={setSearchQuery}
                  setCurrentPage={setCurrentPage}
                />
              </div>
            </div>

            {/* Middle Row: Date Filter Presets */}
            <DateFilterBar
              dateFilter={dateFilter}
              setDateFilter={setDateFilter}
              customDate={customDate}
              setCustomDate={setCustomDate}
              matchingCount={filteredRequests.length}
              setCurrentPage={setCurrentPage}
            />

            {/* Bottom Row: Status Filter Chips */}
            <StatusFilterBar
              filterStatus={filterStatus}
              setFilterStatus={setFilterStatus}
              setCurrentPage={setCurrentPage}
              requests={activeChannelRequests}
              channel={channelTab}
            />
          </div>

          {/* ─────────────────────────────────────────────────────────────
              MOBILE TOOLBAR & HEADER (Matches Stitch Reference Exactly)
          ───────────────────────────────────────────────────────────── */}
          <div className="md:hidden space-y-3 mb-3">
            {/* 1. Mobile Channel Tabs (2 Side-by-Side Cards) */}
            <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={() => handleTabChange("online")}
                className={`flex items-center justify-between p-2 sm:p-3 rounded-2xl border transition-all cursor-pointer min-w-0 ${channelTab === "online"
                  ? "bg-[#EFF6FF] dark:bg-blue-950/40 border-[#1677FF]/60 dark:border-blue-500/60 shadow-xs"
                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200/90 dark:border-slate-800 shadow-2xs hover:border-slate-300"
                  }`}
              >
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                  <FiUploadCloud className={`w-4 h-4 shrink-0 ${channelTab === "online" ? "text-[#1677FF]" : "text-slate-400"}`} />
                  <span className={`text-[11px] sm:text-xs font-bold truncate ${channelTab === "online" ? "text-[#1677FF] dark:text-blue-300" : "text-slate-700 dark:text-slate-300"}`}>
                    Online Orders
                  </span>
                </div>
                <span
                  className={`text-[10px] sm:text-xs font-bold px-1.5 sm:px-2 py-0.5 rounded-full shrink-0 ml-1 ${channelTab === "online"
                    ? "bg-[#1677FF] text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                    }`}
                >
                  {onlineTakenCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleTabChange("direct_visit")}
                className={`flex items-center justify-between p-2 sm:p-3 rounded-2xl border transition-all cursor-pointer min-w-0 ${channelTab === "direct_visit"
                  ? "bg-[#EFF6FF] dark:bg-blue-950/40 border-[#1677FF]/60 dark:border-blue-500/60 shadow-xs"
                  : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200/90 dark:border-slate-800 shadow-2xs hover:border-slate-300"
                  }`}
              >
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                  <FiMapPin className={`w-4 h-4 shrink-0 ${channelTab === "direct_visit" ? "text-[#1677FF]" : "text-slate-400"}`} />
                  <span className={`text-[11px] sm:text-xs font-bold truncate ${channelTab === "direct_visit" ? "text-[#1677FF] dark:text-blue-300" : "text-slate-700 dark:text-slate-300"}`}>
                    Direct Visit
                  </span>
                </div>
                <span
                  className={`text-[10px] sm:text-xs font-bold px-1.5 sm:px-2 py-0.5 rounded-full shrink-0 ml-1 ${channelTab === "direct_visit"
                    ? "bg-[#1677FF] text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                    }`}
                >
                  {directVisitTakenCount}
                </span>
              </button>
            </div>

            {/* 2. Mobile Date Filter Card */}
            <div>
              <div className="w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-2.5 sm:p-3 shadow-2xs flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1677FF] flex items-center justify-center shrink-0">
                    <FiCalendar className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-tight">
                      FILTER BY DATE
                    </span>
                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate block">
                      {mobileDateDescription}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowMobileDatePicker((prev) => !prev)}
                    className="px-3 py-1 rounded-full bg-sky-50 dark:bg-blue-950/60 text-[#1677FF] text-xs font-bold border border-sky-100 dark:border-blue-900 flex items-center gap-1 cursor-pointer"
                  >
                    <span>{filteredRequests.length} orders</span>
                    <FiChevronDown className="w-3 h-3" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowMobileDatePicker((prev) => !prev)}
                    className="w-9 h-9 rounded-xl bg-white dark:bg-slate-800 text-[#1677FF] border border-slate-200/90 dark:border-slate-700 flex items-center justify-center cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors shadow-2xs"
                    title="Toggle Date Filter"
                  >
                    <FiCalendar className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Expandable Date Picker Drawer */}
              {showMobileDatePicker && (
                <div className="mt-2 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-2.5 animate-in fade-in duration-150">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {DATE_FILTER_PRESETS.map((preset) => {
                      const isSelected = dateFilter === preset.key;
                      return (
                        <button
                          key={preset.key}
                          type="button"
                          onClick={() => {
                            setDateFilter(preset.key);
                            setCurrentPage(1);
                            if (preset.key !== "custom") setShowMobileDatePicker(false);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 min-h-[32px] ${isSelected
                            ? "bg-[#1677FF] text-white shadow-2xs"
                            : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                            }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  {dateFilter === "custom" && (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="date"
                        value={customDate}
                        onChange={(e) => {
                          setCustomDate(e.target.value);
                          setCurrentPage(1);
                        }}
                        max={new Date().toLocaleDateString("en-CA")}
                        className="text-xs py-1.5 px-2.5 rounded-xl border border-blue-300 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium outline-none focus:ring-2 focus:ring-[#1677FF]/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowMobileDatePicker(false)}
                        className="px-3 py-1.5 rounded-xl bg-[#1677FF] text-white text-xs font-semibold cursor-pointer"
                      >
                        Done
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 3. Search Bar (FIRST before filters, exactly as specified) */}
            <SearchBar
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              setCurrentPage={setCurrentPage}
            />

            {/* 4. Status Filters: Row 1 (Taken, Processing, Applied) & Row 2 (Complete, Rejected) */}
            <div className="space-y-2">
              {/* Row 1: Taken, Processing, Applied */}
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                {/* 1. Taken */}
                <button
                  type="button"
                  onClick={() => {
                    setFilterStatus("taken");
                    setCurrentPage(1);
                  }}
                  className={`flex items-center justify-between px-2 sm:px-2.5 py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer min-w-0 ${filterStatus === "taken"
                    ? "bg-[#1677FF] text-white shadow-xs border border-[#1677FF]"
                    : "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 hover:border-slate-300"
                    }`}
                >
                  <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                    <FiPackage className={`w-3.5 h-3.5 shrink-0 ${filterStatus === "taken" ? "text-white" : "text-[#1677FF]"}`} />
                    <span className="truncate">Taken</span>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] sm:text-[11px] font-bold shrink-0 ${filterStatus === "taken"
                      ? "bg-blue-600 text-white"
                      : "bg-blue-50 text-[#1677FF] dark:bg-blue-950/60"
                      }`}
                  >
                    {statusCounts.taken}
                  </span>
                </button>

                {/* 2. Processing */}
                <button
                  type="button"
                  onClick={() => {
                    setFilterStatus("active");
                    setCurrentPage(1);
                  }}
                  className={`flex items-center justify-between px-1.5 sm:px-2.5 py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer min-w-0 ${filterStatus === "active"
                    ? "bg-[#1677FF] text-white shadow-xs border border-[#1677FF]"
                    : "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-sky-200 hover:border-sky-300"
                    }`}
                >
                  <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${filterStatus === "active" ? "bg-white" : "bg-sky-500"}`} />
                    <span className="truncate">Processing</span>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] sm:text-[11px] font-bold shrink-0 ${filterStatus === "active"
                      ? "bg-blue-600 text-white"
                      : "bg-sky-100 text-sky-700 dark:bg-sky-950/60"
                      }`}
                  >
                    {statusCounts.active}
                  </span>
                </button>

                {/* 3. Applied */}
                <button
                  type="button"
                  onClick={() => {
                    setFilterStatus("applied");
                    setCurrentPage(1);
                  }}
                  className={`flex items-center justify-between px-2 sm:px-2.5 py-2 rounded-xl text-[11px] sm:text-xs font-bold transition-all cursor-pointer min-w-0 ${filterStatus === "applied"
                    ? "bg-[#1677FF] text-white shadow-xs border border-[#1677FF]"
                    : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 hover:border-slate-300"
                    }`}
                >
                  <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
                    <FiCheckCircle className={`w-3.5 h-3.5 shrink-0 ${filterStatus === "applied" ? "text-white" : "text-emerald-500"}`} />
                    <span className="truncate">Applied</span>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] sm:text-[11px] font-bold shrink-0 ${filterStatus === "applied"
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                  >
                    {statusCounts.applied}
                  </span>
                </button>
              </div>

              {/* Row 2: Complete & Rejected */}
              <div className="grid grid-cols-2 gap-2">
                {/* 4. Complete */}
                <button
                  type="button"
                  onClick={() => {
                    setFilterStatus("completed");
                    setCurrentPage(1);
                  }}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${filterStatus === "completed"
                    ? "bg-emerald-600 text-white shadow-xs border border-emerald-600"
                    : "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-emerald-300 hover:border-emerald-400"
                    }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FiCheck className={`w-3.5 h-3.5 stroke-[2.5] shrink-0 ${filterStatus === "completed" ? "text-white" : "text-emerald-600"}`} />
                    <span className="truncate">Complete</span>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${filterStatus === "completed"
                      ? "bg-emerald-700 text-white"
                      : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60"
                      }`}
                  >
                    {statusCounts.completed}
                  </span>
                </button>

                {/* 5. Rejected */}
                <button
                  type="button"
                  onClick={() => {
                    setFilterStatus("rejected");
                    setCurrentPage(1);
                  }}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${filterStatus === "rejected"
                    ? "bg-rose-600 text-white shadow-xs border border-rose-600"
                    : "bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400 border border-rose-200 hover:border-rose-300"
                    }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FiXCircle className={`w-3.5 h-3.5 shrink-0 ${filterStatus === "rejected" ? "text-white" : "text-rose-500"}`} />
                    <span className="truncate">Rejected</span>
                  </div>
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${filterStatus === "rejected"
                      ? "bg-rose-700 text-white"
                      : "bg-rose-100 text-rose-700 dark:bg-rose-950/60"
                      }`}
                  >
                    {statusCounts.rejected}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {fetchError && requests.length === 0 ? (
            <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center dark:border-rose-900/60 dark:bg-slate-900">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Could not load requests</h3>
              <p className="mt-2 text-sm text-rose-600">{fetchError}</p>
            </div>
          ) : (
            <>
              {fetchError && (
                <p className="mb-4 text-sm text-rose-600">{fetchError}</p>
              )}
              {filterStatus === "rejected" ? (
                <RejectedRequestsView
                  requests={activeChannelRequests}
                  onSelectRequest={handleSelect}
                />
              ) : (
                <RequestList
                  currentRequests={currentRequests}
                  loading={loading}
                  selectedId={selectedId}
                  setSelectedId={handleSelect}
                  setShowDetails={setManualShowDetails}
                  currentPage={safeCurrentPage}
                  totalPages={totalPages}
                  setCurrentPage={setCurrentPage}
                  filteredRequestsLength={filteredRequests.length}
                  onAccept={handleAcceptRequest}
                  onReject={handleRejectRequest}
                  itemsPerPage={itemsPerPage}
                  setItemsPerPage={setItemsPerPage}
                />
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function MyRequestsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      }
    >
      <MyRequestsContent />
    </Suspense>
  );
}
