"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { FaWhatsapp } from "react-icons/fa";
import { sendOtp, resolveAuthenticatedUserRoute } from "@/lib/auth";
import { useAuthStore } from "@/store/authStore";

export default function LoginPage() {
  const [mobile, setMobile] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  // Auto-redirect to verified destination if already authenticated
  useEffect(() => {
    const checkAuth = async () => {
      const targetRoute = await resolveAuthenticatedUserRoute();
      if (targetRoute) {
        router.replace(targetRoute);
        return;
      }
    };
    if (useAuthStore.persist.hasHydrated()) {
      void checkAuth();
    } else {
      const unsub = useAuthStore.persist.onFinishHydration(() => {
        void checkAuth();
        unsub();
      });
    }
  }, [router]);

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
                  <FaWhatsapp className="w-4 h-4 text-white" />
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

