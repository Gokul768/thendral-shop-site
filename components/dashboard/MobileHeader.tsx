"use client";

import React, { memo } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  FiShoppingBag,
  FiBell,
  FiCheck,
  FiInbox,
  FiCreditCard,
  FiMessageSquare,
  FiUser,
} from "react-icons/fi";
import { HeaderUserData } from "./DesktopHeader";
import { useShopStore } from "@/store/shopStore";

interface MobileHeaderProps {
  isOnline?: boolean;
  toggleOnlineStatus?: (next: boolean) => void;
  userData: HeaderUserData | null;
  loading?: boolean;
}

interface PageMeta {
  title: string;
  subtitle: string;
  icon: typeof FiShoppingBag;
}

function getMobilePageMeta(pathname: string): PageMeta {
  if (pathname === "/dashboard") {
    return {
      title: "Thendral Shop",
      subtitle: "",
      icon: FiShoppingBag,
    };
  }
  if (pathname.startsWith("/dashboard/requests")) {
    return {
      title: "Customer Requests",
      subtitle: "Orders & Requests",
      icon: FiInbox,
    };
  }
  if (pathname.startsWith("/dashboard/wallet")) {
    return {
      title: "Shop Wallet",
      subtitle: "Balance & Payouts",
      icon: FiCreditCard,
    };
  }
  if (pathname.startsWith("/dashboard/messages")) {
    return {
      title: "Messages & Chat",
      subtitle: "Customer Inquiries",
      icon: FiMessageSquare,
    };
  }
  if (pathname.startsWith("/dashboard/settings")) {
    return {
      title: "Merchant Profile",
      subtitle: "Account & Settings",
      icon: FiUser,
    };
  }
  if (pathname.startsWith("/dashboard/news")) {
    return {
      title: "News & Updates",
      subtitle: "Announcements",
      icon: FiShoppingBag,
    };
  }
  return {
    title: "Thendral Shop",
    subtitle: "",
    icon: FiShoppingBag,
  };
}

