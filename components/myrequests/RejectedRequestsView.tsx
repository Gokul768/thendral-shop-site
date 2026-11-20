"use client";

import { useState, useMemo } from "react";
import { ServiceRequest } from "@/types/myrequest";
import {
  FiXCircle,
  FiAlertCircle,
  FiClock,
  FiUser,
  FiPhone,
  FiFileText,
  FiRadio,
  FiShield,
  FiCheck,
  FiArrowRight,
  FiSearch,
  FiEye,
} from "react-icons/fi";

interface Props {
  requests: ServiceRequest[];
  onSelectRequest: (id: string) => void;
}

export default function RejectedRequestsView({ requests, onSelectRequest }: Props) {
  const rejectedRequests = useMemo(() => {
    return requests.filter((r) => r.status === "rejected");
  }, [requests]);

  const [subFilter, setSubFilter] = useState<"all" | "shop_pre" | "shop_abandon" | "customer">("all");
  const [search, setSearch] = useState("");

  const metrics = useMemo(() => {
    const shopPre = rejectedRequests.filter((r) => r.rejectionType === "pre_acceptance" || (!r.rejectionType && r.rejectionSource === "shop"));
    const shopAbandon = rejectedRequests.filter((r) => r.rejectionType === "work_abandonment");
    const customer = rejectedRequests.filter((r) => r.rejectionSource === "customer" || r.rejectionType === "customer_cancellation");
    const pendingAdmin = rejectedRequests.filter((r) => r.adminReviewStatus === "pending");

    return {
      total: rejectedRequests.length,
      shopPreCount: shopPre.length,
      shopAbandonCount: shopAbandon.length,
      customerCount: customer.length,
      pendingAdminCount: pendingAdmin.length,
    };
  }, [rejectedRequests]);

  const filteredRequests = useMemo(() => {
    return rejectedRequests.filter((req) => {
      // Sub-filter
      if (subFilter === "shop_pre") {
        if (req.rejectionType !== "pre_acceptance" && req.rejectionType) return false;
        if (req.rejectionSource === "customer") return false;
      } else if (subFilter === "shop_abandon") {
        if (req.rejectionType !== "work_abandonment") return false;
      } else if (subFilter === "customer") {
        if (req.rejectionSource !== "customer" && req.rejectionType !== "customer_cancellation") return false;
      }

      // Search
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchName = req.customerName.toLowerCase().includes(q);
        const matchService = req.serviceName.toLowerCase().includes(q);
        const matchId = req.id.toLowerCase().includes(q);
        const matchReason = (req.rejectionReason || "").toLowerCase().includes(q);
        return matchName || matchService || matchId || matchReason;
      }
      return true;
    });
  }, [rejectedRequests, subFilter, search]);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* 1. Header & Policy Banner */}
      <div className="rounded-2xl border border-rose-200/90 bg-rose-50/50 p-4 sm:p-5 dark:border-rose-900/60 dark:bg-rose-950/20">
        <div className="flex items-start gap-3">
          <FiXCircle className="w-6 h-6 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" />
          <div className="space-y-1">
            <h2 className="text-base font-bold text-rose-950 dark:text-rose-100">
              Rejected &amp; Cancelled Requests Section
            </h2>
            <p className="text-xs text-rose-800 dark:text-rose-300 leading-relaxed max-w-4xl">
              This independent section tracks orders rejected before acceptance (rebroadcast to nearby shops), work abandoned in progress (under Admin penalty review), and citizen cancellations. Rejected requests are never mixed into the four active processing stages.
            </p>
          </div>
        </div>
      </div>

      {/* 2. KPI Metrics Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {/* Total */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Rejected / Cancelled</span>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{metrics.total}</p>
          <span className="text-[11px] text-slate-400">Recorded audit events</span>
        </div>

        {/* Pre-acceptance */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">Rebroadcast to Network</span>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{metrics.shopPreCount}</p>
          <span className="text-[11px] text-slate-400">Pre-acceptance declines</span>
        </div>

        {/* Work Abandonment */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">Under Admin Review</span>
          <p className="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400">{metrics.pendingAdminCount}</p>
          <span className="text-[11px] text-slate-400">Work abandonment audits</span>
        </div>

        {/* Customer Cancellations */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">Citizen Cancelled</span>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{metrics.customerCount}</p>
          <span className="text-[11px] text-slate-400">Not rebroadcast</span>
        </div>
      </div>

      {/* 3. Sub-filter Bar & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
          <button
            onClick={() => setSubFilter("all")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
              subFilter === "all"
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
            }`}
          >
            All Rejected ({metrics.total})
          </button>
          <button
            onClick={() => setSubFilter("shop_pre")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
              subFilter === "shop_pre"
                ? "bg-blue-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
            }`}
          >
            Pre-Acceptance ({metrics.shopPreCount})
          </button>
          <button
            onClick={() => setSubFilter("shop_abandon")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
              subFilter === "shop_abandon"
                ? "bg-amber-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
            }`}
          >
            Work Abandonment ({metrics.shopAbandonCount})
          </button>
          <button
            onClick={() => setSubFilter("customer")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
              subFilter === "customer"
                ? "bg-purple-600 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
            }`}
          >
            Citizen Cancelled ({metrics.customerCount})
          </button>
        </div>

        {/* Search */}
        <div className="relative min-w-[220px]">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search rejected records..."
            className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs outline-none focus:border-[#1677FF] dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* 4. Request Cards List */}
      {filteredRequests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <FiXCircle className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">No matching rejected requests</h3>
          <p className="text-xs text-slate-400 mt-1">There are no records in this rejection category.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredRequests.map((req) => {
            const isCustomer = req.rejectionSource === "customer" || req.rejectionType === "customer_cancellation";
            const isAbandonment = req.rejectionType === "work_abandonment";
            const isPreAcceptance = !isCustomer && !isAbandonment;

            return (
              <div
                key={req.id}
                className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 transition-all hover:border-slate-300 dark:hover:border-slate-700"
              >
                {/* Header row */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
                  <div className="flex items-center gap-3">
                    <div
                      className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 text-sm font-bold ${
                        isCustomer
                          ? "bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300"
                          : isAbandonment
                          ? "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                          : "bg-blue-100 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
                      }`}
                    >
                      {isCustomer ? "CUST" : isAbandonment ? "ABDN" : "SHOP"}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                          {req.id}
                        </span>
                        <span className="text-slate-300 dark:text-slate-700">•</span>
                        <span className="text-xs text-slate-500">{req.rejectedAt || req.requestedDate}</span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                        {req.serviceName}
                      </h3>
                    </div>
                  </div>

                  {/* Badges */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Source badge */}
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider ${
                        isCustomer
                          ? "bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-950/30 dark:border-purple-900"
                          : isAbandonment
                          ? "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/30 dark:border-amber-900"
                          : "bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/30 dark:border-blue-900"
                      }`}
                    >
                      {isCustomer
                        ? "Citizen Cancellation"
                        : isAbandonment
                        ? "Work Abandonment (Post-Acceptance)"
                        : "Shop Rejection (Pre-Acceptance)"}
                    </span>

                    {/* Admin Review Status */}
                    {req.adminReviewStatus === "pending" ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-950/50 dark:text-amber-300">
                        <FiClock className="w-3 h-3 animate-spin" />
                        <span>Pending Admin Review</span>
                      </span>
                    ) : req.adminReviewStatus === "approved" ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300">
                        <FiCheck className="w-3 h-3" />
                        <span>Admin Approved</span>
                      </span>
                    ) : req.adminReviewStatus === "waived" ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/50 dark:text-blue-300">
                        <FiShield className="w-3 h-3" />
                        <span>Penalty Waived</span>
                      </span>
                    ) : null}
                  </div>
                </div>

                {/* Body details */}
                <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  {/* Citizen details */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold uppercase text-slate-400">Citizen Information</span>
                    <div className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                      <FiUser className="w-3.5 h-3.5 text-slate-400" />
                      <span>{req.customerName}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-500">
                      <FiPhone className="w-3.5 h-3.5 text-slate-400" />
                      <span>{req.customerPhone}</span>
                    </div>
                  </div>

                  {/* Rebroadcast status */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold uppercase text-slate-400">Rebroadcast Status</span>
                    {isPreAcceptance ? (
                      <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
                        <FiRadio className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
                        <span>Rebroadcast to Eligible Mapped Shops</span>
                      </div>
                    ) : isAbandonment ? (
                      <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-semibold">
                        <FiAlertCircle className="w-3.5 h-3.5 text-amber-600" />
                        <span>Held for Admin Review (Not Rebroadcast)</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-slate-500 font-medium">
                        <FiXCircle className="w-3.5 h-3.5 text-slate-400" />
                        <span>Citizen Cancelled (Not Rebroadcast)</span>
                      </div>
                    )}
                    <p className="text-[11px] text-slate-400">
                      {isPreAcceptance
                        ? "Request was released back to network pool for other shops to claim."
                        : isAbandonment
                        ? "Work in progress abandonment requires administrative verification."
                        : "Order cancelled directly by citizen."}
                    </p>
                  </div>

                  {/* Penalty Status */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold uppercase text-slate-400">Penalty Assessment</span>
                    {req.penaltyStatus === "under_review" ? (
                      <div className="font-semibold text-amber-700 dark:text-amber-400">
                        Under Admin Review (₹0 deducted)
                      </div>
                    ) : req.penaltyAmount && req.penaltyAmount > 0 ? (
                      <div className="font-semibold text-rose-600">
                        ₹{req.penaltyAmount} Wallet Deduction Applied
                      </div>
                    ) : (
                      <div className="font-semibold text-emerald-600">
                        No Penalty (₹0)
                      </div>
                    )}
                    <p className="text-[11px] text-slate-400">
                      {isAbandonment
                        ? "Penalties require authorized Admin decision; never deducted automatically."
                        : "No penalty applicable for pre-acceptance decline or citizen cancellation."}
                    </p>
                  </div>
                </div>

                {/* Reason quotation card */}
                {req.rejectionReason && (
                  <div className="mt-3.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 text-xs">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">Recorded Reason: </span>
                    <span className="text-slate-800 dark:text-slate-200 italic">&ldquo;{req.rejectionReason}&rdquo;</span>
                  </div>
                )}

                {/* View Details action */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                  <button
                    onClick={() => onSelectRequest(req.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1677FF] hover:text-[#0E63D8] transition-colors"
                  >
                    <FiEye className="w-3.5 h-3.5" />
                    <span>View Rejection Audit Workspace</span>
                    <FiArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

