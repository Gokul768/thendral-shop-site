import axios from "axios";
import toast from "react-hot-toast";
import { useAuthStore, User } from "@/store/authStore";
import { useShopStore, ShopData } from "@/store/shopStore";
import { NewsResponse, NewsDetailResponse } from "@/types/news";
import { AlertMessageApiResponse } from "@/types/alert";
import { RawServiceRequest } from "@/types/myrequest";
import { ENDPOINTS, AUTH_FREE_ROUTES } from "@/lib/endpoints";
import {
  ShopBankDetails,
  UpdateShopBankDetailsDto,
  ShopTransactionItem,
  ShopTransactionsApiResponse,
  PlatformConfig,
  ShopWalletOverview,
  ShopPayoutRequest,
  ShopPayoutResult,
  ShopWalletTopupInitiated,
  ShopWalletTopupStatus,
} from "@/types/wallet";
import {
  ShopConversationItem,
  ShopMessageItem,
  SupportTicketItem,
  SupportTicketMessage,
  CreateSupportTicketDto,
  ReplySupportTicketDto,
  CustomerChatMessage,
  CustomerChatThread,
  SendCustomerChatMessageDto,
} from "@/types/chat";
import {
  SchemeGroup,
  ActiveServicesApiResponse,
  ServiceCategoryItem,
  ServiceCategoriesApiResponse,
  ServiceListItem,
  ServicesListApiResponse,
  ShopServiceMapping,
  ShopServiceMappingsApiResponse,
  CreateMapShopServicePayload,
} from "@/types/service";
import { ReferralRecord, ReferrerType } from "@/types/referral";


export interface ReferralResponse {
  success: string;
  message: string;
  data: string;
}


import { Capacitor } from "@capacitor/core";

export const DEFAULT_PRODUCTION_API_URL = "https://api2.thendralbooking.com/v2";
export const DEFAULT_LOCAL_API_URL = "http://localhost:4002/v2";

/**
 * Dynamically resolves the API base URL based on runtime environment:
 * 1. Checks localStorage for an explicit override (`tb_api_url` or `NEXT_PUBLIC_API_URL`).
 * 2. Uses process.env.NEXT_PUBLIC_API_URL if defined:
 *    - If running inside a native Android/iOS Capacitor container and the env URL is localhost,
 *      safely falls back to the production API (or LAN IP) since localhost on a mobile device points to the device itself.
 * 3. Defaults to DEFAULT_LOCAL_API_URL in local desktop development, or DEFAULT_PRODUCTION_API_URL on native devices / production.
 */
export function getApiBaseUrl(): string {
  const isNative = typeof window !== "undefined" && Capacitor.isNativePlatform();

  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("tb_api_url") || localStorage.getItem("NEXT_PUBLIC_API_URL");
      const storedIsLocal =
        !!stored &&
        (stored.includes("localhost") || stored.includes("127.0.0.1"));
      const envPrefersDeployed = (process.env.NEXT_PUBLIC_API_URL || "").includes(
        "api2.thendralbooking.com"
      );
      const envPrefersLocal =
        (process.env.NEXT_PUBLIC_API_URL || "").includes("localhost") ||
        (process.env.NEXT_PUBLIC_API_URL || "").includes("127.0.0.1");

      // In local development, ensure that when env specifies a local backend,
      // a stale deployed production URL in localStorage does not hijack API requests.
      const shouldIgnoreStored =
        process.env.NODE_ENV === "development" &&
        ((storedIsLocal && envPrefersDeployed) || (!storedIsLocal && envPrefersLocal));

      if (stored && stored.trim() && !shouldIgnoreStored) {
        const clean = stored.trim().replace(/\/$/, "");
        const formatted = clean.endsWith("/v2") ? clean : `${clean}/v2`;
        // In local browser development (non-native), proxy requests to the deployed backend
        // through the Next.js dev server (/api-proxy) to bypass browser CORS restrictions.
        if (
          !isNative &&
          process.env.NODE_ENV === "development" &&
          formatted.startsWith("https://api2.thendralbooking.com")
        ) {
          return formatted.replace("https://api2.thendralbooking.com", "/api-proxy");
        }
        return formatted;
      }
    } catch {
      // LocalStorage access may fail in non-browser or restricted environments
    }
  }

  const envUrl = process.env.NEXT_PUBLIC_API_URL?.trim();

  if (envUrl) {
    const cleanEnv = envUrl.replace(/\/$/, "");
    const formatted = cleanEnv.endsWith("/v2") ? cleanEnv : `${cleanEnv}/v2`;

    // Localhost on native mobile devices is unreachable without adb reverse port forwarding.
    // In Capacitor, if configured with localhost, prefer production API to avoid instant Network Error.
    if (isNative && (formatted.includes("localhost") || formatted.includes("127.0.0.1"))) {
      return DEFAULT_PRODUCTION_API_URL;
    }

    // In local browser development (non-native), proxy requests to the deployed backend
    // through the Next.js dev server (/api-proxy) to bypass browser CORS restrictions.
    if (
      !isNative &&
      process.env.NODE_ENV === "development" &&
      formatted.startsWith("https://api2.thendralbooking.com")
    ) {
      return formatted.replace("https://api2.thendralbooking.com", "/api-proxy");
    }

    return formatted;
  }

  if (isNative || process.env.NODE_ENV === "production") {
    return DEFAULT_PRODUCTION_API_URL;
  }

  return DEFAULT_LOCAL_API_URL;
}

export const API_BASE_URL = getApiBaseUrl();

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

let isRefreshing = false;
let queue: ((token: string | null) => void)[] = [];

const resolveQueue = (token: string | null) => {
  queue.forEach(cb => cb(token));
  queue = [];
};

api.interceptors.request.use((config) => {
  config.baseURL = getApiBaseUrl();

  // If endpoint targets v1 support tickets (/v1/support-ticket/*), strip the /v2 suffix from baseURL
  if (config.url?.startsWith("/v1/support-ticket") && config.baseURL?.endsWith("/v2")) {
    config.baseURL = config.baseURL.slice(0, -3);
  }

  const isAuthFree = AUTH_FREE_ROUTES.some(route =>
    config.url?.includes(route)
  );

  if (!isAuthFree) {
    const token = useAuthStore.getState().accessToken;

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } else {
    delete config.headers.Authorization;
  }

  if (typeof FormData !== "undefined" && config.data instanceof FormData) {
    const headers = config.headers;
    if (headers && typeof headers.delete === "function") {
      headers.delete("Content-Type");
    } else if (headers) {
      delete headers["Content-Type"];
    }
  }

  return config;
});


api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;

    // Handle 401 Unauthorized
    if (
      error.response?.status === 401 &&
      !original?._retry &&
      !AUTH_FREE_ROUTES.some(route => original.url?.includes(route))
    ) {
      const store = useAuthStore.getState();

      // 1. Check if token already changed (prevent redundant refresh if another request/tab did it)
      const currentToken = store.accessToken;
      const sentToken = original.headers.Authorization?.toString().split(" ")[1] || null;

      if (currentToken && sentToken && currentToken !== sentToken) {
        // Token has already been updated elsewhere (another request or tab), just retry
        original._retry = true;
        original.headers.Authorization = `Bearer ${currentToken}`;
        return api(original);
      }

      // 2. If we are already refreshing, just queue this request
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          queue.push((token) => {
            if (!token) return reject(error);
            // Mark as retried so we don't loop if it fails again
            original._retry = true;
            original.headers.Authorization = `Bearer ${token}`;
            resolve(api(original));
          });
        });
      }

      // 3. Start refresh process
      isRefreshing = true;

      try {
        const storedRefreshToken = store.refreshToken;
        if (!storedRefreshToken) throw new Error("No refresh token available");

        const refreshPath = ENDPOINTS.AUTH.REFRESH_TOKEN.replace(/^\//, "");
        const refreshUrl = `${getApiBaseUrl()}/${refreshPath}`;

        console.warn(`🔄 Refreshing access token...`);

        const res = await axios.post(
          refreshUrl,
          {
            refresh_token: storedRefreshToken,
          },
          {
            headers: {
              "Content-Type": "application/json",
            },
            timeout: 15000 // 15s timeout
          }
        );

        const body = res.data ?? {};
        if (body.success !== true) {
          throw new Error(body.message || "Failed to refresh token");
        }

        const payload = body.data ?? body;
        const newToken = payload.access_token ?? payload.token ?? payload.accessToken;
        const newRefreshToken = payload.refresh_token ?? payload.refreshToken ?? null;

        if (!newToken) {
          throw new Error("No access token returned from refresh endpoint");
        }

        // Update the store with new tokens
        store.setToken(newToken, newRefreshToken);

        isRefreshing = false;
        resolveQueue(newToken);

        // Retry the original request with the new token
        original._retry = true;
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      } catch (refreshError: unknown) {
        isRefreshing = false;

        const errObj = refreshError as { response?: { status?: number; data?: { message?: string } }; message?: string };
        const failureStatus = errObj.response?.status;
        const errorMessage = errObj.response?.data?.message || errObj.message;
        const isNetworkError = !errObj.response;

        console.error(`❌ Refresh token failed (Status: ${failureStatus || 'Network'}):`, errorMessage);

        if (isNetworkError) {
          // ⚠️ Network error (Offline, Timeout, etc.) - DON'T logout.
          // Just resolve the queue with null so original requests fail gracefully.
          resolveQueue(null);
          return Promise.reject(refreshError);
        }

        // 🚪 Definitive Auth Failures
        if (failureStatus && [400, 401, 403].includes(failureStatus)) {
          resolveQueue(null); // Clear queue before logout
          console.error("🚪 Session expired or invalid. Logging out for security.");
          useAuthStore.getState().logout();
          if (typeof window !== "undefined") {
            window.location.replace("/?reason=session_expired");
          }
        } else {
          // Other server errors (500, etc.) - resolve queue with null
          resolveQueue(null);
        }

        return Promise.reject(refreshError);
      }
    }

    // If it WAS already a retry and it still failed with 401, that's a mandatory logout
    if (error.response?.status === 401 && original?._retry) {
      console.error("🚪 Session recovery failed (401 on retry). Force logout.");
      useAuthStore.getState().logout();
      if (typeof window !== "undefined") {
        window.location.replace("/?reason=auth_retry_failed");
      }
    }

    return Promise.reject(error);
  }
);


export default api;

// Settings Page Enpoints

function extractReferralCodeValue(raw: unknown): string | null {
  if (typeof raw === "string" && raw.trim()) return raw.trim();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  for (const key of ["code", "referral_code", "data"]) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function pickReferralParty(raw: unknown): ReferralRecord["referee"] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const id = typeof record.id === "string" ? record.id : undefined;
  const name = typeof record.name === "string" ? record.name : undefined;
  if (!id && !name) return null;
  return { id, name };
}

function normalizeReferralRecord(raw: unknown): ReferralRecord | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const id = typeof record.id === "string" ? record.id : null;
  if (!id) return null;

  const item: ReferralRecord = { id };
  if (typeof record.referrer_type === "string") item.referrer_type = record.referrer_type;
  if (typeof record.referrer_id === "string") item.referrer_id = record.referrer_id;
  if (typeof record.referee_id === "string") item.referee_id = record.referee_id;
  if (typeof record.referral_code === "string") item.referral_code = record.referral_code;
  if (typeof record.source === "string") item.source = record.source;
  if (typeof record.created_at === "string") item.created_at = record.created_at;
  item.referee = pickReferralParty(record.referee);
  item.referrer_user = pickReferralParty(record.referrer_user);
  item.referrer_shop = pickReferralParty(record.referrer_shop);
  return item;
}

