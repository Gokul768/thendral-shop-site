"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { useUIStore } from "@/store/ui.store";

const EDGE_PX = 72;
const MIN_DISTANCE_PX = 48;
const STACK_KEY = "tb_android_nav_stack";
const BACK_FLAG = "tb_android_nav_back";
const ROOT_PATHS = new Set(["/", "/login", "/otp", "/dashboard"]);

function isAndroidWebView(): boolean {
  if (typeof window === "undefined") return false;
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android") return true;
  return /Android/i.test(navigator.userAgent) && /;\s*wv\)/i.test(navigator.userAgent);
}

function currentPath(): string {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

function pathOnly(path: string): string {
  return (path.split("?")[0] || "/").replace(/\/$/, "") || "/";
}

function readStack(): string[] {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(STACK_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string" && item.length > 0);
  } catch {
    return [];
  }
}

function writeStack(stack: string[]): void {
  try {
    sessionStorage.setItem(STACK_KEY, JSON.stringify(stack.slice(-40)));
  } catch {
    /* ignore quota */
  }
}

function recordPath(): void {
  const path = currentPath();
  const stack = readStack();
  if (sessionStorage.getItem(BACK_FLAG) === "1") {
    sessionStorage.removeItem(BACK_FLAG);
    if (stack[stack.length - 1] !== path) {
      stack.push(path);
      writeStack(stack);
    }
    return;
  }
  if (stack[stack.length - 1] === path) return;
  stack.push(path);
  writeStack(stack);
}

function previousPath(): string | null {
  const stack = readStack();
  if (stack.length < 2) return null;
  const prev = stack[stack.length - 2];
  if (!prev || prev === currentPath()) return null;
  return prev;
}

function resolveBackTarget(): string | null {
  const prev = previousPath();
  if (prev) return prev;
  const path = pathOnly(currentPath());
  if (ROOT_PATHS.has(path)) return null;
  if (path.startsWith("/dashboard")) return "/dashboard";
  return null;
}

function overlayBlocksSwipe(): boolean {
  if (useUIStore.getState().isModalOpen) return true;
  return Boolean(
    document.querySelector('[aria-modal="true"], [data-back-swipe-ignore="true"]'),
  );
}

function isIgnoredTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest("[data-back-swipe-edge='true']")) return false;
  return Boolean(
    target.closest(
      '[data-horizontal-scroll="true"], [data-back-swipe-ignore="true"], input, textarea, select, [contenteditable="true"]',
    ),
  );
}

/**
 * Android WebView left-edge swipe → previous in-app page.
 * Does not register Capacitor App.backButton (hardware Back stays native).
 */
