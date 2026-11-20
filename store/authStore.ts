import { create } from "zustand";
import { persist, createJSONStorage, StateStorage } from "zustand/middleware";
import { encrypt, decrypt } from "@/lib/crypto";

export interface UserRole {
  id: string;
  name: string;
  active: boolean;
}

export interface User {
  id: string;
  user_id: string;
  name: string;
  mobile_number: string;
  email_id: string;
  shop_name: string;
  mobile_verified: boolean;
  email_verified: boolean;
  last_login: string;
  created_at: string;
  updated_at: string;
  role: UserRole;
  active: boolean;
  is_profile_complete?: boolean;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;

  setAuth: (user: User, access: string, refresh?: string | null) => void;
  updateUser: (partialUser: Partial<User>) => void;
  setToken: (access: string, refresh?: string | null) => void;
  logout: () => void;
}

/**
 * 🔒 CUSTOM ENCRYPTED STORAGE
 * This ensures that even the 'auth-storage' key in localStorage
 * is encrypted and unreadable to prying eyes.
 */
const encryptedStorage: StateStorage = {
  getItem: (name: string): string | null => {
    if (typeof localStorage === "undefined") return null;
    try {
      const encryptedValue = localStorage.getItem(name);
      if (!encryptedValue || !encryptedValue.trim()) return null;

      // Check if it's already a valid plain JSON string (unencrypted legacy)
      try {
        const parsed = JSON.parse(encryptedValue);
        if (parsed && typeof parsed === "object") {
          return encryptedValue;
        }
      } catch {
        // Not plain JSON, continue to decrypt
      }

      const decrypted = decrypt(encryptedValue);
      if (!decrypted || !decrypted.trim()) {
        localStorage.removeItem(name);
        return null;
      }

      // Validate that decrypted value is valid JSON before Zustand parse
      JSON.parse(decrypted);
      return decrypted;
    } catch {
      try {
        localStorage.removeItem(name);
      } catch {}
      return null;
    }
  },
  setItem: (name: string, value: string): void => {
    if (typeof localStorage === "undefined") return;
    try {
      const encryptedValue = encrypt(value);
      localStorage.setItem(name, encryptedValue);
    } catch {}
  },
  removeItem: (name: string): void => {
    if (typeof localStorage === "undefined") return;
    try {
      localStorage.removeItem(name);
    } catch {}
  },
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      refreshToken: null,

      setAuth: (user, access, refresh) => {
        set({
          user,
          accessToken: access,
          refreshToken: refresh || null,
        });
      },

      updateUser: (partialUser) => {
        set((state) => ({
          user: state.user ? { ...state.user, ...partialUser } : null,
        }));
      },

      setToken: (access, refresh) => {
        set((state) => ({
          accessToken: access,
          refreshToken: refresh ? refresh : state.refreshToken
        }));
      },

      logout: () => {
        try {
          if (typeof localStorage !== "undefined") {
            localStorage.removeItem("shop-storage");
            localStorage.removeItem("thendral_terms_accepted");
            const currentUserId = useAuthStore.getState().user?.id;
            if (currentUserId) {
              localStorage.removeItem(`thendral_terms_accepted_${currentUserId}`);
            }
          }
        } catch { }
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
        });
      },
    }),
    {
      name: "auth-storage",
      storage: createJSONStorage(() => encryptedStorage),
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
      }),
    }
  )
);