export async function generateReferralCode(): Promise<string> {
  try {
    const { data: response } = await api.post(ENDPOINTS.REFERRAL.GENERATE_CODE, {
      referrer_type: "SHOP",
    });

    if (response?.success === false) {
      throw new Error(extractApiErrorMessage(response, "Failed to generate referral code"));
    }

    const code = extractReferralCodeValue(response?.data) ?? extractReferralCodeValue(response);
    if (!code) {
      throw new Error("No valid referral code returned");
    }
    return code;
  } catch (err: unknown) {
    if (err instanceof Error && !axios.isAxiosError(err)) throw err;
    throw new Error(extractApiErrorMessage(err, "Failed to generate referral code"));
  }
}

export async function getReferralsByReferrer(
  referrerType: ReferrerType,
  referrerId: string
): Promise<{ success: boolean; message: string; data: ReferralRecord[] }> {
  try {
    const { data } = await api.get(ENDPOINTS.REFERRAL.BY_REFERRER, {
      params: {
        referrer_type: referrerType,
        referrer_id: referrerId,
      },
    });

    if (data?.success === false) {
      throw new Error(extractApiErrorMessage(data, "Failed to load referral history"));
    }

    const payload = data?.data as unknown;
    const rawList: unknown[] = Array.isArray(payload) ? payload : [];
    const records = rawList
      .map(normalizeReferralRecord)
      .filter((item): item is ReferralRecord => item !== null);

    return {
      success: true,
      message: extractApiErrorMessage(data, "Referrals fetched successfully"),
      data: records,
    };
  } catch (err: unknown) {
    if (err instanceof Error && !axios.isAxiosError(err)) throw err;
    throw new Error(extractApiErrorMessage(err, "Failed to load referral history"));
  }
}

export async function getReferralByReferee(
  userId: string
): Promise<{ success: boolean; message: string; data: ReferralRecord | null }> {
  try {
    const { data } = await api.get(ENDPOINTS.REFERRAL.BY_REFEREE(userId));
    if (data?.success === false) {
      return {
        success: false,
        message: extractApiErrorMessage(data, "No referral found for this user"),
        data: null,
      };
    }

    return {
      success: data?.success !== false,
      message: extractApiErrorMessage(data, "Referral found"),
      data: normalizeReferralRecord(data?.data),
    };
  } catch (err: unknown) {
    if (err instanceof Error && !axios.isAxiosError(err)) throw err;
    throw new Error(extractApiErrorMessage(err, "Failed to load referral information"));
  }
}

export async function validateReferralCode(code: string): Promise<{ valid: boolean; message?: string }> {
  const { data } = await api.post(ENDPOINTS.REFERRAL.VALIDATE, {
    referral_code: code.trim(),
  });
  return data;
}

// Shop

export const getShopByUser = async (userId: string): Promise<ShopData> => {
  const { data } = await api.get(ENDPOINTS.SHOP.BY_USER(userId));

  if (!data?.success) {
    throw new Error(data?.message || "Failed to fetch shop details");
  }

  const shop = data.data;
  const rawWallet = shop?.wallet_amount;
  const walletAmount =
    typeof rawWallet === "number" && Number.isFinite(rawWallet)
      ? rawWallet
      : typeof rawWallet === "string" && rawWallet.trim() && Number.isFinite(Number(rawWallet))
        ? Number(rawWallet)
        : 0;

  return {
    id: shop.id,
    shop_id: shop.shop_id,
    name: shop.name,
    address: shop.address,
    latitude: shop.latitude,
    longitude: shop.longitude,
    wallet_amount: walletAmount,
    active: shop.active,
    is_online: shop.is_online,
    auto_accept: extractAutoAcceptFlag(shop),
    service_agreement:
      typeof shop.service_agreement === "string" || shop.service_agreement === null
        ? shop.service_agreement
        : null,
    created_at: shop.created_at,
    updated_at: shop.updated_at,
    user: {
      id: shop.user.id,
      name: shop.user.name,
    },
  };
};

/**
 * Swagger documents PATCH /shop/auto-accept-toggle without a response schema.
 * Read a boolean only when the payload actually contains an auto-accept key.
 */
export function extractAutoAcceptFlag(source: unknown, depth = 0): boolean | null {
  if (!source || typeof source !== "object" || depth > 3) return null;
  const record = source as Record<string, unknown>;

  for (const [key, value] of Object.entries(record)) {
    if (typeof value === "boolean" && /auto[_-]?accept/i.test(key)) {
      return value;
    }
  }

  for (const nestedKey of ["data", "shop", "result"]) {
    const nested = record[nestedKey];
    if (nested && typeof nested === "object") {
      const found = extractAutoAcceptFlag(nested, depth + 1);
      if (found !== null) return found;
    }
  }

  return null;
}

function normalizeApiMessage(message: unknown): string | null {
  if (typeof message === "string" && message.trim()) return message.trim();
  if (Array.isArray(message)) {
    const text = message.filter((item) => typeof item === "string" && item.trim()).join(". ");
    return text || null;
  }
  if (message && typeof message === "object") {
    const nested = (message as { message?: unknown }).message;
    if (typeof nested === "string" && nested.trim()) return nested.trim();
  }
  return null;
}

function apiFailureMessage(data: unknown, fallback: string): string | null {
  if (!data || typeof data !== "object") return null;
  const body = data as { success?: boolean; message?: unknown };
  if (body.success !== false) return null;
  return normalizeApiMessage(body.message) || fallback;
}

function thrownErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "response" in err) {
    const data = (err as { response?: { data?: { message?: unknown } } }).response?.data;
    const fromBody = normalizeApiMessage(data?.message);
    if (fromBody) return fromBody;
  }
  if (err instanceof Error && err.message.trim()) return err.message.trim();
  return fallback;
}

async function putConfirmed(url: string, payload: unknown, fallback: string) {
  try {
    const { data } = await api.put(url, payload);
    const failure = apiFailureMessage(data, fallback);
    if (failure) throw new Error(failure);
    return data;
  } catch (err: unknown) {
    throw new Error(thrownErrorMessage(err, fallback));
  }
}

export const toggleShopOnline = async (
  shopId: string,
  payload: { is_online: boolean }
) => {
  return putConfirmed(
    ENDPOINTS.SHOP.TOGGLE_ONLINE(shopId),
    payload,
    "Failed to update online status"
  );
};

export const toggleShopAutoAccept = async (): Promise<{
  success: boolean;
  message?: unknown;
  data?: unknown;
  auto_accept: boolean | null;
}> => {
  try {
    const { data } = await api.patch(ENDPOINTS.SHOP.AUTO_ACCEPT_TOGGLE);
    const failure = apiFailureMessage(data, "Failed to update auto-accept");
    if (failure) throw new Error(failure);
    return {
      success: data?.success !== false,
      message: data?.message,
      data: data?.data ?? data,
      auto_accept: extractAutoAcceptFlag(data),
    };
  } catch (err: unknown) {
    throw new Error(thrownErrorMessage(err, "Failed to update auto-accept"));
  }
};



export const updateShop = async (shopId: string, payload: Record<string, unknown>) => {
  return putConfirmed(ENDPOINTS.SHOP.UPDATE(shopId), payload, "Failed to update shop");
};

export interface UpdateProfileDto {
  name?: string;
  email_id?: string;
  mobile_number?: string;
}

export const updateUserProfile = async (payload: UpdateProfileDto) => {
  return putConfirmed(ENDPOINTS.USER.PROFILE, payload, "Failed to update profile");
};

export const updateUser = async (userId: string, payload: { name: string; email_id: string }) => {
  return putConfirmed(ENDPOINTS.USER.UPDATE(userId), payload, "Failed to update profile");
};

// FCM Token Registration
export interface FcmTokenPayload {
  fcm_token?: string;
  web_fcm_token?: string;
}

export const updateFcmToken = async (payload: FcmTokenPayload) => {
  const { data } = await api.put(ENDPOINTS.USER.FCM_TOKEN, payload);
  return data;
};

// Maps

export const reverseGeocode = async (id: string, lat: number, lng: number) => {
  try {
    const { data } = await api.get(ENDPOINTS.MAPS.GEOCODE, {
      params: { id, latlng: `${lat},${lng}` },
    });
    return data;
  } catch (error: unknown) {
    const errObj = error as { response?: { data?: { message?: string } }; message?: string };
    console.error("Reverse geocode error:", error);
    throw new Error(errObj.response?.data?.message || "Failed to get address from location");
  }
};

// Dashboard API & Available Pool

export interface DashboardStatusCounts {
  pending: number;
  active: number;
  applied: number;
  completed: number;
  cancelled_by_user?: number;
  cancelled_by_shop?: number;
  rejected_by_shop?: number;
}

export interface DashboardStatsData {
  status_counts: DashboardStatusCounts;
  total_earnings?: number;
}

export interface DashboardStatsResponse {
  success: boolean;
  message: string;
  data: DashboardStatsData;
}

export const getDashboardStats = async (shopId: string): Promise<DashboardStatsResponse> => {
  try {
    const { data } = await api.get<DashboardStatsResponse>(
      ENDPOINTS.SERVICE_REQUEST.DASHBOARD(shopId)
    );
    return data;
  } catch (error: unknown) {
    const errObj = error as { response?: { data?: { message?: string } }; message?: string };
    throw new Error(errObj.response?.data?.message || "Failed to fetch dashboard details");
  }
};

/** Swagger `ApiResponseDto` envelope used by available-pool, shop-claim, and start-order. */
export interface ApiResponseDto {
  success: boolean;
  message: string;
  data?: Record<string, unknown>;
}

/**
 * GET /v2/service-request/shop/available-pool confirmed payload:
 * `data.pool` (orders array), `data.can_claim`, `data.active_orders_count`, `data.capacity_limit`.
 * Pool item claim id is queue `service_request.id` (`requestId` / entity `id`), never batch request_id, detail id, or tracking id.
 */
export interface AvailablePoolResult {
  success: boolean;
  message: string;
  pool: unknown[];
  can_claim: boolean | null;
  active_orders_count: number | null;
  capacity_limit: number | null;
  reason: string | null;
  min_wallet_balance: number | null;
  current_balance: number | null;
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

const GENUINELY_ACTIVE_ONLINE_STATUSES = new Set([
  "accepted",
  "pending",
  "active",
  "in_progress",
  "applied",
  "acknowledgment_sent",
]);

/** Shop-owned Online Upload/doorstep rows that still occupy the 1-active claim slot. */
export function isGenuinelyActiveOnlineOrder(request: {
  deliveryMode?: string | null;
  status?: string | null;
  trackingRecordId?: string | null;
}): boolean {
  const mode = request.deliveryMode;
  if (mode !== "online_upload" && mode !== "doorstep_delivery") return false;
  const status = request.status || "";
  if (status === "completed" || status === "rejected" || status === "upcoming") return false;
  if (status.startsWith("cancelled")) return false;
  if (!GENUINELY_ACTIVE_ONLINE_STATUSES.has(status)) return false;
  if (status === "pending" && !request.trackingRecordId) return false;
  return true;
}

export function onlineActiveOrderCount(
  requests: Array<{
    deliveryMode?: string | null;
    status?: string | null;
    trackingRecordId?: string | null;
  }>,
): number {
  let count = 0;
  for (const request of requests) {
    if (isGenuinelyActiveOnlineOrder(request)) count += 1;
  }
  return count;
}

export function onlineClaimLimit(capacityLimit: number | null | undefined): number {
  return typeof capacityLimit === "number" && capacityLimit > 0 ? capacityLimit : 1;
}

export function isAvailablePoolClaimEligible(
  pool: Pick<AvailablePoolResult, "can_claim" | "active_orders_count" | "capacity_limit">,
  localActiveCount?: number | null,
): boolean | null {
  const limit = onlineClaimLimit(pool.capacity_limit);
  if (typeof localActiveCount === "number") {
    return localActiveCount < limit;
  }
  const hasClaimFlag = pool.can_claim !== null;
  const hasCapacity = pool.active_orders_count !== null && pool.capacity_limit !== null;
  if (!hasClaimFlag && !hasCapacity) return null;
  if (pool.can_claim === false) return false;
  if (hasCapacity && (pool.active_orders_count as number) >= (pool.capacity_limit as number)) {
    return false;
  }
  if (pool.can_claim === true) return true;
  if (hasCapacity) return (pool.active_orders_count as number) < (pool.capacity_limit as number);
  return null;
}

export const getAvailablePool = async (): Promise<AvailablePoolResult> => {
  try {
    const { data } = await api.get(ENDPOINTS.SERVICE_REQUEST.AVAILABLE_POOL);
    const payload = data?.data;
    const envelope =
      payload && typeof payload === "object" && !Array.isArray(payload)
        ? (payload as Record<string, unknown>)
        : null;

    return {
      success: Boolean(data?.success),
      message: typeof data?.message === "string" ? data.message : "",
      pool: Array.isArray(envelope?.pool) ? envelope.pool : [],
      can_claim: typeof envelope?.can_claim === "boolean" ? envelope.can_claim : null,
      active_orders_count: asFiniteNumber(envelope?.active_orders_count),
      capacity_limit: asFiniteNumber(envelope?.capacity_limit),
      reason: typeof envelope?.reason === "string" ? envelope.reason : null,
      min_wallet_balance: asFiniteNumber(envelope?.min_wallet_balance),
      current_balance: asFiniteNumber(envelope?.current_balance),
    };
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    const error = new Error(extractApiErrorMessage(err, "Failed to fetch available pool"));
    (error as unknown as { status: number }).status = status ?? 0;
    throw error;
  }
};

export const claimServiceRequest = async (requestId: string): Promise<unknown> => {
  try {
    const { data } = await api.post(ENDPOINTS.SERVICE_REQUEST.SHOP_CLAIM(requestId));
    if (data?.success === false) {
      throw new Error(extractApiErrorMessage(data, "Failed to claim order"));
    }
    return data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 409) {
      const error = new Error("This order has already been claimed by another center");
      (error as unknown as { status: number }).status = 409;
      throw error;
    }
    const error = new Error(extractApiErrorMessage(err, "Failed to claim order"));
    (error as unknown as { status?: number }).status = status;
    throw error;
  }
};

