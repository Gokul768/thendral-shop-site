"use client";

import { useState, useEffect, useMemo, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { FiArrowLeft } from "react-icons/fi";
import { useAuthStore } from "@/store/authStore";
import { useShopStore } from "@/store/shopStore";
import { registerUserAndShop, hasAcceptedTerms } from "@/lib/auth";
import { hasOwnShop } from "@/lib/post-otp-navigation";
import api, { getShopByUser } from "@/lib/api";
import { isCapacitorAndroid } from "@/lib/platform";
import toast from "react-hot-toast";
import { ENDPOINTS } from "@/lib/endpoints";

function debounce<T extends (...args: string[]) => void>(fn: T, delay: number) {
  let timer: number;
  return (...args: Parameters<T>) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), delay);
  };
}

function generateUUID(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

interface AutocompletePrediction {
  description: string;
  place_id?: string;
  [key: string]: unknown;
}

function parseCoordinate(value: unknown): number | null {
  let raw: unknown = value;
  if (typeof raw === "function") {
    try {
      raw = (raw as () => unknown)();
    } catch {
      return null;
    }
  }
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string" && raw.trim()) {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function readGeocodeLocation(payload: unknown): { lat: number; lng: number } | null {
  const root = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null;
  if (!root) return null;
  const inner =
    root.data && typeof root.data === "object" && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : root;
  const results = Array.isArray(inner.results)
    ? inner.results
    : Array.isArray(root.results)
      ? root.results
      : [];
  const first = results[0] && typeof results[0] === "object" ? (results[0] as Record<string, unknown>) : null;
  const geometry = first?.geometry && typeof first.geometry === "object" ? (first.geometry as Record<string, unknown>) : null;
  const location = geometry?.location && typeof geometry.location === "object" ? (geometry.location as Record<string, unknown>) : null;
  const lat = parseCoordinate(location?.lat);
  const lng = parseCoordinate(location?.lng);
  if (lat === null || lng === null) return null;
  return { lat, lng };
}

function readPlacePredictions(payload: unknown): AutocompletePrediction[] {
  const root = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null;
  if (!root) return [];
  const inner =
    root.data && typeof root.data === "object" && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : root;
  const list = Array.isArray(inner.predictions)
    ? inner.predictions
    : Array.isArray(root.predictions)
      ? root.predictions
      : [];
  return list.filter((item): item is AutocompletePrediction => Boolean(item && typeof item === "object"));
}

function isAlreadyRegisteredError(err: unknown): boolean {
  if (!err) return false;
  const axiosErr = err as {
    response?: {
      status?: number;
      data?: {
        message?: string | string[] | { message?: string };
        error?: string;
        success?: boolean;
      };
    };
    message?: string;
  };

  const rawMessages: string[] = [];
  const dataMsg = axiosErr.response?.data?.message;
  if (typeof dataMsg === "string") {
    rawMessages.push(dataMsg);
  } else if (Array.isArray(dataMsg)) {
    rawMessages.push(...dataMsg.filter((m): m is string => typeof m === "string"));
  } else if (dataMsg && typeof dataMsg === "object") {
    const nested = (dataMsg as { message?: string }).message;
    if (typeof nested === "string") rawMessages.push(nested);
  }
  const dataErr = axiosErr.response?.data?.error;
  if (typeof dataErr === "string") rawMessages.push(dataErr);
  if (typeof axiosErr.message === "string") rawMessages.push(axiosErr.message);

  const combined = rawMessages.join(" ").toLowerCase();
  return (
    combined.includes("already exist") ||
    combined.includes("already registered") ||
    combined.includes("number already") ||
    combined.includes("user already") ||
    combined.includes("mobile already") ||
    combined.includes("phone already") ||
    combined.includes("duplicate") ||
    axiosErr.response?.status === 409
  );
}

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, accessToken } = useAuthStore();
  const mobileFromOtp = searchParams.get("mobile") || "";
  const [sessionToken] = useState(generateUUID);
  const hasCheckedProfileRef = useRef(false);

  const activeMobile = user?.mobile_number || mobileFromOtp;

  const [form, setForm] = useState({
    user_name: user?.name || "",
    user_email_id: user?.email_id || "",
    shop_name: "",
    shop_address: "",
    shop_mobile_number: user?.mobile_number || mobileFromOtp || "",
  });

  const handleNavigateToLogin = (customMobile?: string) => {
    const targetMobile =
      customMobile ||
      form.shop_mobile_number.trim() ||
      activeMobile ||
      user?.mobile_number ||
      mobileFromOtp ||
      "";
    useAuthStore.getState().logout();
    if (targetMobile) {
      router.push(`/login?mobile=${encodeURIComponent(targetMobile)}`);
    } else {
      router.push("/login");
    }
  };

  // Sync user details and mobile once auth store hydrates
  useEffect(() => {
    if (activeMobile && !form.shop_mobile_number) {
      setForm((prev) => ({
        ...prev,
        shop_mobile_number: activeMobile,
        user_name: prev.user_name || user?.name || "",
        user_email_id: prev.user_email_id || user?.email_id || "",
      }));
    }
  }, [activeMobile, user]);

  const [shopLat, setShopLat] = useState<number | null>(null);
  const [shopLng, setShopLng] = useState<number | null>(null);
  const [suggestions, setSuggestions] = useState<AutocompletePrediction[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const verifiedAddressRef = useRef("");

  // Wait for persisted auth before any redirect. Do not depend on `user` —
  // checkUserProfile writes the store and would retrigger this effect.
  useEffect(() => {
    let cancelled = false;

    const waitForAuthHydration = () =>
      new Promise<void>((resolve) => {
        if (useAuthStore.persist.hasHydrated()) {
          resolve();
          return;
        }
        const unsub = useAuthStore.persist.onFinishHydration(() => {
          unsub();
          resolve();
        });
      });

    const runGuard = async () => {
      await waitForAuthHydration();
      if (cancelled) return;
      setIsHydrated(true);

      const session = useAuthStore.getState();
      if (!session.accessToken || !session.user?.id) {
        toast.error("Access denied. Please login first.");
        router.replace("/login");
        return;
      }

      if (!hasAcceptedTerms(session.user.id)) {
        router.replace("/terms");
        return;
      }

      if (hasCheckedProfileRef.current) return;
      hasCheckedProfileRef.current = true;

      let shop = useShopStore.getState().shop;
      if (!hasOwnShop(shop, session.user.id)) {
        try {
          shop = await getShopByUser(session.user.id);
          if (shop) {
            useShopStore.getState().setShop(shop);
          }
        } catch {
          shop = null;
        }
      }
      if (cancelled) return;
      // Allow Dashboard navigation only when the logged-in user has a valid registered shop.
      if (hasOwnShop(shop, session.user.id)) {
        router.replace("/dashboard");
      }
    };

    void runGuard();
    return () => {
      cancelled = true;
    };
  }, [router]);

  /* ───────────────────── Input Handlers ───────────────────── */
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  /* ───────────────────── Address Autocomplete (DEBOUNCED) ───────────────────── */
  const fetchAutocomplete = useMemo(
    () =>
      debounce(async (query: string) => {
        const mapsUserId = useAuthStore.getState().user?.id;
        if (query.length < 10 || !mapsUserId) {
          setSuggestions([]);
          setShowSuggestions(false);
          return;
        }
        try {
          const { data } = await api.get(ENDPOINTS.MAPS.PLACE, {
            params: {
              id: mapsUserId,
              query,
              session_token: sessionToken,
            },
          });
          const preds = readPlacePredictions(data);
          setSuggestions(preds);
          setShowSuggestions(preds.length > 0);
        } catch (err) {
          console.error("Autocomplete error:", err);
          setSuggestions([]);
          setShowSuggestions(false);
        }
      }, 400),
    [sessionToken]
  );

  const handleAddressChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setForm((prev) => ({ ...prev, shop_address: value }));
    if (value.trim() !== verifiedAddressRef.current.trim()) {
      setShopLat(null);
      setShopLng(null);
    }
    if (value.trim().length < 10) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    fetchAutocomplete(value.trim());
  };

  /* ───────────────────── Select Suggestion ───────────────────── */
  const selectSuggestion = async (item: AutocompletePrediction) => {
    const mapsUserId = useAuthStore.getState().user?.id;
    if (!mapsUserId) {
      toast.error("Session expired. Please login again.");
      return;
    }

    const businessName = form.shop_name.trim();
    const baseAddress = item.description;
    const finalAddress = businessName
      ? `${businessName}, ${baseAddress}`
      : baseAddress;
    setForm((prev) => ({ ...prev, shop_address: finalAddress }));
    setShowSuggestions(false);
    setSuggestions([]);
    try {
      const { data } = await api.get(ENDPOINTS.MAPS.GEOCODE, {
        params: {
          id: mapsUserId,
          address: baseAddress,
        },
      });
      const location = readGeocodeLocation(data);
      if (location) {
        setShopLat(location.lat);
        setShopLng(location.lng);
        verifiedAddressRef.current = finalAddress;
        toast.success("Valid shop address selected");
      } else {
        setShopLat(null);
        setShopLng(null);
        verifiedAddressRef.current = "";
        toast.error("Coordinates not found for this address");
      }
    } catch (err) {
      console.error("Geocode error:", err);
      setShopLat(null);
      setShopLng(null);
      verifiedAddressRef.current = "";
      toast.error("Failed to validate location");
    }
  };

  const isFormValid = () =>
    Boolean(
      form.user_name.trim() &&
      form.user_email_id.includes("@") &&
      form.shop_name.trim() &&
      (form.shop_mobile_number.trim() || activeMobile) &&
      form.shop_address.trim().length >= 10 &&
      shopLat !== null &&
      shopLng !== null &&
      Number.isFinite(shopLat) &&
      Number.isFinite(shopLng)
    );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid()) {
      toast.error("Please fill in all mandatory fields correctly");
      return;
    }

    if (isLoading) return;
    setIsLoading(true);

    let lat = shopLat !== null ? Number(shopLat) : null;
    let lng = shopLng !== null ? Number(shopLng) : null;
    const mapsUserId = useAuthStore.getState().user?.id;

    if ((lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng)) && mapsUserId) {
      if (form.shop_address.trim().length < 10) {
        toast.error("Please enter a detailed shop address (at least 10 characters)");
        setIsLoading(false);
        return;
      }

      try {
        const { data } = await api.get(ENDPOINTS.MAPS.GEOCODE, {
          params: {
            id: mapsUserId,
            address: form.shop_address.trim(),
          },
        });
        const location = readGeocodeLocation(data);
        if (location) {
          lat = location.lat;
          lng = location.lng;
          setShopLat(lat);
          setShopLng(lng);
          verifiedAddressRef.current = form.shop_address.trim();
        } else {
          toast.error("Could not find coordinates for this address. Please select from the suggestions.");
          setIsLoading(false);
          return;
        }
      } catch {
        toast.error("Failed to validate address location. Please select from the suggestions.");
        setIsLoading(false);
        return;
      }
    }

    if (lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      toast.error("Could not find coordinates for this address. Please select from the suggestions.");
      setIsLoading(false);
      return;
    }

    try {
      const targetMobile = form.shop_mobile_number.trim() || activeMobile;
      const payload = {
        user_name: form.user_name.trim(),
        user_mobile_number: targetMobile,
        user_email_id: form.user_email_id.trim(),
        shop_name: form.shop_name.trim(),
        shop_mobile_number: targetMobile,
        shop_address: form.shop_address.trim(),
        shop_latitude: lat,
        shop_longitude: lng,
      };

      const result = await registerUserAndShop(payload);
      const verifiedShop = result?.shop || useShopStore.getState().shop;
      const ownerId = mapsUserId || targetMobile;

      if (!hasOwnShop(verifiedShop, mapsUserId)) {
        throw new Error("Shop registration could not be confirmed. Please try again.");
      }

      toast.success("Profile saved successfully!");
      if (isCapacitorAndroid()) {
        router.replace("/onboarding/disclaimer");
      } else {
        router.replace("/dashboard");
      }
    } catch (err: unknown) {
      if (isAlreadyRegisteredError(err)) {
        const targetMobile = form.shop_mobile_number.trim() || activeMobile;
        toast.error("This mobile number is already registered. Redirecting to login...", {
          duration: 3500,
        });
        handleNavigateToLogin(targetMobile);
        return;
      }

      const message =
        err instanceof Error
          ? err.message
          : (err as { message?: string })?.message || "Registration failed. Please check the details.";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isHydrated || !accessToken || !user || !hasAcceptedTerms(user.id)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-slate-950">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#1677FF]" />
      </div>
    );
  }

  return (
    <main className="min-h-[100dvh] w-full bg-white text-slate-900 flex flex-col justify-start sm:justify-center items-center px-4 py-4 sm:py-10 sm:px-6 lg:px-8 pt-safe pb-safe px-safe overflow-y-auto safe-area-screen">
      <div className="w-full max-w-md lg:max-w-lg my-auto flex flex-col items-center">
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

        {/* Main Form Container */}
        <div className="w-full bg-white sm:rounded-2xl sm:shadow-sm sm:border sm:border-slate-100 p-4 sm:p-8">
          {/* Back to Login Header */}
          <div className="w-full flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
            <button
              type="button"
              onClick={() => handleNavigateToLogin()}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-500 hover:text-[#1677FF] transition-colors py-1 cursor-pointer"
            >
              <FiArrowLeft className="w-4 h-4" />
              <span>Back to Login</span>
            </button>
            {(form.shop_mobile_number.trim() || activeMobile) && (
              <span className="text-xs font-semibold text-[#1677FF] bg-blue-50 px-2.5 py-1 rounded-full">
                {form.shop_mobile_number.trim() || activeMobile}
              </span>
            )}
          </div>

          {/* Figma Heading & Subtitle */}
          <div className="mb-5 sm:mb-6">
            <h1 className="text-xl xs:text-2xl sm:text-[28px] font-bold text-slate-900 tracking-tight leading-snug">
              To Continue
            </h1>
            <p className="text-xs sm:text-base text-slate-400 font-normal mt-1">
              Please enter the Mandatory fields
            </p>
          </div>

        <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
          {/* 1. Mobile Number */}
          <div>
            <label className="block text-[15px] font-medium text-slate-500 mb-1.5">
              Mobile Number
            </label>
            <input
              type="tel"
              name="shop_mobile_number"
              value={form.shop_mobile_number}
              onChange={(e) => {
                const val = e.target.value.replace(/\D/g, "").slice(0, 10);
                setForm((prev) => ({ ...prev, shop_mobile_number: val }));
              }}
              placeholder="10-digit mobile number"
              maxLength={10}
              disabled={isLoading}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-[#1677FF] focus:ring-1 focus:ring-[#1677FF] outline-none text-slate-900 bg-white transition text-base"
            />
          </div>

          {/* 2. User Name */}
          <div>
            <label className="block text-[15px] font-medium text-slate-500 mb-1.5">
              User Name
            </label>
            <input
              type="text"
              name="user_name"
              value={form.user_name}
              onChange={handleChange}
              placeholder=""
              required
              disabled={isLoading}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-[#1677FF] focus:ring-1 focus:ring-[#1677FF] outline-none text-slate-900 bg-white transition text-base"
            />
          </div>

          {/* 2. Email ID */}
          <div>
            <label className="block text-[15px] font-medium text-slate-500 mb-1.5">
              Email ID
            </label>
            <input
              type="email"
              name="user_email_id"
              value={form.user_email_id}
              onChange={handleChange}
              placeholder=""
              required
              disabled={isLoading}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-[#1677FF] focus:ring-1 focus:ring-[#1677FF] outline-none text-slate-900 bg-white transition text-base"
            />
          </div>

          {/* 3. Shop Name */}
          <div>
            <label className="block text-[15px] font-medium text-slate-500 mb-1.5">
              Shop Name
            </label>
            <input
              type="text"
              name="shop_name"
              value={form.shop_name}
              onChange={handleChange}
              placeholder=""
              required
              disabled={isLoading}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-[#1677FF] focus:ring-1 focus:ring-[#1677FF] outline-none text-slate-900 bg-white transition text-base"
            />
          </div>

          {/* 4. Shop Address with GPS Crosshair Icon */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[15px] font-medium text-slate-500">
                Shop Address
              </label>
              <div className="flex items-center gap-1 text-[#1677FF]">
                <Image
                  src="/assets/icons/ic_gps.svg"
                  alt="GPS"
                  width={20}
                  height={20}
                  className="w-5 h-5"
                />
              </div>
            </div>

            <div className="relative">
              <textarea
                name="shop_address"
                value={form.shop_address}
                onChange={handleAddressChange}
                placeholder=""
                required
                rows={4}
                disabled={isLoading}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-[#1677FF] focus:ring-1 focus:ring-[#1677FF] outline-none text-slate-900 bg-white transition text-base resize-none min-h-[110px]"
              />

              {/* Verified Geocode Status Indicator */}
              {shopLat !== null && shopLng !== null && (
                <div className="mt-1 flex items-center gap-1.5 text-xs text-green-600 font-medium">
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span>Address verified on map</span>
                </div>
              )}

              {/* Google Maps Predictions Dropdown */}
              {showSuggestions && suggestions.length > 0 && (
                <ul className="absolute z-20 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-56 overflow-auto divide-y divide-slate-100">
                  {suggestions.map((item, index) => (
                    <li
                      key={index}
                      className="px-4 py-3 hover:bg-slate-50 cursor-pointer text-sm text-slate-800 transition"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        void selectSuggestion(item);
                      }}
                    >
                      <div className="font-semibold text-slate-900">
                        {form.shop_name || "Shop Location"}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {item.description}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* 5. Full-Width Primary Blue Submit Button */}
          <div className="pt-2 sm:pt-4">
            <button
              type="submit"
              disabled={isLoading || !isFormValid()}
              className={`w-full py-4 rounded-full font-medium text-base transition-all flex items-center justify-center cursor-pointer shadow-sm ${
                !isLoading && isFormValid()
                  ? "bg-[#1677FF] hover:bg-blue-600 active:scale-[0.99] text-white hover:shadow-md"
                  : "bg-[#1677FF]/60 text-white cursor-not-allowed"
              }`}
            >
              {isLoading ? (
                <div className="flex items-center gap-2">
                  <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  <span>Submitting...</span>
                </div>
              ) : (
                <span>Submit</span>
              )}
            </button>
          </div>

          {/* Already have an account? Login */}
          <div className="mt-4 sm:mt-5 text-center">
            <p className="text-sm text-slate-500">
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => handleNavigateToLogin()}
                className="font-bold text-[#1677FF] hover:underline cursor-pointer ml-1"
              >
                Login
              </button>
            </p>
          </div>
        </form>
      </div>
      </div>
    </main>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#1677FF]" />
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
