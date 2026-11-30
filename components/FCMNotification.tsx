"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { requestNotificationPermission, requestForToken, onMessageListener } from "@/lib/firebase";
import { updateFcmToken } from "@/lib/api";
import { useAuthStore } from "@/store/authStore";
import toast from "react-hot-toast";
import { useNotificationStore } from "@/store/notificationStore";

import type { MessagePayload } from "firebase/messaging";

type FcmTopic = "news" | "alerts";

const TOPIC_CONFIG: Record<FcmTopic, { icon: string }> = {
    news: { icon: "📰" },
    alerts: { icon: "🔔" },
};

const TOKEN_REFRESH_MS = 30 * 60 * 1000;

function payloadData(payload: MessagePayload | Record<string, unknown> | null | undefined): Record<string, string> | undefined {
    return (payload as { data?: Record<string, string> } | null | undefined)?.data;
}

// Only the backend types this Shop client already understands.
// Unknown payloads, including pending_request_reminder, stay unclassified.
function detectTopic(payload: MessagePayload | Record<string, unknown> | null | undefined): FcmTopic | null {
    const data = payloadData(payload);
    const raw = `${data?.type || data?.topic || ""}`.trim().toLowerCase();
    if (raw === "alert" || raw === "alerts") return "alerts";
    if (raw === "news") return "news";
    return null;
}

function foregroundDestination(topic: FcmTopic | null, payload: MessagePayload): string | null {
    if (topic === "alerts") return "/dashboard";
    if (topic === "news") {
        const newsId = payload.data?.id?.trim();
        if (newsId) return `/dashboard/news/${newsId}`;
    }
    return null;
}

export default function FCMNotification() {
    const accessToken = useAuthStore((s) => s.accessToken);
    const router = useRouter();
    const unsubscribeRef = useRef<(() => void) | undefined>(undefined);
    const seenForegroundIds = useRef<Set<string>>(new Set());

    useEffect(() => {
        if (!accessToken) return;

        let active = true;
        let syncing = false;

        const registerTokenIfChanged = async () => {
            if (!active || syncing) return;
            if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
            if (!useAuthStore.getState().accessToken) return;

            syncing = true;
            try {
                const token = await requestForToken();
                if (!active || !token) return;
                if (!useAuthStore.getState().accessToken) return;

                const user = useAuthStore.getState().user;
                const lastSentKey = `fcm_web_token_v2_${user?.id || "guest"}`;
                const lastSentToken = localStorage.getItem(lastSentKey);
                if (lastSentToken === token) return;

                console.log(`📡 [FCM Web] Registering web FCM token with backend for user ${user?.id || "guest"}...`);
                await updateFcmToken({ web_fcm_token: token });
                localStorage.setItem(lastSentKey, token);
                console.log("✅ [FCM Web] Token registered & subscribed successfully.");
            } catch (err) {
                console.warn("⚠️ [FCM Web] Token registration failed:", err);
            } finally {
                syncing = false;
            }
        };

        const setup = async () => {
            console.log("🏁 [FCM Web] Initializing web push notification setup...");

            const permissionGranted = await requestNotificationPermission();
            if (!permissionGranted) {
                console.warn("🚫 [FCM Web] Notification permission not granted.");
                return;
            }

            if (!active) return;
            await registerTokenIfChanged();
            if (!active) return;

            const handleAddNotification = (payload: MessagePayload) => {
                const title = payload.data?.title || payload.notification?.title || "Notification";
                const body = payload.data?.body || payload.notification?.body || "";
                const id = payload.messageId || payload.data?.id || Math.random().toString(36).substring(7);
                const topic = detectTopic(payload);

                useNotificationStore.getState().addNotification({
                    id,
                    title,
                    body,
                    ...(topic ? { type: topic } : {}),
                    data: payload.data,
                });

                return { title, body, topic, id };
            };

            const swListener = (event: MessageEvent) => {
                if (event.data?.type === "FCM_NOTIFICATION" && event.data.payload) {
                    console.log("📨 [FCM Web] SW Broadcast:", event.data.action);
                    handleAddNotification(event.data.payload);
                }
            };

            if ("serviceWorker" in navigator) {
                navigator.serviceWorker.addEventListener("message", swListener);
            }

            const unsub = await onMessageListener((payload: MessagePayload) => {
                console.log("🔔 [FCM Web] Foreground message:", payload);
                if (!payload?.data && !payload?.notification) return;

                const messageKey = payload.messageId || payload.data?.id;
                const alreadyShown = !!messageKey && seenForegroundIds.current.has(messageKey);
                if (messageKey) seenForegroundIds.current.add(messageKey);

                const { title, body, topic } = handleAddNotification(payload);
                if (alreadyShown) return;

                const config = topic ? TOPIC_CONFIG[topic] : { icon: "🔔" };
                const href = foregroundDestination(topic, payload);

                toast.custom((t) => (
                    <div className={`${t.visible ? "animate-enter" : "animate-leave"} max-w-md w-full bg-white dark:bg-gray-800 shadow-2xl rounded-2xl pointer-events-auto flex ring-1 ring-black/5 dark:ring-white/10`}>
                        <div
                            className={`flex-1 w-0 p-4 font-inter ${href ? "cursor-pointer" : ""}`}
                            onClick={() => {
                                if (!href) return;
                                router.push(href);
                                toast.dismiss(t.id);
                            }}
                        >
                            <div className="flex items-start gap-4">
                                <div className="flex-shrink-0 w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-900/40 flex items-center justify-center">
                                    <span className="text-xl">{config.icon}</span>
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-bold text-gray-900 dark:text-gray-100">{title}</p>
                                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 line-clamp-2">{body}</p>
                                </div>
                            </div>
                        </div>
                        <div className="flex border-l border-gray-100 dark:border-gray-700">
                            <button
                                onClick={() => toast.dismiss(t.id)}
                                className="w-full border border-transparent rounded-none rounded-r-2xl p-4 flex items-center justify-center text-sm font-medium text-blue-600 hover:text-blue-500 dark:text-blue-400 focus:outline-none"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                ), { duration: 6000 });
            });

            if (unsub) unsubscribeRef.current = unsub;

            return () => {
                if ("serviceWorker" in navigator) {
                    navigator.serviceWorker.removeEventListener("message", swListener);
                }
                if (unsub) unsub();
            };
        };

        const setupPromise = setup();

        const onVisible = () => {
            if (document.visibilityState === "visible") {
                void registerTokenIfChanged();
            }
        };
        document.addEventListener("visibilitychange", onVisible);
        const refreshTimer = window.setInterval(() => {
            if (document.visibilityState === "visible") {
                void registerTokenIfChanged();
            }
        }, TOKEN_REFRESH_MS);

        return () => {
            active = false;
            document.removeEventListener("visibilitychange", onVisible);
            window.clearInterval(refreshTimer);
            setupPromise.then((cleanup) => cleanup && cleanup());
            if (unsubscribeRef.current) {
                unsubscribeRef.current();
                unsubscribeRef.current = undefined;
            }
        };
    }, [accessToken, router]);

    return null;
}
