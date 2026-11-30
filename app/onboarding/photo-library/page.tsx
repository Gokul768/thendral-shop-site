"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { FiArrowLeft } from "react-icons/fi";
import { isCapacitorAndroid } from "@/lib/platform";

export default function OnboardingPhotoLibraryPage() {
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

  const handleProceed = () => {
    // Navigates to next onboarding route placeholder
    router.push("/onboarding/next");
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
          aria-label="Go back to Battery Optimization"
          className="p-2 rounded-full text-white/80 hover:text-white hover:bg-white/10 active:bg-white/20 transition-colors cursor-pointer"
        >
          <FiArrowLeft className="w-5 h-5" />
        </button>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          CENTER GRAPHIC & TEXT (Matching UI Reference)
      ───────────────────────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-4 max-w-sm mx-auto text-center">
        {/* Exact Photo Library Access Graphic */}
        <div className="relative w-56 h-56 sm:w-64 sm:h-64 mb-6 flex items-center justify-center">
          <Image
            src="/assets/images/illustration_photo_library.png"
            alt="Photo Library Access"
            width={240}
            height={240}
            className="object-contain drop-shadow-2xl"
            priority
          />
        </div>

        {/* Heading */}
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
          Photo Library Access
        </h1>

        {/* Description */}
        <p className="text-xs sm:text-sm text-slate-400 leading-relaxed mt-3 max-w-[310px] mx-auto">
          This permission allows you to upload required documents or service images from your photo library. Photos are accessed only when you choose to upload and are not used otherwise.
        </p>
      </main>

      {/* ─────────────────────────────────────────────────────────────
          BOTTOM ACTIONS: Allow Permission + Maybe Later Pill Buttons
      ───────────────────────────────────────────────────────────── */}
      <footer className="w-full max-w-md mx-auto px-6 pb-[calc(env(safe-area-inset-bottom,0px)+32px)] shrink-0 space-y-3">
        <button
          type="button"
          onClick={handleProceed}
          className="w-full min-h-[50px] rounded-full bg-[#2563EB] hover:bg-[#1d4ed8] active:scale-[0.98] text-white font-bold text-sm sm:text-base shadow-lg shadow-blue-600/30 transition-all cursor-pointer flex items-center justify-center"
        >
          Allow Permission
        </button>

        <button
          type="button"
          onClick={handleProceed}
          className="w-full min-h-[48px] rounded-full bg-[#182338] hover:bg-[#1e2c45] active:scale-[0.98] text-slate-300 hover:text-white font-semibold text-sm transition-all cursor-pointer flex items-center justify-center border border-white/5"
        >
          Maybe Later
        </button>
      </footer>
    </div>
  );
}
