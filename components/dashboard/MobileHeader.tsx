"use client";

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
      title: "Thendral Booking",
      subtitle: "MERCHANT PORTAL",
      icon: FiShoppingBag,
    };
  }
  if (pathname.startsWith("/dashboard/requests")) {
    return {
      title: "Customer Requests",
      subtitle: "MERCHANT PORTAL",
      icon: FiInbox,
    };
  }
  if (pathname.startsWith("/dashboard/wallet")) {
    return {
      title: "Shop Wallet",
      subtitle: "MERCHANT PORTAL",
      icon: FiCreditCard,
    };
  }
  if (pathname.startsWith("/dashboard/messages")) {
    return {
      title: "Messages & Chat",
      subtitle: "MERCHANT PORTAL",
      icon: FiMessageSquare,
    };
  }
  if (pathname.startsWith("/dashboard/settings")) {
    return {
      title: "Merchant Profile",
      subtitle: "MERCHANT PORTAL",
      icon: FiUser,
    };
  }
  if (pathname.startsWith("/dashboard/news")) {
    return {
      title: "News & Updates",
      subtitle: "MERCHANT PORTAL",
      icon: FiShoppingBag,
    };
  }
  return {
    title: "Thendral Booking",
    subtitle: "MERCHANT PORTAL",
    icon: FiShoppingBag,
  };
}

export function MobileHeader({
  isOnline,
  toggleOnlineStatus,
  userData,
  loading,
}: MobileHeaderProps) {
  const router = useRouter();
  const pathname = usePathname();

  const meta = getMobilePageMeta(pathname);
  const Icon = meta.icon;
  const isDashboardPage = pathname === "/dashboard";

  return (
    <header
      className="lg:hidden fixed top-0 left-0 right-0 z-50 transform-gpu will-change-transform isolate bg-[#1677FF] rounded-b-2xl shadow-md shadow-blue-500/20 border-b border-white/10 pt-[calc(env(safe-area-inset-top,0px)+4px)] [body[data-hide-bottom-nav='true']_&]:hidden"
      style={{
        WebkitTransform: "translate3d(0, 0, 0)",
        transform: "translate3d(0, 0, 0)",
        WebkitBackfaceVisibility: "hidden",
        backfaceVisibility: "hidden",
      }}
    >
      <div className="flex items-center justify-between h-14 px-3.5 sm:px-4">
        {/* Left: White/Translucent Icon Tile + White Page Title & Subtitle */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-white/20 backdrop-blur-md border border-white/25 flex items-center justify-center text-white shadow-xs shrink-0">
            <Icon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-white tracking-tight leading-tight truncate">
              {meta.title}
            </h1>
            <span className="text-[9px] font-extrabold text-blue-100 tracking-wider uppercase leading-none block mt-0.5">
              {meta.subtitle}
            </span>
          </div>
        </div>

        {/* Right: Tab-specific Action + Bell + Operator Profile */}
        <div className="flex items-center gap-2 shrink-0">
          {isDashboardPage && (
            <button
              type="button"
              onClick={toggleOnlineStatus ? () => toggleOnlineStatus(!isOnline) : undefined}
              disabled={loading}
              className="cursor-pointer transition-transform active:scale-95 inline-flex"
              title={isOnline ? "Click to go Offline" : "Click to go Online"}
            >
              {isOnline ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white text-emerald-700 border border-white/40 text-[11px] font-bold shadow-xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Online</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 text-white/95 backdrop-blur-md border border-white/25 text-[11px] font-semibold shadow-xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                  <span>Offline</span>
                </span>
              )}
            </button>
          )}

          {/* Bell Icon for Notifications & Messages */}
          <button
            type="button"
            onClick={() => router.push("/dashboard/messages")}
            className="w-8 h-8 rounded-xl bg-white/20 hover:bg-white/30 text-white flex items-center justify-center relative border border-white/25 backdrop-blur-md transition-colors cursor-pointer shadow-xs"
            title="Messages & Notifications"
          >
            <FiBell className="w-4 h-4 text-white" />
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500 border border-white" />
          </button>

          {/* Operator Profile Pill */}
          <button
            type="button"
            onClick={() => router.push("/dashboard/settings")}
            className="flex items-center gap-1.5 p-1 pr-2 rounded-xl bg-white/20 hover:bg-white/30 border border-white/25 backdrop-blur-md transition-colors cursor-pointer shadow-xs"
            title="Merchant Profile"
          >
            <div className="w-6 h-6 rounded-lg bg-white text-[#1677FF] text-xs font-bold flex items-center justify-center shrink-0 shadow-2xs">
              {userData?.avatarInitial || "M"}
            </div>
            <div className="text-left hidden xs:block">
              <span className="text-xs font-bold text-white truncate max-w-[70px] block leading-tight">
                {userData?.name || "Merchant"}
              </span>
              <span className="text-[9px] font-semibold text-emerald-200 flex items-center gap-0.5 leading-none">
                <FiCheck className="w-2.5 h-2.5 stroke-[3] text-emerald-200" />
                Verified
              </span>
            </div>
          </button>
        </div>
      </div>
    </header>
  );
}
