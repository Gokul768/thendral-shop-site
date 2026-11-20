"use client";

import { useMemo } from "react";
import { HeaderUserData } from "./DesktopHeader";
import { useAuthStore } from "@/store/authStore";

interface UserProfileProps {
  userData: HeaderUserData | null;
}

export function UserProfile({ userData }: UserProfileProps) {
  const user = useAuthStore((state) => state.user);
  const verified = Boolean(user?.mobile_verified || user?.email_verified);

  const initial = useMemo(() => {
    const rawName = (userData?.name || user?.name || "").trim();
    if (!rawName) return userData?.avatarInitial || "M";
    const parts = rawName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return rawName.slice(0, 1).toUpperCase();
  }, [userData?.name, userData?.avatarInitial, user?.name]);

  const displayName = userData?.name || user?.name || "Merchant";

  return (
    <div className="flex items-center gap-2 pl-1">
      <div className="w-8 h-8 rounded-lg bg-[#1677FF] text-white font-bold flex items-center justify-center text-sm shadow-2xs shrink-0">
        {initial}
      </div>
      <div className="flex flex-col leading-tight">
        <span className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-[120px]">
          {displayName}
        </span>
        {verified ? (
          <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
            Verified
          </span>
        ) : (
          <span className="text-[10px] text-slate-400">Merchant</span>
        )}
      </div>
    </div>
  );
}
