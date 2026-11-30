"use client";

import { useState, useEffect, useMemo } from "react";
import { useAuthStore } from "@/store/authStore";
import { useShopStore } from "@/store/shopStore";
import {
  reverseGeocode,
  updateShop,
  updateUserProfile,
  getAuthMe,
  getAuthSessions,
  revokeAuthSession,
  UserSession,
  performServerLogout,
  getShopBankDetails,
} from "@/lib/api";
import { ShopBankDetails } from "@/types/wallet";
import toast from "react-hot-toast";
import api from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";
import {
  FiSun,
  FiMoon,
  FiMail,
  FiPhone,
  FiCheck,
  FiLoader,
  FiChevronDown,
  FiExternalLink,
  FiMapPin,
  FiNavigation,
  FiLock,
  FiShield,
  FiArrowRight,
  FiKey,
  FiLogOut,
  FiEdit2,
  FiX,
  FiRefreshCw,
} from "react-icons/fi";
import {
  Building2,
  CreditCard,
  Headphones,
  CheckCircle2,
  Monitor,
  Smartphone,
} from "lucide-react";
import { useTheme } from "next-themes";
import dynamic from "next/dynamic";

const ShopOperationsPanel = dynamic(() => import("@/components/dashboard/ShopOperationsPanel"), {
  ssr: false,
});
const ShopReferralPanel = dynamic(() => import("@/components/dashboard/ShopReferralPanel"), {
  ssr: false,
});

function debounce<Args extends unknown[]>(fn: (...args: Args) => void, delay: number) {
  let timer: number;
  return (...args: Args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), delay);
  };
}

interface SuggestionItem {
  description: string;
  [key: string]: unknown;
}

const generateSessionToken = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `sess_${Math.random().toString(36).slice(2)}_${Date.now()}`;

interface StructuredAddress {
  doorNo: string;
  street: string;
  locality: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
}

function parseAddressString(addr: string): StructuredAddress {
  if (!addr) {
    return {
      doorNo: "",
      street: "",
      locality: "",
      city: "",
      district: "",
      state: "",
      pincode: "",
    };
  }

  const parts = addr.split(",").map((p) => p.trim()).filter(Boolean);

  // Heuristic extraction of 6-digit Indian postal code
  const pinMatch = addr.match(/\b\d{6}\b/);
  const pincode = pinMatch ? pinMatch[0] : "";

  return {
    doorNo: parts[0] || "",
    street: parts[1] || "",
    locality: parts[2] || "",
    city: parts[3] || "",
    district: parts[4] || "",
    state: parts[5] || "",
    pincode: pincode,
  };
}

const EMPTY_BANK_TOKENS = new Set([
  "",
  "-",
  "—",
  "--",
  "n/a",
  "na",
  "null",
  "undefined",
  "none",
  "not provided",
  "not available",
]);

function displayBankValue(value?: string): string {
  const trimmed = (value || "").trim();
  if (EMPTY_BANK_TOKENS.has(trimmed.toLowerCase())) return "";
  return trimmed;
}

function maskAccountNumber(accountNumber?: string): string {
  const num = displayBankValue(accountNumber);
  if (!num) return "—";
  if (num.length <= 4) return "••••";
  return `•••• ${num.slice(-4)}`;
}

function hasProfileBankDetails(details: ShopBankDetails | null | undefined): boolean {
  if (!details) return false;
  return Boolean(
    displayBankValue(details.bank_account_holder_name) ||
      displayBankValue(details.bank_account_number) ||
      displayBankValue(details.bank_ifsc_code) ||
      displayBankValue(details.bank_name) ||
      displayBankValue(details.upi_id) ||
      displayBankValue(details.gpay_number)
  );
}

function ProfileBankFields({
  details,
  loading,
  columns = "two",
}: {
  details: ShopBankDetails | null;
  loading: boolean;
  columns?: "one" | "two";
}) {
  if (loading) {
    return (
      <div className="py-4 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
        <FiLoader className="w-3.5 h-3.5 animate-spin text-[#1677FF]" />
        <span>Loading bank details...</span>
      </div>
    );
  }

  if (!hasProfileBankDetails(details)) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/40 px-3 py-4 text-center">
        <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
          No bank account details saved
        </p>
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
          Add or edit the account from Wallet. Profile only displays the saved details.
        </p>
      </div>
    );
  }

  const rows: Array<[string, string, boolean]> = [
    ["Account Holder Name", displayBankValue(details?.bank_account_holder_name) || "—", false],
    ["Account Number", maskAccountNumber(details?.bank_account_number), true],
    ["IFSC Code", displayBankValue(details?.bank_ifsc_code) || "—", true],
    ["Bank Name", displayBankValue(details?.bank_name) || "—", false],
    ["UPI ID", displayBankValue(details?.upi_id) || "—", true],
    ["GPay Number", displayBankValue(details?.gpay_number) || "—", true],
  ];

  return (
    <div className={columns === "one" ? "grid grid-cols-1 gap-3" : "grid grid-cols-2 gap-y-4 gap-x-4"}>
      {rows.map(([label, value, mono]) => (
        <div key={label} className="min-w-0">
          <p className="text-xs font-medium text-slate-400 mb-0.5">{label}</p>
          <p
            className={`text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 break-all ${
              mono ? "font-mono" : ""
            }`}
          >
            {value}
          </p>
        </div>
      ))}
    </div>
  );
}

function buildAddressString(parts: StructuredAddress): string {
  return [
    parts.doorNo,
    parts.street,
    parts.locality,
    parts.city,
    parts.district,
    parts.state,
    parts.pincode,
  ]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(", ");
}

