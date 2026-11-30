'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/authStore';
import { useShopStore } from '@/store/shopStore';
import { isTokenValid, checkAndRenewSession, hasAcceptedTerms, checkUserProfile } from '@/lib/auth';
import { hasOwnShop } from '@/lib/post-otp-navigation';

import { DesktopSidebar } from '@/components/dashboard/DesktopSidebar';
import { DesktopHeader, HeaderUserData } from '@/components/dashboard/DesktopHeader';
import { MobileHeader } from '@/components/dashboard/MobileHeader';
import { MobileBottomNav } from '@/components/dashboard/MobileBottomNav';
import DisclaimerDialog from '@/components/dashboard/Disclaimer';
const AgreementDialog = dynamic(() => import('@/components/dashboard/Agreement'), {
  ssr: false,
});
import MqttRequestListener from '@/components/common/MqttRequestListener';
import toast from 'react-hot-toast';
import { performServerLogout, fetchShopInboxUnread } from '@/lib/api';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();
  const isDashboard = pathname === '/dashboard';
  const isMessages = pathname?.startsWith('/dashboard/messages');
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const handleLogout = useCallback(async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    await performServerLogout();
  }, [isLoggingOut]);

  const shop = useShopStore((s) => s.shop);
  const shopLoading = useShopStore((s) => s.loading);
  const shopError = useShopStore((s) => s.error);
  const fetchShopByUser = useShopStore((s) => s.fetchShopByUser);
  const toggleOnline = useShopStore((s) => s.toggleOnline);
  const toggleLoading = useShopStore((s) => s.toggleLoading);

  const handleToggleOnlineStatus = useCallback(async (next: boolean) => {
    try {
      await toggleOnline(next);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update online status";
      toast.error(message);
    }
  }, [toggleOnline]);

  const [showNotifications, setShowNotifications] = useState(false);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const effectiveUnreadMessages = isMessages ? 0 : unreadMessagesCount;
  const [hydrated, setHydrated] = useState(false);
  const [shopLoaded, setShopLoaded] = useState(false);

  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const [disclaimerChecked, setDisclaimerChecked] = useState(false);
  const [agreementDismissed, setAgreementDismissed] = useState(false);
  const [profileVerified, setProfileVerified] = useState(false);

  const isOnline = shop?.is_online ?? false;

  const toggleNotifications = useCallback(() => setShowNotifications((v) => !v), []);

  useEffect(() => {
    const markReady = () => {
      if (useAuthStore.persist.hasHydrated() && useShopStore.persist.hasHydrated()) {
        setHydrated(true);
      }
    };
    markReady();
    const unsubAuth = useAuthStore.persist.onFinishHydration(markReady);
    const unsubShop = useShopStore.persist.onFinishHydration(markReady);
    return () => {
      unsubAuth();
      unsubShop();
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;

    const resolveAccess = async () => {
      if (!accessToken || !user?.id) {
        router.replace("/login");
        return;
      }

      if (!isTokenValid(accessToken)) {
        const renewed = await checkAndRenewSession();
        if (cancelled) return;
        if (!renewed) {
          router.replace("/login");
          return;
        }
      }

      let shopRecord = useShopStore.getState().shop;
      if (!hasOwnShop(shopRecord, user.id)) {
        await fetchShopByUser(user.id);
        if (cancelled) return;
        shopRecord = useShopStore.getState().shop;
      }

      if (hasOwnShop(shopRecord, user.id)) {
        setProfileVerified(true);
        return;
      }

      if (!hasAcceptedTerms(user.id)) {
        router.replace("/terms");
        return;
      }

      const profile = await checkUserProfile();
      if (cancelled) return;
      const verifiedShop = profile.shop || useShopStore.getState().shop;
      if (hasOwnShop(verifiedShop, user.id)) {
        setProfileVerified(true);
        return;
      }

      // Never allow Dashboard access without a valid shop owned by the logged-in user
      router.replace("/register");
      return;
    };

    resolveAccess();
    return () => {
      cancelled = true;
    };
  }, [hydrated, accessToken, user?.id, router, fetchShopByUser]);

  useEffect(() => {
    // 1. If no user or no token yet, don't fetch
    if (!user?.id || !accessToken) return;

    if (shopLoaded) return;

    fetchShopByUser(user.id).finally(() => {
      setShopLoaded(true);
    });
  }, [user?.id, accessToken, shopLoaded, fetchShopByUser]);

  useEffect(() => {
    if (!hydrated) return;

    const timer = setTimeout(() => {
      const accepted = localStorage.getItem("thendral_disclaimer_accepted");
      if (!accepted) {
        setShowDisclaimer(true);
      }
      setDisclaimerChecked(true);
    }, 0);

    return () => clearTimeout(timer);
  }, [hydrated]);

  useEffect(() => {
    if (isMessages || !accessToken) return;
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetchShopInboxUnread();
        const count = Number(response?.data?.unread_count);
        if (!cancelled && response?.success && Number.isFinite(count)) {
          setUnreadMessagesCount(count);
        }
      } catch {
        if (!cancelled) setUnreadMessagesCount(0);
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 15000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isMessages, accessToken]);

  const handleAcceptDisclaimer = () => {
    localStorage.setItem("thendral_disclaimer_accepted", "true");
    setShowDisclaimer(false);
  };

  // Sequence logic: Disclaimer -> Agreement -> Dashboard
  const showAgreement = disclaimerChecked && !showDisclaimer && !agreementDismissed && Boolean(shop && !shop.service_agreement);

  const userData: HeaderUserData | null = useMemo(() => {
    if (!user) return null;
    return {
      name: user.name || 'User',
      email: user.email_id || 'no-email',
      shop_name: shop?.name,
      shop_location: shop?.address,
      shop_id: shop?.shop_id,
      avatarInitial: (user.name?.charAt(0) || 'U').toUpperCase(),
    };
  }, [user, shop]);


  if (!accessToken || !hydrated || !profileVerified) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-gray-900">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-slate-200 border-t-[#1677FF]" />
      </div>
    );
  }

  // ─── STEP 1: Show Disclaimer ───
  if (showDisclaimer) {
    return (
      <DisclaimerDialog onAccept={handleAcceptDisclaimer} />
    );
  }

  // ─── STEP 2: Show Agreement (only if not signed) ───
  if (showAgreement && shop) {
    return (
      <AgreementDialog onAccept={() => setAgreementDismissed(true)} />
    );
  }

  // ─── STEP 3: Show Dashboard ───
  if (!shop) {
    if (shopLoading || !shopLoaded) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-white dark:bg-gray-900">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-sky-100 border-b-[#1677FF]" />
          <p className="text-sm text-gray-600 dark:text-gray-300">Loading your shop...</p>
        </div>
      );
    }

    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-white p-6 text-center dark:bg-gray-900">
        <p className="text-base font-medium text-gray-900 dark:text-white">
          Unable to load your shop
        </p>
        <p className="max-w-sm text-sm text-gray-600 dark:text-gray-300">
          {shopError || "Your shop details could not be loaded. Please try again."}
        </p>
        <button
          type="button"
          onClick={() => {
            setShopLoaded(false);
            if (user?.id) {
              fetchShopByUser(user.id);
            }
          }}
          className="rounded-xl bg-[#1677FF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0E63D8]"
        >
          Retry
        </button>
      </div>
    );
  }


  return (
    <div data-dashboard-shell="true" className="min-h-screen bg-slate-50 sm:bg-white lg:bg-[#F7F8FA] dark:bg-slate-950">

      <MobileHeader
        isOnline={isOnline}
        toggleOnlineStatus={handleToggleOnlineStatus}
        loading={toggleLoading}
        userData={userData}
      />

      <DesktopSidebar handleLogout={handleLogout} unread={effectiveUnreadMessages} />

      <DesktopHeader
        showNotifications={showNotifications}
        toggleNotifications={toggleNotifications}
        isOnline={isOnline}
        toggleOnlineStatus={handleToggleOnlineStatus}
        toggleLoading={toggleLoading}
        userData={userData}
      />

      <main
        data-dashboard-main="true"
        className={`lg:ml-[288px] relative z-0 ${
          isMessages
            ? "h-[100vh] h-[100dvh] overflow-hidden"
            : "min-h-screen"
        } bg-[#F7F8FA] dark:bg-slate-950`}
      >
        <div
          className={
            isMessages
              ? "messages-layout-container h-full max-md:p-0 max-md:pt-[calc(var(--tb-safe-top,0px)+56px)] [body[data-hide-bottom-nav='true']_&]:max-md:pt-0 max-md:pb-[calc(4rem+var(--tb-safe-bottom,0px))] [body[data-hide-bottom-nav='true']_&]:max-md:pb-0 md:p-3 lg:pl-0 lg:pr-6 xl:pr-8 lg:pt-[92px] lg:pb-3.5 overflow-hidden"
              : "pt-[calc(var(--tb-safe-top,0px)+66px)] sm:pt-[calc(var(--tb-safe-top,0px)+72px)] lg:pl-0 lg:pr-6 xl:pr-8 lg:pt-[92px] lg:mt-0 px-3.5 sm:px-6 pb-[calc(7rem+var(--tb-safe-bottom,0px))] md:pb-24 lg:pb-8"
          }
        >
          {shop ? children : (
            <div className="flex items-center justify-center p-12">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-[#1677FF]" />
            </div>
          )}
        </div>
      </main>

      <MobileBottomNav unread={effectiveUnreadMessages} />

      {/* ── Real-time MQTT new-request listener & alert popup ── */}
      {(isOnline || process.env.NODE_ENV !== 'production') && <MqttRequestListener />}
    </div>
  );
}
