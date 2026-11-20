import axios from "axios";
import { AuthResponse } from "@/types/auth";
import api, { getApiBaseUrl, getShopByUser } from "./api";
import { ENDPOINTS } from "@/lib/endpoints";
import { useAuthStore, User } from "@/store/authStore";
import { useShopStore, ShopData } from "@/store/shopStore";
import { hasOwnShop, resolveOnboardingRoute } from "./post-otp-navigation";

/**
 * Safely decodes a JWT token and verifies its expiration timestamp.
 * Returns true if the token is properly structured and not yet expired.
 */
export function isTokenValid(token: string | null | undefined): boolean {
  if (!token || typeof token !== "string") return false;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;

    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    const payload = JSON.parse(jsonPayload);

    if (typeof payload.exp === "number") {
      const currentTime = Math.floor(Date.now() / 1000);
      return payload.exp > currentTime + 10;
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Validates the current session:
 * 1. If accessToken is active and valid, returns true.
 * 2. If accessToken is expired but a refreshToken exists, attempts silent refresh.
 * 3. If invalid/expired and cannot be renewed, purges store via logout() and returns false.
 */
export async function checkAndRenewSession(): Promise<boolean> {
  const store = useAuthStore.getState();
  const { accessToken, refreshToken, user } = store;

  if (!accessToken || !user?.id) {
    return false;
  }

  if (isTokenValid(accessToken)) {
    return true;
  }

  if (refreshToken) {
    try {
      const refreshPath = ENDPOINTS.AUTH.REFRESH_TOKEN.replace(/^\//, "");
      const refreshUrl = `${getApiBaseUrl()}/${refreshPath}`;

      const res = await axios.post(
        refreshUrl,
        { refresh_token: refreshToken },
        { headers: { "Content-Type": "application/json" }, timeout: 10000 }
      );

      const body = res.data ?? {};
      if (body.success === true) {
        const payload = body.data ?? body;
        const newToken = payload.access_token ?? payload.token ?? payload.accessToken;
        const newRefreshToken = payload.refresh_token ?? payload.refreshToken ?? null;
        if (newToken) {
          store.setToken(newToken, newRefreshToken);
          return true;
        }
      }
    } catch {
      // Refresh failed
    }
  }

  store.logout();
  return false;
}

const TERMS_ACCEPTED_KEY = "thendral_terms_accepted";

/**
 * Checks whether the user has accepted Terms & Conditions.
 * Strictly scoped to the authenticated user ID.
 * NEVER uses or migrates a browser-wide terms flag.
 */
export function hasAcceptedTerms(userId?: string | null): boolean {
  if (typeof window === "undefined" || !userId) return false;
  try {
    return localStorage.getItem(`${TERMS_ACCEPTED_KEY}_${userId}`) === "true";
  } catch {
    return false;
  }
}

/**
 * Persists agreement acceptance for Terms & Conditions scoped strictly to user ID.
 */
export function setTermsAccepted(userId?: string | null): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    localStorage.setItem(`${TERMS_ACCEPTED_KEY}_${userId}`, "true");
    localStorage.setItem("thendral_disclaimer_accepted", "true");
    // Purge legacy browser-wide flag so it never causes ambiguous state
    localStorage.removeItem(TERMS_ACCEPTED_KEY);
  } catch { }
}

/**
 * Purges agreement acceptance for Terms & Conditions for the specified user or globally.
 */
export function clearTermsAccepted(userId?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (userId) {
      localStorage.removeItem(`${TERMS_ACCEPTED_KEY}_${userId}`);
    }
    localStorage.removeItem(TERMS_ACCEPTED_KEY);
    localStorage.removeItem("thendral_disclaimer_accepted");
  } catch { }
}

/**
 * Robustly extracts user-actionable error messages from Axios, NestJS DTO responses,
 * or general Error instances, distinguishing network/connection issues from server errors.
 */