export const MobileHeader = memo(function MobileHeader({
  isOnline,
  toggleOnlineStatus,
  userData,
  loading,
}: MobileHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();

  const storeShop = useShopStore((s) => s.shop);
  const storeLoading = useShopStore((s) => s.loading);

  const meta = getMobilePageMeta(pathname);
  const Icon = meta.icon;
  const isDashboardPage = pathname === "/dashboard";

  // Fetch shop name from existing authenticated shop profile/user data
  const rawShopName = storeShop?.name || userData?.shop_name || "";
  const isShopLoading = Boolean(loading || storeLoading);

  // Home subtitle displays the registered shop's actual name.
  // Gracefully handles loading and missing names without ever displaying "Register Shop".
  const resolvedSubtitle =
    isDashboardPage || !meta.subtitle
      ? rawShopName || (isShopLoading ? "Loading..." : "Verified Shop")
      : meta.subtitle;

  return (
    <header
      className="lg:hidden fixed top-0 left-0 right-0 z-50 transform-gpu will-change-transform isolate bg-[#1677FF] dark:bg-[#1677FF] rounded-b-2xl shadow-md shadow-blue-500/15 dark:shadow-blue-950/40 border-b border-white/10 dark:border-white/15 pt-[calc(var(--tb-safe-top,0px)+4px)] transition-colors duration-200 [body[data-hide-bottom-nav='true']_&]:hidden"
      style={{
        WebkitTransform: "translate3d(0, 0, 0)",
        transform: "translate3d(0, 0, 0)",
        WebkitBackfaceVisibility: "hidden",
        backfaceVisibility: "hidden",
      }}
    >
      <div className="flex items-center justify-between h-14 px-3 sm:px-4">
        {/* Left: Thendral Logo / Page Icon Tile + Header Title & Subtitle */}
        <button
          type="button"
          onClick={() => router.push("/dashboard")}
          className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 mr-2 text-left cursor-pointer active:opacity-90 transition-opacity"
        >
          {isDashboardPage ? (
            <div className="w-8.5 h-8.5 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 shadow-xs border border-white/40 dark:border-white/40">
              <Image
                src="/assets/images/img_logo.png"
                alt="Thendral Shop"
                width={26}
                height={26}
                priority
                className="w-6.5 h-6.5 object-contain"
              />
            </div>
          ) : (
            <div className="w-8.5 h-8.5 rounded-xl bg-white/20 dark:bg-white/20 backdrop-blur-md border border-white/25 dark:border-white/25 flex items-center justify-center text-white dark:text-white shadow-xs shrink-0">
              <Icon className="w-4.5 h-4.5" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-[13.5px] sm:text-sm font-bold text-white tracking-tight leading-tight truncate">
              {meta.title}
            </h1>
            <span
              className="text-[9.5px] sm:text-[10px] font-bold text-blue-100/90 dark:text-blue-100/90 tracking-wide block mt-0.5 truncate max-w-[140px] xs:max-w-[180px] sm:max-w-[240px]"
              title={resolvedSubtitle}
            >
              {resolvedSubtitle}
            </span>
          </div>
        </button>

        {/* Right: Online Toggle + Bell + Operator Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {isDashboardPage && (
            <button
              type="button"
              onClick={toggleOnlineStatus ? () => toggleOnlineStatus(!isOnline) : undefined}
              disabled={loading}
              className="cursor-pointer transition-transform active:scale-95 inline-flex items-center justify-center min-h-[36px]"
              title={isOnline ? "Click to go Offline" : "Click to go Online"}
            >
              {isOnline ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-white text-emerald-700 border border-white/40 dark:bg-white dark:text-emerald-700 dark:border-white/40 text-[11px] font-bold shadow-xs">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span>Online</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-white/20 dark:bg-white/20 text-white/95 dark:text-white/95 backdrop-blur-md border border-white/25 dark:border-white/25 text-[11px] font-semibold shadow-xs">
                  <span className="w-2 h-2 rounded-full bg-rose-400 shrink-0" />
                  <span>Offline</span>
                </span>
              )}
            </button>
          )}

          {/* Bell Icon for Notifications & Messages */}
          <button
            type="button"
            onClick={() => router.push("/dashboard/messages")}
            className="w-9 h-9 rounded-xl bg-white/20 dark:bg-white/20 hover:bg-white/30 dark:hover:bg-white/30 active:scale-95 text-white dark:text-white flex items-center justify-center relative border border-white/25 dark:border-white/25 backdrop-blur-md transition-all cursor-pointer shadow-xs min-h-[36px] min-w-[36px]"
            title="Messages & Notifications"
          >
            <FiBell className="w-4 h-4 text-white dark:text-white" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 border border-white dark:border-white" />
          </button>

          {/* Operator Profile Pill */}
          <button
            type="button"
            onClick={() => router.push("/dashboard/settings")}
            className="flex items-center gap-1.5 p-1 sm:pr-2.5 rounded-xl bg-white/20 dark:bg-white/20 hover:bg-white/30 dark:hover:bg-white/30 active:scale-95 border border-white/25 dark:border-white/25 backdrop-blur-md transition-all cursor-pointer shadow-xs min-h-[36px]"
            title="Merchant Profile"
          >
            <div className="w-7 h-7 rounded-lg bg-white dark:bg-white text-[#1677FF] dark:text-[#1677FF] text-xs font-black flex items-center justify-center shrink-0 shadow-2xs">
              {userData?.avatarInitial || "M"}
            </div>
            <div className="text-left hidden sm:block">
              <span className="text-xs font-bold text-white truncate max-w-[80px] block leading-tight">
                {userData?.name || "Merchant"}
              </span>
              <span className="text-[9px] font-semibold text-emerald-200 dark:text-emerald-200 flex items-center gap-0.5 leading-none">
                <FiCheck className="w-2.5 h-2.5 stroke-[3] text-emerald-200 dark:text-emerald-200" />
                Verified
              </span>
            </div>
          </button>
        </div>
      </div>
    </header>
  );
});
