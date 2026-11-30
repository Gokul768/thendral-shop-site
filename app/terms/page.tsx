"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { useShopStore } from "@/store/shopStore";
import { setTermsAccepted, hasAcceptedTerms } from "@/lib/auth";
import { getShopByUser, performServerLogout } from "@/lib/api";
import { hasOwnShop } from "@/lib/post-otp-navigation";
import toast from "react-hot-toast";
import { FiInfo, FiMail, FiCheck } from "react-icons/fi";

export default function TermsPage() {
  const router = useRouter();
  const { user, accessToken } = useAuthStore();
  const [isAgreed, setIsAgreed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const hasCheckedTermsRef = useRef(false);

  const checkShopAndNavigate = async () => {
    if (!user?.id) return;
    let shop = useShopStore.getState().shop;
    if (!hasOwnShop(shop, user.id)) {
      try {
        shop = await getShopByUser(user.id);
        if (shop) {
          useShopStore.getState().setShop(shop);
        }
      } catch {
        shop = null;
      }
    }
    // Navigate to Dashboard only when a valid shop belonging to the logged-in user exists.
    // Otherwise continue to Registration.
    if (hasOwnShop(shop, user.id)) {
      router.replace("/dashboard");
    } else {
      router.replace("/register");
    }
  };

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (!isHydrated) return;

    if (!accessToken || !user?.id) {
      router.replace("/login");
      return;
    }

    if (hasCheckedTermsRef.current) return;
    hasCheckedTermsRef.current = true;

    // If terms/disclaimer has already been accepted by this user, check shop status
    if (hasAcceptedTerms(user.id)) {
      void checkShopAndNavigate();
    }
  }, [isHydrated, accessToken, user?.id, router]);

  const handleContinue = async () => {
    if (!isAgreed || isSubmitting) return;

    if (!accessToken || !user?.id) {
      router.replace("/login");
      return;
    }

    setIsSubmitting(true);
    setTermsAccepted(user.id);
    toast.success("Disclaimer accepted");

    try {
      await checkShopAndNavigate();
    } catch {
      router.replace("/register");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDecline = async () => {
    toast.error("You must accept the terms to proceed");
    await performServerLogout({ redirectTo: "/login" });
  };

  if (!isHydrated || !accessToken || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-slate-950">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#1677FF]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 py-6 sm:py-12 px-4 sm:px-6 flex flex-col items-center justify-between safe-area-screen">
      <main className="w-full max-w-2xl sm:max-w-3xl flex flex-col">
        {/* Top Header Bar */}
        <header className="flex items-center justify-between pb-6 sm:pb-8 pt-safe">
          <div className="flex items-center gap-3">
            {/* Blue Icon container with Bank / Institution emblem */}
            <div className="w-9 h-9 rounded-lg bg-[#1677FF] flex items-center justify-center text-white shadow-xs shrink-0">
              <svg
                className="w-5 h-5 fill-current"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path d="M12 2L2 7v2h20V7L12 2zm-8 7v10h3V9H4zm5 0v10h3V9H9zm5 0v10h3V9h-3zm5 0v10h3V9h-3zM2 20v2h20v-2H2z" />
              </svg>
            </div>
            <div>
              <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white leading-tight">
                Thendral Booking
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Terms of Use &amp; Disclaimer
              </p>
            </div>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-normal">
            Updated Jan 2025
          </span>
        </header>

        {/* Heading & Subheading */}
        <section className="mb-6 sm:mb-7">
          <h1 className="text-2xl sm:text-[28px] font-bold text-slate-900 dark:text-white tracking-tight">
            Terms of Use &amp; Disclaimer
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
            Please read and understand these terms carefully before utilizing our service center mediation platform.
          </p>
        </section>

        {/* Callout Box: Government Non-Affiliation */}
        <div className="mb-6 bg-[#EEF5FF] dark:bg-blue-950/40 border-l-4 border-[#1677FF] rounded-r-xl rounded-l-xs p-4 sm:p-5 flex items-start gap-3">
          <FiInfo className="w-5 h-5 text-[#1677FF] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-xs sm:text-sm font-bold text-[#1677FF] dark:text-blue-400 leading-snug">
              Important: Thendral Booking is not affiliated with or representing any government entity.
            </p>
            <p className="text-xs sm:text-[13px] text-[#2563EB] dark:text-blue-300 leading-relaxed">
              This app serves only as a mediator between users and nearby registered service centers (e.g., e-Sevai
              centers). We do not provide or process government services directly, nor do we link to or store any
              government portals or databases.
            </p>
          </div>
        </div>

        {/* Main Content Card: Grouped Clauses with Dividers */}
        <div className="bg-white dark:bg-slate-900 rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_3px_rgba(0,0,0,0.03)] overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 mb-6">
          {/* 1. Purpose and Use */}
          <div className="p-5 sm:p-6 space-y-1.5">
            <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white">
              1. Purpose and Use
            </h2>
            <p className="text-xs sm:text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
              Thendral Booking helps users locate and connect with nearby service centers to access commonly needed
              services and schemes. We assist by streamlining the discovery and request process—but the actual service
              delivery is handled by the respective service centers.
            </p>
          </div>

          {/* 2. Data Collection and Privacy */}
          <div className="p-5 sm:p-6 space-y-1.5">
            <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white">
              2. Data Collection and Privacy
            </h2>
            <p className="text-xs sm:text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
              We collect only minimal user information necessary to offer relevant updates and service center
              notifications. No user data is shared, sold, or misused for any unauthorized purposes.
            </p>
          </div>

          {/* 3. Liability */}
          <div className="p-5 sm:p-6 space-y-1.5">
            <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white">
              3. Liability
            </h2>
            <p className="text-xs sm:text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
              Thendral Booking does not process government applications or handle payments for any official services. We
              are not responsible for any issues such as delays, inaccuracies, or failed transactions occurring at
              third-party service centers.
            </p>
          </div>

          {/* 4. Ownership and Rights */}
          <div className="p-5 sm:p-6 space-y-1.5">
            <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white">
              4. Ownership and Rights
            </h2>
            <p className="text-xs sm:text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
              We do not claim ownership over any government-related services or documents. All services accessed are
              owned and operated by their respective authorities or authorized centers.
            </p>
          </div>

          {/* 5. Clarification on Links */}
          <div className="p-5 sm:p-6 space-y-1.5">
            <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white">
              5. Clarification on Links
            </h2>
            <p className="text-xs sm:text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
              Thendral Booking does not embed or use government website links within the app. We only redirect users to
              nearby service providers (like e-Sevai centers) based on their location or request.
            </p>
          </div>

          {/* 6. Feedback and Suggestions */}
          <div className="p-5 sm:p-6 space-y-2">
            <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white">
              6. Feedback and Suggestions
            </h2>
            <p className="text-xs sm:text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
              For corrections or concerns related to service center information, please contact:
            </p>
            <div className="pt-0.5">
              <a
                href="mailto:support@thendralbooking.com"
                className="inline-flex items-center gap-2 text-xs sm:text-sm text-[#1677FF] hover:underline font-medium"
              >
                <FiMail className="w-4 h-4 text-[#1677FF]" />
                <span>support@thendralbooking.com</span>
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Acknowledgement & Action Card */}
        <div className="bg-white dark:bg-slate-900 rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_3px_rgba(0,0,0,0.03)] p-5 sm:p-6 space-y-4 mb-8">
          <label
            htmlFor="terms-agree-checkbox"
            className="flex items-center gap-3 cursor-pointer select-none group"
          >
            <div className="relative flex items-center justify-center shrink-0">
              <input
                type="checkbox"
                id="terms-agree-checkbox"
                checked={isAgreed}
                onChange={(e) => setIsAgreed(e.target.checked)}
                className="sr-only peer"
              />
              <div
                className={`w-4 h-4 rounded-[4px] border transition-colors flex items-center justify-center ${
                  isAgreed
                    ? "bg-[#1677FF] border-[#1677FF] text-white"
                    : "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 group-hover:border-slate-400"
                }`}
              >
                {isAgreed && <FiCheck className="w-3 h-3 stroke-[3]" />}
              </div>
            </div>
            <span className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 font-medium">
              I have read and understood the disclaimer
            </span>
          </label>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 pt-0.5 w-full sm:w-auto">
            <button
              type="button"
              id="btn-continue-dashboard"
              onClick={handleContinue}
              disabled={!isAgreed || isSubmitting}
              className={`w-full sm:w-auto px-5 py-2.5 rounded-lg text-xs sm:text-sm font-medium transition-all flex items-center justify-center ${
                isAgreed && !isSubmitting
                  ? "bg-[#1677FF] hover:bg-blue-600 text-white shadow-xs cursor-pointer active:scale-[0.99]"
                  : "bg-[#D6E4FF] text-[#8DA4D0] cursor-not-allowed"
              }`}
            >
              {isSubmitting ? "Processing..." : "Accept & Continue"}
            </button>

            <button
              type="button"
              id="btn-decline-terms"
              onClick={handleDecline}
              className="w-full sm:w-auto px-5 py-2.5 rounded-lg text-xs sm:text-sm font-medium bg-[#F1F5F9] dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-[#E2E8F0] dark:hover:bg-slate-750 transition-all cursor-pointer active:scale-[0.99]"
            >
              Decline
            </button>
          </div>
        </div>
      </main>

      {/* Footer Copyright */}
      <footer className="text-center text-xs text-slate-400 dark:text-slate-500 pb-safe">
        © 2025 Thendral Booking. All rights reserved.
      </footer>
    </div>
  );
}
