"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { FiArrowLeft } from "react-icons/fi";
import { isCapacitorAndroid } from "@/lib/platform";

export default function OnboardingNextPlaceholderPage() {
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

  return (
    <div className="min-h-screen flex flex-col justify-between bg-black text-white font-sans p-6">
      <header className="pt-[calc(env(safe-area-inset-top,0px))]">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="Go back to Photo Library Access"
          className="p-2 rounded-full text-white/80 hover:text-white hover:bg-white/10 active:bg-white/20 transition-colors cursor-pointer"
        >
          <FiArrowLeft className="w-5 h-5" />
        </button>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center text-center max-w-sm mx-auto">
        <div className="w-16 h-16 rounded-2xl bg-blue-600/20 text-[#1677FF] border border-blue-500/30 flex items-center justify-center mb-4">
          <span className="text-2xl font-bold">7</span>
        </div>
        <h1 className="text-xl font-bold text-white">Next Onboarding Screen</h1>
        <p className="text-xs text-slate-400 mt-2">
          Temporary placeholder for the next onboarding screen.
        </p>
      </main>

      <footer className="pb-[calc(env(safe-area-inset-bottom,0px)+16px)]" />
    </div>
  );
}
