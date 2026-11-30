"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { FiArrowLeft } from "react-icons/fi";
import { isCapacitorAndroid } from "@/lib/platform";

export default function OnboardingBatteryOptimizationPage() {
  const router = useRouter();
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

  const handleAllowPermission = () => {
    // Navigates to Photo Library Access onboarding screen
    router.push("/onboarding/photo-library");
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-black text-white font-sans overflow-y-auto">
      {/* ─────────────────────────────────────────────────────────────
          TOP BAR WITH BACK BUTTON
      ───────────────────────────────────────────────────────────── */}
      <header className="pt-[calc(env(safe-area-inset-top,0px)+12px)] px-4 shrink-0">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="Go back to Notification Access"
          className="p-2 rounded-full text-white/80 hover:text-white hover:bg-white/10 active:bg-white/20 transition-colors cursor-pointer"
        >
          <FiArrowLeft className="w-5 h-5" />
        </button>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          CENTER GRAPHIC & TEXT (Matching UI Reference)
      ───────────────────────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-4 max-w-sm mx-auto text-center">
        {/* Exact Battery Optimization Graphic */}
        <div className="relative w-56 h-56 sm:w-64 sm:h-64 mb-6 flex items-center justify-center">
          <Image
            src="/assets/images/illustration_battery_optimization.png"
            alt="Battery Optimization Exception"
            width={240}
            height={240}
            className="object-contain drop-shadow-2xl"
            priority
          />
        </div>

        {/* Heading */}
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
          Battery Optimization Exception
        </h1>

        {/* Description */}
        <p className="text-xs sm:text-sm text-slate-400 leading-relaxed mt-3 max-w-[310px] mx-auto">
          Allowing this helps the app run smoothly in the background so you can receive customer requests and notifications without delay. This improves reliability and does not increase unnecessary battery usage.
        </p>
      </main>

      {/* ─────────────────────────────────────────────────────────────
          BOTTOM ACTION: Allow Permission Pill Button
      ───────────────────────────────────────────────────────────── */}
      <footer className="w-full max-w-md mx-auto px-6 pb-[calc(env(safe-area-inset-bottom,0px)+32px)] shrink-0">
        <button
          type="button"
          onClick={handleAllowPermission}
          className="w-full min-h-[50px] rounded-full bg-[#2563EB] hover:bg-[#1d4ed8] active:scale-[0.98] text-white font-bold text-sm sm:text-base shadow-lg shadow-blue-600/30 transition-all cursor-pointer flex items-center justify-center"
        >
          Allow Permission
        </button>
      </footer>
    </div>
  );
}