export function getErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object") {
    const errorObj = err as {
      response?: {
        status?: number;
        data?: {
          message?: string | string[] | { message?: string };
          error?: string;
          success?: boolean;
        };
      };
      code?: string;
      message?: string;
    };

    // 1. Structured backend API error responses
    const resData = errorObj.response?.data;
    if (resData) {
      if (typeof resData.message === "string" && resData.message.trim()) {
        return resData.message.trim();
      }
      if (Array.isArray(resData.message) && resData.message.length > 0) {
        return resData.message.filter(Boolean).join(". ");
      }
      if (typeof resData.message === "object" && resData.message !== null) {
        const nested = (resData.message as { message?: string | string[] }).message;
        if (typeof nested === "string" && nested.trim()) {
          return nested.trim();
        }
        if (Array.isArray(nested) && nested.length > 0) {
          return nested.filter(Boolean).join(". ");
        }
      }
      if (typeof resData.error === "string" && resData.error.trim()) {
        return resData.error.trim();
      }
    }

    // 2. HTTP Status Code specific fallbacks
    const status = errorObj.response?.status;
    if (status) {
      if (status === 400) return "Invalid request details. Please check the entered information.";
      if (status === 401) return "Authentication failed or session expired.";
      if (status === 403) return "Access denied. Please contact support.";
      if (status === 404) return "Requested resource or user was not found.";
      if (status === 429) return "Too many requests. Please wait a moment and try again.";
      if (status >= 500) return "Server error occurred. Please try again shortly.";
    }

    // 3. Network, Offline, Connection Refused, and Timeout errors
    const code = errorObj.code;
    const rawMsg = (errorObj.message || "").toLowerCase();

    if (code === "ECONNABORTED" || rawMsg.includes("timeout")) {
      return "Request timed out. Please check your internet connection.";
    }

    if (
      code === "ERR_NETWORK" ||
      code === "ECONNREFUSED" ||
      code === "ENOTFOUND" ||
      rawMsg === "network error" ||
      rawMsg.includes("failed to fetch")
    ) {
      return "Unable to connect to server. Please verify your internet connection or check if the backend service is running.";
    }

    if (errorObj.message && typeof errorObj.message === "string") {
      return errorObj.message;
    }
  }

  if (typeof err === "string" && err.trim()) {
    return err.trim();
  }

  return fallback;
}

export const sendOtp = async (
  mobile: string
): Promise<{ isNewUser: boolean }> => {
  try {
    const res = await api.post(ENDPOINTS.AUTH.SEND_OTP, {
      mobile_number: mobile,
    });

    if (res.data.success === true) {
      return { isNewUser: false };
    }

    if (
      res.data.success === false &&
      res.data.message?.toLowerCase().includes("register")
    ) {
      const registerOtpResponse = await api.post(ENDPOINTS.AUTH.REGISTER_SEND_OTP, {
        mobile_number: mobile,
      });

      if (registerOtpResponse.data?.success !== true) {
        throw new Error(
          registerOtpResponse.data?.message || "Failed to send OTP",
        );
      }

      return { isNewUser: true };
    }

    throw new Error(res.data.message || "Failed to send OTP");
  } catch (err: unknown) {
    const errorMsg = getErrorMessage(err, "").toLowerCase();
    if (errorMsg.includes("register")) {
      try {
        const registerOtpResponse = await api.post(ENDPOINTS.AUTH.REGISTER_SEND_OTP, {
          mobile_number: mobile,
        });

        if (registerOtpResponse.data?.success === true) {
          return { isNewUser: true };
        }
      } catch (regErr: unknown) {
        throw new Error(
          getErrorMessage(regErr, "Failed to send registration OTP")
        );
      }
    }
    throw new Error(getErrorMessage(err, "Failed to send OTP"));
  }
};

