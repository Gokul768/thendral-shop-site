"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Image from "next/image";
import { verifyOtpSmart, sendOtp, clearTermsAccepted, setTermsAccepted } from "@/lib/auth";
import { getShopByUser } from "@/lib/api";
import { resolvePostLoginRoute } from "@/lib/post-otp-navigation";
import { FiRefreshCw } from "react-icons/fi";
import { useAuthStore } from "@/store/authStore";
import { useShopStore } from "@/store/shopStore";
import toast from "react-hot-toast";

function OtpVerificationForm() {
  const [otp, setOtp] = useState<string[]>(["", "", "", "", "", ""]);
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [mobile, setMobile] = useState("");
  const [timer, setTimer] = useState(30);
  const [canResend, setCanResend] = useState(false);
  const [isNewUser, setIsNewUser] = useState(false);

  const searchParams = useSearchParams();
  const router = useRouter();
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const hasShownToast = useRef(false);
  const isVerifyingRef = useRef(false);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    const mobileParam = searchParams.get("mobile");
    const newUserParam = searchParams.get("new");
    const sentParam = searchParams.get("sent");

    if (!mobileParam) {
      toast.error("Mobile number is required");
      router.replace("/login");
      return;
    }

    setMobile(mobileParam);
    const detectedNewUser = newUserParam === "1";
    setIsNewUser(detectedNewUser);

    if (sentParam === "1" && !hasShownToast.current) {
      toast.success(`OTP sent to ${mobileParam}`);
      hasShownToast.current = true;
    }
  }, [searchParams, router]);

  useEffect(() => {
    if (timer <= 0) {
      setCanResend(true);
      return;
    }

    const interval = setInterval(() => {
      setTimer((t) => t - 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [timer]);

  const handleVerify = async (otpValue?: string) => {
    // Atomic lock to guard against duplicate submissions (e.g. auto-submit + button click)
    if (isVerifyingRef.current) return;

    const otpString = otpValue || otp.join("");

    if (otpString.length !== 6) {
      toast.error("Please enter 6-digit OTP");
      return;
    }

    isVerifyingRef.current = true;
    setIsLoading(true);

    try {
      const result = await verifyOtpSmart(mobile, otpString, isNewUser);
      const { user, accessToken, refreshToken } = result;

      if (!user || !accessToken) {
        throw new Error("Authentication data incomplete");
      }

      useAuthStore.getState().setAuth(user, accessToken, refreshToken);

      let shop = null;
      if (!result.isNewUser) {
        try {
          shop = await getShopByUser(user.id);
        } catch {
          shop = null;
        }
      }

      if (resolvePostLoginRoute({ isNewUser: result.isNewUser, shop, userId: user.id }) === "/dashboard" && shop) {
        useShopStore.getState().setShop(shop);
        setTermsAccepted(user.id);
        toast.success("Welcome back!");
        router.replace("/dashboard");
        return;
      }

      clearTermsAccepted(user.id);
      useShopStore.getState().setShop(null);
      toast.success("OTP verified successfully!");
      router.replace("/terms");
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : (err as { message?: string })?.message ||
            "OTP verification failed. Please try again.";
      toast.error(message);
      setOtp(["", "", "", "", "", ""]);
      setTimeout(() => inputRefs.current[0]?.focus(), 10);
    } finally {
      setIsLoading(false);
      isVerifyingRef.current = false;
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    const cleanValue = value.replace(/\D/g, "");
    if (!cleanValue && value !== "") return;

    // Handle full 6-digit paste or autofill in any input
    if (cleanValue.length === 6) {
      const digits = cleanValue.split("");
      setOtp(digits);
      inputRefs.current[5]?.focus();
      handleVerify(cleanValue);
      return;
    }

    const singleDigit = cleanValue.slice(-1);
    const newOtp = [...otp];
    newOtp[index] = singleDigit;
    setOtp(newOtp);

    // Auto-advance to next input
    if (singleDigit && index < 5) {
      setTimeout(() => inputRefs.current[index + 1]?.focus(), 10);
    }

    // Auto-verify if all 6 digits are filled
    if (newOtp.every((d) => d !== "")) {
      handleVerify(newOtp.join(""));
    }
  };

  const handleKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace") {
      if (!otp[index] && index > 0) {
        const newOtp = [...otp];
        newOtp[index - 1] = "";
        setOtp(newOtp);
        setTimeout(() => inputRefs.current[index - 1]?.focus(), 10);
      }
    } else if (e.key === "Enter") {
      if (otp.every((d) => d !== "") && !isLoading) {
        handleVerify();
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").trim().replace(/\D/g, "");

    if (pasted.length === 6) {
      const digits = pasted.split("");
      setOtp(digits);
      setTimeout(() => inputRefs.current[5]?.focus(), 10);
      toast.success("OTP pasted successfully");
      handleVerify(pasted);
    } else {
      toast.error("Please paste a valid 6-digit OTP");
    }
  };

  const handleResendOtp = async () => {
    if (!canResend && timer > 0) {
      toast.error(`Please wait ${formatTime(timer)} before resending`);
      return;
    }

    setIsResending(true);

    try {
      const { isNewUser: newFlow } = await sendOtp(mobile);
      setIsNewUser(newFlow);

      setTimer(30);
      setCanResend(false);
      setOtp(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();

      toast.success(`OTP resent to ${mobile}`);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : (err as { message?: string })?.message || "Failed to resend OTP";
      toast.error(message);
    } finally {
      setIsResending(false);
    }
  };

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes.toString().padStart(2, "0")}:${remainingSeconds
      .toString()
      .padStart(2, "0")}`;
  };

  const handleChangeMobileNumber = () => {
    router.push("/login");
  };

  const isOtpComplete = otp.every((digit) => digit.trim() !== "");

  return (
    <main className="min-h-[100dvh] w-full bg-white text-slate-900 flex flex-col justify-start sm:justify-center items-center px-3.5 sm:px-6 lg:px-8 py-4 sm:py-10 pt-safe pb-safe px-safe overflow-y-auto safe-area-screen">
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

        {/* Main OTP Card Container */}
        <div className="w-full bg-white sm:rounded-2xl sm:shadow-sm sm:border sm:border-slate-100 p-4 sm:p-8 flex flex-col items-center">
          {/* Top Illustration: Young Man Leaning Against Phone */}
          <div className="relative w-full max-w-[190px] xs:max-w-[220px] sm:max-w-[270px] h-[150px] xs:h-[180px] sm:h-[230px] max-h-[24vh] sm:max-h-none mb-4 sm:mb-6 flex items-center justify-center">
            <Image
              src="/assets/images/illustration_otp.png"
              alt="OTP Verification"
              fill
              priority
              className="object-contain"
            />
          </div>

          {/* Heading & Subtitle */}
          <div className="w-full text-left mb-5 sm:mb-6">
            <h1 className="text-xl xs:text-2xl sm:text-[26px] font-bold text-slate-900 tracking-tight leading-snug">
              OTP Verification
            </h1>
            <p className="text-[14px] sm:text-base text-slate-800 font-normal mt-1.5 leading-relaxed">
              We have sent an OTP to your WhatsApp
            </p>
            <p className="text-[14px] sm:text-base text-slate-900 font-medium mt-0.5">
              {mobile || "••••••••••"}
            </p>
          </div>

          {/* 6 Underline OTP Inputs */}
          <div className="w-full mb-6 sm:mb-8">
            <div className="flex items-center justify-between gap-1.5 xs:gap-2 sm:gap-3">
              {otp.map((digit, index) => (
                <div key={index} className="flex-1 flex justify-center">
                  <input
                    ref={(el) => {
                      inputRefs.current[index] = el;
                    }}
                    type="text"
                    value={digit}
                    onChange={(e) => handleOtpChange(index, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(index, e)}
                    onPaste={index === 0 ? handlePaste : undefined}
                    maxLength={1}
                    inputMode="numeric"
                    disabled={isLoading}
                    autoFocus={index === 0}
                    className="w-full max-w-[42px] sm:max-w-[48px] pb-2 text-center text-xl xs:text-2xl sm:text-3xl font-bold text-slate-900 bg-transparent border-b-2 border-slate-900 focus:border-[#1677FF] outline-none transition disabled:opacity-50"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Full-Width Primary Blue Verify Button */}
          <button
            onClick={() => handleVerify()}
            disabled={isLoading || !isOtpComplete}
            className={`w-full py-3.5 sm:py-4 rounded-full font-medium text-base transition-all flex items-center justify-center shadow-sm cursor-pointer ${
              isOtpComplete && !isLoading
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
                <span>Verifying...</span>
              </div>
            ) : (
              <span>Verify OTP</span>
            )}
          </button>

          {/* Timer / Resend OTP Action */}
          <div className="w-full text-center mt-4">
            {timer > 0 ? (
              <span className="text-base font-semibold text-slate-800 tracking-wide">
                {formatTime(timer)}
              </span>
            ) : (
              <div className="text-sm sm:text-base text-slate-600 flex items-center justify-center gap-1.5">
                <span>Didn&apos;t receive the OTP?</span>
                <button
                  onClick={handleResendOtp}
                  disabled={isResending}
                  className="text-[#1677FF] hover:text-blue-700 font-semibold cursor-pointer transition flex items-center gap-1"
                >
                  {isResending ? (
                    <>
                      <FiRefreshCw className="animate-spin w-3.5 h-3.5" />
                      <span>Resending...</span>
                    </>
                  ) : (
                    <span>Resend</span>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Divider with 'Or' */}
          <div className="w-full relative flex items-center justify-center my-5 sm:my-6">
            <div className="border-t border-slate-200 w-full" />
            <span className="bg-white px-4 text-sm sm:text-base text-slate-400 font-normal">
              Or
            </span>
            <div className="border-t border-slate-200 w-full" />
          </div>

          {/* Change Mobile Number Link */}
          <div className="w-full text-center pb-2">
            <button
              onClick={handleChangeMobileNumber}
              className="text-[#1677FF] hover:text-blue-700 font-medium text-sm sm:text-base cursor-pointer transition hover:underline"
            >
              Change Mobile Number ?
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function OtpPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#1677FF]" />
        </div>
      }
    >
      <OtpVerificationForm />
    </Suspense>
  );
}