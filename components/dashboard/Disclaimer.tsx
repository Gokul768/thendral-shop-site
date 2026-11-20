"use client";

import { useState } from "react";
import { FiInfo, FiMail, FiCheck } from "react-icons/fi";
import { performServerLogout } from "@/lib/api";

interface DisclaimerDialogProps {
  onAccept: () => void;
  onDecline?: () => void;
}

export default function DisclaimerDialog({
  onAccept,
  onDecline,
}: DisclaimerDialogProps) {
  const [isUnderstood, setIsUnderstood] = useState(false);

  const handleDecline = () => {
    if (onDecline) {
      onDecline();
    } else {
      performServerLogout({ redirectTo: "/login" });
    }
  };

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-6">
      {/* Container: Centered modal card */}
      <div className="w-full max-w-2xl max-h-[94vh] bg-[#F8FAFC] dark:bg-slate-950 rounded-2xl shadow-2xl border border-slate-200/90 dark:border-slate-800 flex flex-col overflow-hidden">
        
        {/* Top Header Bar */}
        <header className="flex items-center justify-between px-5 sm:px-7 py-4 sm:py-5 border-b border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
          <div className="flex items-center gap-3">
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

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 sm:py-6 space-y-6 scroll-smooth">
          
          {/* Main Titles */}
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Terms of Use &amp; Disclaimer
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
              Please read and understand these terms carefully before utilizing our service center mediation platform.
            </p>
          </div>

          {/* Callout Box: Government Non-Affiliation */}
          <div className="bg-[#EEF5FF] dark:bg-blue-950/40 border-l-4 border-[#1677FF] rounded-r-xl rounded-l-xs p-4 sm:p-5 flex items-start gap-3">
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
          <div className="bg-white dark:bg-slate-900 rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-[0_1px_3px_rgba(0,0,0,0.03)] overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
            {/* 1. Purpose and Use */}
            <div className="p-5 sm:p-6 space-y-1.5">
              <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white">
                1. Purpose and Use
              </h2>
              <p className="text-xs sm:text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                Thendral Booking helps users locate and connect with nearby service centers to access commonly needed
                services and schemes. We assist by streamlining the discovery and request process—but the actual
                service delivery is handled by the respective service centers.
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
                Thendral Booking does not process government applications or handle payments for any official services.
                We are not responsible for any issues such as delays, inaccuracies, or failed transactions occurring at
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
                Thendral Booking does not embed or use government website links within the app. We only redirect users
                to nearby service providers (like e-Sevai centers) based on their location or request.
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
        </div>

        {/* Bottom Acknowledgement & Action Area */}
        <div className="shrink-0 bg-white dark:bg-slate-900 border-t border-slate-200/80 dark:border-slate-800 p-4 sm:p-6 space-y-4 shadow-[0_-4px_12px_rgba(0,0,0,0.03)]">
          <label
            htmlFor="disclaimer-agree"
            className="flex items-center gap-3 cursor-pointer select-none group"
          >
            <div className="relative flex items-center justify-center shrink-0">
              <input
                type="checkbox"
                id="disclaimer-agree"
                checked={isUnderstood}
                onChange={(e) => setIsUnderstood(e.target.checked)}
                className="sr-only peer"
              />
              <div
                className={`w-4 h-4 rounded-[4px] border transition-colors flex items-center justify-center ${
                  isUnderstood
                    ? "bg-[#1677FF] border-[#1677FF] text-white"
                    : "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-700 group-hover:border-slate-400"
                }`}
              >
                {isUnderstood && <FiCheck className="w-3 h-3 stroke-[3]" />}
              </div>
            </div>
            <span className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 font-medium">
              I have read and understood the disclaimer
            </span>
          </label>

          <div className="flex items-center gap-3 pt-0.5">
            <button
              type="button"
              id="btn-accept-disclaimer"
              onClick={onAccept}
              disabled={!isUnderstood}
              className={`px-5 py-2.5 rounded-lg text-xs sm:text-sm font-medium transition-all flex items-center justify-center ${
                isUnderstood
                  ? "bg-[#1677FF] hover:bg-blue-600 text-white shadow-xs cursor-pointer active:scale-[0.99]"
                  : "bg-[#D6E4FF] text-[#8DA4D0] cursor-not-allowed"
              }`}
            >
              Accept &amp; Continue
            </button>

            <button
              type="button"
              id="btn-decline-disclaimer"
              onClick={handleDecline}
              className="px-5 py-2.5 rounded-lg text-xs sm:text-sm font-medium bg-[#F1F5F9] dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-[#E2E8F0] dark:hover:bg-slate-750 transition-all cursor-pointer active:scale-[0.99]"
            >
              Decline
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}