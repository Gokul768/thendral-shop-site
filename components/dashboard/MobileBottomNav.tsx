"use client";

import { useRouter, usePathname } from "next/navigation";
import { FiHome, FiInbox, FiCreditCard, FiMessageSquare } from "react-icons/fi";
import { useEffect, useState, useMemo } from "react";
import { fetchShopInboxUnread } from "@/lib/api";
import { useAuthStore } from "@/store/authStore";
import { useShopStore } from "@/store/shopStore";
import { useServiceRequestStore } from "@/store/request.store";

export function MobileBottomNav() {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuthStore();
  const { shop } = useShopStore();
  const pendingRequestsCount = useServiceRequestStore(
    (s) => s.requests.filter((r) => r.status === "upcoming" || r.status === "pending").length
  );

  const [unread, setUnread] = useState(0);
  const isMessagesPage = Boolean(pathname?.startsWith("/dashboard/messages"));
  const effectiveUnread = isMessagesPage ? 0 : unread;

  const displayName = shop?.name || user?.name || "Aru Shop";
  const initials = useMemo(() => {
    const parts = displayName.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
    }
    return displayName.slice(0, 2).toUpperCase() || "AS";
  }, [displayName]);

  useEffect(() => {
    if (isMessagesPage) return;
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetchShopInboxUnread();
        const count = Number(response?.data?.unread_count);
        if (!cancelled && response?.success && Number.isFinite(count)) setUnread(count);
      } catch {
        if (!cancelled) setUnread(0);
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 15000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isMessagesPage]);

  const navigationItems = [
    { label: "Home", path: "/dashboard", icon: FiHome },
    { label: "Requests", path: "/dashboard/requests", icon: FiInbox },
    { label: "Chat", path: "/dashboard/messages", icon: FiMessageSquare },
    { label: "Wallet", path: "/dashboard/wallet", icon: FiCreditCard },
    { label: "Profile", path: "/dashboard/settings", isProfile: true },
  ];

  return (
    <nav
      data-mobile-bottom-nav="true"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200/80 bg-white/95 backdrop-blur-md px-safe pb-safe dark:border-slate-800 dark:bg-slate-900/95 shadow-lg [body[data-hide-bottom-nav='true']_&]:hidden"
    >
      <div className="flex justify-around items-center h-16 px-1">
        {navigationItems.map((item, idx) => {
          const isActive =
            item.path === "/dashboard"
              ? pathname === "/dashboard"
              : pathname === item.path || pathname.startsWith(`${item.path}/`);
          const Icon = item.icon;

          return (
            <button
              key={idx}
              onClick={() => router.push(item.path)}
              className={`flex flex-col items-center justify-center p-1.5 flex-1 cursor-pointer transition-all active:scale-95 ${
                isActive
                  ? "text-[#1677FF] font-bold"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-800"
              }`}
            >
              <span className="relative flex items-center justify-center">
                {item.isProfile ? (
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold transition-all ${
                      isActive
                        ? "bg-[#1677FF] text-white ring-2 ring-[#1677FF]/30"
                        : "bg-slate-100 text-slate-700 border border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
                    }`}
                  >
                    {initials}
                  </div>
                ) : (
                  Icon && <Icon className={`w-5 h-5 ${isActive ? "stroke-[2.5]" : "stroke-[1.8]"}`} />
                )}

                {/* Badge for Requests (e.g., 10 or pending requests count) */}
                {item.path === "/dashboard/requests" && pendingRequestsCount > 0 ? (
                  <span className="absolute -right-2.5 -top-1.5 px-1.5 py-0.2 rounded-full bg-[#1677FF] text-white text-[9px] font-bold leading-tight shadow-xs min-w-[16px] text-center">
                    {pendingRequestsCount > 99 ? "99+" : pendingRequestsCount}
                  </span>
                ) : null}

                {/* Unread indicator for Chat */}
                {item.path === "/dashboard/messages" && effectiveUnread > 0 ? (
                  <span className="absolute -right-1.5 -top-1 h-2 w-2 rounded-full bg-[#1677FF] ring-2 ring-white dark:ring-slate-900" />
                ) : null}
              </span>
              <span className={`text-[11px] mt-1 leading-none ${isActive ? "font-bold text-[#1677FF]" : "font-medium"}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