export const verifyOtpSmart = async (
  mobile: string,
  otp: string,
  isNewUser: boolean
): Promise<AuthResponse> => {
  const endpoint = isNewUser
    ? ENDPOINTS.AUTH.REGISTER_VERIFY_OTP
    : ENDPOINTS.AUTH.VERIFY_OTP;

  try {
    const res = await api.post(endpoint, {
      mobile_number: mobile,
      otp,
    });

    const body = res.data ?? {};

    // If an existing-user check failed because user is not registered, try register endpoint
    if (
      body.success === false &&
      !isNewUser &&
      typeof body.message === "string" &&
      (body.message.toLowerCase().includes("register") ||
        body.message.toLowerCase().includes("not found"))
    ) {
      const regRes = await api.post(ENDPOINTS.AUTH.REGISTER_VERIFY_OTP, {
        mobile_number: mobile,
        otp,
      });

      const regBody = regRes.data ?? {};
      if (regBody.success !== true) {
        throw new Error(regBody.message || "OTP verification failed");
      }

      const regPayload = regBody.data ?? regBody;
      const regUser = regPayload.user ?? regPayload.user_data ?? null;
      const regAccessToken =
        regPayload.access_token ?? regPayload.accessToken ?? regPayload.token ?? null;
      const regRefreshToken =
        regPayload.refresh_token ?? regPayload.refreshToken ?? null;

      return {
        isNewUser: true,
        id: regPayload.id || regUser?.id || null,
        user: regUser ? { ...regUser, is_profile_complete: false } : null,
        accessToken: regAccessToken,
        refreshToken: regRefreshToken,
        expiresIn: regPayload.expires_in ?? regPayload.expiresIn ?? null,
        tokenType: regPayload.token_type ?? regPayload.tokenType ?? "Bearer",
        isProfileComplete: false,
      };
    }

    if (body.success !== true) {
      throw new Error(body.message || "OTP verification failed");
    }

    const payload = body.data ?? body;
    const user = payload.user ?? payload.user_data ?? null;
    const accessToken =
      payload.access_token ?? payload.accessToken ?? payload.token ?? null;
    const refreshToken =
      payload.refresh_token ?? payload.refreshToken ?? null;
    const isProfileComplete =
      typeof payload.is_profile_complete === "boolean"
        ? payload.is_profile_complete
        : Boolean(payload.user?.is_profile_complete);

    if (!user || !accessToken) {
      throw new Error("Authentication data incomplete");
    }

    if (payload.shop) {
      try {
        useShopStore.getState().setShop(payload.shop);
      } catch { }
    }

    return {
      isNewUser: Boolean(payload.is_new_user || isNewUser),
      id: payload.id || user?.id || null,
      user: {
        ...user,
        is_profile_complete: isProfileComplete,
      },
      accessToken,
      refreshToken,
      expiresIn: payload.expires_in ?? payload.expiresIn ?? null,
      tokenType: payload.token_type ?? payload.tokenType ?? "Bearer",
      isProfileComplete,
    };
  } catch (err: unknown) {
    throw new Error(getErrorMessage(err, "OTP verification failed"));
  }
};

/**
 * Loads the current authenticated user's profile and shop data directly from the backend.
 * Synchronizes Zustand stores and reliably determines if the profile is complete.
 */
export async function checkUserProfile(): Promise<{
  user: User | null;
  shop: ShopData | null;
  isProfileComplete: boolean;
}> {
  try {
    const res = await api.get(ENDPOINTS.AUTH.ME);
    const body = res.data ?? {};
    const profileData = body.data || (body.id ? body : null);

    if (profileData) {
      const isComplete = Boolean(profileData.is_profile_complete);
      const store = useAuthStore.getState();

      if (profileData && store.user) {
        const u = store.user;
        const hasChanged =
          u.id !== profileData.id ||
          u.name !== profileData.name ||
          u.email_id !== profileData.email_id ||
          u.mobile_number !== profileData.mobile_number ||
          u.mobile_verified !== profileData.mobile_verified ||
          u.is_profile_complete !== isComplete;

        if (hasChanged) {
          store.updateUser({
            id: profileData.id,
            name: profileData.name,
            email_id: profileData.email_id,
            mobile_number: profileData.mobile_number,
            mobile_verified: profileData.mobile_verified,
            role: profileData.role,
            active: profileData.active,
            is_profile_complete: isComplete,
          });
        }
      }

      if (profileData.shop) {
        useShopStore.getState().setShop(profileData.shop);
      } else {
        useShopStore.getState().setShop(null);
      }

      return {
        user: profileData,
        shop: profileData.shop || null,
        isProfileComplete: isComplete,
      };
    }
  } catch (err) {
    console.warn("Failed to check user profile from backend:", err);
  }

  // Conservative fallback: only consider complete if user state explicitly has is_profile_complete: true
  const currentUser = useAuthStore.getState().user;
  const isComplete = Boolean(currentUser?.is_profile_complete);

  return {
    user: currentUser,
    shop: null,
    isProfileComplete: isComplete,
  };
}

