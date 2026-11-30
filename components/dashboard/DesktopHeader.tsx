"use client";

import React, { memo } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useUIStore } from "@/store/ui.store";
import { Notifications } from "./Notification";
import {
  FiShoppingBag,
  FiInbox,
  FiCreditCard,
  FiMessageSquare,
  FiUser,
  FiCheck,
  FiChevronRight,
} from "react-icons/fi";

export interface HeaderUserData {
  name: string;
  avatarInitial: string;
  email?: string;
  shop_name?: string;
  shop_location?: string;
  shop_id?: string;
}

interface DesktopHeaderProps {
  showNotifications: boolean;
  toggleNotifications: () => void;
  isOnline?: boolean;
  toggleOnlineStatus?: (nextStatus: boolean) => void;
  toggleLoading?: boolean;
  userData: HeaderUserData | null;
}

interface PageMeta {
  title: string;
  subtitle: string;
  category: string;
  icon: typeof FiShoppingBag;
}

function getDesktopPageMeta(pathname: string): PageMeta {
  if (pathname === "/dashboard") {
    return {
      title: "Thendral Booking",
      subtitle: "Live Merchant Operations",
      category: "Operations",
      icon: FiShoppingBag,
    };
  }
  if (pathname.startsWith("/dashboard/requests")) {
    return {
      title: "Customer Requests",
      subtitle: "Orders & Service Requests",
      category: "Services",
      icon: FiInbox,
    };
  }
  if (pathname.startsWith("/dashboard/wallet")) {
    return {
      title: "Shop Wallet",
      subtitle: "Operating Buffer & Payouts",
      category: "Finance",
      icon: FiCreditCard,
    };
  }
  if (pathname.startsWith("/dashboard/messages")) {
    return {
      title: "Messages & Chat",
      subtitle: "Customer & Support Comms",
      category: "Inbox",
      icon: FiMessageSquare,
    };
  }
  if (pathname.startsWith("/dashboard/settings")) {
    return {
      title: "Merchant Profile",
      subtitle: "Shop Profile & Account",
      category: "Account",
      icon: FiUser,
    };
  }
  if (pathname.startsWith("/dashboard/news")) {
    return {
      title: "News & Updates",
      subtitle: "Platform Announcements",
      category: "Announcements",
      icon: FiShoppingBag,
    };
  }
  return {
    title: "Thendral Booking",
    subtitle: "Live Merchant Operations",
    category: "Portal",
    icon: FiShoppingBag,
  };
}

export const DesktopHeader = memo(function DesktopHeader({
  showNotifications,
  toggleNotifications,
  isOnline,
  toggleOnlineStatus,
  toggleLoading,
  userData,
}: DesktopHeaderProps) {
  const router = useRouter();
  const isModalOpen = useUIStore((s) => s.isModalOpen);
  const pathname = usePathname();

  const meta = getDesktopPageMeta(pathname);
  const Icon = meta.icon;
  const isDashboardPage = pathname === "/dashboard";

  return (
    <header
      className={`hidden lg:block fixed top-3.5 left-[288px] right-6 xl:right-8 h-16
      bg-white/95 dark:bg-[#1677FF] backdrop-blur-md rounded-2xl border border-slate-200/80 dark:border-blue-400/30
      shadow-2xs dark:shadow-md dark:shadow-blue-500/15 transition-all
      ${isModalOpen ? "z-[10] pointer-events-none" : "z-20"}
    `}
    >
      <div className="flex items-center justify-between h-full px-5 xl:px-6">
        {/* Left: Brand Icon Tile + Title & Breadcrumb Context */}
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#1677FF] to-[#3B82F6] dark:bg-white/20 dark:border dark:border-white/25 flex items-center justify-center text-white shadow-xs shadow-blue-500/20 ring-4 ring-[#1677FF]/10 shrink-0">
            <Icon className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-[16px] xl:text-[17px] font-bold text-slate-900 dark:text-white tracking-tight leading-tight truncate">
                {meta.title}
              </h1>
              <span
                className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 dark:bg-white/20 text-[#1677FF] dark:text-white border border-blue-100 dark:border-white/30 uppercase tracking-wider shrink-0 whitespace-nowrap select-none"
                style={{ whiteSpace: "nowrap" }}
              >
                {meta.category}
              </span>
            </div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-blue-100 block leading-tight truncate mt-0.5">
              {meta.subtitle}
            </span>
          </div>
        </div>

        {/* Right: Online Status Toggle (Home) + Notifications + Operator Profile */}
        <div className="flex items-center gap-3 shrink-0">
          {isDashboardPage && (
            <button
              type="button"
              onClick={toggleOnlineStatus ? () => toggleOnlineStatus(!isOnline) : undefined}
              disabled={toggleLoading}
              className="cursor-pointer transition-all active:scale-95 inline-flex"
              title={isOnline ? "Click to set shop Offline" : "Click to set shop Online"}
            >
              {isOnline ? (
                <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100/80 text-emerald-700 border border-emerald-200 text-xs font-bold shadow-2xs transition-colors dark:bg-white dark:text-emerald-700 dark:border-white/40">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  <span>Shop Online</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200/80 text-slate-600 border border-slate-200 text-xs font-semibold shadow-2xs transition-colors dark:bg-white/20 dark:text-white dark:border-white/25">
                  <span className="w-2 h-2 rounded-full bg-rose-400" />
                  <span>Shop Offline</span>
                </span>
              )}
            </button>
          )}

          {/* Vertical Divider if dashboard status button present */}
          {isDashboardPage && (
            <div className="h-5 w-[1px] bg-slate-200 dark:bg-white/20" />
          )}

          {/* Interactive Notifications Bell */}
          <div className="relative">
            <Notifications
              showNotifications={showNotifications}
              toggleNotifications={toggleNotifications}
              triggerClassName="relative w-9 h-9 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-white/20 dark:hover:bg-white/30 text-slate-600 dark:text-white flex items-center justify-center border border-slate-200/80 dark:border-white/25 transition-colors cursor-pointer shadow-2xs active:scale-95"
              bellClassName="w-4 h-4 text-slate-600 dark:text-white"
            />
          </div>

          <div className="h-5 w-[1px] bg-slate-200 dark:bg-white/20" />

          {/* Operator Profile Card */}
          <button
            type="button"
            onClick={() => router.push("/dashboard/settings")}
            className="flex items-center gap-2.5 p-1.5 pr-3 rounded-xl bg-slate-50 hover:bg-slate-100/90 dark:bg-white/20 dark:hover:bg-white/30 border border-slate-200/80 dark:border-white/25 shadow-2xs transition-all cursor-pointer group active:scale-98"
            title="Merchant Profile & Settings"
          >
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#1677FF] to-[#3B82F6] dark:bg-white dark:text-[#1677FF] text-white text-xs font-bold flex items-center justify-center shrink-0 shadow-xs">
              {userData?.avatarInitial || "M"}
            </div>
            <div className="text-left">
              <span className="text-xs font-bold text-slate-800 dark:text-white group-hover:text-[#1677FF] dark:group-hover:text-white transition-colors truncate max-w-[120px] xl:max-w-[160px] block leading-tight">
                {userData?.name || "Merchant"}
              </span>
              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-200 flex items-center gap-0.5 leading-none mt-0.5">
                <FiCheck className="w-2.5 h-2.5 stroke-[3]" />
                <span>Verified</span>
              </span>
            </div>
            <FiChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-blue-100 group-hover:text-[#1677FF] dark:group-hover:text-white transition-colors ml-0.5 hidden xl:block" />
          </button>
        </div>
      </div>
    </header>
  );
});
