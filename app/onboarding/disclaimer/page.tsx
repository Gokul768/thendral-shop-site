"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  FiAlertCircle,
  FiShield,
  FiUsers,
  FiHeadphones,
  FiMessageSquare,
  FiMail,
  FiArrowLeft,
} from "react-icons/fi";
import { isCapacitorAndroid } from "@/lib/platform";

export default function OnboardingDisclaimerPage() {
  const router = useRouter();
  const [agreed, setAgreed] = useState(false);
  const [isAllowed, setIsAllowed] = useState(false);

  useEffect(() => {
    // Strictly restrict to Capacitor Android native app
    if (!isCapacitorAndroid()) {
      router.replace("/dashboard");
      return;
    }
    setIsAllowed(true);
  }, [router]);

  if (!isAllowed) {
    return null;
  }

  const handleAccept = () => {
    if (!agreed) return;
    router.push("/onboarding/location");
  };

  const handleDecline = () => {
    router.push("/login");
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white font-sans">
      {/* ─────────────────────────────────────────────────────────────
          TOP BLUE HEADER (Matching UI Reference)
      ───────────────────────────────────────────────────────────── */}
      <header className="bg-[#1677FF] text-white pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-4 px-4 sm:px-5 shrink-0 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            aria-label="Go back"
            className="p-1.5 -ml-1.5 rounded-full hover:bg-white/10 active:bg-white/20 transition-colors cursor-pointer text-white"
          >
            <FiArrowLeft className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-white p-1 flex items-center justify-center shrink-0 shadow-xs">
              <Image
                src="/assets/images/img_logo.png"
                alt="Thendral Logo"
                width={24}
                height={24}
                className="object-contain"
                priority
              />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold leading-tight tracking-tight text-white truncate">
                Thendral Booking
              </h1>
              <p className="text-[11px] sm:text-xs text-blue-100 font-medium leading-none mt-0.5 truncate">
                Terms of Use & Disclaimer
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          MAIN SCROLLABLE CONTENT (Styled Card Matching Reference)
      ───────────────────────────────────────────────────────────── */}
      <main className="flex-1 overflow-y-auto p-3.5 sm:p-5">
        <div className="max-w-md mx-auto bg-white dark:bg-slate-900 rounded-2xl border border-blue-400/70 dark:border-blue-500/50 p-4 sm:p-5 shadow-xs space-y-4">
          {/* Important Notice Callout Box */}
          <div className="rounded-xl bg-[#EDF4FF] dark:bg-blue-950/50 p-3 sm:p-3.5 border border-blue-100 dark:border-blue-900/60 flex items-start gap-2.5">
            <FiAlertCircle className="w-4.5 h-4.5 text-[#1677FF] shrink-0 mt-0.5" />
            <p className="text-[11px] sm:text-xs text-blue-900 dark:text-blue-200 leading-relaxed font-normal">
              <strong className="font-bold">Important:</strong> Thendral Booking is not affiliated with or representing any government entity. This app serves only as a mediator between users and nearby registered service centers (e.g., e-Sevai centers). We do not provide or process government services directly, nor do we link to or store any government portals or databases.
            </p>
          </div>

          {/* Section 1: Purpose and Use */}
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#1677FF]">
              <FiAlertCircle className="w-4 h-4 shrink-0" />
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                Purpose and Use
              </h2>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-relaxed pl-6">
              Thendral Booking helps users locate and connect with nearby service centers to access commonly needed services and schemes. We assist by streamlining the discovery and request process—but the actual service delivery is handled by the respective service centers.
            </p>
          </div>

          {/* Section 2: Data Collection and Privacy */}
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#1677FF]">
              <FiShield className="w-4 h-4 shrink-0" />
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                Data Collection and Privacy
              </h2>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-relaxed pl-6">
              We collect only minimal user information necessary to offer relevant updates and service center notifications. No user data is shared, sold, or misused for any unauthorized purposes.
            </p>
          </div>

          {/* Section 3: Liability */}
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#1677FF]">
              <FiAlertCircle className="w-4 h-4 shrink-0" />
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                Liability
              </h2>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-relaxed pl-6">
              Thendral Booking does not process government applications or handle payments for any official services. We are not responsible for any issues such as delays, inaccuracies, or failed transactions occurring at third-party service centers.
            </p>
          </div>

          {/* Section 4: Ownership and Rights */}
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#1677FF]">
              <FiUsers className="w-4 h-4 shrink-0" />
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                Ownership and Rights
              </h2>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-relaxed pl-6">
              We do not claim ownership over any government-related services or documents. All services accessed are owned and operated by their respective authorities or authorized centers.
            </p>
          </div>

          {/* Section 5: Clarification on Links */}
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#1677FF]">
              <FiHeadphones className="w-4 h-4 shrink-0" />
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                Clarification on Links
              </h2>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-relaxed pl-6">
              Thendral Booking does not embed or use government website links within the app. We only redirect users to nearby service providers (like e-Sevai centers) based on their location or request.
            </p>
          </div>

          {/* Section 6: Feedback and Suggestions */}
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#1677FF]">
              <FiMessageSquare className="w-4 h-4 shrink-0" />
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                Feedback and Suggestions
              </h2>
            </div>
            <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-relaxed pl-6">
              For corrections or concerns related to service center information, please contact:
            </p>
            <div className="pl-6 pt-1 flex items-center gap-1.5 text-xs">
              <FiMail className="w-3.5 h-3.5 text-[#1677FF]" />
              <a
                href="mailto:support@thendralbooking.com"
                className="font-semibold text-[#1677FF] hover:underline"
              >
                support@thendralbooking.com
              </a>
            </div>
          </div>
        </div>
      </main>

      {/* ─────────────────────────────────────────────────────────────
          BOTTOM ACTIONS: Checkbox + Accept & Continue + Decline
      ───────────────────────────────────────────────────────────── */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] shrink-0 space-y-2.5 max-w-md mx-auto w-full">
        {/* Checkbox */}
        <label className="flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="w-4 h-4 rounded text-[#1677FF] accent-[#1677FF] border-slate-300 dark:border-slate-700 cursor-pointer"
          />
          <span className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 font-medium leading-tight">
            I have read and agree to the Terms of Use & Disclaimer
          </span>
        </label>

        {/* Accept & Continue Button */}
        <button
          type="button"
          onClick={handleAccept}
          disabled={!agreed}
          className={`w-full min-h-[46px] rounded-full font-bold text-sm transition-all flex items-center justify-center ${
            agreed
              ? "bg-[#1677FF] text-white hover:bg-[#1366db] active:scale-[0.99] shadow-md shadow-blue-500/20 cursor-pointer"
              : "bg-[#D1D5DB] dark:bg-slate-800 text-slate-500 dark:text-slate-500 cursor-not-allowed"
          }`}
        >
          Accept & Continue
        </button>

        {/* Decline Button */}
        <button
          type="button"
          onClick={handleDecline}
          className="w-full min-h-[44px] rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 font-semibold text-sm hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-[0.99] transition-all cursor-pointer flex items-center justify-center"
        >
          Decline
        </button>
      </footer>
    </div>
  );
}
