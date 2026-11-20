import { create } from "zustand";
import { persist, createJSONStorage, StateStorage } from "zustand/middleware";
import { encrypt, decrypt } from "@/lib/crypto";
import { getShopByUser, toggleShopOnline, toggleShopAutoAccept } from "@/lib/api";
import api from "@/lib/api";
import { ENDPOINTS } from "@/lib/endpoints";

export interface ShopUser {
  id: string;
  name: string;
}

export interface ShopData {
  id: string;
  shop_id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  wallet_amount: number;
  active: boolean;
  is_online: boolean;
  auto_accept: boolean | null;
  service_agreement: string | null;
  created_at: string;
  updated_at: string;
  user: ShopUser;
}

export interface ShopStore {
  shop: ShopData | null;
  loading: boolean;
  error: string | null;
  toggleLoading: boolean;
  autoAcceptLoading: boolean;

  setShop: (shop: ShopData | null) => void;
  fetchShopByUser: (userId: string) => Promise<void>;

  toggleOnline: (nextStatus: boolean) => Promise<void>;
  toggleAutoAccept: () => Promise<boolean>;

  updateShopAddress: (
    address: string,
    latitude: number,
    longitude: number
  ) => Promise<void>;

  creditWallet: (amount: number, transaction?: {
    id: string;
    serviceName: string;
    requestId: string;
    creditAmount: number;
    date: string;
  }) => void;
}

// Custom encrypted storage for Shop data
const shopEncryptedStorage: StateStorage = {
  getItem: (name: string): string | null => {
    if (typeof localStorage === 'undefined') return null;
    try {
      const val = localStorage.getItem(name);
      if (!val || !val.trim()) return null;

      // Check if it's already valid plain JSON
      try {
        const parsed = JSON.parse(val);
        if (parsed && typeof parsed === 'object') {
          return val;
        }
      } catch {
        // Not plain JSON, proceed to decrypt
      }

      const decrypted = decrypt(val);
      if (!decrypted || !decrypted.trim()) {
        localStorage.removeItem(name);
        return null;
      }

      // Validate JSON
      JSON.parse(decrypted);
      return decrypted;
    } catch { 
      try { localStorage.removeItem(name); } catch {}
      return null; 
    }
  },
  setItem: (name: string, value: string): void => {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(name, encrypt(value));
    } catch {}
  },
  removeItem: (name: string): void => {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.removeItem(name);
    } catch {}
  },
};

export const useShopStore = create<ShopStore>()(
  persist(
    (set, get) => ({
      shop: null,
      loading: false,
      error: null,
      toggleLoading: false,
      autoAcceptLoading: false,

      setShop: (shop) => set({ shop, error: null }),

      fetchShopByUser: async (userId: string) => {
        set({ loading: true, error: null });
        try {
          const shop = await getShopByUser(userId);
          set({ shop, loading: false, error: null });
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : "Failed to fetch shop";
          const current = get().shop;
          set({
            error: msg,
            loading: false,
            shop: current?.user?.id === userId ? current : null,
          });
        }
      },

      toggleOnline: async (nextStatus: boolean) => {
        const { shop, toggleLoading } = get();
        if (!shop || toggleLoading) return;

        const previousStatus = shop.is_online;
        set({ toggleLoading: true, error: null });

        try {
          await toggleShopOnline(shop.id, {
            is_online: nextStatus,
          });
          const confirmed = await getShopByUser(shop.user.id);
          set({ shop: confirmed });
          if (confirmed.is_online !== nextStatus) {
            throw new Error("The server did not confirm the online status change");
          }
        } catch (err: unknown) {
          const current = get().shop ?? shop;
          const message = err instanceof Error && err.message.trim()
            ? err.message
            : "Failed to update online status";
          const serverConfirmed = message.includes("did not confirm");
          set({
            shop: serverConfirmed ? current : { ...current, is_online: previousStatus },
            error: message,
          });
          throw new Error(message);
        } finally {
          set({ toggleLoading: false });
        }
      },

      toggleAutoAccept: async () => {
        const { shop, autoAcceptLoading } = get();
        if (!shop || autoAcceptLoading) {
          const current = get().shop?.auto_accept;
          if (typeof current === "boolean") return current;
          throw new Error("Shop profile is not ready");
        }

        set({ autoAcceptLoading: true, error: null });

        try {
          const toggleResult = await toggleShopAutoAccept();
          const fromToggle = toggleResult.auto_accept;
          const previousFlag = typeof shop.auto_accept === "boolean" ? shop.auto_accept : null;

          let confirmed: ShopData | null = null;
          try {
            confirmed = await getShopByUser(shop.user.id);
          } catch {
            confirmed = null;
          }

          const nextFlag = confirmed?.auto_accept ?? fromToggle ?? null;

          if (typeof nextFlag === "boolean") {
            set({
              shop: confirmed
                ? { ...confirmed, auto_accept: nextFlag }
                : { ...shop, auto_accept: nextFlag },
            });
            return nextFlag;
          }

          if (confirmed) {
            set({ shop: { ...confirmed, auto_accept: previousFlag } });
          }

          throw new Error("The server did not return the updated auto-accept status");
        } catch (err: unknown) {
          const message =
            err instanceof Error && err.message.trim()
              ? err.message
              : "Failed to update auto-accept";
          set({ error: message });
          throw new Error(message);
        } finally {
          set({ autoAcceptLoading: false });
        }
      },

      updateShopAddress: async (address, latitude, longitude) => {
        const shop = get().shop;
        if (!shop) return;

        const previous = {
          address: shop.address,
          latitude: shop.latitude,
          longitude: shop.longitude,
        };

        set({
          shop: { ...shop, address, latitude, longitude },
        });

        try {
          await api.put(ENDPOINTS.SHOP.UPDATE(shop.id), {
            name: shop.name,
            address,
            latitude,
            longitude,
          });
        } catch (err) {
          set({
            shop: { ...shop, ...previous },
            error: "Failed to update shop address",
          });
          throw err;
        }
      },

      creditWallet: () => {
        // Client-side mock mutations disabled to preserve financial data integrity.
        // Financial ledger credits must be performed exclusively by authenticated backend settlement hooks.
      },
    }),
    {
      name: "shop-storage",
      storage: createJSONStorage(() => shopEncryptedStorage),
    }
  )
);