export default function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const shop = useShopStore((s) => s.shop);
  const fetchShopByUser = useShopStore((s) => s.fetchShopByUser);

  const [sessionToken] = useState(generateSessionToken);
  const [loading, setLoading] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  // Form State
  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [addrParts, setAddrParts] = useState<StructuredAddress>({
    doorNo: "",
    street: "",
    locality: "",
    city: "",
    district: "",
    state: "",
    pincode: "",
  });
  const [fullAddress, setFullAddress] = useState("");

  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  // Theme support
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  // Security Information Modal
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  // Active Sessions State (GET /v2/auth/sessions)
  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState<boolean>(true);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);
  const [bankDetails, setBankDetails] = useState<ShopBankDetails | null>(null);
  const [bankLoading, setBankLoading] = useState(true);

  const fetchActiveSessions = async () => {
    setSessionsLoading(true);
    setSessionsError(null);
    try {
      const res = await getAuthSessions();
      if (res && res.success && Array.isArray(res.data)) {
        setSessions(res.data);
      } else if (Array.isArray(res)) {
        setSessions(res);
      } else {
        setSessions([]);
      }
    } catch (err: unknown) {
      console.warn("Could not load active sessions:", err);
      setSessionsError("Failed to load active sessions");
    } finally {
      setSessionsLoading(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    if (revokingSessionId) return;
    setRevokingSessionId(sessionId);
    try {
      const res = await revokeAuthSession(sessionId);
      if (res && res.success) {
        toast.success("Session revoked successfully");
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      } else {
        toast.error(res?.message || "Failed to revoke session");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to revoke session");
    } finally {
      setRevokingSessionId(null);
    }
  };

  // Mobile Accordion state (all initially collapsed)
  const [openAccordions, setOpenAccordions] = useState<{ [key: string]: boolean }>({
    shopDetails: false,
    contactDetails: false,
    shopAddress: false,
    bankDetails: false,
    helpSupport: false,
    accountSettings: false,
  });

  const toggleAccordion = (key: string) => {
    setOpenAccordions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  useEffect(() => {
    setMounted(true);
    const fetchLatestProfile = async () => {
      try {
        const res = await getAuthMe();
        if (res?.success && res.data) {
          useAuthStore.setState((prev) => ({
            user: prev.user ? { ...prev.user, ...res.data } : res.data,
          }));
          setOwnerName(res.data.name || "");
          setEmail(res.data.email_id || "");
        }
      } catch (err) {
        console.warn("Could not load latest user profile:", err);
      }
    };
    let active = true;
    const loadBankDetails = async () => {
      setBankLoading(true);
      try {
        const res = await getShopBankDetails();
        if (!active) return;
        setBankDetails(res?.data ?? null);
      } catch (err) {
        console.warn("Could not load shop bank details:", err);
        if (active) setBankDetails(null);
      } finally {
        if (active) setBankLoading(false);
      }
    };

    fetchLatestProfile();
    fetchActiveSessions();
    void loadBankDetails();
    return () => {
      active = false;
    };
  }, []);

  // Hydrate from user & shop
  useEffect(() => {
    if (user) {
      setOwnerName(user.name || "");
      setEmail(user.email_id || "");
      if (user.id && !shop) {
        fetchShopByUser(user.id);
      }
    }
  }, [user, shop, fetchShopByUser]);

  useEffect(() => {
    if (shop) {
      setShopName(shop.name || "");
      const currentAddr = shop.address || "";
      setFullAddress(currentAddr);
      setAddrParts(parseAddressString(currentAddr));
      setLat(shop.latitude ?? null);
      setLng(shop.longitude ?? null);
    }
  }, [shop]);

  // Track if changes have been made
  const hasChanges = useMemo(() => {
    if (!user || !shop) return false;
    const nameDiff = ownerName.trim() !== (user.name || "").trim();
    const shopNameDiff = shopName.trim() !== (shop.name || "").trim();
    const emailDiff = email.trim() !== (user.email_id || "").trim();
    const addrDiff = fullAddress.trim() !== (shop.address || "").trim();
    const coordsDiff = lat !== shop.latitude || lng !== shop.longitude;
    return nameDiff || shopNameDiff || emailDiff || addrDiff || coordsDiff;
  }, [ownerName, shopName, email, fullAddress, lat, lng, user, shop]);

  // Derive avatar initials dynamically from user name or shop name
  const nameForInitials = (ownerName || user?.name || shopName || shop?.name || "").trim();
  const avatarInitials = useMemo(() => {
    if (!nameForInitials) return "M";
    const parts = nameForInitials.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return nameForInitials.slice(0, 2).toUpperCase();
  }, [nameForInitials]);

  // Synchronize fullAddress whenever structured parts change in edit mode
  const handleAddrPartChange = (field: keyof StructuredAddress, value: string) => {
    setAddrParts((prev) => {
      const updated = { ...prev, [field]: value };
      const built = buildAddressString(updated);
      setFullAddress(built);
      return updated;
    });
  };

  // Autocomplete
  const fetchAutocomplete = useMemo(
    () =>
      debounce(async (query: string) => {
        if (!user?.id) return;
        try {
          const { data } = await api.get(ENDPOINTS.MAPS.PLACE, {
            params: {
              id: user.id,
              query,
              session_token: sessionToken,
            },
          });
          const preds = (data?.predictions || []) as SuggestionItem[];
          setSuggestions(preds);
          setShowSuggestions(preds.length > 0);
        } catch (e) {
          console.error("Autocomplete error:", e);
        }
      }, 500),
    [sessionToken, user?.id]
  );

  const handleAddressTextChange = (value: string) => {
    setFullAddress(value);
    setAddrParts(parseAddressString(value));
    setLat(null);
    setLng(null);

    if (value.trim().length < 8) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    fetchAutocomplete(value.trim());
  };

  const selectSuggestion = async (item: SuggestionItem) => {
    const baseAddress = item.description;
    setFullAddress(baseAddress);
    setAddrParts(parseAddressString(baseAddress));
    setShowSuggestions(false);
    setSuggestions([]);

    try {
      const { data } = await api.get(ENDPOINTS.MAPS.GEOCODE, {
        params: { id: user?.id, address: baseAddress },
      });
      const loc = data?.results?.[0]?.geometry?.location;
      if (typeof loc?.lat === "number" && typeof loc?.lng === "number") {
        setLat(loc.lat);
        setLng(loc.lng);
        toast.success("✓ Location coordinates confirmed");
      }
    } catch {
      toast.error("Could not fetch geocoordinates");
    }
  };

  // Reverse Geocode from current GPS
  const detectCurrentLocation = () => {
    if (!navigator.geolocation || !user?.id) {
      toast.error("Geolocation is not supported on this device");
      return;
    }

    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        try {
          const data = await reverseGeocode(user?.id, latitude, longitude);
          const address = data?.results?.[0]?.formatted_address || "";

          if (!address) {
            toast.error("Unable to detect physical address");
            return;
          }

          setFullAddress(address);
          setAddrParts(parseAddressString(address));
          setLat(latitude);
          setLng(longitude);
          setSuggestions([]);
          setShowSuggestions(false);
          toast.success("✓ Current GPS location detected");
        } catch (err: unknown) {
          const msg =
            err instanceof Error ? err.message : "Failed to reverse geocode location";
          toast.error(msg);
        } finally {
          setLoading(false);
        }
      },
      (error) => {
        setLoading(false);
        if (error.code === 1) {
          toast.error("Location permission denied. Please allow GPS access.");
        } else {
          toast.error("Unable to retrieve device location");
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Save changes
  const handleSave = async (): Promise<boolean> => {
    if (!user || !shop) {
      toast.error("No merchant record active");
      return false;
    }

    const nextShopName = shopName.trim();
    const nextOwnerName = ownerName.trim();
    const nextEmail = email.trim();
    const currentAddrString = fullAddress.trim() || buildAddressString(addrParts);

    const userChanged =
      nextOwnerName !== (user.name || "").trim() ||
      nextEmail !== (user.email_id || "").trim();
    const shopNameChanged = nextShopName !== (shop.name || "").trim();
    const addressChanged =
      currentAddrString !== (shop.address || "").trim() ||
      lat !== shop.latitude ||
      lng !== shop.longitude;

    if (!userChanged && !shopNameChanged && !addressChanged) {
      toast.error("No changes to save");
      return false;
    }

    if ((shopNameChanged || addressChanged) && !nextShopName) {
      toast.error("Shop Name cannot be empty");
      return false;
    }

    if (userChanged && !nextOwnerName) {
      toast.error("Proprietor Name cannot be empty");
      return false;
    }

    if ((shopNameChanged || addressChanged) && !currentAddrString) {
      toast.error("Shop Address is required");
      return false;
    }

    if (addressChanged && (typeof lat !== "number" || typeof lng !== "number")) {
      toast.error("Select the address from Google Places so latitude and longitude can be saved.");
      return false;
    }

    const nextLat = typeof lat === "number" ? lat : shop.latitude;
    const nextLng = typeof lng === "number" ? lng : shop.longitude;

    setLoading(true);
    let userSaved = false;
    let shopSaved = false;
    let verifiedAddress: string | null = null;
    let userError: string | null = null;
    let shopError: string | null = null;

    try {
      if (userChanged) {
        try {
          await updateUserProfile({
            name: nextOwnerName,
            email_id: nextEmail,
          });
          userSaved = true;
          useAuthStore.setState({
            user: { ...user, name: nextOwnerName, email_id: nextEmail },
          });
        } catch (err: unknown) {
          userError =
            err instanceof Error && err.message.trim()
              ? err.message
              : "Failed to update proprietor details";
        }
      }

      if (shopNameChanged || addressChanged) {
        try {
          await updateShop(shop.id, {
            name: nextShopName,
            address: currentAddrString,
            latitude: nextLat,
            longitude: nextLng,
          });
          shopSaved = true;
        } catch (err: unknown) {
          shopError =
            err instanceof Error && err.message.trim()
              ? err.message
              : "Failed to update shop";
        }
      }

      if (shopSaved) {
        try {
          await fetchShopByUser(user.id);
          const confirmed = useShopStore.getState().shop;
          if (confirmed) {
            verifiedAddress = (confirmed.address || "").trim();
            setShopName(confirmed.name || nextShopName);
            setFullAddress(confirmed.address || currentAddrString);
            setAddrParts(parseAddressString(confirmed.address || currentAddrString));
            setLat(typeof confirmed.latitude === "number" ? confirmed.latitude : nextLat);
            setLng(typeof confirmed.longitude === "number" ? confirmed.longitude : nextLng);
          }
        } catch (err: unknown) {
          const msg =
            err instanceof Error && err.message.trim()
              ? err.message
              : "Failed to refresh shop profile";
          toast.error(`Shop update saved, but profile refresh failed: ${msg}`);
        }

        if (addressChanged) {
          if (verifiedAddress && verifiedAddress === currentAddrString) {
            toast.success("Shop address updated.");
          } else if (verifiedAddress) {
            toast.error(
              `Shop update succeeded, but the saved address is "${verifiedAddress}", not the selected address.`,
            );
          }
        } else if (shopNameChanged) {
          toast.success("Shop details updated.");
        }
      }

      if (userSaved && !addressChanged && !shopNameChanged) {
        toast.success("Proprietor details updated.");
      }

      if (userError) {
        toast.error(
          shopSaved
            ? `Shop address saved, but proprietor update failed: ${userError}`
            : userError,
        );
      }
      if (shopError) {
        toast.error(
          userSaved ? `Proprietor updated, but shop update failed: ${shopError}` : shopError,
        );
      }

      const addressVerified = !addressChanged || verifiedAddress === currentAddrString;
      const allOk =
        (!userChanged || userSaved) &&
        (!(shopNameChanged || addressChanged) || shopSaved) &&
        addressVerified;

      if (allOk) {
        setIsEditing(false);
      }
      return allOk;
    } finally {
      setLoading(false);
    }
  };

  const handleDiscard = () => {
    if (user && shop) {
      setShopName(shop.name || "");
      setOwnerName(user.name || "");
      setEmail(user.email_id || "");
      const origAddr = shop.address || "";
      setFullAddress(origAddr);
      setAddrParts(parseAddressString(origAddr));
      setLat(shop.latitude ?? null);
      setLng(shop.longitude ?? null);
    }
    setIsEditing(false);
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    await performServerLogout();
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#1677FF] mx-auto mb-4" />
          <p className="text-slate-600 dark:text-slate-400 font-medium">Loading Merchant Console...</p>
        </div>
      </div>
    );
  }

  const displayShopId = shop?.shop_id || "—";
  const displayShopName = shopName || shop?.name || "Shop";
  const displayOwnerName = ownerName || user?.name || "Proprietor";
  const displayAddress = fullAddress || shop?.address || "No address configured";
  const displayPincode = addrParts.pincode || "—";

  // Light / Dark Segmented Switch
  const renderThemeSwitch = (showLabel = true) => (
    <div className="inline-flex items-center gap-2">
      {showLabel && (
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Appearance</span>
      )}
      <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
        <button
          type="button"
          onClick={() => setTheme("light")}
          className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs font-semibold transition-all ${
            mounted && resolvedTheme === "light"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <FiSun className="w-3.5 h-3.5 text-amber-500" />
          <span>Light</span>
        </button>
        <button
          type="button"
          onClick={() => setTheme("dark")}
          className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md text-xs font-semibold transition-all ${
            mounted && resolvedTheme === "dark"
              ? "bg-[#1677FF] text-white shadow-xs"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <FiMoon className="w-3.5 h-3.5" />
          <span>Dark</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 pb-20">
      {/* =========================================================================
          DESKTOP VIEW MODE
          ========================================================================= */}
      {!isEditing && (
        <div className="hidden md:block max-w-7xl mx-auto px-6 pt-6">
          {/* Top Appearance Bar */}
          <div className="flex items-center justify-end mb-5">
            <div>{renderThemeSwitch()}</div>
          </div>

          {/* Hero Card */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 mb-6 shadow-xs flex items-center justify-between">
            <div className="flex items-center gap-5">
              {/* Static Avatar */}
              <div className="relative">
                <div className="w-16 h-16 rounded-2xl bg-[#1677FF] flex items-center justify-center text-white text-2xl font-bold tracking-tight shadow-md shadow-blue-500/20">
                  {avatarInitials}
                </div>
                <div
                  className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900 flex items-center justify-center text-white text-[10px]"
                  title="Verified Account"
                >
                  <FiCheck className="stroke-[3]" />
                </div>
              </div>

              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                    {displayShopName}
                  </h1>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Verified Merchant
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {displayOwnerName}
                  </span>
                  <span>•</span>
                  <span>ID: {displayShopId}</span>
                  <span>•</span>
                  <span className="text-[#1677FF] font-medium">Multi-Service Merchant</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1677FF] hover:bg-[#0958d9] text-white text-sm font-semibold rounded-xl shadow-xs transition-all active:scale-[0.98]"
            >
              <FiEdit2 className="w-4 h-4" />
              <span>Edit Profile</span>
            </button>
          </div>

          {/* 2-Column Grid (6 Structured Cards) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Card 1: Shop Details */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 shadow-xs">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-5 h-5 text-[#1677FF]" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">Shop Details</h2>
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  REGISTERED ENTITY
                </span>
              </div>
              <div className="grid grid-cols-2 gap-y-5 gap-x-4 pt-5">
                <div>
                  <p className="text-xs font-medium text-slate-400 mb-1">Shop Name</p>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {displayShopName}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-400 mb-1">Shop ID</p>
                  <p className="text-sm font-semibold font-mono text-slate-800 dark:text-slate-200">
                    {displayShopId}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-400 mb-1">Owner Name</p>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {displayOwnerName}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-400 mb-1">Service Platform</p>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 leading-snug">
                    Multi-Service Portal
                  </p>
                </div>
              </div>
              <ShopOperationsPanel />
            </div>

            {/* Card 2: Contact Details */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 shadow-xs">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <FiPhone className="w-5 h-5 text-[#1677FF]" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">Contact Details</h2>
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  AUTHENTICATION
                </span>
              </div>
              <div className="space-y-4 pt-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-400">Registered Mobile Number</p>
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                      {user.mobile_number || "—"}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Read-only KYC bound</p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Verified
                  </span>
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-400">Email Address</p>
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                      {email || user.email_id || "—"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {user.email_verified ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700">
                        Unverified
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Card 3: Shop Address */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 shadow-xs">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <FiMapPin className="w-5 h-5 text-[#1677FF]" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">Shop Address</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1677FF] hover:text-[#0958d9]"
                >
                  <FiEdit2 className="w-3.5 h-3.5" />
                  <span>Edit Address</span>
                </button>
              </div>
              <div className="pt-5 space-y-3">
                <div>
                  <p className="text-xs font-medium text-slate-400 mb-1">Complete Shop Address</p>
                  <p className="text-sm font-medium leading-relaxed text-slate-700 dark:text-slate-300">
                    {displayAddress}
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-medium text-slate-400">Pincode: </span>
                    <span className="text-sm font-semibold font-mono text-slate-900 dark:text-white">
                      {displayPincode}
                    </span>
                  </div>
                  {lat !== null && lng !== null && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400">
                      <FiCheck className="w-3.5 h-3.5" />
                      Geo-synchronized
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Card 4: Bank & UPI Details */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <CreditCard className="w-5 h-5 text-[#1677FF]" />
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Bank & UPI Details
                    </h2>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                      hasProfileBankDetails(bankDetails)
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {bankLoading ? "Loading" : hasProfileBankDetails(bankDetails) ? "Saved" : "Not Configured"}
                  </span>
                </div>
                <div className="pt-5">
                  <ProfileBankFields details={bankDetails} loading={bankLoading} />
                </div>
              </div>
              <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800">
                <a
                  href="/dashboard/wallet"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1677FF] hover:underline"
                >
                  <span>Manage Account in Wallet</span>
                  <FiArrowRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>

            {/* Card 5: Help & Support */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2.5">
                    <Headphones className="w-5 h-5 text-[#1677FF]" />
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">Help & Support</h2>
                  </div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    MERCHANT DESK
                  </span>
                </div>
                <div className="space-y-3 pt-5">
                  <a
                    href="mailto:support@thendralbooking.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-[#1677FF]">
                        <FiMail className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-400">Company Email</p>
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          support@thendralbooking.com
                        </p>
                      </div>
                    </div>
                    <FiExternalLink className="w-4 h-4 text-slate-400" />
                  </a>

                  <a
                    href="tel:18002448899"
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-[#1677FF]">
                        <FiPhone className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs text-slate-400">Company Contact Number</p>
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          +91 1800-244-8899 / 044-2819-0120
                        </p>
                      </div>
                    </div>
                    <FiPhone className="w-4 h-4 text-slate-400" />
                  </a>
                </div>
              </div>

              <ShopReferralPanel />
            </div>

            {/* Card 6: Account Settings */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 shadow-xs">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <FiShield className="w-5 h-5 text-[#1677FF]" />
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">Account Settings</h2>
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  SECURITY
                </span>
              </div>
              <div className="space-y-4 pt-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500">
                      <FiKey className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        Access Security
                      </p>
                      <p className="text-xs text-slate-400">Authentication is managed via OTP</p>
                    </div>
                  </div>
                  <span className="px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-500 text-xs font-semibold rounded-lg">
                    OTP Protected
                  </span>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl border border-red-200 dark:border-red-900/40 bg-red-50 dark:bg-red-950/20 flex items-center justify-center text-red-600">
                      <FiLogOut className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        Terminate Session
                      </p>
                      <p className="text-xs text-slate-400">Sign out from this terminal securely</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg transition-colors shadow-xs disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {isLoggingOut ? <FiLoader className="w-3.5 h-3.5 animate-spin" /> : null}
                    <span>{isLoggingOut ? "Signing Out..." : "Log Out"}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

        </div>
      )}

      {/* =========================================================================
          DESKTOP EDIT MODE
          ========================================================================= */}
      {isEditing && (
        <div className="hidden md:block max-w-7xl mx-auto px-6 pt-6">
          {/* Top Breadcrumb & Actions */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
              <span>Merchant Portal</span>
              <span>&gt;</span>
              <span>Merchant Profile</span>
              <span>&gt;</span>
              <span className="text-[#1677FF] font-semibold">Edit Mode</span>
            </div>
            <div className="flex items-center gap-3">
              {renderThemeSwitch()}
              <button
                type="button"
                onClick={handleDiscard}
                className="px-4 py-2 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#1677FF] hover:bg-[#0958d9] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors disabled:opacity-60"
              >
                {loading ? <FiLoader className="w-3.5 h-3.5 animate-spin" /> : <FiCheck className="w-3.5 h-3.5" />}
                <span>Save Changes</span>
              </button>
            </div>
          </div>

          {/* Heading */}
          <div className="mb-6">
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                Edit Profile
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-blue-50 dark:bg-blue-950/40 text-[#1677FF] border border-blue-200 dark:border-blue-800">
                EDITING LIVE
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Update shop identity, operator credentials, and operational tax address. Changes sync to customer booking invoices immediately.
            </p>
          </div>

          {/* 2-Column Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 8 Cols: Main Form */}
            <div className="lg:col-span-8 space-y-6">
              {/* Card 1: Shop & Owner Identity */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 shadow-xs">
                <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-6">
                  <div className="flex items-center gap-2.5">
                    <Building2 className="w-5 h-5 text-[#1677FF]" />
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Shop &amp; Owner Identity
                    </h2>
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-[#1677FF] border border-blue-100 dark:border-blue-900/50">
                    Secured Node
                  </span>
                </div>

                {/* Avatar Display (No Upload) */}
                <div className="flex items-center gap-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 mb-6">
                  <div className="w-16 h-16 rounded-2xl bg-[#1677FF] flex items-center justify-center text-white text-2xl font-bold tracking-tight shadow-md shadow-blue-500/20 shrink-0">
                    {avatarInitials}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Store Logo &amp; Brand Display
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      System Verified Avatar ({avatarInitials}) • KYC Locked for public trust
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {/* Shop ID */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Merchant Code / Shop ID
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={displayShopId}
                        disabled
                        className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 cursor-not-allowed pr-9"
                      />
                      <FiLock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-3" />
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">System-assigned permanent identifier</p>
                  </div>

                  {/* Shop Name */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Shop / Trade Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder="Enter shop name"
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#1677FF]"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">Printed at top of customer acknowledgment receipts</p>
                  </div>

                  {/* Owner Name */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Registered Proprietor Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder="Enter proprietor name"
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#1677FF]"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">Must match government PAN and Aadhaar records</p>
                  </div>
                </div>
              </div>

              {/* Card 2: Contact Verification */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 shadow-xs">
                <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-6">
                  <div className="flex items-center gap-2.5">
                    <FiPhone className="w-5 h-5 text-[#1677FF]" />
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Contact Verification
                    </h2>
                  </div>
                  <span className="text-xs text-slate-400">Official channels for OTP &amp; alerts</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {/* Mobile Number */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Primary Mobile Number
                      </label>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-[#1677FF]">
                        KYC Bound - Read-only
                      </span>
                    </div>
                    <div className="relative">
                      <input
                        type="text"
                        value={user.mobile_number || "—"}
                        disabled
                        className="w-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-500 cursor-not-allowed pr-9"
                      />
                      <FiLock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-3" />
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      To change this number, raise a verified ticket via Central Helpdesk.
                    </p>
                  </div>

                  {/* Email */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Business Billing Email <span className="text-red-500">*</span>
                      </label>
                    </div>
                    <div className="relative">
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Enter business billing email"
                        className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#1677FF] pr-9"
                      />
                      <FiMail className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-3" />
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Used for official notifications and invoicing.
                    </p>
                  </div>
                </div>
              </div>

              {/* Card 3: Registered Physical Shop Address */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 shadow-xs">
                <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 mb-6">
                  <div className="flex items-center gap-2.5">
                    <FiMapPin className="w-5 h-5 text-[#1677FF]" />
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Registered Physical Shop Address
                    </h2>
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                    GST Jurisdiction: TN-COI
                  </span>
                </div>

                {/* Autocomplete & GPS Action Bar */}
                <div className="mb-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Search Address via Google Places or Use GPS
                    </label>
                    <button
                      type="button"
                      onClick={detectCurrentLocation}
                      disabled={loading}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#1677FF] hover:bg-blue-100 text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                      <FiNavigation className="w-3.5 h-3.5" />
                      <span>Use Current GPS Location</span>
                    </button>
                  </div>

                  <div className="relative">
                    <input
                      type="text"
                      value={fullAddress}
                      onChange={(e) => handleAddressTextChange(e.target.value)}
                      placeholder="Start typing shop address to autocomplete..."
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#1677FF]"
                    />
                    {showSuggestions && suggestions.length > 0 && (
                      <div className="absolute z-50 left-0 right-0 mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl max-h-56 overflow-y-auto">
                        {suggestions.map((item, idx) => (
                          <div
                            key={idx}
                            onClick={() => selectSuggestion(item)}
                            className="px-4 py-2.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer border-b border-slate-100 dark:border-slate-700/50 last:border-b-0 flex items-center gap-2"
                          >
                            <FiMapPin className="w-3.5 h-3.5 text-[#1677FF] shrink-0" />
                            <span className="truncate">{item.description}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Structured Breakdown Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Door / Shop No. <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={addrParts.doorNo}
                      onChange={(e) => handleAddrPartChange("doorNo", e.target.value)}
                      placeholder="e.g. No. 16/40"
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-[#1677FF] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Street Address / Road Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={addrParts.street}
                      onChange={(e) => handleAddrPartChange("street", e.target.value)}
                      placeholder="e.g. Kamatchi Nagar 3rd Street Extension"
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-[#1677FF] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Area / Locality / Landmark
                    </label>
                    <input
                      type="text"
                      value={addrParts.locality}
                      onChange={(e) => handleAddrPartChange("locality", e.target.value)}
                      placeholder="e.g. Om Sakthi Nagar, Kulathupalayam"
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-[#1677FF] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      City / Town <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={addrParts.city}
                      onChange={(e) => handleAddrPartChange("city", e.target.value)}
                      placeholder="e.g. Coimbatore"
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-[#1677FF] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      District
                    </label>
                    <input
                      type="text"
                      value={addrParts.district}
                      onChange={(e) => handleAddrPartChange("district", e.target.value)}
                      placeholder="e.g. Coimbatore District"
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-[#1677FF] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      State
                    </label>
                    <input
                      type="text"
                      value={addrParts.state}
                      onChange={(e) => handleAddrPartChange("state", e.target.value)}
                      placeholder="e.g. Tamil Nadu"
                      className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-[#1677FF] outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Postal PIN Code <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={addrParts.pincode}
                        onChange={(e) => handleAddrPartChange("pincode", e.target.value)}
                        placeholder="641042"
                        className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs font-mono focus:ring-2 focus:ring-[#1677FF] outline-none pr-9"
                      />
                      <FiMapPin className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5" />
                    </div>
                  </div>
                </div>

                <div className="mt-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-500">
                  <FiCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Address integrity is validated against India Post database automatically when saving.</span>
                </div>
              </div>
            </div>

            {/* Right 4 Cols: Side Information Cards */}
            <div className="lg:col-span-4 space-y-6">
              {/* Card 1: Bank & Payout Details */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 shadow-xs">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#1677FF]" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Bank &amp; Payout Details
                    </h3>
                  </div>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-[#1677FF]">
                    Protected Flow
                  </span>
                </div>
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Bank accounts, IFSC bindings, and UPI Virtual Payment Addresses (VPA) are strictly managed via your <strong>Merchant Wallet</strong>. Payout routing cannot be edited within this profile form.
                  </div>
                  <ProfileBankFields details={bankDetails} loading={bankLoading} columns="one" />
                  <a
                    href="/dashboard/wallet"
                    className="block w-full text-center py-2 px-3 rounded-xl bg-[#1677FF]/10 hover:bg-[#1677FF]/20 text-[#1677FF] text-xs font-semibold transition-colors mt-2"
                  >
                    Manage in Wallet →
                  </a>
                </div>
              </div>

              {/* Card 2: Security & Sessions */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 shadow-xs">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
                  <div className="flex items-center gap-2">
                    <FiShield className="w-4 h-4 text-[#1677FF]" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Security &amp; Sessions
                    </h3>
                  </div>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Account Security
                      </p>
                      <p className="text-[11px] text-slate-400">OTP-based authentication</p>
                    </div>
                    <span className="px-2.5 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-500 text-[11px] font-semibold rounded-md">
                      Protected
                    </span>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      2-Step OTP Authentication
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Enforced for Payouts</p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        ACTIVE SESSIONS
                      </p>
                      {sessionsLoading ? (
                        <FiLoader className="w-3 h-3 text-[#1677FF] animate-spin" />
                      ) : (
                        <button
                          type="button"
                          onClick={fetchActiveSessions}
                          className="text-[11px] text-[#1677FF] hover:underline font-semibold flex items-center gap-1"
                        >
                          <FiRefreshCw className="w-2.5 h-2.5" />
                          <span>Refresh</span>
                        </button>
                      )}
                    </div>

                    {sessionsLoading ? (
                      <div className="space-y-2 py-1">
                        <div className="h-8 bg-slate-100 dark:bg-slate-800/60 rounded-lg animate-pulse" />
                      </div>
                    ) : sessionsError ? (
                      <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/30 text-xs text-red-600 flex items-center justify-between">
                        <span>{sessionsError}</span>
                        <button
                          type="button"
                          onClick={fetchActiveSessions}
                          className="font-bold underline text-[11px] ml-2"
                        >
                          Retry
                        </button>
                      </div>
                    ) : sessions.length === 0 ? (
                      <div className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400">
                        <Monitor className="w-4 h-4 text-[#1677FF] mt-0.5 shrink-0" />
                        <div>
                          <p className="font-semibold text-slate-800 dark:text-slate-200">
                            Current Device • Web Session
                          </p>
                          <p className="text-[11px] text-slate-400">Login Session: Active</p>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                        {sessions.map((sess, idx) => {
                          const isMobile =
                            (sess.device_info || sess.user_agent || "").toLowerCase().includes("mobile") ||
                            (sess.device_info || sess.user_agent || "").toLowerCase().includes("android") ||
                            (sess.device_info || sess.user_agent || "").toLowerCase().includes("ios");
                          const isRevoking = revokingSessionId === sess.id;
                          return (
                            <div
                              key={sess.id || idx}
                              className="p-2 rounded-lg border border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between text-xs"
                            >
                              <div className="flex items-start gap-2 min-w-0 pr-1">
                                {isMobile ? (
                                  <Smartphone className="w-4 h-4 text-[#1677FF] mt-0.5 shrink-0" />
                                ) : (
                                  <Monitor className="w-4 h-4 text-[#1677FF] mt-0.5 shrink-0" />
                                )}
                                <div className="min-w-0">
                                  <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                                    {sess.device || sess.device_info || (isMobile ? "Mobile Device" : "Web Portal Session")}
                                  </p>
                                  <p className="text-[10px] text-slate-400 truncate">
                                    {sess.ip_address || sess.ip ? `IP: ${sess.ip_address || sess.ip} • ` : ""}
                                    {sess.last_active
                                      ? `Active: ${new Date(sess.last_active).toLocaleDateString()}`
                                      : "Active Now"}
                                  </p>
                                </div>
                              </div>
                              {sess.is_current ? (
                                <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 px-2 py-0.5 rounded-full shrink-0">
                                  Current
                                </span>
                              ) : sess.id ? (
                                <button
                                  type="button"
                                  onClick={() => handleRevokeSession(sess.id)}
                                  disabled={isRevoking}
                                  className="text-[10px] font-semibold text-red-600 hover:text-red-700 bg-red-50 dark:bg-red-950/20 px-2 py-0.5 rounded-md border border-red-200 dark:border-red-900/30 shrink-0 hover:bg-red-100 transition-colors disabled:opacity-50"
                                >
                                  {isRevoking ? <FiLoader className="w-3 h-3 animate-spin" /> : "Revoke"}
                                </button>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Card 3: Help & Support */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-6 shadow-xs">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-3">
                  <div className="flex items-center gap-2">
                    <Headphones className="w-4 h-4 text-[#1677FF]" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Help &amp; Support
                    </h3>
                  </div>
                  <span className="text-[10px] font-semibold text-slate-400">Toll-free 24/7</span>
                </div>
                <p className="text-xs text-slate-500 mb-3">
                  Need assistance with your GST certificate or merchant verification?
                </p>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                    <FiMail className="w-3.5 h-3.5 text-[#1677FF]" />
                    <span>support@thendralbooking.com</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                    <FiPhone className="w-3.5 h-3.5 text-[#1677FF]" />
                    <span>+91 1800-244-8899</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Fixed / Sticky Action Bar for Desktop Edit */}
          <div className="sticky bottom-4 mt-8 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-lg flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  hasChanges ? "bg-amber-500 animate-pulse" : "bg-emerald-500"
                }`}
              />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {hasChanges
                  ? "Unsaved Modifications Detected"
                  : "All profile fields are synchronized"}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleDiscard}
                className="px-5 py-2 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-xl transition-colors"
              >
                Discard Changes
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-6 py-2 bg-[#1677FF] hover:bg-[#0958d9] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors disabled:opacity-60"
              >
                {loading ? <FiLoader className="w-3.5 h-3.5 animate-spin" /> : <FiCheck className="w-3.5 h-3.5" />}
                <span>Save Changes</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MOBILE VIEW MODE (Accordions initially collapsed)
          ========================================================================= */}
      {!isEditing && (
        <div className="md:hidden px-0 sm:px-4 pt-4 pb-28 space-y-4">
          {/* Top Appearance Card */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 sm:p-3.5 flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Appearance</span>
            </div>
            {renderThemeSwitch(false)}
          </div>

          {/* Mobile Hero Card */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs text-center">
            {/* Avatar */}
            <div className="relative inline-block mx-auto mb-3">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#1677FF] flex items-center justify-center text-white text-2xl sm:text-3xl font-extrabold tracking-tight shadow-md shadow-blue-500/20">
                {avatarInitials}
              </div>
              <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900 flex items-center justify-center text-white text-[10px]">
                <FiCheck className="stroke-[3]" />
              </div>
            </div>

            <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white break-words leading-snug px-2">
              {displayShopName}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center justify-center gap-1.5 truncate">
              <span>👤</span>
              <span className="truncate">{displayOwnerName}</span>
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 mt-2.5">
              <span className="text-xs font-mono text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                ID: {displayShopId}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Verified Merchant
              </span>
            </div>

            {/* Platform tier pill */}
            <div className="mt-3 py-1.5 px-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50 text-xs font-semibold text-[#1677FF] inline-flex items-center justify-center gap-1.5 max-w-full">
              <span>🏛</span>
              <span className="truncate">Multi-Service Merchant</span>
            </div>

            {/* Edit Profile Button */}
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="mt-4 w-full min-h-[44px] py-2.5 bg-[#1677FF] hover:bg-[#1366db] text-white text-xs sm:text-sm font-bold rounded-xl flex items-center justify-center gap-2 shadow-xs transition-all active:scale-[0.99] cursor-pointer"
            >
              <FiEdit2 className="w-4 h-4 shrink-0" />
              <span>Edit Profile</span>
            </button>
          </div>

          {/* 6 Collapsible Accordions (Initially Collapsed) */}
          <div className="space-y-3">
            {/* Accordion 1: Shop Details */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
              <button
                type="button"
                onClick={() => toggleAccordion("shopDetails")}
                className="w-full p-3.5 sm:p-4 flex items-center justify-between text-left cursor-pointer min-h-[56px] transition-colors hover:bg-slate-50/50 dark:hover:bg-slate-800/40"
              >
                <div className="flex items-center gap-3 min-w-0 pr-2">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#1677FF] flex items-center justify-center shrink-0">
                    <Building2 className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">Shop Details</p>
                    <p className="text-[11px] text-slate-400 truncate">{displayShopName}</p>
                  </div>
                </div>
                <FiChevronDown
                  className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                    openAccordions.shopDetails ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openAccordions.shopDetails && (
                <div className="px-3.5 sm:px-4 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950/40 p-3 border border-slate-100 dark:border-slate-800 space-y-2.5">
                    <div>
                      <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Shop Name</p>
                      <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5 break-words">
                        {displayShopName}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800">
                      <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Shop ID</p>
                      <p className="text-xs sm:text-sm font-bold font-mono text-slate-800 dark:text-slate-200 mt-0.5">
                        {displayShopId}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800">
                      <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Owner Name</p>
                      <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                        {displayOwnerName}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800">
                      <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Service Platform</p>
                      <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                        Multi-Service Portal
                      </p>
                    </div>
                  </div>
                  <ShopOperationsPanel />
                </div>
              )}
            </div>

            {/* Accordion 2: Contact Details */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
              <button
                type="button"
                onClick={() => toggleAccordion("contactDetails")}
                className="w-full p-3.5 sm:p-4 flex items-center justify-between text-left cursor-pointer min-h-[56px] transition-colors hover:bg-slate-50/50 dark:hover:bg-slate-800/40"
              >
                <div className="flex items-center gap-3 min-w-0 pr-2">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#1677FF] flex items-center justify-center shrink-0">
                    <FiPhone className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">Contact Details</p>
                    <p className="text-[11px] text-slate-400 truncate">{user.mobile_number || "—"}</p>
                  </div>
                </div>
                <FiChevronDown
                  className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                    openAccordions.contactDetails ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openAccordions.contactDetails && (
                <div className="px-3.5 sm:px-4 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950/40 p-3 border border-slate-100 dark:border-slate-800 space-y-2.5">
                    <div>
                      <div className="flex items-center justify-between">
                        <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Registered Mobile</p>
                        <span className="text-[9px] font-bold text-[#1677FF] bg-blue-50 dark:bg-blue-950/50 border border-blue-200/60 dark:border-blue-900/50 px-1.5 py-0.5 rounded">
                          KYC Bound
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                        {user.mobile_number || "—"}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800">
                      <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Official Email</p>
                      <p className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5 break-all">
                        {email || user.email_id || "—"}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Accordion 3: Shop Address */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
              <button
                type="button"
                onClick={() => toggleAccordion("shopAddress")}
                className="w-full p-3.5 sm:p-4 flex items-center justify-between text-left cursor-pointer min-h-[56px] transition-colors hover:bg-slate-50/50 dark:hover:bg-slate-800/40"
              >
                <div className="flex items-center gap-3 min-w-0 pr-2">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#1677FF] flex items-center justify-center shrink-0">
                    <FiMapPin className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">Shop Address</p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {displayPincode ? `Pincode: ${displayPincode}` : "Physical Address"}
                    </p>
                  </div>
                </div>
                <FiChevronDown
                  className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                    openAccordions.shopAddress ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openAccordions.shopAddress && (
                <div className="px-3.5 sm:px-4 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950/40 p-3 border border-slate-100 dark:border-slate-800 space-y-2">
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Registered Location</p>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed break-words">
                      {displayAddress}
                    </p>
                    <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                      <span>Postal Code:</span>
                      <span className="font-mono bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">{displayPincode}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Accordion 4: Bank & UPI Details */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
              <button
                type="button"
                onClick={() => toggleAccordion("bankDetails")}
                className="w-full p-3.5 sm:p-4 flex items-center justify-between text-left cursor-pointer min-h-[56px] transition-colors hover:bg-slate-50/50 dark:hover:bg-slate-800/40"
              >
                <div className="flex items-center gap-3 min-w-0 pr-2">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#1677FF] flex items-center justify-center shrink-0">
                    <CreditCard className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">Bank &amp; UPI Details</p>
                    <p className="text-[11px] font-semibold text-[#1677FF] truncate">
                      {bankLoading
                        ? "Loading bank details"
                        : hasProfileBankDetails(bankDetails)
                          ? `${displayBankValue(bankDetails?.bank_name) || "Saved account"} · ${maskAccountNumber(bankDetails?.bank_account_number)}`
                          : "No bank account saved"}
                    </p>
                  </div>
                </div>
                <FiChevronDown
                  className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                    openAccordions.bankDetails ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openAccordions.bankDetails && (
                <div className="px-3.5 sm:px-4 pb-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <ProfileBankFields details={bankDetails} loading={bankLoading} />
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Bank accounts and UPI routing are managed securely in Merchant Wallet.
                  </p>
                  <a
                    href="/dashboard/wallet"
                    className="inline-flex items-center justify-center gap-1.5 w-full min-h-[44px] py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#1677FF] dark:bg-blue-950/50 dark:hover:bg-blue-900/50 font-bold text-xs transition-colors border border-blue-200/60 dark:border-blue-900/60"
                  >
                    <span>Manage Account in Wallet</span>
                    <FiArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>

            {/* Accordion 5: Help & Support */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
              <button
                type="button"
                onClick={() => toggleAccordion("helpSupport")}
                className="w-full p-3.5 sm:p-4 flex items-center justify-between text-left cursor-pointer min-h-[56px] transition-colors hover:bg-slate-50/50 dark:hover:bg-slate-800/40"
              >
                <div className="flex items-center gap-3 min-w-0 pr-2">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#1677FF] flex items-center justify-center shrink-0">
                    <Headphones className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">Help &amp; Support</p>
                    <p className="text-[11px] text-slate-400 truncate">Email &amp; Phone assistance</p>
                  </div>
                </div>
                <FiChevronDown
                  className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                    openAccordions.helpSupport ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openAccordions.helpSupport && (
                <div className="px-3.5 sm:px-4 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <a
                    href="mailto:support@thendralbooking.com"
                    className="flex items-center justify-between min-h-[44px] py-2 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-700 dark:text-slate-300 font-medium hover:bg-slate-100 transition-colors"
                  >
                    <span className="truncate pr-2">support@thendralbooking.com</span>
                    <FiExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </a>
                  <a
                    href="tel:18002448899"
                    className="flex items-center justify-between min-h-[44px] py-2 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-700 dark:text-slate-300 font-medium hover:bg-slate-100 transition-colors"
                  >
                    <span>+91 1800-244-8899 (Toll Free)</span>
                    <FiPhone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </a>
                  <ShopReferralPanel />
                </div>
              )}
            </div>

            {/* Accordion 6: Account Settings */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
              <button
                type="button"
                onClick={() => toggleAccordion("accountSettings")}
                className="w-full p-3.5 sm:p-4 flex items-center justify-between text-left cursor-pointer min-h-[56px] transition-colors hover:bg-slate-50/50 dark:hover:bg-slate-800/40"
              >
                <div className="flex items-center gap-3 min-w-0 pr-2">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#1677FF] flex items-center justify-center shrink-0">
                    <FiShield className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">Account Settings</p>
                    <p className="text-[11px] text-slate-400 truncate">Security &amp; Active Sessions</p>
                  </div>
                </div>
                <FiChevronDown
                  className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                    openAccordions.accountSettings ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openAccordions.accountSettings && (
                <div className="px-3.5 sm:px-4 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <button
                    type="button"
                    onClick={() => setShowPasswordModal(true)}
                    className="w-full min-h-[44px] py-2.5 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between hover:bg-slate-100 cursor-pointer transition-colors"
                  >
                    <span>Change Password</span>
                    <FiKey className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  {/* Active Sessions List on Mobile */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        ACTIVE SESSIONS
                      </p>
                      {sessionsLoading ? (
                        <FiLoader className="w-3 h-3 text-[#1677FF] animate-spin" />
                      ) : (
                        <button
                          type="button"
                          onClick={fetchActiveSessions}
                          className="text-[11px] text-[#1677FF] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <FiRefreshCw className="w-2.5 h-2.5" />
                          <span>Refresh</span>
                        </button>
                      )}
                    </div>

                    {sessionsLoading ? (
                      <div className="h-8 bg-slate-100 dark:bg-slate-800/60 rounded-lg animate-pulse" />
                    ) : sessionsError ? (
                      <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/20 text-xs text-red-600 flex items-center justify-between">
                        <span className="truncate pr-2">{sessionsError}</span>
                        <button type="button" onClick={fetchActiveSessions} className="font-bold underline ml-2 shrink-0 cursor-pointer">
                          Retry
                        </button>
                      </div>
                    ) : sessions.length === 0 ? (
                      <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 py-1">
                        <Smartphone className="w-4 h-4 text-[#1677FF] shrink-0" />
                        <span>Current Device • Active Session</span>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {sessions.map((sess, idx) => (
                          <div
                            key={sess.id || idx}
                            className="p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 flex items-center justify-between text-xs"
                          >
                            <div className="min-w-0 pr-2">
                              <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                                {sess.device || sess.device_info || "App / Web Session"}
                              </p>
                              <p className="text-[10px] text-slate-400 truncate">
                                {sess.ip_address || sess.ip ? `IP: ${sess.ip_address || sess.ip} • ` : ""}
                                {sess.last_active
                                  ? `Active: ${new Date(sess.last_active).toLocaleDateString()}`
                                  : "Active Now"}
                              </p>
                            </div>
                            {sess.is_current ? (
                              <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded-full shrink-0">
                                Current
                              </span>
                            ) : sess.id ? (
                              <button
                                type="button"
                                onClick={() => handleRevokeSession(sess.id)}
                                disabled={revokingSessionId === sess.id}
                                className="text-[10px] font-semibold text-red-600 bg-red-50 dark:bg-red-950/30 px-2.5 py-1 rounded-md shrink-0 disabled:opacity-50 cursor-pointer"
                              >
                                {revokingSessionId === sess.id ? <FiLoader className="w-3 h-3 animate-spin" /> : "Revoke"}
                              </button>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Mobile Log Out from Device */}
          <div className="pt-2">
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="w-full min-h-[48px] py-3 rounded-2xl border border-red-200 dark:border-red-900/40 bg-red-50/70 dark:bg-red-950/20 text-red-600 hover:bg-red-100/70 dark:hover:bg-red-950/40 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.99] disabled:opacity-50 transition-all cursor-pointer shadow-2xs"
            >
              {isLoggingOut ? <FiLoader className="w-4 h-4 animate-spin" /> : <FiLogOut className="w-4 h-4" />}
              <span>{isLoggingOut ? "Signing Out..." : "Log Out from Device"}</span>
            </button>
            <p className="text-[11px] text-center text-slate-400 mt-3">
              Thendral Merchant App v2.4.1 (Tamil Nadu e-Governance)
            </p>
          </div>
        </div>
      )}

      {/* =========================================================================
          MOBILE EDIT MODE
          ========================================================================= */}
      {isEditing && (
        <div className="md:hidden px-0 sm:px-4 pt-4 pb-28 space-y-4">
          {/* Top Nav */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleDiscard}
              className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <h1 className="text-sm font-extrabold text-slate-900 dark:text-white">Edit Profile</h1>
            <button
              type="button"
              onClick={handleSave}
              disabled={loading}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-[#1677FF] hover:bg-[#1366db] px-3.5 py-1.5 rounded-lg disabled:opacity-50 shadow-xs min-h-[38px] transition-all active:scale-[0.98] cursor-pointer"
            >
              {loading ? <FiLoader className="w-3.5 h-3.5 animate-spin" /> : <FiCheck className="w-3.5 h-3.5 stroke-[2.5]" />}
              <span>Save</span>
            </button>
          </div>

          {/* Blue Live Sync Banner */}
          <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50 text-xs text-[#1677FF] dark:text-blue-300 leading-snug flex items-center gap-2">
            <span className="shrink-0 text-sm">⚡</span>
            <span>Editing live merchant listing. Changes sync instantly across client search.</span>
          </div>

          {/* Form Section 1: Shop Details */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#1677FF]" />
                <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">Shop Details</h2>
              </div>
              <span className="text-[10px] font-semibold text-slate-400">Step 1 of 3</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Shop Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="Enter registered shop name"
                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 text-sm focus:ring-2 focus:ring-[#1677FF]/20 focus:border-[#1677FF] outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Owner / Authorized Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Enter owner full name"
                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 text-sm focus:ring-2 focus:ring-[#1677FF]/20 focus:border-[#1677FF] outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Shop ID (System Generated)
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={displayShopId}
                  disabled
                  className="w-full h-11 bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl px-3 text-xs font-mono text-slate-400 cursor-not-allowed pr-8"
                />
                <FiLock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-3.5" />
              </div>
            </div>
          </div>

          {/* Form Section 2: Contact Information */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 shadow-xs space-y-3.5">
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
              <FiPhone className="w-4 h-4 text-[#1677FF]" />
              <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">Contact Information</h2>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Registered Mobile
                </label>
                <span className="text-[10px] font-bold text-[#1677FF] bg-blue-50 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-900/50 px-1.5 py-0.5 rounded">
                  KYC Locked
                </span>
              </div>
              <div className="relative">
                <input
                  type="text"
                  value={user.mobile_number || "—"}
                  disabled
                  className="w-full h-11 bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl px-3 text-xs font-mono text-slate-400 cursor-not-allowed pr-8"
                />
                <FiLock className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-3.5" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Official Email Address <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@business.com"
                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 text-sm focus:ring-2 focus:ring-[#1677FF]/20 focus:border-[#1677FF] outline-none transition-all"
              />
            </div>
          </div>

          {/* Form Section 3: Shop Address */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 sm:p-4 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <FiMapPin className="w-4 h-4 text-[#1677FF]" />
                <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">Shop Address</h2>
              </div>
              <button
                type="button"
                onClick={detectCurrentLocation}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#1677FF] border border-blue-200/80 dark:border-blue-900/50 text-[11px] font-bold transition-colors disabled:opacity-50 active:scale-[0.98] cursor-pointer shrink-0"
                title="Auto-detect address from current GPS"
              >
                {loading ? <FiLoader className="w-3 h-3 animate-spin" /> : <FiNavigation className="w-3 h-3" />}
                <span>Auto GPS</span>
              </button>
            </div>

            {/* Quick Address Search / Autocomplete */}
            <div className="relative">
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                Search Address Autocomplete
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={fullAddress}
                  onChange={(e) => handleAddressTextChange(e.target.value)}
                  placeholder="Start typing to search place..."
                  className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-9 pr-3 text-xs sm:text-sm focus:ring-2 focus:ring-[#1677FF]/20 focus:border-[#1677FF] outline-none"
                />
                <FiMapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3.5 pointer-events-none" />
              </div>
              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute z-50 left-0 right-0 mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl max-h-48 overflow-y-auto">
                  {suggestions.map((item, idx) => (
                    <div
                      key={idx}
                      onClick={() => selectSuggestion(item)}
                      className="px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer border-b border-slate-100 dark:border-slate-700/50 last:border-b-0 flex items-center gap-2"
                    >
                      <FiMapPin className="w-3.5 h-3.5 text-[#1677FF] shrink-0" />
                      <span className="truncate">{item.description}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Door / Shop Number <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={addrParts.doorNo}
                onChange={(e) => handleAddrPartChange("doorNo", e.target.value)}
                placeholder="e.g. No. 16/40"
                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 text-sm focus:ring-2 focus:ring-[#1677FF]/20 focus:border-[#1677FF] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Street Address <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={addrParts.street}
                onChange={(e) => handleAddrPartChange("street", e.target.value)}
                placeholder="e.g. Kamatchi Nagar 3rd St"
                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 text-sm focus:ring-2 focus:ring-[#1677FF]/20 focus:border-[#1677FF] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Locality / Landmark
              </label>
              <input
                type="text"
                value={addrParts.locality}
                onChange={(e) => handleAddrPartChange("locality", e.target.value)}
                placeholder="e.g. Near Bus Stand"
                className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 text-sm focus:ring-2 focus:ring-[#1677FF]/20 focus:border-[#1677FF] outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  City <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={addrParts.city}
                  onChange={(e) => handleAddrPartChange("city", e.target.value)}
                  placeholder="City"
                  className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 text-sm focus:ring-2 focus:ring-[#1677FF]/20 focus:border-[#1677FF] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Pincode <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={addrParts.pincode}
                  onChange={(e) => handleAddrPartChange("pincode", e.target.value)}
                  placeholder="6 digits"
                  maxLength={6}
                  className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 text-sm font-mono focus:ring-2 focus:ring-[#1677FF]/20 focus:border-[#1677FF] outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  District
                </label>
                <input
                  type="text"
                  value={addrParts.district}
                  onChange={(e) => handleAddrPartChange("district", e.target.value)}
                  placeholder="District"
                  className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 text-sm focus:ring-2 focus:ring-[#1677FF]/20 focus:border-[#1677FF] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  State
                </label>
                <input
                  type="text"
                  value={addrParts.state}
                  onChange={(e) => handleAddrPartChange("state", e.target.value)}
                  placeholder="State"
                  className="w-full h-11 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 text-sm focus:ring-2 focus:ring-[#1677FF]/20 focus:border-[#1677FF] outline-none"
                />
              </div>
            </div>
          </div>

          {/* Form Section 4: Payout Routing Card */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-2">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#1677FF]" />
              <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Payout &amp; Settlement Routing
              </h2>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Bank &amp; UPI payout details are managed securely via Wallet. All payout changes undergo automated 2-factor authentication.
            </p>
            <ProfileBankFields details={bankDetails} loading={bankLoading} />
            <a
              href="/dashboard/wallet"
              className="inline-flex items-center justify-center gap-1.5 w-full min-h-[44px] py-2.5 text-center rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#1677FF] text-xs font-bold mt-2 border border-blue-200/60 dark:border-blue-900/50"
            >
              <span>Manage in Wallet</span>
              <FiArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>

          {/* Form Section 5: Thendral Support */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-2.5">
            <div className="flex items-center gap-2">
              <Headphones className="w-4 h-4 text-[#1677FF]" />
              <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Thendral Merchant Support
              </h2>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Have questions or need assistance regarding your profile validation?
            </p>
            <div className="pt-1 space-y-2 text-xs text-slate-700 dark:text-slate-300">
              <a
                href="mailto:support@thendralbooking.com"
                className="flex items-center justify-between min-h-[40px] py-2 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 transition-colors"
              >
                <span className="truncate pr-2">support@thendralbooking.com</span>
                <FiExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </a>
              <a
                href="tel:18002448899"
                className="flex items-center justify-between min-h-[40px] py-2 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 transition-colors"
              >
                <span>+91 1800-244-8899</span>
                <span className="text-[10px] text-slate-400">Toll Free</span>
              </a>
            </div>
          </div>

          {/* Bottom Sticky Bar for Mobile Edit */}
          <div className="sticky bottom-4 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 p-2.5 sm:p-3 shadow-xl flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleDiscard}
              className="flex-1 min-h-[44px] py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 text-center flex items-center justify-center cursor-pointer transition-colors"
            >
              Discard Changes
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={loading}
              className="flex-1 min-h-[44px] py-2.5 rounded-xl bg-[#1677FF] hover:bg-[#1366db] text-white text-xs sm:text-sm font-bold text-center flex items-center justify-center gap-1.5 disabled:opacity-60 shadow-sm shadow-blue-500/20 transition-all active:scale-[0.98] cursor-pointer"
            >
              {loading ? <FiLoader className="w-3.5 h-3.5 animate-spin" /> : <FiCheck className="w-3.5 h-3.5 stroke-[2.5]" />}
              <span>Save Changes</span>
            </button>
          </div>
        </div>
      )}

      {/* =========================================================================
          CHANGE PASSWORD MODAL
          ========================================================================= */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-md w-full p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <div className="flex items-center gap-2">
                <FiKey className="w-5 h-5 text-[#1677FF]" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Update Master Password
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswordModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-blue-950 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-200 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-[#1677FF] dark:text-blue-300">
                  <FiShield className="h-4 w-4 shrink-0" />
                  <span>OTP-Protected Access</span>
                </div>
                <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                  Thendral Booking accounts use secure One-Time Password (OTP) verification sent to your registered mobile number ({user?.mobile_number || "KYC phone"}). Static password authentication is not supported.
                </p>
              </div>

              <div className="pt-2 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="px-5 py-2 bg-[#1677FF] hover:bg-[#0958d9] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Understood
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
