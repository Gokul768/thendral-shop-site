"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { setNativePushNavigator, syncNativeFcmToken } from "@/lib/nativePush";
import { isCapacitorAndroid } from "@/lib/platform";
import { useAuthStore } from "@/store/authStore";

export default function NativePushRegistration() {
    const accessToken = useAuthStore((state) => state.accessToken);
    const userId = useAuthStore((state) => state.user?.id);
    const router = useRouter();

    useEffect(() => {
        if (!accessToken || !userId || !isCapacitorAndroid()) return;
        setNativePushNavigator((path) => router.push(path));
        void syncNativeFcmToken();
    }, [accessToken, userId, router]);

    return null;
}