/**
 * Swagger GET /v2/service-request/tracking/list and /tracking/read/{id}
 * both return ApiResponseDto. List items are read only from `data.items`.
 */
export interface TrackingApiResponse {
  success: boolean;
  message: string;
  data: unknown;
}

/**
 * Live GET /v2/service-request/tracking/list `data.items[]`.
 * `id` === `request_id`. `request_id` is POST upload-acknowledgment `request_id`.
 * `detail_id` matches the service detail row. There is no separate tracking-record id.
 * `logs[].id` is not used.
 */
export interface TrackingListItem {
  id: string;
  request_id: string;
  detail_id: string;
}

export function parseTrackingListItems(data: unknown): TrackingListItem[] {
  if (!data || typeof data !== "object" || Array.isArray(data)) return [];
  const items = (data as Record<string, unknown>).items;
  if (!Array.isArray(items)) return [];

  const parsed: TrackingListItem[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const request_id = typeof rec.request_id === "string" ? rec.request_id.trim() : "";
    const id = typeof rec.id === "string" ? rec.id.trim() : "";
    const ackRequestId = request_id || id;
    const detail_id = typeof rec.detail_id === "string" ? rec.detail_id.trim() : "";
    if (!ackRequestId || !detail_id) continue;
    if (ackRequestId.toLowerCase() === detail_id.toLowerCase()) continue;
    parsed.push({
      id: id || ackRequestId,
      request_id: ackRequestId,
      detail_id,
    });
  }
  return parsed;
}

function asTrackingApiResponse(body: unknown): TrackingApiResponse {
  const rec =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  return {
    success: Boolean(rec?.success),
    message: typeof rec?.message === "string" ? rec.message : "",
    data: rec && "data" in rec ? rec.data : undefined,
  };
}

export const getTrackedServiceRequestList = async (): Promise<TrackingApiResponse> => {
  try {
    const { data } = await api.get(ENDPOINTS.SERVICE_REQUEST.TRACKING_LIST);
    return asTrackingApiResponse(data);
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    const error = new Error(extractApiErrorMessage(err, "Failed to fetch tracked service requests"));
    (error as unknown as { status?: number }).status = status;
    throw error;
  }
};

export const getTrackedServiceRequestById = async (id: string): Promise<TrackingApiResponse> => {
  try {
    const { data } = await api.get(ENDPOINTS.SERVICE_REQUEST.TRACKING_READ(id));
    return asTrackingApiResponse(data);
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    const error = new Error(extractApiErrorMessage(err, "Failed to fetch tracked service request"));
    (error as unknown as { status?: number }).status = status;
    throw error;
  }
};

export const getServiceRequestById = async (id: string): Promise<RawServiceRequest> => {
  try {
    const { data } = await api.get(ENDPOINTS.SERVICE_REQUEST.READ(id));
    if (!data?.success || !data?.data) {
      throw new Error(data?.message || "Service request not found");
    }
    return data.data;
  } catch (err: unknown) {
    const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
    throw new Error(msg || (err instanceof Error ? err.message : "Failed to load request details"));
  }
};

/** Opens GET /v2/service-request/invoice/{id} with the shop session. */
export const openServiceRequestInvoice = async (requestId: string): Promise<void> => {
  const response = await api.get(ENDPOINTS.SERVICE_REQUEST.INVOICE(requestId), {
    responseType: "blob",
  });
  const blob = response.data as Blob;
  const type = blob.type || String(response.headers?.["content-type"] || "");
  if (type.includes("application/json") || type.includes("text/")) {
    const text = await blob.text();
    let message = "Invoice is not available for this request";
    try {
      const parsed = JSON.parse(text) as { message?: string };
      if (typeof parsed.message === "string" && parsed.message.trim()) {
        message = parsed.message.trim();
      }
    } catch {
      if (text.trim()) message = "Invoice is not available for this request";
    }
    throw new Error(message);
  }
  const file = blob.type ? blob : new Blob([blob], { type: "application/pdf" });
  const objectUrl = URL.createObjectURL(file);
  const opened = window.open(objectUrl, "_blank", "noopener,noreferrer");
  if (!opened) {
    URL.revokeObjectURL(objectUrl);
    throw new Error("Allow pop-ups to view the invoice");
  }
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
};

export const startServiceOrder = async (requestId: string): Promise<unknown> => {
  try {
    const { data } = await api.put(ENDPOINTS.SERVICE_REQUEST.START_ORDER, { request_id: requestId });
    if (data?.success === false) {
      throw new Error(extractApiErrorMessage(data, "Failed to start order processing"));
    }
    return data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    const error = new Error(extractApiErrorMessage(err, "Failed to start order processing"));
    (error as unknown as { status?: number }).status = status;
    throw error;
  }
};

/** Swagger `RequestExtraTimeDto`. `request_id` is Service Request UUID or Detail UUID. */
export interface RequestExtraTimeDto {
  request_id: string;
  extra_minutes: number;
}

export const requestExtraTime = async (payload: RequestExtraTimeDto): Promise<unknown> => {
  try {
    const { data } = await api.post(ENDPOINTS.SERVICE_REQUEST.REQUEST_EXTRA_TIME, {
      request_id: payload.request_id,
      extra_minutes: payload.extra_minutes,
    });
    if (data?.success === false) {
      throw new Error(extractApiErrorMessage(data, "Failed to request extra time"));
    }
    return data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    const error = new Error(extractApiErrorMessage(err, "Failed to request extra time"));
    (error as unknown as { status?: number }).status = status;
    throw error;
  }
};

/** Swagger `ShopUnassignDto`. `reason` is optional. Path `{requestId}` is the service request id. */
export interface ShopUnassignDto {
  reason?: string;
}

export const unassignShopServiceRequest = async (
  requestId: string,
  reason?: string,
): Promise<unknown> => {
  const body: ShopUnassignDto = {};
  const trimmed = typeof reason === "string" ? reason.trim() : "";
  if (trimmed) body.reason = trimmed;

  try {
    const { data } = await api.post(ENDPOINTS.SERVICE_REQUEST.SHOP_UNASSIGN(requestId), body);
    if (data?.success === false) {
      throw new Error(extractApiErrorMessage(data, "Failed to unassign order"));
    }
    return data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    const error = new Error(extractApiErrorMessage(err, "Failed to unassign order"));
    (error as unknown as { status?: number }).status = status;
    throw error;
  }
};

/** Swagger `VerifyPaymentDto`. `request_id` is the service request tracking id. */
export interface VerifyPaymentDto {
  request_id: string;
  gateway_payment_id: string;
  gateway_signature?: string;
  payment_mode?: string;
}

export type PhonePePaymentState = "pending" | "paid" | "failed" | "cancelled" | "unknown";

export interface PhonePeCheckoutResult {
  checkoutUrl: string;
  merchantOrderId: string;
  message: string;
}

export interface PhonePeStatusResult {
  paymentState: PhonePePaymentState;
  merchantOrderId: string | null;
  gatewayPaymentId: string | null;
  gatewaySignature: string | null;
  paymentMode: string | null;
  message: string;
}

function asPlainRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function firstNonEmptyString(source: Record<string, unknown> | null, keys: string[]): string | null {
  if (!source) return null;
  for (const key of keys) {
    const value = source[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function isHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

function extractPhonePeCheckoutUrl(payload: Record<string, unknown> | null): string | null {
  if (!payload) return null;
  const direct = firstNonEmptyString(payload, [
    "checkout_url",
    "checkoutUrl",
    "redirect_url",
    "redirectUrl",
    "payment_url",
    "paymentUrl",
    "url",
  ]);
  if (direct && isHttpUrl(direct)) return direct;

  const instrument = asPlainRecord(payload.instrumentResponse) || asPlainRecord(payload.instrument_response);
  const redirectInfo = asPlainRecord(instrument?.redirectInfo) || asPlainRecord(instrument?.redirect_info);
  const nested = firstNonEmptyString(redirectInfo, ["url", "redirect_url", "redirectUrl"]);
  if (nested && isHttpUrl(nested)) return nested;
  return null;
}

function extractMerchantOrderId(payload: Record<string, unknown> | null): string | null {
  if (!payload) return null;
  return firstNonEmptyString(payload, [
    "merchantOrderId",
    "merchant_order_id",
    "merchant_orderId",
    "merchantOrderID",
  ]);
}

export function parsePhonePeCheckoutResponse(body: unknown): PhonePeCheckoutResult {
  const envelope = asPlainRecord(body);
  const payload = asPlainRecord(envelope?.data) || envelope;
  const nestedPayload = asPlainRecord(payload?.data) || payload;
  const checkoutUrl = extractPhonePeCheckoutUrl(nestedPayload) || extractPhonePeCheckoutUrl(payload);
  const merchantOrderId =
    extractMerchantOrderId(nestedPayload) ||
    extractMerchantOrderId(payload) ||
    extractMerchantOrderId(envelope);
  if (!checkoutUrl || !merchantOrderId) {
    throw new Error(
      "PhonePe checkout response did not include both a checkout URL and merchantOrderId.",
    );
  }
  const message =
    firstNonEmptyString(envelope, ["message"]) || "PhonePe checkout URL returned.";
  return { checkoutUrl, merchantOrderId, message };
}

function classifyPhonePePaymentState(value: string | null): PhonePePaymentState {
  if (!value) return "unknown";
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (
    normalized === "paid" ||
    normalized === "completed" ||
    normalized === "complete" ||
    normalized === "payment_success"
  ) {
    return "paid";
  }
  if (
    normalized === "pending" ||
    normalized === "initiated" ||
    normalized === "created" ||
    normalized === "pending_payment" ||
    normalized === "payment_pending"
  ) {
    return "pending";
  }
  if (
    normalized === "failed" ||
    normalized === "failure" ||
    normalized === "error" ||
    normalized === "payment_error" ||
    normalized === "payment_declined" ||
    normalized === "declined"
  ) {
    return "failed";
  }
  if (normalized === "cancelled" || normalized === "canceled") {
    return "cancelled";
  }
  return "unknown";
}

export function parsePhonePeStatusResponse(body: unknown): PhonePeStatusResult {
  const envelope = asPlainRecord(body);
  const payload = asPlainRecord(envelope?.data) || envelope;
  const nestedPayload = asPlainRecord(payload?.data) || payload;
  const sources = [nestedPayload, payload, envelope];
  const stateValue =
    firstNonEmptyString(nestedPayload, ["payment_status", "paymentStatus"]) ||
    firstNonEmptyString(payload, ["payment_status", "paymentStatus"]) ||
    firstNonEmptyString(nestedPayload, ["state", "code"]) ||
    firstNonEmptyString(payload, ["state", "code"]) ||
    firstNonEmptyString(nestedPayload, ["status"]) ||
    firstNonEmptyString(payload, ["status"]);
  const gatewayPaymentId = sources.reduce<string | null>(
    (found, source) =>
      found ||
      firstNonEmptyString(source, [
        "gateway_payment_id",
        "gatewayPaymentId",
        "payment_id",
        "paymentId",
        "transaction_id",
        "transactionId",
      ]),
    null,
  );
  const gatewaySignature = sources.reduce<string | null>(
    (found, source) =>
      found || firstNonEmptyString(source, ["gateway_signature", "gatewaySignature", "signature"]),
    null,
  );
  const paymentMode = sources.reduce<string | null>(
    (found, source) => found || firstNonEmptyString(source, ["payment_mode", "paymentMode"]),
    null,
  );
  const merchantOrderId =
    extractMerchantOrderId(nestedPayload) ||
    extractMerchantOrderId(payload) ||
    extractMerchantOrderId(envelope);
  const message = firstNonEmptyString(envelope, ["message"]) || "";
  return {
    paymentState: classifyPhonePePaymentState(stateValue),
    merchantOrderId,
    gatewayPaymentId,
    gatewaySignature,
    paymentMode,
    message,
  };
}

export const getPhonePeCheckoutUrl = async (requestId: string): Promise<PhonePeCheckoutResult> => {
  try {
    const { data } = await api.get(ENDPOINTS.SERVICE_REQUEST.PHONEPE_CHECKOUT_URL(requestId));
    if (data?.success === false) {
      throw new Error(extractApiErrorMessage(data, "Failed to get PhonePe checkout URL"));
    }
    return parsePhonePeCheckoutResponse(data);
  } catch (err: unknown) {
    if (err instanceof Error && err.message.includes("merchantOrderId")) throw err;
    const status = (err as { response?: { status?: number } })?.response?.status;
    const error = new Error(extractApiErrorMessage(err, "Failed to get PhonePe checkout URL"));
    (error as unknown as { status?: number }).status = status;
    throw error;
  }
};

export const getPhonePePaymentStatus = async (merchantOrderId: string): Promise<PhonePeStatusResult> => {
  try {
    const { data } = await api.get(ENDPOINTS.SERVICE_REQUEST.PHONEPE_STATUS(merchantOrderId));
    if (data?.success === false) {
      throw new Error(extractApiErrorMessage(data, "Failed to check PhonePe payment status"));
    }
    return parsePhonePeStatusResponse(data);
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    const error = new Error(extractApiErrorMessage(err, "Failed to check PhonePe payment status"));
    (error as unknown as { status?: number }).status = status;
    throw error;
  }
};

export const verifyServiceRequestPayment = async (payload: VerifyPaymentDto): Promise<unknown> => {
  const body: VerifyPaymentDto = {
    request_id: payload.request_id,
    gateway_payment_id: payload.gateway_payment_id,
  };
  if (payload.gateway_signature?.trim()) body.gateway_signature = payload.gateway_signature.trim();
  if (payload.payment_mode?.trim()) body.payment_mode = payload.payment_mode.trim();

  try {
    const { data } = await api.post(ENDPOINTS.SERVICE_REQUEST.VERIFY_PAYMENT, body);
    if (data?.success === false) {
      throw new Error(extractApiErrorMessage(data, "Failed to verify payment"));
    }
    return data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    const error = new Error(extractApiErrorMessage(err, "Failed to verify payment"));
    (error as unknown as { status?: number }).status = status;
    throw error;
  }
};

export const uploadAcknowledgment = async (
  requestId: string,
  acknowledgmentNumber: string,
  file: File,
): Promise<unknown> => {
  const trackingRequestId = typeof requestId === "string" ? requestId.trim() : "";
  const number = typeof acknowledgmentNumber === "string" ? acknowledgmentNumber.trim() : "";
  if (!trackingRequestId) {
    throw new Error("Acknowledgment upload request_id is required.");
  }
  if (!number) {
    throw new Error("Acknowledgment number is required.");
  }
  if (!(file instanceof File)) {
    throw new Error("Acknowledgment slip is required.");
  }

  const formData = new FormData();
  formData.append("request_id", trackingRequestId);
  formData.append("acknowledgment_number", number);
  formData.append("file", file);

  try {
    const { data } = await api.post(ENDPOINTS.SERVICE_REQUEST.UPLOAD_ACKNOWLEDGMENT, formData, {
      timeout: 60000,
      // Axios 1.13 POST defaults Content-Type to application/x-www-form-urlencoded
      // after JSON is cleared. That header on FormData turns `file` into a normal
      // body field; Nest then returns "property file should not exist".
      // `false` keeps the header unset so the browser sets multipart + boundary.
      headers: { "Content-Type": false },
      transformRequest: [
        (payload, headers) => {
          if (headers && typeof headers.setContentType === "function") {
            headers.setContentType(false);
          } else if (headers && typeof headers.delete === "function") {
            headers.delete("Content-Type");
          }
          return payload;
        },
      ],
    });
    if (data?.success === false) {
      throw new Error(extractApiErrorMessage(data, "Failed to upload acknowledgment"));
    }
    return data;
  } catch (err: unknown) {
    if (err instanceof Error && !axios.isAxiosError(err)) throw err;
    const status = axios.isAxiosError(err) ? err.response?.status : undefined;
    const data = axios.isAxiosError(err) ? err.response?.data : undefined;
    const error = new Error(extractApiErrorMessage(data ?? err, "Failed to upload acknowledgment"));
    (error as unknown as { status?: number }).status = status;
    throw error;
  }
};

/**
 * POST `/v2/service-request/shop/upload-return-file`
 * Latest Swagger documents JWT + 201 `ApiResponseDto` and omits `requestBody`.
 * Multipart fields used: `request_id`, `file`.
 * Swagger does not describe which UUID `request_id` is.
 */
export const uploadShopReturnFile = async (
  requestId: string,
  file: File,
): Promise<unknown> => {
  const trimmed = typeof requestId === "string" ? requestId.trim() : "";
  if (!trimmed) {
    throw new Error("Upload return file request_id is required.");
  }
  if (!(file instanceof File)) {
    throw new Error("A certificate file is required.");
  }

  const formData = new FormData();
  formData.append("request_id", trimmed);
  formData.append("file", file);

  try {
    const { data } = await api.post(ENDPOINTS.SERVICE_REQUEST.UPLOAD_RETURN_FILE, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    if (data?.success === false) {
      throw new Error(extractApiErrorMessage(data, "Failed to upload return file"));
    }
    return data;
  } catch (err: unknown) {
    if (err instanceof Error && !axios.isAxiosError(err)) throw err;
    const status = axios.isAxiosError(err) ? err.response?.status : undefined;
    const error = new Error(extractApiErrorMessage(err, "Failed to upload return file"));
    (error as unknown as { status?: number }).status = status;
    throw error;
  }
};

export interface CancelShopRequestDto {
  request_id: string;
  shop_id: string;
  reason: string;
}

export const cancelServiceRequestByShop = async (
  requestId: string,
  reason: string,
  shopId?: string,
): Promise<unknown> => {
  try {
    const resolvedShopId = shopId || useShopStore.getState().shop?.id || "";
    const payload: CancelShopRequestDto = {
      request_id: requestId,
      shop_id: resolvedShopId,
      reason,
    };
    const { data } = await api.post(ENDPOINTS.SERVICE_REQUEST.SHOP_CANCEL, payload);
    return data;
  } catch (err: unknown) {
    const status = (err as { response?: { status?: number } })?.response?.status;
    if (status === 404) {
      const error = new Error("Shop cancellation endpoint is not available on this server (HTTP 404)");
      (error as unknown as { status: number }).status = 404;
      throw error;
    }
    const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
    throw new Error(msg || (err instanceof Error ? err.message : "Failed to cancel service request"));
  }
};

export interface ReturnFileItem {
  id?: string;
  label: string;
  fileName?: string;
  fileSize?: string;
  fileType?: string;
  uploadedAt?: string | null;
  url: string | null;
}

function asReturnFileRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function pickReturnFileUrl(rec: Record<string, unknown>): string | null {
  for (const key of ["url", "path", "file_url", "download_url"] as const) {
    const value = rec[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

function pickReturnFileName(rec: Record<string, unknown>): string {
  for (const key of ["filename", "file_name", "fileName", "name"] as const) {
    const value = rec[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function collectReturnFileRecords(payload: unknown, depth = 0): Record<string, unknown>[] {
  if (depth > 5 || payload == null) return [];
  if (typeof payload === "string") {
    const trimmed = payload.trim();
    return trimmed ? [{ url: trimmed }] : [];
  }
  if (Array.isArray(payload)) {
    return payload.flatMap((item) => collectReturnFileRecords(item, depth + 1));
  }
  const rec = asReturnFileRecord(payload);
  if (!rec) return [];

  const nested: Record<string, unknown>[] = [];
  for (const key of ["data", "file", "document", "documents", "files", "result", "items"] as const) {
    if (rec[key] !== undefined && rec[key] !== null) {
      nested.push(...collectReturnFileRecords(rec[key], depth + 1));
    }
  }

  if (pickReturnFileUrl(rec) || pickReturnFileName(rec)) {
    return [rec, ...nested];
  }
  return nested;
}

function mapReturnFileRecord(rec: Record<string, unknown>, index: number): ReturnFileItem | null {
  const url = pickReturnFileUrl(rec);
  const fileName =
    pickReturnFileName(rec) || (url ? url.split("?")[0].split("/").pop() || "" : "");
  if (!url && !fileName) return null;
  const labelFromField =
    (typeof rec.label === "string" && rec.label.trim()) ||
    (typeof rec.title === "string" && rec.title.trim()) ||
    "";
  const id = typeof rec.id === "string" && rec.id.trim() ? rec.id.trim() : undefined;
  let fileSize: string | undefined;
  if (typeof rec.size === "number" && rec.size > 0) {
    fileSize = `${rec.size} B`;
  } else if (typeof rec.fileSize === "string" && rec.fileSize.trim()) {
    fileSize = rec.fileSize.trim();
  }
  const uploadedAt =
    (typeof rec.created_at === "string" && rec.created_at) ||
    (typeof rec.uploaded_at === "string" && rec.uploaded_at) ||
    null;
  return {
    id: id || `return-file-${index}`,
    label: labelFromField || "Returned document",
    fileName: fileName || undefined,
    fileSize,
    uploadedAt,
    url,
  };
}

/**
 * GET `/v2/service-request/return-file/{requestId}` is Swagger `ApiResponseDto`.
 * `data` shape is not documented; map only url/path/file_url/download_url records.
 */
export function parseReturnFileItems(payload: unknown): ReturnFileItem[] {
  const records = collectReturnFileRecords(payload);
  const items: ReturnFileItem[] = [];
  const seen = new Set<string>();
  records.forEach((rec, index) => {
    const mapped = mapReturnFileRecord(rec, index);
    if (!mapped) return;
    const key = mapped.url || `${mapped.fileName || ""}:${mapped.id || index}`;
    if (seen.has(key)) return;
    seen.add(key);
    items.push(mapped);
  });
  return items;
}

/**
 * GET `/v2/service-request/return-file/{requestId}`.
 * JWT required. 200 JSON envelope. HTTP 404 means no document for this request.
 */
export const getServiceRequestReturnFile = async (requestId: string): Promise<ReturnFileItem[]> => {
  const trimmed = typeof requestId === "string" ? requestId.trim() : "";
  if (!trimmed) {
    throw new Error("Return file request_id is required.");
  }
  try {
    const { data } = await api.get(ENDPOINTS.SERVICE_REQUEST.RETURN_FILE(trimmed));
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new Error("Return file response was not a success/message/data envelope.");
    }
    const envelope = data as { success?: unknown; message?: unknown };
    if (envelope.success === false) {
      throw new Error(
        (typeof envelope.message === "string" && envelope.message.trim()) ||
          "Failed to load return file",
      );
    }
    return parseReturnFileItems(data);
  } catch (err: unknown) {
    if (err instanceof Error && !axios.isAxiosError(err)) throw err;
    if (axios.isAxiosError(err) && err.response?.status === 404) {
      return [];
    }
    throw new Error(extractApiErrorMessage(err, "Failed to load return file"));
  }
};


// News

export const getNewsList = async (params?: { limit?: number; offset?: number }): Promise<NewsResponse> => {
  const { data } = await api.get(ENDPOINTS.NEWS.LIST, { params });
  if (!data?.success) {
    throw new Error(data?.message || "Failed to fetch news list");
  }
  return data;
};

export const getNewsDetail = async (id: string): Promise<NewsDetailResponse> => {
  const { data } = await api.get(ENDPOINTS.NEWS.READ(id));
  if (!data?.success) {
    throw new Error(data?.message || "Failed to fetch news detail");
  }
  return data;
};

// Alert Messages

export const getAlertMessages = async (): Promise<AlertMessageApiResponse> => {
  const { data } = await api.get<AlertMessageApiResponse>(ENDPOINTS.ALERT_MESSAGE.LIST);
  return data;
};

// User Profile & Authentication (Authenticated User via GET /v2/auth/me)

export interface AuthMeApiResponse {
  success: boolean;
  data: User;
  message?: string;
}

export const getAuthMe = async (): Promise<AuthMeApiResponse> => {
  const { data } = await api.get(ENDPOINTS.AUTH.ME);
  if (data && typeof data === "object") {
    if ("success" in data && "data" in data) {
      return data as AuthMeApiResponse;
    }
    const userPayload = (data.data || data.user || data) as User;
    return {
      success: true,
      data: userPayload,
      message: data.message,
    };
  }
  return {
    success: false,
    data: data as User,
  };
};

export const getUserProfile = getAuthMe;

// Active User Sessions (via GET /v2/auth/sessions)

export interface UserSession {
  id: string;
  user_id?: string;
  device?: string;
  device_info?: string;
  user_agent?: string;
  ip_address?: string;
  ip?: string;
  last_active?: string;
  last_activity?: string;
  created_at?: string;
  updated_at?: string;
  is_current?: boolean;
}

export interface AuthSessionsApiResponse {
  success: boolean;
  message?: string;
  data: UserSession[];
}

export const getAuthSessions = async (): Promise<AuthSessionsApiResponse> => {
  const { data } = await api.get(ENDPOINTS.AUTH.SESSIONS);
  if (Array.isArray(data)) {
    return { success: true, data };
  }
  if (data && typeof data === "object") {
    if (Array.isArray(data.data)) {
      return { success: data.success !== false, data: data.data, message: data.message };
    }
    if (Array.isArray(data.sessions)) {
      return { success: data.success !== false, data: data.sessions, message: data.message };
    }
  }
  return { success: Boolean(data?.success), data: [], message: data?.message };
};

export const getUserById = async (userId: string): Promise<{ success: boolean; data: User; message?: string }> => {
  const { data } = await api.get(ENDPOINTS.USER.READ(userId));
  return data;
};

export const getShopById = async (shopId: string): Promise<{ success: boolean; data: ShopData; message?: string }> => {
  const { data } = await api.get(ENDPOINTS.SHOP.READ(shopId));
  return data;
};



export const uploadServiceAgreement = async (
  shopId: string,
  file: File,
  onProgress?: (percent: number) => void
) => {
  const formData = new FormData();
  formData.append("service_agreement", file);

  try {
    const { data } = await api.post(
      ENDPOINTS.SHOP.UPLOAD_SERVICE_AGREEMENT(shopId),
      formData,
      {
        timeout: 60000,
        onUploadProgress: (event) => {
          if (!onProgress) return;
          const total = event.total;
          if (!total) return;
          onProgress(Math.min(100, Math.round((event.loaded * 100) / total)));
        },
      }
    );

    if (data?.success === false) {
      throw new Error(extractApiErrorMessage(data, "Failed to upload agreement"));
    }

    return data;
  } catch (err: unknown) {
    throw new Error(extractApiErrorMessage(err, "Failed to upload agreement"));
  }
};

function shopMessageGetConfig() {
  return {
    params: { _: Date.now() },
  };
}

function extractTicketList(data: unknown): SupportTicketItem[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") {
    const rec = data as Record<string, unknown>;
    if (Array.isArray(rec.items)) return rec.items as SupportTicketItem[];
    if (Array.isArray(rec.tickets)) return rec.tickets as SupportTicketItem[];
    if (Array.isArray(rec.rows)) return rec.rows as SupportTicketItem[];
    if (Array.isArray(rec.data)) return rec.data as SupportTicketItem[];
  }
  return [];
}

function extractTicketMessages(ticket: SupportTicketItem | null): SupportTicketMessage[] {
  if (!ticket) return [];
  const rawList = Array.isArray(ticket.messages)
    ? ticket.messages
    : Array.isArray(ticket.replies)
    ? ticket.replies
    : [];

  const mapped: SupportTicketMessage[] = [];

  // If initial ticket description is present and not duplicated in rawList, add it as first message
  const hasFirstMessage = rawList.some(
    (m: SupportTicketMessage) => (m.message || "") === (ticket.description || "")
  );
  if (!hasFirstMessage && ticket.description) {
    mapped.push({
      id: `${ticket.id || "ticket"}-init`,
      ticket_id: ticket.id || "",
      sender_role: ticket.user_role === "customer" ? "customer" : "shop",
      message: ticket.description,
      attachment_url: ticket.attachment_url || null,
      attachment_name: ticket.attachment_name || null,
      created_at: ticket.created_at || new Date().toISOString(),
      read_at: null,
    });
  }

  for (const item of rawList) {
    mapped.push({
      id: item.id || `msg-${Math.random().toString(36).slice(2, 9)}`,
      ticket_id: item.ticket_id || ticket.id || "",
      sender_id: item.sender_id,
      sender_role: item.sender_role || "shop",
      message: item.message || "",
      attachment_url: item.attachment_url || null,
      attachment_name: item.attachment_name || null,
      created_at: item.created_at || ticket.created_at || new Date().toISOString(),
      read_at: item.read_at || null,
    });
  }

  return mapped;
}

// ── Live Support Ticket Operations (Swagger: /v1/support-ticket/*) ──

export async function createSupportTicket(
  payload: CreateSupportTicketDto
): Promise<{ success: boolean; data?: unknown; message?: string }> {
  const body: Record<string, unknown> = {
    subject: payload.subject.trim(),
    description: payload.description.trim(),
    priority: payload.priority || "medium",
  };
  if (payload.scheme_id) body.scheme_id = payload.scheme_id;
  if (payload.service_category_id) body.service_category_id = payload.service_category_id;
  if (payload.service_id) body.service_id = payload.service_id;
  // Guard: Only send attachment_url if it is a valid remote URL (never pass local blob URLs)
  if (payload.attachment_url && !payload.attachment_url.startsWith("blob:")) {
    body.attachment_url = payload.attachment_url;
  }
  if (payload.attachment_name) body.attachment_name = payload.attachment_name;

  const { data } = await api.post(ENDPOINTS.SUPPORT_TICKET.CREATE, body);
  return data;
}

export async function fetchMySupportTickets(params?: {
  status?: string;
  user_role?: string;
  search?: string;
  page?: number | string;
  limit?: number | string;
}): Promise<{ success: boolean; data: SupportTicketItem[]; message?: string }> {
  const config = {
    ...shopMessageGetConfig(),
    params: {
      ...shopMessageGetConfig().params,
      user_role: params?.user_role || "shop",
      limit: params?.limit || 50,
      ...(params?.status ? { status: params.status } : {}),
      ...(params?.search ? { search: params.search } : {}),
      ...(params?.page ? { page: params.page } : {}),
    },
  };

  const { data } = await api.get(ENDPOINTS.SUPPORT_TICKET.MY, config);
  const items = extractTicketList(data?.data ?? data);
  return {
    success: data?.success ?? true,
    data: items,
    message: data?.message,
  };
}

export async function fetchSupportTicketDetail(
  id: string
): Promise<{ success: boolean; data: SupportTicketItem | null; message?: string }> {
  const { data } = await api.get(ENDPOINTS.SUPPORT_TICKET.DETAIL(id), shopMessageGetConfig());
  const ticket = (data?.data ?? data) as SupportTicketItem | null;
  return {
    success: data?.success ?? true,
    data: ticket,
    message: data?.message,
  };
}

export async function replySupportTicket(
  id: string,
  payload: ReplySupportTicketDto
): Promise<{ success: boolean; data?: unknown; message?: string }> {
  const body: Record<string, unknown> = {
    message: payload.message.trim(),
  };
  // Guard: Only send attachment_url if it is a valid remote URL (never pass local blob URLs)
  if (payload.attachment_url && !payload.attachment_url.startsWith("blob:")) {
    body.attachment_url = payload.attachment_url;
  }
  if (payload.attachment_name) body.attachment_name = payload.attachment_name;

  const { data } = await api.post(ENDPOINTS.SUPPORT_TICKET.REPLY(id), body);
  return data;
}

// ── Backward-compatible Shop Inbox Adapters ──

export async function fetchShopInbox(): Promise<{ success: boolean; data: ShopConversationItem[]; message?: string }> {
  const res = await fetchMySupportTickets({ user_role: "shop" });
  const mapped: ShopConversationItem[] = res.data.map((t) => {
    const rawReplies = Array.isArray(t.replies) ? t.replies : Array.isArray(t.messages) ? t.messages : [];
    const lastReply = rawReplies[rawReplies.length - 1];
    const explicitUnread = typeof t.unread_count === "number" ? t.unread_count : 0;
    return {
      id: t.id,
      shop_id: t.shop_id || t.user_id || "",
      ticket_number: t.ticket_number,
      subject: t.subject,
      status: t.status,
      description: t.description,
      last_message_at: lastReply?.created_at || t.updated_at || t.created_at,
      last_message_preview: lastReply?.message || t.description || "Support ticket",
      last_sender_role: lastReply ? (lastReply.sender_role === "admin" ? "admin" : "shop") : "shop",
      shop_unread_count: explicitUnread,
      unread_count: explicitUnread,
      created_at: t.created_at,
      updated_at: t.updated_at || t.created_at,
    };
  });
  return { success: res.success, data: mapped, message: res.message };
}

export async function fetchShopInboxUnread(): Promise<{ success: boolean; data: { unread_count: number }; message?: string }> {
  try {
    const res = await fetchMySupportTickets({ user_role: "shop" });
    let unreadCount = 0;
    if (Array.isArray(res.data)) {
      for (const t of res.data) {
        // Only count if an explicit unread indicator is provided by the backend.
        // We do not invent unread counts or infer read status from ticket status.
        if (typeof t.unread_count === "number" && t.unread_count > 0) {
          unreadCount += t.unread_count;
        }
      }
    }
    return { success: true, data: { unread_count: unreadCount } };
  } catch {
    return { success: true, data: { unread_count: 0 } };
  }
}

export async function fetchShopInboxMessages(
  conversationId: string,
  _params?: { limit?: number; offset?: number }
): Promise<{ success: boolean; data: ShopMessageItem[]; message?: string }> {
  const res = await fetchSupportTicketDetail(conversationId);
  const messages = extractTicketMessages(res.data);
  const mapped: ShopMessageItem[] = messages.map((m) => ({
    id: m.id,
    conversation_id: conversationId,
    ticket_id: conversationId,
    sender_role: (m.sender_role === "admin" ? "admin" : "shop") as "admin" | "shop",
    sender_user_id: m.sender_id,
    body: m.message,
    message: m.message,
    attachment_url: m.attachment_url,
    attachment_name: m.attachment_name,
    created_at: m.created_at,
    read_at: m.read_at,
  }));
  return { success: res.success, data: mapped, message: res.message };
}

export async function sendShopInboxReply(
  conversationId: string,
  payload: string | { body?: string; message?: string; attachment_url?: string; attachment_name?: string; category?: string; request_id?: string }
): Promise<{ success: boolean; data?: unknown; message?: string }> {
  const text = typeof payload === "string" ? payload : (payload.message || payload.body || "");
  const attachment_url = typeof payload === "object" ? payload.attachment_url : undefined;
  const attachment_name = typeof payload === "object" ? payload.attachment_name : undefined;

  return replySupportTicket(conversationId, {
    message: text,
    attachment_url,
    attachment_name,
  });
}

export async function startShopConversation(
  payload: {
    shop_id?: string;
    body?: string;
    category?: string;
    request_id?: string;
    subject?: string;
    description?: string;
    priority?: "low" | "medium" | "high" | "urgent";
    attachment_url?: string;
    attachment_name?: string;
  }
): Promise<{ success: boolean; data?: unknown; message?: string }> {
  const subject = payload.subject?.trim() || (payload.category ? `${payload.category} Support` : "Support Request");
  const description = payload.description?.trim() || payload.body?.trim() || "Support inquiry";

  return createSupportTicket({
    subject,
    description,
    priority: payload.priority || "medium",
    attachment_url: payload.attachment_url,
    attachment_name: payload.attachment_name,
  });
}

export async function markShopInboxRead(conversationId: string): Promise<{ success: boolean; message?: string }> {
  // Backend limitation: The live OpenAPI specification provides no read/seen endpoint for support tickets.
  // This client-side stub resolves gracefully to prevent unhandled promise rejections in the UI.
  return { success: true, message: "Read status update unsupported by backend contract" };
}

export interface ChatApiEnvelope {
  success: boolean;
  message: string;
  data: unknown;
}

function asChatApiEnvelope(body: unknown): ChatApiEnvelope | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const rec = body as Record<string, unknown>;
  if (typeof rec.success !== "boolean") return null;
  return {
    success: rec.success,
    message: typeof rec.message === "string" ? rec.message : "",
    data: rec.data,
  };
}

function throwChatHttpError(err: unknown, fallback: string): never {
  const status = axios.isAxiosError(err) ? err.response?.status : undefined;
  const responseMessage =
    axios.isAxiosError(err) && typeof err.response?.data?.message === "string"
      ? err.response.data.message.trim()
      : "";
  const error = new Error(
    responseMessage || (err instanceof Error ? err.message : fallback) || fallback
  ) as Error & { status?: number };
  if (typeof status === "number") error.status = status;
  throw error;
}

function asOptionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function mapCustomerChatSenderRole(value: unknown): "shop" | "customer" {
  return typeof value === "string" && value.trim().toLowerCase() === "shop"
    ? "shop"
    : "customer";
}

/**
 * Unwrap `{ data: { messages } }` / `{ data: { data: { messages } } }`
 * or `{ data: Message[] }`. Do not invent a messages array.
 */
function resolveCustomerChatThreadRecord(input: unknown): Record<string, unknown> | null {
  let current: unknown = input;
  for (let depth = 0; depth < 4; depth += 1) {
    if (Array.isArray(current)) {
      return { messages: current };
    }
    if (!current || typeof current !== "object") {
      return null;
    }
    const rec = current as Record<string, unknown>;
    if (Array.isArray(rec.messages)) {
      return rec;
    }
    if ("data" in rec) {
      current = rec.data;
      continue;
    }
    return rec;
  }
  return null;
}

function extractAttachmentFromRecord(msg: Record<string, unknown>): {
  url: string | null;
  name: string | null;
} {
  // 1. Direct fields
  let url =
    asOptionalString(msg.attachment_url) ||
    asOptionalString(msg.file_url) ||
    asOptionalString(msg.fileUrl) ||
    asOptionalString(msg.document_url) ||
    asOptionalString(msg.documentUrl) ||
    asOptionalString(msg.file) ||
    asOptionalString(msg.media_url);

  let name =
    asOptionalString(msg.attachment_name) ||
    asOptionalString(msg.file_name) ||
    asOptionalString(msg.fileName) ||
    asOptionalString(msg.document_name);

  // 2. Nested attachment object (from Customer App or third-party)
  if (!url && msg.attachment && typeof msg.attachment === "object" && !Array.isArray(msg.attachment)) {
    const att = msg.attachment as Record<string, unknown>;
    url = asOptionalString(att.url) || asOptionalString(att.file_url) || asOptionalString(att.fileUrl);
    name = name || asOptionalString(att.name) || asOptionalString(att.file_name) || asOptionalString(att.fileName);
  }
  if (!url && msg.document && typeof msg.document === "object" && !Array.isArray(msg.document)) {
    const doc = msg.document as Record<string, unknown>;
    url = asOptionalString(doc.url) || asOptionalString(doc.file_url);
    name = name || asOptionalString(doc.name) || asOptionalString(doc.file_name);
  }

  // 3. Fallback: Check if message text itself is a media/document URL
  const rawMsg = typeof msg.message === "string" ? msg.message.trim() : "";
  if (!url && rawMsg) {
    const match = rawMsg.match(/https?:\/\/[^\s]+?\.(pdf|jpg|jpeg|png|webp)(\?[^\s]*)?/i);
    if (match) {
      url = match[0];
    }
  }

  // Derive name from URL if missing
  if (url && !name) {
    try {
      const cleanUrl = url.split("?")[0];
      const filename = cleanUrl.split("/").pop();
      if (filename) name = decodeURIComponent(filename);
    } catch {
      name = "Document";
    }
  }

  return { url: url || null, name: name || null };
}

function parseCustomerChatMessage(
  item: unknown,
  fallbackRequestId: string,
): CustomerChatMessage | null {
  if (!item || typeof item !== "object" || Array.isArray(item)) return null;
  const msg = item as Record<string, unknown>;
  const id = typeof msg.id === "string" ? msg.id.trim() : "";
  const message = typeof msg.message === "string" ? msg.message : "";
  if (!id && !message.trim()) return null;
  const messageRequestId =
    typeof msg.request_id === "string" && msg.request_id.trim()
      ? msg.request_id.trim()
      : fallbackRequestId;

  const { url: attachment_url, name: attachment_name } = extractAttachmentFromRecord(msg);

  return {
    id,
    request_id: messageRequestId,
    sender_id: typeof msg.sender_id === "string" ? msg.sender_id : "",
    sender_role: mapCustomerChatSenderRole(msg.sender_role),
    message,
    attachment_url,
    attachment_name,
    created_at: typeof msg.created_at === "string" ? msg.created_at : "",
  };
}

/**
 * GET `/v2/service-request/chat/messages/{requestId}` is Swagger `ApiResponseDto`.
 * Map only keys present on the unwrapped payload. Missing `messages` → empty list.
 */
export function parseCustomerChatThread(data: unknown): CustomerChatThread {
  const rec = resolveCustomerChatThreadRecord(data);
  if (!rec) {
    return {
      request_id: "",
      delivery_mode: null,
      chat_status: null,
      can_send: true,
      messages: [],
    };
  }
  const request_id = typeof rec.request_id === "string" ? rec.request_id.trim() : "";
  const list = Array.isArray(rec.messages) ? rec.messages : [];
  const rows: CustomerChatMessage[] = [];
  for (const item of list) {
    const parsed = parseCustomerChatMessage(item, request_id);
    if (parsed) rows.push(parsed);
  }
  return {
    request_id,
    delivery_mode: asOptionalString(rec.delivery_mode),
    chat_status: asOptionalString(rec.chat_status),
    can_send: typeof rec.can_send === "boolean" ? rec.can_send : true,
    messages: rows,
  };
}

export function mapCustomerChatData(data: unknown): CustomerChatMessage[] {
  return parseCustomerChatThread(data).messages;
}

export async function getServiceRequestChatMessages(
  requestId: string
): Promise<ChatApiEnvelope> {
  const trimmed = typeof requestId === "string" ? requestId.trim() : "";
  if (!trimmed) {
    throw new Error("Customer chat request_id is required.");
  }
  try {
    const { data } = await api.get(ENDPOINTS.SERVICE_REQUEST.CHAT_MESSAGES(trimmed));
    const envelope = asChatApiEnvelope(data);
    if (!envelope) {
      throw new Error("Customer chat response was not a success/message/data envelope.");
    }
    if (!envelope.success) {
      throw new Error(envelope.message || "Failed to load chat messages");
    }
    return envelope;
  } catch (err: unknown) {
    if (axios.isAxiosError(err) && err.response?.status === 404) {
      return {
        success: true,
        message: "No messages yet",
        data: {
          request_id: trimmed,
          messages: [],
          can_send: true,
        },
      };
    }
    if (err instanceof Error && !axios.isAxiosError(err)) throw err;
    throwChatHttpError(err, "Failed to load chat messages");
  }
}

/** POST /chat/send. Supports text JSON or multipart/form-data with file attachment (`attachment`). */
export async function sendServiceRequestChatMessage(
  payload: SendCustomerChatMessageDto
): Promise<ChatApiEnvelope> {
  const request_id = typeof payload.request_id === "string" ? payload.request_id.trim() : "";
  const message = typeof payload.message === "string" ? payload.message.trim() : "";
  const attachment = payload.attachment;

  if (!request_id) {
    throw new Error("Customer chat request_id is required.");
  }
  if (!message && !attachment) {
    throw new Error("Message or attachment is required.");
  }

  try {
    let response;
    if (attachment) {
      const formData = new FormData();
      formData.append("request_id", request_id);
      if (message) {
        formData.append("message", message);
      }
      formData.append("attachment", attachment);

      // Same multipart handling as acknowledgment upload. Axios 1.13 otherwise
      // rewrites a cleared JSON content type to urlencoded and drops the file part.
      response = await api.post(ENDPOINTS.SERVICE_REQUEST.CHAT_SEND, formData, {
        timeout: 60000,
        headers: { "Content-Type": false },
        transformRequest: [
          (payload, headers) => {
            if (headers && typeof headers.setContentType === "function") {
              headers.setContentType(false);
            } else if (headers && typeof headers.delete === "function") {
              headers.delete("Content-Type");
            }
            return payload;
          },
        ],
      });
    } else {
      // Preserve existing text-only JSON messaging behavior
      response = await api.post(ENDPOINTS.SERVICE_REQUEST.CHAT_SEND, {
        request_id,
        message,
      });
    }

    const envelope = asChatApiEnvelope(response.data);
    if (!envelope) {
      throw new Error("Customer chat send response was not a success/message/data envelope.");
    }
    if (!envelope.success) {
      throw new Error(envelope.message || "Failed to send message");
    }
    return envelope;
  } catch (err: unknown) {
    if (err instanceof Error && !axios.isAxiosError(err)) throw err;
    throwChatHttpError(err, "Failed to send message");
  }
}


function pickStringField(source: Record<string, unknown>, key: string): string | undefined {
  const value = source[key];
  return typeof value === "string" ? value : undefined;
}

function normalizeShopBankDetails(raw: unknown): ShopBankDetails | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  let source = raw as Record<string, unknown>;
  const nested = source.bank_details ?? source.bankDetails ?? source.data;
  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    const nestedRecord = nested as Record<string, unknown>;
    if (
      "bank_account_number" in nestedRecord ||
      "bank_account_holder_name" in nestedRecord ||
      "bank_ifsc_code" in nestedRecord ||
      "bank_name" in nestedRecord
    ) {
      source = { ...source, ...nestedRecord };
    }
  }
  const details: ShopBankDetails = {};

  const shopId = pickStringField(source, "shop_id");
  const shopName = pickStringField(source, "shop_name");
  const asBankString = (key: string): string | undefined => {
    const value = source[key];
    if (typeof value === "string") return value;
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
    return undefined;
  };
  const holder = asBankString("bank_account_holder_name");
  const account = asBankString("bank_account_number");
  const ifsc = asBankString("bank_ifsc_code");
  const bankName = asBankString("bank_name");
  const upi = asBankString("upi_id");
  const gpay = asBankString("gpay_number");
  const walletAmount = source.wallet_amount;
  const parsedWallet =
    typeof walletAmount === "number" && Number.isFinite(walletAmount)
      ? walletAmount
      : typeof walletAmount === "string" && walletAmount.trim() && Number.isFinite(Number(walletAmount))
        ? Number(walletAmount)
        : undefined;

  if (shopId !== undefined) details.shop_id = shopId;
  if (shopName !== undefined) details.shop_name = shopName;
  if (holder !== undefined) details.bank_account_holder_name = holder;
  if (account !== undefined) details.bank_account_number = account;
  if (ifsc !== undefined) details.bank_ifsc_code = ifsc;
  if (bankName !== undefined) details.bank_name = bankName;
  if (upi !== undefined) details.upi_id = upi;
  if (gpay !== undefined) details.gpay_number = gpay;
  if (parsedWallet !== undefined) {
    details.wallet_amount = parsedWallet;
  }

  return details;
}

function normalizeShopTransaction(raw: unknown): ShopTransactionItem | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const source = raw as Record<string, unknown>;
  const id = pickStringField(source, "id");
  if (!id) return null;

  const amountRaw = source.transaction_amount ?? source.amount;
  const typeRaw = source.transaction_type ?? source.type;
  const createdByRaw = source.created_by;
  const amount =
    typeof amountRaw === "number" && Number.isFinite(amountRaw)
      ? amountRaw
      : typeof amountRaw === "string" && amountRaw.trim() && Number.isFinite(Number(amountRaw))
        ? Number(amountRaw)
        : 0;
  const createdAtRaw = source.created_at;
  const created_at =
    typeof createdAtRaw === "string"
      ? createdAtRaw
      : createdAtRaw instanceof Date
        ? createdAtRaw.toISOString()
        : "";

  return {
    id,
    shop_id: pickStringField(source, "shop_id") || "",
    transaction_amount: amount,
    transaction_type: typeof typeRaw === "string" ? typeRaw.trim().toLowerCase() : "",
    log: pickStringField(source, "log") || "",
    created_at,
    created_by:
      createdByRaw && typeof createdByRaw === "object" && !Array.isArray(createdByRaw)
        ? {
            id: pickStringField(createdByRaw as Record<string, unknown>, "id") || "",
            name: pickStringField(createdByRaw as Record<string, unknown>, "name"),
          }
        : null,
  };
}

export async function getShopTransactions(
  shopId: string,
  params?: { limit?: number; offset?: number; startDate?: string; endDate?: string }
): Promise<ShopTransactionsApiResponse> {
  try {
    const { data } = await api.get(ENDPOINTS.TRANSACTION.BY_SHOP(shopId), { params });
    if (data?.success === false) {
      throw new Error(extractApiErrorMessage(data, "Failed to load transactions"));
    }

    const payload = data?.data as unknown;
    const payloadRecord =
      payload && typeof payload === "object" && !Array.isArray(payload)
        ? (payload as Record<string, unknown>)
        : null;
    const rawList: unknown[] = Array.isArray(payloadRecord?.transactions)
      ? payloadRecord.transactions
      : Array.isArray(payload)
        ? payload
        : [];
    const transactions = rawList
      .map(normalizeShopTransaction)
      .filter((item): item is ShopTransactionItem => item !== null);
    const total = Number(payloadRecord?.total ?? transactions.length);
    const dateRange = payloadRecord?.date_range;

    return {
      success: true,
      message: extractApiErrorMessage(data, "Transactions retrieved successfully"),
      data: {
        transactions,
        total: Number.isFinite(total) ? total : transactions.length,
        date_range: {
          start_date:
            dateRange && typeof dateRange === "object"
              ? String((dateRange as { start_date?: unknown }).start_date ?? "")
              : "",
          end_date:
            dateRange && typeof dateRange === "object"
              ? String((dateRange as { end_date?: unknown }).end_date ?? "")
              : "",
        },
      },
    };
  } catch (err: unknown) {
    if (err instanceof Error && !axios.isAxiosError(err)) throw err;
    throw new Error(extractApiErrorMessage(err, "Failed to load transactions"));
  }
}

export async function getShopBankDetails(): Promise<{
  success: boolean;
  message: string;
  data?: ShopBankDetails;
}> {
  try {
    const { data } = await api.get(ENDPOINTS.SHOP.BANK_DETAILS);
    if (data?.success === false) {
      throw new Error(extractApiErrorMessage(data, "Failed to load bank details"));
    }
    return {
      success: data?.success !== false,
      message: extractApiErrorMessage(data, "Shop payout details retrieved successfully"),
      data: normalizeShopBankDetails(data?.data),
    };
  } catch (err: unknown) {
    if (axios.isAxiosError(err) && (err.response?.status === 404 || err.response?.status === 204)) {
      return {
        success: true,
        message: "No bank details saved",
        data: undefined,
      };
    }
    if (err instanceof Error && !axios.isAxiosError(err)) throw err;
    throw new Error(extractApiErrorMessage(err, "Failed to load bank details"));
  }
}

function asWalletNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function asWalletString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function walletDataRecord(data: unknown): Record<string, unknown> | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const record = data as Record<string, unknown>;
  const nested = record.data;
  if (nested && typeof nested === "object" && !Array.isArray(nested) && "wallet_amount" in (nested as Record<string, unknown>)) {
    return nested as Record<string, unknown>;
  }
  return record;
}

export async function getShopWallet(): Promise<{
  success: boolean;
  message: string;
  data: ShopWalletOverview;
}> {
  try {
    const { data } = await api.get(ENDPOINTS.SHOP.WALLET);
    if (data?.success === false) {
      throw new Error(extractApiErrorMessage(data, "Failed to load shop wallet"));
    }
    const source = walletDataRecord(data?.data);
    const walletAmount = asWalletNumber(source?.wallet_amount);
    const minBalance = asWalletNumber(source?.min_wallet_balance);
    const withdrawable = asWalletNumber(source?.withdrawable_amount);
    if (!source || walletAmount === null || minBalance === null || withdrawable === null) {
      throw new Error("Shop wallet response did not include balance fields.");
    }
    const bank = normalizeShopBankDetails(source.bank_details) || {};
    const recentPayouts = Array.isArray(source.recent_payouts)
      ? source.recent_payouts.map((p: any) => ({
          id: asWalletString(p.id) || "",
          amount: asWalletNumber(p.amount) ?? 0,
          status: asWalletString(p.status) || "pending",
          created_at: asWalletString(p.created_at) || "",
          settled_at: p.settled_at ? asWalletString(p.settled_at) : null,
          settled_reference: p.settled_reference ? asWalletString(p.settled_reference) : null,
          rejection_reason: p.rejection_reason ? asWalletString(p.rejection_reason) : null,
          log: p.log ? asWalletString(p.log) : null,
        }))
      : [];
    return {
      success: data?.success !== false,
      message: extractApiErrorMessage(data, "Shop wallet details retrieved successfully."),
      data: {
        shop_id: asWalletString(source.shop_id),
        shop_name: asWalletString(source.shop_name),
        wallet_amount: walletAmount,
        min_wallet_balance: minBalance,
        withdrawable_amount: withdrawable,
        is_payout_configured: source.is_payout_configured === true,
        payout_preference: asWalletString(source.payout_preference),
        bank_details: bank,
        recent_payouts: recentPayouts,
      },
    };
  } catch (err: unknown) {
    if (err instanceof Error && !axios.isAxiosError(err)) throw err;
    throw new Error(extractApiErrorMessage(err, "Failed to load shop wallet"));
  }
}

export async function requestShopPayout(
  body: ShopPayoutRequest,
): Promise<{ success: boolean; message: string; data: ShopPayoutResult }> {
  try {
    const payload: ShopPayoutRequest = {
      amount: body.amount,
      payout_mode: body.payout_mode,
    };
    const notes = body.notes?.trim();
    if (notes) payload.notes = notes;
    const { data } = await api.post(ENDPOINTS.SHOP.PAYOUT_REQUEST, payload);
    if (data?.success === false) {
      throw new Error(extractApiErrorMessage(data, "Payout request failed"));
    }
    const source = walletDataRecord(data?.data);
    const amount = asWalletNumber(source?.amount);
    const remaining = asWalletNumber(source?.remaining_wallet_amount);
    if (!source || amount === null || remaining === null) {
      throw new Error("Payout response did not include the remaining wallet amount.");
    }
    return {
      success: true,
      message: extractApiErrorMessage(data, "Payout request processed."),
      data: {
        payout_reference: asWalletString(source.payout_reference),
        amount,
        payout_mode: asWalletString(source.payout_mode),
        destination: asWalletString(source.destination),
        payout_status: asWalletString(source.payout_status),
        remaining_wallet_amount: remaining,
        transaction_id: asWalletString(source.transaction_id),
      },
    };
  } catch (err: unknown) {
    if (err instanceof Error && !axios.isAxiosError(err)) throw err;
    throw new Error(extractApiErrorMessage(err, "Payout request failed"));
  }
}

export async function initiateShopWalletTopup(
  amount: number,
): Promise<{ success: boolean; message: string; data: ShopWalletTopupInitiated }> {
  try {
    const { data } = await api.post(ENDPOINTS.SHOP.TOPUP_INITIATE, { amount });
    if (data?.success === false) {
      throw new Error(extractApiErrorMessage(data, "Failed to start wallet top-up"));
    }
    const source = walletDataRecord(data?.data);
    const merchantOrderId = asWalletString(source?.merchant_order_id);
    const checkoutUrl = asWalletString(source?.checkout_url);
    const parsedAmount = asWalletNumber(source?.amount);
    if (!source || !merchantOrderId || !checkoutUrl || parsedAmount === null) {
      throw new Error("Wallet top-up response did not include a checkout URL.");
    }
    return {
      success: true,
      message: extractApiErrorMessage(data, "PhonePe top-up checkout URL generated successfully."),
      data: {
        merchant_order_id: merchantOrderId,
        amount: parsedAmount,
        checkout_url: checkoutUrl,
        shop_id: asWalletString(source.shop_id),
      },
    };
  } catch (err: unknown) {
    if (err instanceof Error && !axios.isAxiosError(err)) throw err;
    throw new Error(extractApiErrorMessage(err, "Failed to start wallet top-up"));
  }
}

export async function checkShopWalletTopupStatus(
  merchantOrderId: string,
): Promise<{ success: boolean; message: string; data: ShopWalletTopupStatus }> {
  try {
    const { data } = await api.post(ENDPOINTS.SHOP.TOPUP_CHECK_STATUS, {
      merchant_order_id: merchantOrderId,
    });
    if (data?.success === false) {
      throw new Error(extractApiErrorMessage(data, "Failed to check wallet top-up"));
    }
    const source = walletDataRecord(data?.data);
    const paymentStatus = asWalletString(source?.payment_status);
    if (!source || !paymentStatus) {
      throw new Error("Wallet top-up status response did not include payment_status.");
    }
    const credited = asWalletNumber(source.credited_amount);
    const walletAmount = asWalletNumber(source.wallet_amount);
    if (paymentStatus === "COMPLETED" && (credited === null || walletAmount === null)) {
      throw new Error("Completed wallet top-up did not include the updated balance.");
    }
    return {
      success: true,
      message: extractApiErrorMessage(data, "Wallet top-up status checked."),
      data: {
        payment_status: paymentStatus,
        merchant_order_id: asWalletString(source.merchant_order_id) || merchantOrderId,
        credited_amount: credited,
        wallet_amount: walletAmount,
        transaction_id: asWalletString(source.transaction_id),
      },
    };
  } catch (err: unknown) {
    if (err instanceof Error && !axios.isAxiosError(err)) throw err;
    throw new Error(extractApiErrorMessage(err, "Failed to check wallet top-up"));
  }
}

export async function updateShopBankDetails(
  dto: UpdateShopBankDetailsDto
): Promise<{ success: boolean; message: string; data?: ShopBankDetails }> {
  try {
    const { data } = await api.put(ENDPOINTS.SHOP.BANK_DETAILS, dto);
    if (data?.success === false) {
      throw new Error(extractApiErrorMessage(data, "Failed to update bank details"));
    }
    return {
      success: data?.success !== false,
      message: extractApiErrorMessage(data, "Shop payout details updated successfully"),
      data: normalizeShopBankDetails(data?.data),
    };
  } catch (err: unknown) {
    if (err instanceof Error && !axios.isAxiosError(err)) throw err;
    throw new Error(extractApiErrorMessage(err, "Failed to update bank details"));
  }
}

export async function getPlatformConfig(): Promise<{
  success: boolean;
  message?: string;
  data?: PlatformConfig;
}> {
  try {
    const { data } = await api.get(ENDPOINTS.PLATFORM_CONFIG.GET);
    const config = (data?.data ?? data) as Record<string, unknown> | undefined;
    const asConfigNumber = (value: unknown): number | undefined => {
      if (typeof value === "number" && Number.isFinite(value)) return value;
      if (typeof value === "string" && value.trim()) {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) return parsed;
      }
      return undefined;
    };

    return {
      success: data?.success !== false,
      message: extractApiErrorMessage(data, "Platform config retrieved"),
      data: {
        min_shop_wallet_balance: asConfigNumber(config?.min_shop_wallet_balance),
        shop_cancel_penalty: asConfigNumber(config?.shop_cancel_penalty),
        default_delivery_charge: asConfigNumber(config?.default_delivery_charge),
        default_platform_fee: asConfigNumber(config?.default_platform_fee),
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      message: extractApiErrorMessage(err, "Failed to load platform configuration"),
    };
  }
}

// ==========================================
// Shop Service Catalog (Map Shop Service)
// ==========================================

export function extractApiErrorMessage(err: unknown, fallback = "An unexpected error occurred"): string {
  if (!err) return fallback;

  if (typeof err === "string") {
    const trimmed = err.trim();
    return trimmed && !trimmed.includes("[object Object]") ? trimmed : fallback;
  }

  function findStringMessage(val: unknown, depth = 0): string | null {
    if (!val || depth > 3) return null;
    if (typeof val === "string") {
      const t = val.trim();
      return t && !t.includes("[object Object]") ? t : null;
    }
    if (Array.isArray(val)) {
      const parts = val.map((v) => findStringMessage(v, depth + 1)).filter(Boolean);
      return parts.length > 0 ? parts.join(", ") : null;
    }
    if (typeof val === "object") {
      const obj = val as Record<string, unknown>;
      const keys = ["message", "error", "detail", "details", "title", "statusText"];
      for (const k of keys) {
        if (k in obj) {
          const res = findStringMessage(obj[k], depth + 1);
          if (res) return res;
        }
      }
    }
    return null;
  }

  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    const method = String(err.config?.method || "").toUpperCase();
    if (status === 401) {
      return "Session expired or unauthorized (HTTP 401). Please re-login to access services.";
    }
    if (status === 403) {
      const fromData = findStringMessage(err.response?.data);
      if (method === "GET" || method === "HEAD") {
        return fromData || "You do not have permission to view this resource (HTTP 403).";
      }
      return fromData || "You do not have permission to manage services for this shop (HTTP 403).";
    }
    if (status === 404) {
      return "Service catalog endpoint not found on the backend (HTTP 404).";
    }
    if (status && status >= 500) {
      return `Backend server error (HTTP ${status}). Please try again later.`;
    }

    const fromData = findStringMessage(err.response?.data);
    if (fromData) return fromData;

    if (err.message && typeof err.message === "string" && !err.message.includes("[object Object]")) {
      return err.message;
    }
  }

  const extracted = findStringMessage(err);
  if (extracted) return extracted;

  if (err instanceof Error && err.message && !err.message.includes("[object Object]")) {
    return err.message;
  }

  return fallback;
}

export function chatHttpStatus(err: unknown): number | null {
  if (axios.isAxiosError(err) && typeof err.response?.status === "number") {
    return err.response.status;
  }
  if (err && typeof err === "object" && "status" in err) {
    const status = (err as { status?: unknown }).status;
    return typeof status === "number" ? status : null;
  }
  return null;
}

export function customerChatErrorMessage(err: unknown, fallback: string): string {
  const status = chatHttpStatus(err);
  if (status === 401) {
    return "Shop session unauthorized. Sign in again to load customer chat.";
  }
  if (status === 404) {
    return "Customer chat is not available for this request (HTTP 404).";
  }
  return extractApiErrorMessage(err, fallback);
}

export async function getServiceCategories(): Promise<ServiceCategoryItem[]> {
  const { data } = await api.get<ServiceCategoriesApiResponse>(ENDPOINTS.SERVICE_CATEGORY.LIST);
  if (!data || data.success === false) {
    const errorMsg = extractApiErrorMessage(data, "Failed to load service categories");
    throw new Error(errorMsg);
  }
  if (Array.isArray(data.data)) return data.data;
  if (data.data && typeof data.data === "object" && "items" in data.data && Array.isArray((data.data as { items?: unknown }).items)) {
    return (data.data as { items: ServiceCategoryItem[] }).items;
  }
  return [];
}

export async function getAllServices(): Promise<ServiceListItem[]> {
  const { data } = await api.get<ServicesListApiResponse>(ENDPOINTS.SERVICES.LIST);
  if (!data || data.success === false) {
    const errorMsg = extractApiErrorMessage(data, "Failed to load all services");
    throw new Error(errorMsg);
  }
  if (Array.isArray(data.data)) return data.data;
  if (data.data && typeof data.data === "object" && "items" in data.data && Array.isArray((data.data as { items?: unknown }).items)) {
    return (data.data as { items: ServiceListItem[] }).items;
  }
  return [];
}

export async function getActivePlatformServices(): Promise<SchemeGroup[]> {
  const { data } = await api.get<ActiveServicesApiResponse>(ENDPOINTS.SERVICES.ACTIVE);
  if (!data || data.success === false) {
    const errorMsg = extractApiErrorMessage(data, "Failed to load active platform services");
    throw new Error(errorMsg);
  }
  return Array.isArray(data.data) ? data.data : [];
}

function parseShopServiceMappings(payload: unknown): ShopServiceMapping[] {
  if (Array.isArray(payload)) return payload as ShopServiceMapping[];
  if (payload && typeof payload === "object" && Array.isArray((payload as { items?: unknown }).items)) {
    return (payload as { items: ShopServiceMapping[] }).items;
  }
  return [];
}

export async function getShopServiceMappings(shopId?: string): Promise<ShopServiceMapping[]> {
  const { data } = await api.get<ShopServiceMappingsApiResponse>(ENDPOINTS.MAP_SHOP_SERVICE.LIST, {
    params: shopId ? { shop_id: shopId } : undefined,
  });
  if (!data || data.success === false) {
    const errorMsg = extractApiErrorMessage(data, "Failed to load shop service mappings");
    throw new Error(errorMsg);
  }
  return parseShopServiceMappings(data.data);
}

export async function createOrUpdateShopServiceMapping(
  payload: CreateMapShopServicePayload
): Promise<{ success: boolean; message?: string }> {
  const { data } = await api.post(ENDPOINTS.MAP_SHOP_SERVICE.CREATE, payload);
  if (!data || data.success === false) {
    const errorMsg = extractApiErrorMessage(data, "Failed to update service mappings");
    throw new Error(errorMsg);
  }
  return data;
}

export async function softDeleteShopServiceMapping(
  mappingId: string
): Promise<{ success: boolean; message?: string }> {
  const { data } = await api.delete(ENDPOINTS.MAP_SHOP_SERVICE.SOFT_DELETE(mappingId));
  if (!data || data.success === false) {
    const errorMsg = extractApiErrorMessage(data, "Failed to soft delete service mapping");
    throw new Error(errorMsg);
  }
  return data;
}

// ==========================================
// Authentication & Session Revocation
// ==========================================

export interface LogoutDto {
  user_id: string;
  session_id?: string;
}

export interface LogoutResponse {
  success: boolean;
  message?: string;
}

/**
 * Revokes the server-side refresh token / active session for the specified user.
 * Endpoint: POST /v2/auth/logout
 * Swagger Schema: LogoutDto { user_id: string, session_id?: string }
 */
export async function serverLogout(payload: LogoutDto | string): Promise<LogoutResponse> {
  const body: LogoutDto = typeof payload === "string" ? { user_id: payload } : payload;
  const { data } = await api.post<LogoutResponse>(ENDPOINTS.AUTH.LOGOUT, body);
  return data;
}

/**
 * Revokes a specific active session by ID for the current authenticated user.
 */
export async function revokeAuthSession(sessionId: string): Promise<LogoutResponse> {
  const userId = useAuthStore.getState().user?.id;
  if (!userId) {
    throw new Error("No authenticated user to revoke session");
  }
  return serverLogout({ user_id: userId, session_id: sessionId });
}

let isLoggingOut = false;

/**
 * Performs secure server-side logout:
 * 1. Prevents duplicate concurrent submissions.
 * 2. Calls POST /v2/auth/logout with user_id (and optional session_id) to revoke session in database.
 * 3. Clears local auth state, tokens, cached shop data, and terms acceptance.
 * 4. Transparently reports status without fake success.
 * 5. Redirects to the login page.
 */
export async function performServerLogout(options?: {
  sessionId?: string;
  redirectTo?: string;
}): Promise<boolean> {
  if (isLoggingOut) return false;
  isLoggingOut = true;

  const store = useAuthStore.getState();
  const userId = store.user?.id;
  let serverRevoked = false;
  let failureReason: string | null = null;

  try {
    if (userId) {
      const payload: LogoutDto = {
        user_id: userId,
        ...(options?.sessionId ? { session_id: options.sessionId } : {}),
      };
      const res = await serverLogout(payload);
      if (res && res.success) {
        serverRevoked = true;
      } else {
        failureReason = res?.message || "Server reported unrevoked session";
      }
    } else {
      failureReason = "No user ID found in local state to revoke on server";
    }
  } catch (err: unknown) {
    if (axios.isAxiosError(err)) {
      failureReason = err.response?.data?.message || err.message || "Server returned an error";
    } else if (err instanceof Error) {
      failureReason = err.message;
    } else {
      failureReason = "Network unavailable or server unreachable";
    }
  } finally {
    try {
      const { disconnectMqtt } = await import("@/lib/mqtt-service");
      disconnectMqtt();
    } catch {}
    try {
      useShopStore.getState().setShop(null);
    } catch {}

    store.logout();
    isLoggingOut = false;
  }

  if (serverRevoked) {
    toast.success("Logged out securely (server session revoked)");
  } else {
    toast.error(
      `Local session ended. Server-side revocation could not be confirmed (${failureReason || "unreachable"}).`
    );
  }

  const target = options?.redirectTo || "/login";
  if (typeof window !== "undefined") {
    window.location.replace(target);
  }

  return serverRevoked;
}

