"use client";

import React from "react";
import {
  FiXCircle,
  FiFileText,
  FiRadio,
  FiCheck,
  FiAlertCircle,
  FiShield,
  FiClock,
} from "react-icons/fi";
import { ServiceRequest } from "@/types/myrequest";

export interface RejectedAuditWorkspaceViewProps {
  request: ServiceRequest;
}

const RejectedAuditWorkspaceView = React.memo(function RejectedAuditWorkspaceView({
  request,
}: RejectedAuditWorkspaceViewProps) {
  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 dark:border-rose-900/60 dark:bg-rose-950/20 flex items-start gap-3">
        <FiXCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" />
        <div>
          <h3 className="text-sm font-bold text-rose-950 dark:text-rose-200">
            Rejected / Cancelled Request Audit
          </h3>
          <p className="mt-0.5 text-xs text-rose-800 dark:text-rose-300">
            This request is not active. Full administrative review, penalty assessment status, and rebroadcast details are recorded below.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Rejection Details Card */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FiFileText className="w-4 h-4 text-rose-600" />
              Rejection Event Record
            </h3>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 font-medium">Rejection Source:</span>
                <span className="font-bold text-slate-900 dark:text-white uppercase">
                  {request.rejectionSource === "customer" ? "Citizen (Customer)" : "Shop Operator"}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 font-medium">Classification:</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {request.rejectionType === "work_abandonment"
                    ? "Work Abandonment (Post-Acceptance)"
                    : request.rejectionSource === "customer"
                    ? "Citizen Cancellation"
                    : "Pre-Acceptance Decline"}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 font-medium">Date &amp; Timestamp:</span>
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {request.rejectedAt || request.requestedDate}
                </span>
              </div>
            </div>

            {/* Quoted reason */}
            <div className="mt-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Recorded Reason
              </span>
              <p className="text-xs font-medium text-slate-800 dark:text-slate-200 italic">
                &ldquo;{request.rejectionReason || "No detailed reason specified."}&rdquo;
              </p>
            </div>
          </div>

          {/* Rebroadcast State Card */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FiRadio className="w-4 h-4 text-[#1677FF]" />
              Rebroadcast &amp; Network Pool Status
            </h3>
            <div className="mt-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/80 text-xs">
              {request.rebroadcastStatus === "rebroadcast_active" ? (
                <div className="space-y-1">
                  <p className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                    <FiCheck className="w-4 h-4" />
                    Rebroadcast to Network Pool
                  </p>
                  <p className="text-slate-500">
                    This request was released back to the Thendral service network and is actively available for other mapped shops in the district to claim.
                  </p>
                </div>
              ) : request.rejectionType === "work_abandonment" ? (
                <div className="space-y-1">
                  <p className="font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                    <FiAlertCircle className="w-4 h-4" />
                    Held for Admin Review (Not Rebroadcast)
                  </p>
                  <p className="text-slate-500">
                    Work in progress was abandoned. The request is held by the platform for administrative audit and is not rebroadcast.
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <FiXCircle className="w-4 h-4" />
                    Citizen Cancelled (Not Rebroadcast)
                  </p>
                  <p className="text-slate-500">
                    Customer cancelled their booking directly. It will not be rebroadcast unless the customer initiates a new request.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Admin Review & Penalty Status */}
        <div className="space-y-6">
          {/* Admin Review Status */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FiShield className="w-4 h-4 text-[#1677FF]" />
              Admin Review Status
            </h3>

            <div className="mt-4">
              {request.adminReviewStatus === "pending" ? (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-300 text-xs font-semibold space-y-1">
                  <div className="flex items-center gap-1.5 text-amber-800 dark:text-amber-200 font-bold">
                    <FiClock className="w-3.5 h-3.5 animate-spin" />
                    <span>Pending Admin Decision</span>
                  </div>
                  <p className="text-[11px] text-amber-700 dark:text-amber-400 font-normal">
                    Admin team is reviewing the recorded abandonment reason.
                  </p>
                </div>
              ) : request.adminReviewStatus === "approved" ? (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300 text-xs font-semibold">
                  <p className="font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-1">
                    <FiCheck className="w-3.5 h-3.5" />
                    <span>Admin Approved</span>
                  </p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5 font-normal">
                    Pre-acceptance decline reason approved by platform administrator.
                  </p>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 dark:bg-blue-950/40 dark:border-blue-900 dark:text-blue-300 text-xs font-semibold">
                  <p className="font-bold text-blue-800 dark:text-blue-200 flex items-center gap-1">
                    <FiShield className="w-3.5 h-3.5" />
                    <span>Penalty Waived</span>
                  </p>
                  <p className="text-[11px] text-blue-700 dark:text-blue-400 mt-0.5 font-normal">
                    Citizen-initiated cancellation does not incur penalties.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Penalty Status Card */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FiAlertCircle className="w-4 h-4 text-slate-600" />
              Penalty Assessment
            </h3>

            <div className="mt-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">Assessed Penalty:</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {request.penaltyAmount !== null && request.penaltyAmount !== undefined
                    ? `₹${request.penaltyAmount}`
                    : "₹0 (No deduction pending review)"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Wallet Deduction:</span>
                <span className="text-slate-700 dark:text-slate-300 font-semibold">
                  {request.penaltyStatus === "deducted" ? "Deducted" : "None"}
                </span>
              </div>
            </div>

            <p className="mt-3 text-[11px] text-slate-400 leading-relaxed">
              Per Thendral shop policies, penalties are never deducted automatically upon abandonment. A penalty requires authorized Admin approval before any wallet action occurs.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
});

export default RejectedAuditWorkspaceView;
