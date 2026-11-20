"use client";

import { useRouter, usePathname } from "next/navigation";
import { FiHome, FiFileText, FiInbox, FiUser, FiHelpCircle, FiLogOut, FiCreditCard, FiMessageSquare } from "react-icons/fi";
import { useEffect, useState } from "react";
import { fetchShopInboxUnread } from "@/lib/api";
import { useShopStore } from "@/store/shopStore";
import { useAuthStore } from "@/store/authStore";

interface DesktopSidebarProps {
  handleLogout: () => void | Promise<void>;
}

export function DesktopSidebar({ handleLogout }: DesktopSidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [loggingOut, setLoggingOut] = useState(false);

  const onLogoutClick = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await handleLogout();
    } finally {
      setLoggingOut(false);
    }
  };
  const { shop } = useShopStore();
  const { user } = useAuthStore();

  const [unread, setUnread] = useState(0);
  const displayName = shop?.name || user?.name || "Shop";
  const initials = (displayName.charAt(0) || "T").toUpperCase() +
    (displayName.split(" ")[1]?.charAt(0) || displayName.charAt(1) || "S").toUpperCase();

  useEffect(() => {
    if (pathname?.startsWith("/dashboard/messages")) {
      setUnread(0);
      return;
    }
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
  }, [pathname]);

  const navigationItems = [
    {
      label: "Home",
      path: "/dashboard",
      icon: FiHome,
    },
    {
      label: "News",
      path: "/dashboard/news",
      icon: FiFileText,
    },
    {
      label: "My Request",
      path: "/dashboard/requests",
      icon: FiInbox,
    },
    {
      label: "Messages",
      path: "/dashboard/messages",
      icon: FiMessageSquare,
    },
    {
      label: "Wallet",
      path: "/dashboard/wallet",
      icon: FiCreditCard,
    },
    {
      label: "Profile",
      path: "/dashboard/settings",
      icon: FiUser,
    },
  ];

  return (
    <aside className="hidden lg:flex fixed left-3.5 top-3.5 bottom-3.5 w-[260px] bg-white dark:bg-slate-950 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs z-30 flex-col justify-between overflow-hidden">
      <div className="flex flex-col flex-1 min-h-0">
        {/* Top Branding (Clean, single-layer, aligned with DesktopHeader) */}
        <div className="h-16 flex items-center gap-3 px-5 border-b border-slate-100 dark:border-slate-800/80 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#1677FF] to-[#3B82F6] flex items-center justify-center text-white shadow-xs shrink-0">
            <svg
              className="w-5 h-5 fill-current"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path d="M20 4H4c-1.11 0-1.99.89-1.99 2L2 18c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V6c0-1.11-.89-2-2-2zm0 14H4v-6h16v6zm0-10H4V6h16v2z" />
            </svg>
          </div>
          <div className="min-w-0">
            <span className="text-[15px] font-bold text-slate-900 dark:text-white tracking-tight leading-tight block truncate">
              Thendral Booking
            </span>
            <span className="text-[9px] tracking-wider font-extrabold text-[#1677FF] dark:text-blue-400 uppercase block leading-none mt-0.5">
              Merchant Portal
            </span>
          </div>
        </div>

        {/* Navigation Links (Clean single-layer pill items) */}
        <div className="p-3 flex-1 overflow-y-auto space-y-1">
          <nav className="space-y-1">
            {navigationItems.map((item) => {
              const isActive =
                item.path === "/dashboard"
                  ? pathname === "/dashboard"
                  : pathname === item.path || pathname.startsWith(`${item.path}/`);
              const Icon = item.icon;

              return (
                <button
                  key={item.path}
                  onClick={() => router.push(item.path)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-colors text-xs ${
                    isActive
                      ? "bg-blue-50/80 dark:bg-blue-950/40 font-bold text-[#1677FF] dark:text-blue-400"
                      : "font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-50 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-900/60"
                  }`}
                >
                  <Icon className={`w-4.5 h-4.5 shrink-0 ${isActive ? "text-[#1677FF] dark:text-blue-400 stroke-[2.2]" : "text-slate-400 dark:text-slate-500"}`} />
                  <span className="flex-1 text-left">{item.label}</span>
                  {item.path === "/dashboard/messages" && unread > 0 ? (
                    <span className="rounded-full bg-[#1677FF] px-2 py-0.5 text-[10px] font-bold text-white shrink-0 leading-none">
                      {unread}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom Profile & Actions (Integrated seamlessly into the single white surface) */}
      <div className="p-3.5 border-t border-slate-100 dark:border-slate-800/80 shrink-0">
        <div className="flex items-center justify-between px-1 py-0.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#1677FF] to-[#3B82F6] text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate leading-tight">
                {user?.name || displayName}
              </p>
              <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 block truncate leading-none mt-0.5">
                {shop?.shop_id ? `ID: ${shop.shop_id}` : "Merchant Operator"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0 text-slate-400">
            <button
              type="button"
              title="Help & Support"
              onClick={() => router.push("/dashboard/settings")}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              <FiHelpCircle className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Logout"
              onClick={onLogoutClick}
              disabled={loggingOut}
              className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 transition-colors cursor-pointer disabled:opacity-40"
            >
              <FiLogOut className={`w-4 h-4 ${loggingOut ? "animate-spin text-rose-500" : ""}`} />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}