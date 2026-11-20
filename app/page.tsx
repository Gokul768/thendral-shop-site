"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { useAuthStore } from "@/store/authStore";
import { resolveAuthenticatedUserRoute } from "@/lib/auth";

export default function Home() {
    const router = useRouter();

    // 0. Auto-redirect to verified destination if user has an active session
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

    const [view, setView] = useState<"splash" | "slide1" | "slide2" | "slide3">("splash");
    const [isTransitioning, setIsTransitioning] = useState(false);

    // 1. Splash screen automatic timer: transitions to slide 1 after 1800ms
    useEffect(() => {
        if (view !== "splash") return;

        const timer = setTimeout(() => {
            setIsTransitioning(true);
            setTimeout(() => {
                setView("slide1");
                setIsTransitioning(false);
            }, 250);
        }, 1800);

        return () => clearTimeout(timer);
    }, [view]);

    const handleSkip = useCallback(() => {
        try {
            localStorage.setItem("thendral_onboarding_completed", "true");
        } catch { }
        router.push("/login");
    }, [router]);

    const goToSlide = (nextView: "slide1" | "slide2" | "slide3") => {
        setIsTransitioning(true);
        setTimeout(() => {
            setView(nextView);
            setIsTransitioning(false);
        }, 180);
    };

    return (
        <main className="min-h-[100dvh] w-full bg-white text-slate-900 flex flex-col justify-between overflow-x-hidden safe-area-screen">
            
            {/* ========================================================================= */}
            {/* VIEW 1: BRAND SPLASH SCREEN                                               */}
            {/* ========================================================================= */}
            {view === "splash" && (
                <div
                    onClick={() => goToSlide("slide1")}
                    className={`min-h-[100dvh] w-full flex flex-col justify-between items-center py-6 sm:py-8 px-4 sm:px-6 pt-safe pb-safe px-safe cursor-pointer select-none transition-opacity duration-300 overflow-y-auto ${
                        isTransitioning ? "opacity-0 scale-98" : "opacity-100 scale-100"
                    }`}
                >
                    {/* Top spacer for balanced vertical alignment */}
                    <div className="h-4 sm:h-8 shrink-0" />

                    {/* Centered Brand Mark */}
                    <div className="flex flex-col items-center justify-center my-auto py-4">
                        <div className="relative w-24 h-24 xs:w-28 xs:h-28 sm:w-32 sm:h-32 md:w-36 md:h-36 mb-4 sm:mb-5">
                            <Image
                                src="/assets/images/img_logo.png"
                                alt="Thendral Booking Logo"
                                fill
                                priority
                                className="object-contain"
                            />
                        </div>
                        <div className="text-center">
                            <h1 className="text-[28px] xs:text-[32px] sm:text-[38px] md:text-[44px] font-extrabold text-[#1677FF] tracking-tight leading-tight">
                                Thendral
                            </h1>
                            <h2 className="text-[28px] xs:text-[32px] sm:text-[38px] md:text-[44px] font-extrabold text-[#1677FF] tracking-tight leading-tight">
                                Booking
                            </h2>
                        </div>
                    </div>

                    {/* Bottom Trust Indicators: Fast, Easy, Trusted */}
                    <div className="w-full max-w-2xl mx-auto pt-4 sm:pt-8 pb-4 shrink-0">
                        <div className="flex items-center justify-around sm:justify-center gap-2 sm:gap-16 text-slate-500">
                            {/* Fast */}
                            <div className="flex items-center gap-1.5 sm:gap-2.5">
                                <div className="w-5 h-5 xs:w-6 xs:h-6 sm:w-7 sm:h-7 rounded-full bg-[#1677FF] flex items-center justify-center text-white shrink-0 shadow-sm">
                                    <svg className="w-3 h-3 sm:w-4 sm:h-4 fill-current" viewBox="0 0 24 24">
                                        <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                                    </svg>
                                </div>
                                <span className="text-xs sm:text-base font-medium tracking-wide">Fast</span>
                            </div>

                            {/* Easy */}
                            <div className="flex items-center gap-1.5 sm:gap-2.5">
                                <div className="w-5 h-5 xs:w-6 xs:h-6 sm:w-7 sm:h-7 flex items-center justify-center text-[#1677FF] shrink-0">
                                    <svg
                                        className="w-4 h-4 xs:w-5 xs:h-5 sm:w-6 sm:h-6"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2.5"
                                        viewBox="0 0 24 24"
                                    >
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 17l6-6 4 4 8-8" />
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M14 7h7v7" />
                                    </svg>
                                </div>
                                <span className="text-xs sm:text-base font-medium tracking-wide">Easy</span>
                            </div>

                            {/* Trusted */}
                            <div className="flex items-center gap-1.5 sm:gap-2.5">
                                <div className="w-5 h-5 xs:w-6 xs:h-6 sm:w-7 sm:h-7 rounded-full bg-[#1677FF] flex items-center justify-center text-white shrink-0 shadow-sm">
                                    <svg className="w-3 h-3 sm:w-4 sm:h-4 fill-current" viewBox="0 0 24 24">
                                        <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z" />
                                    </svg>
                                </div>
                                <span className="text-xs sm:text-base font-medium tracking-wide">Trusted</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ========================================================================= */}
            {/* VIEW 2: ONBOARDING SLIDE 1 (All Government E-Services)                    */}
            {/* ========================================================================= */}
            {view === "slide1" && (
                <div
                    className={`min-h-[100dvh] w-full flex flex-col justify-between transition-all duration-300 overflow-y-auto px-safe ${
                        isTransitioning ? "opacity-0 translate-x-3" : "opacity-100 translate-x-0"
                    }`}
                >
                    {/* Top Header */}
                    <header className="w-full max-w-7xl mx-auto px-4 sm:px-8 pt-5 sm:pt-6 pb-2 pt-safe flex items-center justify-between shrink-0">
                        <div className="flex items-center gap-2.5 sm:gap-3">
                            <div className="relative w-8 h-8 sm:w-9 sm:h-9">
                                <Image
                                    src="/assets/images/img_logo.png"
                                    alt="Thendral Booking Logo"
                                    fill
                                    className="object-contain"
                                />
                            </div>
                            <span className="text-lg sm:text-xl font-extrabold text-[#1677FF] tracking-tight hidden sm:inline-block">
                                Thendral Booking
                            </span>
                        </div>

                        <button
                            onClick={handleSkip}
                            className="text-sm sm:text-base font-medium text-slate-700 hover:text-black py-1.5 px-3 rounded-lg hover:bg-slate-100 transition cursor-pointer"
                        >
                            Skip
                        </button>
                    </header>

                    {/* Main Content Area: Responsive Grid */}
                    <div className="w-full max-w-6xl mx-auto px-4 sm:px-8 py-4 sm:py-6 md:py-12 flex-1 flex items-center justify-center">
                        <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 md:gap-12 lg:gap-20 items-center">
                            
                            {/* Illustration: Mobile Order 1 (Top), Desktop Order 2 (Right Side) */}
                            <div className="order-1 md:order-2 flex justify-center items-center">
                                <div className="relative w-full max-w-[240px] xs:max-w-[280px] sm:max-w-sm md:max-w-md lg:max-w-lg h-[190px] xs:h-[230px] sm:h-[300px] md:h-[360px] lg:h-[420px] max-h-[35vh] md:max-h-none">
                                    <Image
                                        src="/assets/images/illustration_gov_services.png"
                                        alt="All Government E-Services in One App"
                                        fill
                                        priority
                                        className="object-contain"
                                    />
                                </div>
                            </div>

                            {/* Content & Actions: Mobile Order 2 (Bottom), Desktop Order 1 (Left Side) */}
                            <div className="order-2 md:order-1 flex flex-col items-center md:items-start text-center md:text-left">
                                <h1 className="text-[20px] xs:text-[22px] sm:text-2xl md:text-3xl lg:text-4xl xl:text-[42px] font-bold md:font-extrabold text-slate-900 tracking-tight leading-snug md:leading-tight">
                                    All Government E-Services in One App
                                </h1>
                                <p className="mt-2.5 sm:mt-3 text-[13.5px] sm:text-base lg:text-lg text-slate-500 md:text-slate-600 leading-relaxed max-w-[320px] sm:max-w-md md:max-w-lg">
                                    Aadhaar, PAN, Voter ID, Passport &amp; more — no long queues, no stress.
                                </p>

                                {/* Pagination Dots: Dot 1 active */}
                                <div className="flex items-center justify-center md:justify-start gap-2 mt-5 sm:mt-6 md:mt-8 mb-5 sm:mt-6 md:mb-8">
                                    <span className="w-7 sm:w-8 h-2 rounded-full bg-slate-500 transition-all duration-300" />
                                    <span className="w-2 h-2 rounded-full bg-slate-300 transition-all duration-300" />
                                    <span className="w-2 h-2 rounded-full bg-slate-300 transition-all duration-300" />
                                </div>

                                {/* Primary Action Button */}
                                <div className="w-full md:w-auto">
                                    <button
                                        onClick={() => goToSlide("slide2")}
                                        className="w-full md:w-auto md:min-w-[220px] py-3.5 sm:py-4 px-8 sm:px-10 rounded-full bg-[#1677FF] hover:bg-blue-600 active:scale-[0.99] text-white font-medium text-[15px] sm:text-base shadow-sm hover:shadow-md transition-all flex items-center justify-center cursor-pointer"
                                    >
                                        Get Started
                                    </button>
                                </div>
                            </div>

                        </div>
                    </div>

                    <div className="h-4 sm:h-8 pb-safe shrink-0" />
                </div>
            )}

            {/* ========================================================================= */}
            {/* VIEW 3: ONBOARDING SLIDE 2 (Apply Anytime, From Anywhere)                 */}
            {/* ========================================================================= */}
            {view === "slide2" && (
                <div
                    className={`min-h-[100dvh] w-full flex flex-col justify-between transition-all duration-300 overflow-y-auto px-safe ${
                        isTransitioning ? "opacity-0 -translate-x-3" : "opacity-100 translate-x-0"
                    }`}
                >
                    {/* Top Header */}
                    <header className="w-full max-w-7xl mx-auto px-4 sm:px-8 pt-5 sm:pt-6 pb-2 pt-safe flex items-center justify-between shrink-0">
                        <div className="flex items-center gap-2.5 sm:gap-3">
                            <div className="relative w-8 h-8 sm:w-9 sm:h-9">
                                <Image
                                    src="/assets/images/img_logo.png"
                                    alt="Thendral Booking Logo"
                                    fill
                                    className="object-contain"
                                />
                            </div>
                            <span className="text-lg sm:text-xl font-extrabold text-[#1677FF] tracking-tight hidden sm:inline-block">
                                Thendral Booking
                            </span>
                        </div>

                        <button
                            onClick={handleSkip}
                            className="text-sm sm:text-base font-medium text-slate-700 hover:text-black py-1.5 px-3 rounded-lg hover:bg-slate-100 transition cursor-pointer"
                        >
                            Skip
                        </button>
                    </header>

                    {/* Main Content Area: Responsive Grid */}
                    <div className="w-full max-w-6xl mx-auto px-4 sm:px-8 py-4 sm:py-6 md:py-12 flex-1 flex items-center justify-center">
                        <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 md:gap-12 lg:gap-20 items-center">
                            
                            {/* Illustration: Mobile Order 1 (Top), Desktop Order 2 (Right Side) */}
                            <div className="order-1 md:order-2 flex justify-center items-center">
                                <div className="relative w-full max-w-[240px] xs:max-w-[280px] sm:max-w-sm md:max-w-md lg:max-w-lg h-[190px] xs:h-[230px] sm:h-[300px] md:h-[360px] lg:h-[420px] max-h-[35vh] md:max-h-none">
                                    <Image
                                        src="/assets/images/illustration_apply_anytime.png"
                                        alt="Apply Anytime, From Anywhere"
                                        fill
                                        priority
                                        className="object-contain"
                                    />
                                </div>
                            </div>

                            {/* Content & Actions: Mobile Order 2 (Bottom), Desktop Order 1 (Left Side) */}
                            <div className="order-2 md:order-1 flex flex-col items-center md:items-start text-center md:text-left">
                                <h1 className="text-[20px] xs:text-[22px] sm:text-2xl md:text-3xl lg:text-4xl xl:text-[42px] font-bold md:font-extrabold text-slate-900 tracking-tight leading-snug md:leading-tight">
                                    Apply Anytime, From Anywhere
                                </h1>
                                <p className="mt-2.5 sm:mt-3 text-[13.5px] sm:text-base lg:text-lg text-slate-500 md:text-slate-600 leading-relaxed max-w-[320px] sm:max-w-md md:max-w-lg">
                                    Submit documents, fill applications &amp; track progress online.
                                </p>

                                {/* Pagination Dots: Dot 2 active */}
                                <div className="flex items-center justify-center md:justify-start gap-2 mt-5 sm:mt-6 md:mt-8 mb-5 sm:mt-6 md:mb-8">
                                    <span className="w-2 h-2 rounded-full bg-slate-300 transition-all duration-300" />
                                    <span className="w-7 sm:w-8 h-2 rounded-full bg-slate-500 transition-all duration-300" />
                                    <span className="w-2 h-2 rounded-full bg-slate-300 transition-all duration-300" />
                                </div>

                                {/* Circular Back (<) and Next (>) Navigation Buttons */}
                                <div className="w-full flex items-center justify-between md:justify-start md:gap-6 px-1 sm:px-2 md:px-0">
                                    <button
                                        onClick={() => goToSlide("slide1")}
                                        aria-label="Previous Slide"
                                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#1677FF] hover:bg-blue-600 active:scale-95 text-white flex items-center justify-center shadow-sm hover:shadow-md transition-all cursor-pointer"
                                    >
                                        <FiChevronLeft className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.5]" />
                                    </button>

                                    <button
                                        onClick={() => goToSlide("slide3")}
                                        aria-label="Next to Slide 3"
                                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#1677FF] hover:bg-blue-600 active:scale-95 text-white flex items-center justify-center shadow-sm hover:shadow-md transition-all cursor-pointer"
                                    >
                                        <FiChevronRight className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.5]" />
                                    </button>
                                </div>
                            </div>

                        </div>
                    </div>

                    <div className="h-4 sm:h-8 pb-safe shrink-0" />
                </div>
            )}

            {/* ========================================================================= */}
            {/* VIEW 4: ONBOARDING SLIDE 3 (Fast & Reliable Support)                      */}
            {/* ========================================================================= */}
            {view === "slide3" && (
                <div
                    className={`min-h-[100dvh] w-full flex flex-col justify-between transition-all duration-300 overflow-y-auto px-safe ${
                        isTransitioning ? "opacity-0 -translate-x-3" : "opacity-100 translate-x-0"
                    }`}
                >
                    {/* Top Header */}
                    <header className="w-full max-w-7xl mx-auto px-4 sm:px-8 pt-5 sm:pt-6 pb-2 pt-safe flex items-center justify-between shrink-0">
                        <div className="flex items-center gap-2.5 sm:gap-3">
                            <div className="relative w-8 h-8 sm:w-9 sm:h-9">
                                <Image
                                    src="/assets/images/img_logo.png"
                                    alt="Thendral Booking Logo"
                                    fill
                                    className="object-contain"
                                />
                            </div>
                            <span className="text-lg sm:text-xl font-extrabold text-[#1677FF] tracking-tight hidden sm:inline-block">
                                Thendral Booking
                            </span>
                        </div>

                        <button
                            onClick={handleSkip}
                            className="text-sm sm:text-base font-medium text-slate-700 hover:text-black py-1.5 px-3 rounded-lg hover:bg-slate-100 transition cursor-pointer"
                        >
                            Skip
                        </button>
                    </header>

                    {/* Main Content Area: Responsive Grid */}
                    <div className="w-full max-w-6xl mx-auto px-4 sm:px-8 py-4 sm:py-6 md:py-12 flex-1 flex items-center justify-center">
                        <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 md:gap-12 lg:gap-20 items-center">
                            
                            {/* Illustration: Mobile Order 1 (Top), Desktop Order 2 (Right Side) */}
                            <div className="order-1 md:order-2 flex justify-center items-center">
                                <div className="relative w-full max-w-[240px] xs:max-w-[280px] sm:max-w-sm md:max-w-md lg:max-w-lg h-[190px] xs:h-[230px] sm:h-[300px] md:h-[360px] lg:h-[420px] max-h-[35vh] md:max-h-none">
                                    <Image
                                        src="/assets/images/illustration_support.png"
                                        alt="Fast & Reliable Support"
                                        fill
                                        priority
                                        className="object-contain"
                                    />
                                </div>
                            </div>

                            {/* Content & Actions: Mobile Order 2 (Bottom), Desktop Order 1 (Left Side) */}
                            <div className="order-2 md:order-1 flex flex-col items-center md:items-start text-center md:text-left">
                                <h1 className="text-[20px] xs:text-[22px] sm:text-2xl md:text-3xl lg:text-4xl xl:text-[42px] font-bold md:font-extrabold text-slate-900 tracking-tight leading-snug md:leading-tight">
                                    Fast &amp; Reliable Support
                                </h1>
                                <p className="mt-2.5 sm:mt-3 text-[13.5px] sm:text-base lg:text-lg text-slate-500 md:text-slate-600 leading-relaxed max-w-[320px] sm:max-w-md md:max-w-lg">
                                    Real-time status tracking with expert help when needed.
                                </p>

                                {/* Pagination Dots: Dot 3 active */}
                                <div className="flex items-center justify-center md:justify-start gap-2 mt-5 sm:mt-6 md:mt-8 mb-5 sm:mt-6 md:mb-8">
                                    <span className="w-2 h-2 rounded-full bg-slate-300 transition-all duration-300" />
                                    <span className="w-2 h-2 rounded-full bg-slate-300 transition-all duration-300" />
                                    <span className="w-7 sm:w-8 h-2 rounded-full bg-slate-500 transition-all duration-300" />
                                </div>

                                {/* Circular Back (<) and Next (>) to Login Navigation Buttons */}
                                <div className="w-full flex items-center justify-between md:justify-start md:gap-6 px-1 sm:px-2 md:px-0">
                                    <button
                                        onClick={() => goToSlide("slide2")}
                                        aria-label="Previous Slide"
                                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#1677FF] hover:bg-blue-600 active:scale-95 text-white flex items-center justify-center shadow-sm hover:shadow-md transition-all cursor-pointer"
                                    >
                                        <FiChevronLeft className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.5]" />
                                    </button>

                                    <button
                                        onClick={handleSkip}
                                        aria-label="Finish Onboarding / Go to Login"
                                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#1677FF] hover:bg-blue-600 active:scale-95 text-white flex items-center justify-center shadow-sm hover:shadow-md transition-all cursor-pointer"
                                    >
                                        <FiChevronRight className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.5]" />
                                    </button>
                                </div>
                            </div>

                        </div>
                    </div>

                    <div className="h-4 sm:h-8 pb-safe shrink-0" />
                </div>
            )}

        </main>
    );
}
