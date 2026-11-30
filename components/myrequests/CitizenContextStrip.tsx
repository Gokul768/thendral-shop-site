"use client";

import React from "react";
import {
  FiUser,
  FiPhone,
  FiCalendar,
  FiTruck,
  FiUploadCloud,
  FiMapPin,
} from "react-icons/fi";
import { ServiceRequest } from "@/types/myrequest";

export interface CitizenContextStripProps {
  request: ServiceRequest;
  configuredShopEarning: number;
  isOnlineUpload: boolean;
}

const CitizenContextStrip = React.memo(function CitizenContextStrip({
  request,
  configuredShopEarning,
  isOnlineUpload,
}: CitizenContextStripProps) {
  return (
    <>
      {/* 2. COMPACT CITIZEN CONTEXT & SUMMARY STRIP (DESKTOP) */}
      <div className="hidden sm:block rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5 text-sm">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Citizen Name
            </span>
            <div className="mt-1 flex items-center gap-1.5 font-medium text-slate-900 dark:text-white">
              <FiUser className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{request.customerName}</span>
            </div>
          </div>

          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Contact
            </span>
            <div className="mt-1 flex items-center gap-1.5 font-medium text-slate-900 dark:text-white">
              <FiPhone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <a href={`tel:${request.customerPhone}`} className="text-[#1677FF] hover:underline">
                {request.customerPhone}
              </a>
            </div>
          </div>

          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Scheduled Date
            </span>
            <div className="mt-1 flex items-center gap-1.5 font-medium text-slate-900 dark:text-white">
              <FiCalendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>{request.requestedDate}</span>
            </div>
          </div>

          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Delivery Mode
            </span>
            <div className="mt-1 flex items-center gap-1.5 font-medium text-slate-900 dark:text-white">
              {request.deliveryMode === "doorstep_delivery" ? (
                <>
                  <FiTruck className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <span>Doorstep Delivery</span>
                </>
              ) : isOnlineUpload ? (
                <>
                  <FiUploadCloud className="w-3.5 h-3.5 text-[#1677FF] shrink-0" />
                  <span>Online Upload</span>
                </>
              ) : (
                <>
                  <FiMapPin className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>Direct Visit</span>
                </>
              )}
            </div>
          </div>

          <div className="col-span-2 sm:col-span-4 lg:col-span-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Shop Service Earning
            </span>
            <div className="mt-1 flex items-center justify-between lg:justify-start gap-2">
              <span className="font-bold text-slate-900 dark:text-white">
                ₹{configuredShopEarning}
              </span>
              <span className="text-[11px] text-slate-400 font-medium">
                (Fee: ₹{request.amount})
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. COMPACT CITIZEN CONTEXT & SUMMARY STRIP (MOBILE) */}
      {isOnlineUpload ? (
        <div className="sm:hidden rounded-2xl border border-slate-100 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 min-w-0">
          <div className="grid grid-cols-2 gap-y-3 gap-x-2.5 min-w-0">
            <div className="min-w-0">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                CITIZEN NAME
              </span>
              <div className="mt-1 flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white text-sm min-w-0">
                <FiUser className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{request.customerName}</span>
              </div>
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                CONTACT
              </span>
              <div className="mt-1 flex items-center gap-1.5 font-semibold text-[#1677FF] text-sm min-w-0">
                <FiPhone className="w-3.5 h-3.5 text-[#1677FF] shrink-0" />
                <a href={`tel:${request.customerPhone}`} className="hover:underline truncate">
                  {request.customerPhone}
                </a>
              </div>
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                SCHEDULED DATE
              </span>
              <div className="mt-1 flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white text-sm min-w-0">
                <FiCalendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{request.requestedDate || (request.createdAt ? new Date(request.createdAt).toLocaleDateString("en-GB") : "Today")}</span>
              </div>
              <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-[#1677FF] dark:text-blue-400">
                <FiUploadCloud className="h-3 w-3 shrink-0" />
                <span>Online Upload</span>
              </div>
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                AMOUNT
              </span>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                  ₹{Number(request.amount || 0).toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="sm:hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111726] p-4 sm:p-5 shadow-xs">
          <div className="grid grid-cols-2 gap-y-4 gap-x-4">
            {/* Citizen Name */}
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                CITIZEN NAME
              </span>
              <div className="mt-1.5 flex items-center gap-2 font-bold text-slate-900 dark:text-white text-sm sm:text-base">
                <FiUser className="w-4 h-4 text-slate-400 dark:text-slate-300 shrink-0" />
                <span className="truncate">{request.customerName || "Citizen"}</span>
              </div>
            </div>

            {/* Contact */}
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                CONTACT
              </span>
              <div className="mt-1.5 flex items-center gap-2 font-bold text-[#1677FF] dark:text-[#3B82F6] text-sm sm:text-base">
                <FiPhone className="w-4 h-4 text-[#1677FF] dark:text-[#3B82F6] shrink-0" />
                <a href={`tel:${request.customerPhone}`} className="hover:underline tracking-tight truncate">
                  {request.customerPhone || "—"}
                </a>
              </div>
            </div>

            {/* Scheduled Date & Direct Visit */}
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                SCHEDULED DATE
              </span>
              <div className="mt-1.5 flex items-center gap-2 font-bold text-slate-900 dark:text-white text-sm sm:text-base">
                <FiCalendar className="w-4 h-4 text-slate-400 dark:text-slate-300 shrink-0" />
                <span>{request.requestedDate || (request.createdAt ? new Date(request.createdAt).toLocaleDateString("en-GB") : "Today")}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <span className="h-2 w-2 rounded-full bg-emerald-500 dark:bg-emerald-400 shrink-0" />
                <span>Direct Visit</span>
              </div>
            </div>

            {/* Shop Earning */}
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                SHOP EARNING
              </span>
              <div className="mt-1.5 flex items-baseline gap-1.5 flex-wrap">
                <span className="text-lg font-extrabold text-slate-900 dark:text-white">
                  ₹{configuredShopEarning}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  (Fee: ₹{request.amount ?? 10})
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
});

export default CitizenContextStrip;