export default function AndroidBackSwipe() {
  const pathname = usePathname();
  const router = useRouter();
  const routerRef = useRef(router);
  const edgeRef = useRef<HTMLDivElement | null>(null);
  const lastNavAtRef = useRef(0);
  const [enabled, setEnabled] = useState(false);
  routerRef.current = router;

  useEffect(() => {
    setEnabled(isAndroidWebView());
  }, []);

  useEffect(() => {
    if (!enabled) return;
    recordPath();
  }, [enabled, pathname]);

  useEffect(() => {
    if (!enabled) return;

    let startX = 0;
    let startY = 0;
    let lastDx = 0;
    let lastX = 0;
    let lastY = 0;
    let tracking = false;
    let lockedHorizontal = false;
    let navigated = false;

    const reset = () => {
      tracking = false;
      lockedHorizontal = false;
      lastDx = 0;
    };

    const navigateBackTo = (prev: string) => {
      if (navigated) return false;
      if (Date.now() - lastNavAtRef.current < 400) return false;
      if (!prev) return false;
      const stack = readStack();
      if (stack.length >= 2) {
        stack.pop();
        writeStack(stack);
      }
      try {
        sessionStorage.setItem(BACK_FLAG, "1");
      } catch {
        /* ignore */
      }
      navigated = true;
      lastNavAtRef.current = Date.now();
      console.log("[BackSwipe] navigate", currentPath(), "->", prev);
      routerRef.current.push(prev);
      return true;
    };

    const consumeAndroidBackSwipe = () => {
      if (overlayBlocksSwipe()) return false;
      if (isIgnoredTarget(document.activeElement)) return false;
      const prev = resolveBackTarget();
      if (!prev) return false;
      return navigateBackTo(prev);
    };

    const maybeNavigate = () => {
      const shouldGoBack = lockedHorizontal && lastDx >= MIN_DISTANCE_PX;
      reset();
      if (!shouldGoBack) return;
      consumeAndroidBackSwipe();
    };

    const onTouchStart = (event: TouchEvent) => {
      navigated = false;
      if (event.touches.length !== 1) {
        reset();
        return;
      }
      if (overlayBlocksSwipe() || isIgnoredTarget(event.target)) {
        reset();
        return;
      }
      const touch = event.touches[0];
      if (touch.clientX > EDGE_PX) {
        reset();
        return;
      }
      if (!resolveBackTarget()) {
        reset();
        return;
      }
      startX = touch.clientX;
      startY = touch.clientY;
      lastX = touch.clientX;
      lastY = touch.clientY;
      lastDx = 0;
      tracking = true;
      lockedHorizontal = false;
      console.log("[BackSwipe] start x=", Math.round(touch.clientX), "y=", Math.round(touch.clientY));
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!tracking || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const dx = touch.clientX - startX;
      const dy = Math.abs(touch.clientY - startY);
      lastDx = dx;
      lastX = touch.clientX;
      lastY = touch.clientY;
      if (!lockedHorizontal && dy > 28 && dy > dx) {
        reset();
        return;
      }
      if (dx > 16 && dx > dy) {
        lockedHorizontal = true;
        if (event.cancelable) event.preventDefault();
      }
    };

    const onTouchEnd = (event: TouchEvent) => {
      if (!tracking) return;
      if (event.changedTouches.length === 1) {
        lastDx = event.changedTouches[0].clientX - startX;
        lastX = event.changedTouches[0].clientX;
        lastY = event.changedTouches[0].clientY;
      }
      const wasSwipe = lockedHorizontal && lastDx >= MIN_DISTANCE_PX;
      if (!wasSwipe && edgeRef.current && Math.abs(lastDx) < 10 && Math.abs(lastY - startY) < 10) {
        const overlay = edgeRef.current;
        overlay.style.pointerEvents = "none";
        const below = document.elementFromPoint(lastX, lastY);
        overlay.style.pointerEvents = "auto";
        reset();
        if (below instanceof HTMLElement) below.click();
        return;
      }
      maybeNavigate();
    };

    const onTouchCancel = () => {
      maybeNavigate();
    };

    const onNativeEdgeBack = () => {
      consumeAndroidBackSwipe();
    };

    (window as Window & { __tbConsumeAndroidBackSwipe?: () => boolean }).__tbConsumeAndroidBackSwipe =
      consumeAndroidBackSwipe;

    window.addEventListener("touchstart", onTouchStart, { capture: true, passive: true });
    window.addEventListener("touchmove", onTouchMove, { capture: true, passive: false });
    window.addEventListener("touchend", onTouchEnd, { capture: true, passive: true });
    window.addEventListener("touchcancel", onTouchCancel, { capture: true, passive: true });
    window.addEventListener("tb-android-edge-back", onNativeEdgeBack);

    return () => {
      delete (window as Window & { __tbConsumeAndroidBackSwipe?: () => boolean }).__tbConsumeAndroidBackSwipe;
      window.removeEventListener("touchstart", onTouchStart, true);
      window.removeEventListener("touchmove", onTouchMove, true);
      window.removeEventListener("touchend", onTouchEnd, true);
      window.removeEventListener("touchcancel", onTouchCancel, true);
      window.removeEventListener("tb-android-edge-back", onNativeEdgeBack);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={edgeRef}
      data-back-swipe-edge="true"
      aria-hidden="true"
      className="fixed z-[45] lg:hidden"
      style={{
        left: 0,
        top: "calc(env(safe-area-inset-top, 0px) + 56px)",
        bottom: "72px",
        width: "48px",
        touchAction: "none",
      }}
    />
  );
}
