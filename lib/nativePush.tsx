import { PushNotifications, type PushNotificationSchema } from "@capacitor/push-notifications";
import toast from "react-hot-toast";
import { updateFcmToken } from "@/lib/api";
import { isCapacitorAndroid } from "@/lib/platform";
import { useAuthStore } from "@/store/authStore";
import { useNotificationStore } from "@/store/notificationStore";

type NativeTopic = "news" | "alerts";

let listenerSetup: Promise<void> | null = null;
let channelReady = false;
let latestToken: string | null = null;
let publishing = false;
let queuedToken: string | null = null;
const seenNotificationIds = new Set<string>();

let navigateTo: (path: string) => void = (path) => {
    if (typeof window === "undefined") return;
    window.location.assign(path);
};

export function setNativePushNavigator(navigate: (path: string) => void) {
    navigateTo = navigate;
}

function payloadData(notification: PushNotificationSchema): Record<string, string> {
    const source = notification.data;
    if (!source || typeof source !== "object") return {};
    const data: Record<string, string> = {};
    for (const [key, value] of Object.entries(source as Record<string, unknown>)) {
        if (value == null) continue;
        data[key] = String(value);
    }
    return data;
}

function topicOf(data: Record<string, string>): NativeTopic | "pending_request_reminder" | null {
    const raw = `${data.type || data.topic || ""}`.trim().toLowerCase();
    if (raw === "alert" || raw === "alerts") return "alerts";
    if (raw === "news") return "news";
    if (raw === "pending_request_reminder") return "pending_request_reminder";
    return null;
}

function routeFor(data: Record<string, string>): string | null {
    const topic = topicOf(data);
    if (topic === "alerts") return "/dashboard";
    if (topic === "news") {
        const id = data.id?.trim();
        return id ? `/dashboard/news/${id}` : "/dashboard/news";
    }
    return null;
}

function notificationText(notification: PushNotificationSchema, data: Record<string, string>) {
    return {
        title: notification.title || data.title || "Notification",
        body: notification.body || data.body || "",
    };
}

function rememberNotification(notification: PushNotificationSchema) {
    const data = payloadData(notification);
    const topic = topicOf(data);
    const id = notification.id || data.id || data.messageId;
    if (id && seenNotificationIds.has(id)) return { data, topic, id, duplicate: true };
    if (id) seenNotificationIds.add(id);

    const { title, body } = notificationText(notification, data);
    useNotificationStore.getState().addNotification({
        id: id || undefined,
        title,
        body,
        ...(topic === "news" || topic === "alerts" ? { type: topic } : {}),
        data,
    });
    return { data, topic, id, duplicate: false, title, body };
}

function showForegroundToast(title: string, body: string, path: string | null) {
    toast.custom((t) => (
        <div className={`${t.visible ? "animate-enter" : "animate-leave"} max-w-md w-full bg-white dark:bg-gray-800 shadow-2xl rounded-2xl pointer-events-auto flex ring-1 ring-black/5 dark:ring-white/10`}>
            <button
                type="button"
                className={`flex-1 w-0 p-4 text-left font-inter ${path ? "cursor-pointer" : ""}`}
                onClick={() => {
                    if (path) navigateTo(path);
                    toast.dismiss(t.id);
                }}
            >
                <p className="text-sm font-bold text-gray-900 dark:text-gray-100">{title}</p>
                {body ? <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 line-clamp-2">{body}</p> : null}
            </button>
            <div className="flex border-l border-gray-100 dark:border-gray-700">
                <button
                    type="button"
                    onClick={() => toast.dismiss(t.id)}
                    className="w-full border border-transparent rounded-none rounded-r-2xl p-4 flex items-center justify-center text-sm font-medium text-blue-600 hover:text-blue-500 dark:text-blue-400 focus:outline-none"
                >
                    Close
                </button>
            </div>
        </div>
    ), { duration: 6000 });
}

async function ensureDefaultChannel() {
    if (channelReady) return;
    await PushNotifications.createChannel({
        id: "default",
        name: "Shop notifications",
        description: "News and alerts",
        importance: 4,
        visibility: 1,
        vibration: true,
    });
    channelReady = true;
}

async function publishNativeToken(token: string) {
    const value = token.trim();
    if (!value) return;
    latestToken = value;
    queuedToken = value;
    if (publishing) return;

    publishing = true;
    try {
        while (queuedToken) {
            const next = queuedToken;
            queuedToken = null;
            const auth = useAuthStore.getState();
            if (!auth.accessToken || !auth.user?.id) return;
            const cacheKey = `fcm_native_token_v1_${auth.user.id}`;
            if (localStorage.getItem(cacheKey) === next) continue;
            await updateFcmToken({ fcm_token: next });
            localStorage.setItem(cacheKey, next);
        }
    } catch (error) {
        console.warn("Native FCM token registration failed", error);
    } finally {
        publishing = false;
        if (queuedToken) void publishNativeToken(queuedToken);
    }
}

function ensureNativePushListeners() {
    if (!isCapacitorAndroid()) return Promise.resolve();
    if (!listenerSetup) {
        listenerSetup = (async () => {
            await PushNotifications.addListener("registration", (token) => {
                void publishNativeToken(token.value);
            });
            await PushNotifications.addListener("registrationError", (error) => {
                console.warn("Native FCM registration failed", error.error);
            });
            await PushNotifications.addListener("pushNotificationReceived", (notification) => {
                const saved = rememberNotification(notification);
                if (saved.duplicate || !saved.title) return;
                // Notification payloads are displayed by the native plugin.
                // Data-only messages, including pending_request_reminder, are not.
                if (notification.title || notification.body) return;
                showForegroundToast(saved.title, saved.body || "", routeFor(saved.data));
            });
            await PushNotifications.addListener("pushNotificationActionPerformed", (action) => {
                const saved = rememberNotification(action.notification);
                const path = routeFor(saved.data);
                if (path) navigateTo(path);
            });
        })().catch((error) => {
            listenerSetup = null;
            console.warn("Native push listeners could not be registered", error);
            throw error;
        });
    }
    return listenerSetup;
}

export async function requestNativeNotificationPermission(): Promise<"granted" | "denied" | "prompt"> {
    if (!isCapacitorAndroid()) return "denied";
    try {
        await ensureNativePushListeners();
        let status = await PushNotifications.checkPermissions();
        if (status.receive !== "granted") {
            status = await PushNotifications.requestPermissions();
        }
        if (status.receive === "granted") {
            await ensureDefaultChannel();
            await PushNotifications.register();
            return "granted";
        }
        if (status.receive === "denied") return "denied";
        return "prompt";
    } catch (error) {
        console.warn("Native notification permission request failed", error);
        return "denied";
    }
}

export async function syncNativeFcmToken(): Promise<void> {
    if (!isCapacitorAndroid()) return;
    const auth = useAuthStore.getState();
    if (!auth.accessToken || !auth.user?.id) return;
    try {
        await ensureNativePushListeners();
        const status = await PushNotifications.checkPermissions();
        if (status.receive !== "granted") return;
        await ensureDefaultChannel();
        if (latestToken) await publishNativeToken(latestToken);
        await PushNotifications.register();
    } catch (error) {
        console.warn("Native FCM sync failed", error);
    }
}
