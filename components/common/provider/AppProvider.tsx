"use client";

import { ReactNode, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { ThemeProvider } from "@/components/common/provider/theme-provider";
import { useAuthStore } from "@/store/authStore";

const FCMNotification = dynamic(() => import("@/components/FCMNotification"), {
  ssr: false,
});

const NativePushRegistration = dynamic(() => import("@/components/NativePushRegistration"), {
  ssr: false,
});

// Capacitor is only needed after the Android WebView check. Keep it out of the
// login/OTP first-load bundle; the component still mounts everywhere else.
const AndroidBackSwipe = dynamic(() => import("@/components/common/AndroidBackSwipe"), {
  ssr: false,
});

// These screens render the same markup before and after auth hydration.
// Other routes keep the existing gate so dashboard auth state cannot flash.
const IMMEDIATE_SHELL_ROUTES = new Set(["/login", "/otp"]);

function AuthenticatedFCM() {
  const accessToken = useAuthStore((s) => s.accessToken);
  if (!accessToken) return null;
  return (
    <>
      <FCMNotification />
      <NativePushRegistration />
    </>
  );
}

export default function AppProviders({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [hydrated, setHydrated] = useState(false);
  const renderShellImmediately = IMMEDIATE_SHELL_ROUTES.has(pathname || "");

  useEffect(() => {
    // 🧹 Cleanup stale/orphaned plain text keys from older versions
    const STALE_KEYS = ["role", "user", "theme-storage"];
    STALE_KEYS.forEach((key) => {
      try { localStorage.removeItem(key); } catch { }
    });

    /**
     * 🔄 MULTI-TAB SESSION SYNC
     * If the user logs out in one tab, immediately log out in all others.
     */
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "auth-storage") {
        // Wait a tick for Zustand persist to sync the new value into the store
        // before deciding whether the token is gone.
        setTimeout(() => {
          const state = useAuthStore.getState();
          if (!state.accessToken && window.location.pathname.startsWith("/dashboard")) {
            window.location.replace("/?reason=tab_logout");
          }
        }, 200);
      }
    };

    /**
     * 📱 RESUME APP SYNC
     * When the user returns to the tab after using other apps.
     * We use a small delay so that Zustand's localStorage hydration completes
     * before we check the token — otherwise we'd redirect even when session is valid.
     */
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        // Small delay to let Zustand rehydrate from localStorage before checking
        setTimeout(() => {
          const state = useAuthStore.getState();
          // Only redirect if on a protected route AND truly no token
          if (!state.accessToken && window.location.pathname.startsWith("/dashboard")) {
            window.location.replace("/?reason=session_lost");
          }
        }, 300);
      }
    };

    const native = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    const isNative = Boolean(native?.isNativePlatform?.());
    if (isNative) {
      document.documentElement.classList.add("capacitor-native");
    }
    const scrollFocusedField = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) {
        return;
      }
      if (target.type === "file" || target.type === "checkbox" || target.type === "radio") return;
      window.setTimeout(() => {
        const scroller = target.closest("[data-dashboard-main='true']");
        if (!(scroller instanceof HTMLElement)) return;
        const field = target.getBoundingClientRect();
        const frame = scroller.getBoundingClientRect();
        const nav = document.querySelector("[data-mobile-bottom-nav='true']");
        const navHeight = nav instanceof HTMLElement && getComputedStyle(nav).display !== "none"
          ? nav.getBoundingClientRect().height
          : 0;
        const keyboardOverlap = Number.parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue("--tb-keyboard-overlap"),
        ) || 0;
        const viewport = window.visualViewport;
        const viewportShrink = viewport ? Math.max(0, window.innerHeight - (viewport.height + viewport.offsetTop)) : 0;
        const covered = Math.max(keyboardOverlap, viewportShrink, navHeight);
        const visibleBottom = Math.min(window.innerHeight, frame.bottom) - covered - 12;
        if (field.bottom > visibleBottom) {
          scroller.scrollTop += field.bottom - visibleBottom;
        } else if (field.top < frame.top + 8) {
          scroller.scrollTop -= frame.top + 8 - field.top;
        }
      }, 280);
    };
    if (isNative) {
      document.addEventListener("focusin", scrollFocusedField);
    }

    window.addEventListener("storage", handleStorageChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const timer = setTimeout(() => {
      setHydrated(true);
    }, 0);

    return () => {
      clearTimeout(timer);
      if (isNative) {
        document.removeEventListener("focusin", scrollFocusedField);
      }
      window.removeEventListener("storage", handleStorageChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  // Dashboard and other persisted-auth screens stay behind this gate.
  // Login and OTP do not read persisted auth during render, so they paint immediately.
  if (!hydrated && !renderShellImmediately) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-gray-900">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-500" />
      </div>
    );
  }

  return (
    <ThemeProvider>
      <AuthenticatedFCM />
      {hydrated ? <AndroidBackSwipe /> : null}
      {children}
    </ThemeProvider>
  );
}