export interface RegisterUserShopPayload {
  user_name: string;
  user_mobile_number: string;
  user_email_id: string;
  shop_name: string;
  shop_mobile_number: string;
  shop_address: string;
  shop_latitude: number;
  shop_longitude: number;
  referral_code?: string;
}

/**
 * Resolves the target destination for an authenticated user on app load or login:
 * 1. Validates and silently renews session if needed.
 * 2. Checks actual shop ownership with `hasOwnShop`.
 * 3. Returns "/dashboard" only if a registered shop exists;
 *    otherwise returns "/register" if terms are accepted, or "/terms" if not.
 * 4. Returns null if unauthenticated or session cannot be renewed.
 */
export async function resolveAuthenticatedUserRoute(): Promise<"/dashboard" | "/register" | "/terms" | null> {
  const { accessToken, user } = useAuthStore.getState();
  if (!accessToken || !user?.id) return null;

  const valid = isTokenValid(accessToken) || (await checkAndRenewSession());
  if (!valid) return null;

  const currentUserId = useAuthStore.getState().user?.id;
  if (!currentUserId) return null;

  let shop = useShopStore.getState().shop;
  if (!hasOwnShop(shop, currentUserId)) {
    try {
      shop = await getShopByUser(currentUserId);
      if (shop) {
        useShopStore.getState().setShop(shop);
      }
    } catch {
      shop = null;
    }
  }

  const termsAccepted = hasAcceptedTerms(currentUserId);
  return resolveOnboardingRoute({
    shop,
    userId: currentUserId,
    hasAcceptedTerms: termsAccepted,
  });
}

export const registerUserAndShop = async (payload: RegisterUserShopPayload) => {
  try {
    const res = await api.post(ENDPOINTS.AUTH.REGISTER_USER_SHOP, payload);
    const data = res.data;

    if (!data?.success) {
      const message = data?.message || "Registration failed - server rejected the request";
      throw new Error(message);
    }

    const payloadData = data.data ?? data;
    const user = payloadData.user || data.user;
    const shop = payloadData.shop || data.shop;
    const accessToken = payloadData.access_token || payloadData.token || payloadData.accessToken || data.access_token || data.token;
    const refreshToken = payloadData.refresh_token || payloadData.refreshToken || data.refresh_token || data.refreshToken || null;
    const current = useAuthStore.getState();

    if (user) {
      const updatedUser = {
        ...(current.user || {}),
        ...user,
        is_profile_complete: true,
      };
      const nextAccess = accessToken || current.accessToken;
      const nextRefresh = refreshToken ?? current.refreshToken;
      if (nextAccess) {
        current.setAuth(updatedUser, nextAccess, nextRefresh);
      } else {
        current.updateUser(updatedUser);
      }
      setTermsAccepted(updatedUser.id);
    }

    const ownerId = user?.id || current.user?.id;
    let finalShop = shop;

    // Verify whether registration actually created a valid shop:
    // If the save response does not contain a valid shop, query the existing shop-fetch API
    if ((!finalShop || !finalShop.id) && ownerId) {
      try {
        finalShop = await getShopByUser(ownerId);
      } catch {
        finalShop = null;
      }
    }

    if (finalShop && ownerId) {
      const shopWithOwner = {
        ...finalShop,
        user: finalShop.user?.id
          ? finalShop.user
          : { id: ownerId, name: user?.name || finalShop.name || "" },
      };
      useShopStore.getState().setShop(shopWithOwner);
      finalShop = shopWithOwner;
    }

    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("thendral_disclaimer_accepted", "true");
      } catch { }
    }

    // Do not report success or navigate to Dashboard if shop creation cannot be confirmed
    if (!hasOwnShop(finalShop, ownerId)) {
      throw new Error("Shop registration could not be verified on the server. Please try again.");
    }

    return { ...data, shop: finalShop };
  } catch (err: unknown) {
    throw new Error(getErrorMessage(err, "Registration failed"));
  }
};
