"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { useAuthStore } from "@/store/authStore";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const mobileParam = searchParams.get("mobile") || "";
  const [mobile, setMobile] = useState(() =>
    mobileParam ? mobileParam.replace(/\D/g, "").slice(0, 10) : ""
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const hasAppliedPrefillRef = useRef(Boolean(mobileParam));

  // Only apply prefilled mobile number from query params once on initial load (if not captured by useState)
  useEffect(() => {
    if (!hasAppliedPrefillRef.current && mobileParam) {
      hasAppliedPrefillRef.current = true;
      setMobile(mobileParam.replace(/\D/g, "").slice(0, 10));
    }
  }, [mobileParam]);

  // Auto-redirect to verified destination if already authenticated with a completed shop.
  // Guests or users returning to login (with a prefilled mobile or uncompleted profile) stay on login.
  useEffect(() => {
    let cancelled = false;

    const checkAuth = async () => {
      // If user came with a prefilled mobile query, do not auto-redirect away
      if (mobileParam) return;

      const { accessToken, user } = useAuthStore.getState();
      if (!accessToken || !user?.id) return;

      const { resolveAuthenticatedUserRoute } = await import("@/lib/auth");
      if (cancelled) return;
      const targetRoute = await resolveAuthenticatedUserRoute();
      // Only auto-redirect if the user already has a valid completed shop session
      if (!cancelled && targetRoute === "/dashboard") {
        router.replace(targetRoute);
      }
    };

    if (useAuthStore.persist.hasHydrated()) {
      void checkAuth();
      return () => {
        cancelled = true;
      };
    }

    const unsub = useAuthStore.persist.onFinishHydration(() => {
      void checkAuth();
      unsub();
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [router, mobileParam]);

  const isValidNumber = /^[6-9]\d{9}$/.test(mobile);

  const validateMobile = () => {
    if (!mobile.trim()) {
      setError("Mobile number is required");
      return false;
    }
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      setError("Enter a valid 10-digit Indian mobile number");
      return false;
    }
    return true;
  };

  const handleWhatsAppLogin = async () => {
    if (!validateMobile() || isLoading) return;

    setIsLoading(true);
    setError("");

    try {
      const { sendOtp } = await import("@/lib/auth");
      const { isNewUser } = await sendOtp(mobile);
      const query = new URLSearchParams({
        mobile,
        new: isNewUser ? "1" : "0",
        sent: "1",
      });

      router.push(`/otp?${query.toString()}`);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : (err as { message?: string })?.message ||
            "Failed to send OTP. Please try again.";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && isValidNumber && !isLoading) {
      handleWhatsAppLogin();
    }
  };

  return (
    <main className="min-h-[100dvh] w-full bg-white text-slate-900 flex flex-col justify-start sm:justify-center items-center px-4 py-4 sm:py-10 sm:px-6 lg:px-8 pt-safe pb-safe px-safe overflow-y-auto safe-area-screen">
      <div className="w-full max-w-sm sm:max-w-md my-auto flex flex-col items-center">
        {/* Desktop/Tablet Header Branding */}
        <div className="w-full mb-3 sm:mb-4 hidden sm:flex items-center justify-center gap-3">
          <div className="relative w-8 h-8">
            <Image
              src="/assets/images/img_logo.png"
              alt="Thendral Booking Logo"
              fill
              className="object-contain"
            />
          </div>
          <span className="text-xl font-extrabold text-[#1677FF] tracking-tight">
            Thendral Booking
          </span>
        </div>

        {/* Main Login Card Container */}
        <div className="w-full bg-white sm:rounded-2xl sm:shadow-sm sm:border sm:border-slate-100 p-4 sm:p-8 flex flex-col items-center">
          {/* Top Illustration: Woman at smartphone login card */}
          <div className="relative w-full max-w-[190px] xs:max-w-[220px] sm:max-w-[270px] h-[150px] xs:h-[180px] sm:h-[230px] max-h-[24vh] sm:max-h-none mb-4 sm:mb-6 flex items-center justify-center">
            <Image
              src="/assets/images/illustration_login.png"
              alt="Welcome to Thendral Booking"
              fill
              priority
              className="object-contain"
            />
          </div>

          {/* Heading */}
          <h1 className="text-xl xs:text-2xl sm:text-[26px] font-bold text-slate-900 tracking-tight text-center mb-5 sm:mb-8">
            Welcome To Thendral Booking
          </h1>

        {/* Form Elements */}
        <div className="w-full space-y-4">
          {/* Mobile Input with Character Count */}
          <div>
            <div className="relative">
              <input
                type="tel"
                value={mobile}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, "");
                  if (value.length <= 10) {
                    setMobile(value);
                    if (error) setError("");
                  }
                }}
                onKeyDown={handleKeyDown}
                placeholder="Mobile number"
                maxLength={10}
                disabled={isLoading}
                className="w-full px-4 py-3.5 rounded-lg border border-slate-300 focus:border-[#1677FF] focus:ring-1 focus:ring-[#1677FF] outline-none text-base text-slate-900 placeholder:text-slate-400 bg-transparent transition disabled:opacity-50"
              />
            </div>
            <div className="flex justify-between items-center mt-1.5 px-0.5">
              {error ? (
                <p className="text-xs text-red-500 font-medium">{error}</p>
              ) : (
                <div />
              )}
              <span className="text-xs text-slate-400 font-medium ml-auto">
                {mobile.length}/10
              </span>
            </div>
          </div>

          {/* WhatsApp Primary Button */}
          <button
            onClick={handleWhatsAppLogin}
            disabled={!isValidNumber || isLoading}
            className={`w-full py-4 rounded-full font-medium text-base transition-all flex items-center justify-center gap-3 shadow-sm cursor-pointer ${
              isValidNumber && !isLoading
                ? "bg-[#1677FF] hover:bg-blue-600 active:scale-[0.99] text-white hover:shadow-md"
                : "bg-[#80B3FF] text-white cursor-not-allowed"
            }`}
          >
            {isLoading ? (
              <div className="flex items-center gap-2">
                <svg
                  className="animate-spin h-5 w-5 text-white"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                <span>Sending OTP...</span>
              </div>
            ) : (
              <>
                <div className="w-6 h-6 rounded-full bg-[#25D366] flex items-center justify-center text-white shrink-0 shadow-sm">
                  <svg
                    className="w-4 h-4 text-white"
                    viewBox="0 0 448 512"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M380.9 97.1C339 55.1 283.2 32 223.9 32c-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3L72 359.2l-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1 34.8 34.9 56.2 81.2 56.1 130.5 0 101.8-84.9 184.6-186.6 184.6zm101.2-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8-3.7 5.6-14.3 18-17.6 21.8-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7.9-6.9-.5-9.7-1.4-2.8-12.5-30.1-17.1-41.2-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2-3.7 0-9.7 1.4-14.8 6.9-5.1 5.6-19.4 19-19.4 46.3 0 27.3 19.9 53.7 22.6 57.4 2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z" />
                  </svg>
                </div>
                <span>Continue With WhatsApp</span>
              </>
            )}
          </button>
        </div>
      </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#1677FF]" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

