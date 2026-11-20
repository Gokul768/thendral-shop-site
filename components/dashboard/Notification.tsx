"use client";

import { FiBell, FiTrash2, FiCheck, FiBookOpen, FiAlertCircle, FiRefreshCw } from "react-icons/fi";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNotificationStore } from "@/store/notificationStore";
import { getAlertMessages } from "@/lib/api";
import { AlertMessageItem } from "@/types/alert";
import { formatDistanceToNow } from "date-fns";
import Link from "next/link";

interface NotificationsProps {
  showNotifications: boolean;
  toggleNotifications: () => void;
  triggerClassName?: string;
  bellClassName?: string;
}

export function Notifications({
  showNotifications,
  toggleNotifications,
  triggerClassName,
  bellClassName,
}: NotificationsProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [dropdownPosition, setDropdownPosition] = useState<"right" | "left">("right");
  const { notifications, unreadCount, markAsRead, markAllAsRead, clearAll } = useNotificationStore();

  const [alerts, setAlerts] = useState<AlertMessageItem[]>([]);
  const [loadingAlerts, setLoadingAlerts] = useState(false);
  const [alertError, setAlertError] = useState<string | null>(null);

  const fetchAlerts = useCallback(async () => {
    setLoadingAlerts(true);
    setAlertError(null);
    try {
      const res = await getAlertMessages();
      if (res?.success && Array.isArray(res.data?.items)) {
        setAlerts(res.data.items);
      }
    } catch (err: unknown) {
      setAlertError(err instanceof Error ? err.message : "Failed to load broadcast alerts");
    } finally {
      setLoadingAlerts(false);
    }
  }, []);

  useEffect(() => {
    fetchAlerts();
  }, [fetchAlerts]);

  // Handle click outside to close — attach to document, NOT the wrapper div
  useEffect(() => {
    if (!showNotifications) return;

    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      const clickedButton = buttonRef.current?.contains(target);
      const clickedDropdown = dropdownRef.current?.contains(target);
      if (!clickedButton && !clickedDropdown) {
        toggleNotifications();
      }
    }

    // Position check
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setDropdownPosition(rect.right > window.innerWidth - 320 ? "left" : "right");
    }

    const timer = setTimeout(() => {
      document.addEventListener("mousedown", handleClickOutside);
    }, 0);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showNotifications, toggleNotifications]);

  // Close on Escape
  useEffect(() => {
    if (!showNotifications) return;
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") toggleNotifications();
    }
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [showNotifications, toggleNotifications]);

  const totalUnread = unreadCount + alerts.length;

  return (
    <>
      {/* Bell Button */}
      <button
        ref={buttonRef}
        onClick={toggleNotifications}
        className={
          triggerClassName ||
          "relative w-9 h-9 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/60 shadow-2xs transition-colors cursor-pointer"
        }
        aria-label="Notifications"
        aria-expanded={showNotifications}
        id="notification-bell-btn"
      >
        <FiBell
          className={
            bellClassName
              ? `${bellClassName} transition-colors`
              : `w-4 h-4 transition-colors ${
                  showNotifications ? "text-[#0056D2] dark:text-blue-400" : "text-slate-700 dark:text-slate-300"
                }`
          }
        />
        {totalUnread > 0 && (
          <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full border border-white dark:border-slate-800" />
        )}
      </button>

      {/* Mobile Backdrop */}
      {showNotifications && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40 md:hidden animate-in fade-in duration-150"
          onClick={toggleNotifications}
        />
      )}

      {/* Dropdown Panel */}
      {showNotifications && (
        <div
          ref={dropdownRef}
          className={`
            fixed md:absolute
            inset-x-0 md:inset-auto
            bottom-0 md:bottom-auto md:top-full
            md:mt-2 z-50
            bg-white dark:bg-slate-900
            rounded-t-2xl md:rounded-2xl
            shadow-2xl border border-slate-200/90 dark:border-slate-800
            max-h-[80vh] md:max-h-[480px]
            md:w-84 w-full
            flex flex-col
            animate-in zoom-in-95 duration-150 overflow-hidden
            ${dropdownPosition === "right" ? "md:right-0" : "md:left-0"}
          `}
        >
          {/* Mobile Header */}
          <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800 md:hidden">
            <h3 className="font-bold text-slate-900 dark:text-white">Notifications</h3>
            <button
              onClick={toggleNotifications}
              className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
              aria-label="Close notifications"
            >
              ✕
            </button>
          </div>

          {/* Desktop Header */}
          <div className="hidden md:flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">Notifications</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {totalUnread > 0
                  ? `${totalUnread} notification${totalUnread > 1 ? "s" : ""}`
                  : "All caught up!"}
              </p>
            </div>
            {notifications.length > 0 && (
              <button
                onClick={clearAll}
                className="text-xs text-rose-500 hover:text-rose-700 dark:hover:text-rose-400 flex items-center gap-1 font-medium transition-colors"
              >
                <FiTrash2 className="w-3 h-3" /> Clear all
              </button>
            )}
          </div>

          {/* Notification & Alerts List */}
          <div className="overflow-y-auto flex-1">
            {/* Broadcast Alerts from GET /v2/alert-message/list */}
            {alerts.length > 0 && (
              <div className="border-b border-amber-100 bg-amber-50/50 dark:border-amber-900/30 dark:bg-amber-950/20">
                <div className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400">
                  Broadcast Alerts
                </div>
                {alerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="px-4 py-2.5 border-t border-amber-100/70 dark:border-amber-900/20"
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="flex-shrink-0 w-7 h-7 rounded-full bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center text-amber-700 dark:text-amber-300 mt-0.5">
                        <FiAlertCircle className="w-3.5 h-3.5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-gray-900 dark:text-white leading-snug">
                          {alert.title_i18n?.en || alert.title_i18n?.ta || "System Announcement"}
                        </p>
                        {alert.description_i18n?.en || alert.description_i18n?.ta ? (
                          <p className="text-[11px] text-gray-600 dark:text-gray-400 mt-0.5 line-clamp-2 leading-relaxed">
                            {alert.description_i18n?.en || alert.description_i18n?.ta}
                          </p>
                        ) : null}
                        <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-1">
                          {formatDistanceToNow(new Date(alert.created_at), { addSuffix: true })}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Loading Alerts State */}
            {loadingAlerts && (
              <div className="flex items-center justify-center py-4 gap-2 text-xs text-slate-400">
                <FiRefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Checking for updates...</span>
              </div>
            )}

            {/* Alert Fetch Error */}
            {alertError && (
              <div className="px-4 py-2 text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 flex items-center justify-between">
                <span className="truncate">{alertError}</span>
                <button
                  type="button"
                  onClick={fetchAlerts}
                  className="font-bold underline ml-2 cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Standard Notifications */}
            {notifications.length > 0 ? (
              notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`px-4 py-3 border-b border-gray-100 dark:border-gray-700/60 hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors ${
                    notification.unread ? "bg-blue-50/40 dark:bg-blue-900/10" : ""
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center mt-0.5">
                      <FiBookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-sm leading-snug text-gray-900 dark:text-white ${
                          notification.unread ? "font-semibold" : "font-medium"
                        }`}
                      >
                        {notification.title}
                      </p>
                      {notification.body ? (
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-2 leading-relaxed">
                          {notification.body}
                        </p>
                      ) : null}
                      <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-1.5">
                        {formatDistanceToNow(new Date(notification.time), { addSuffix: true })}
                      </p>
                    </div>

                    <div className="flex flex-col items-center gap-2 pt-0.5">
                      {notification.unread && (
                        <>
                          <span className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_6px_rgba(59,130,246,0.6)]" />
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              markAsRead(notification.id);
                            }}
                            className="p-1 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/30 rounded-full transition-colors cursor-pointer"
                            title="Mark as read"
                          >
                            <FiCheck className="w-3 h-3" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))
            ) : alerts.length === 0 && !loadingAlerts ? (
              // Clean Empty state
              <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
                <div className="w-14 h-14 bg-gray-100 dark:bg-gray-700/50 rounded-full flex items-center justify-center mb-3">
                  <FiBell className="w-7 h-7 text-gray-400" />
                </div>
                <p className="text-sm font-semibold text-gray-900 dark:text-white">No notifications yet</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
                  News and announcements will appear here when published
                </p>
              </div>
            ) : null}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between px-4 py-2.5 border-t border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 rounded-b-2xl">
            <button
              onClick={markAllAsRead}
              disabled={unreadCount === 0}
              className="text-xs font-medium text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              Mark all read
            </button>
            <Link
              href="/dashboard/news"
              onClick={toggleNotifications}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors flex items-center gap-1"
            >
              <FiBookOpen className="w-3.5 h-3.5" />
              View all news
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
