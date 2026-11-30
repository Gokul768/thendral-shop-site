"use client";

import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useShopStore, ShopStore } from "@/store/shopStore";
import { claimRequestId, DETAIL_ID_UNRESOLVED_MESSAGE, ONLINE_CLAIM_QUEUE_ID_REQUIRED_MESSAGE, queueActionId, QUEUE_ID_REQUIRED_MESSAGE, requestDetailId, useServiceRequestStore } from "@/store/request.store";
import { useMqttNewRequest } from "@/hooks/useMqttNewRequest";
import NewRequestAlert from "@/components/common/NewRequestAlert";
import toast from "react-hot-toast";

export default function MqttRequestListener() {
    const router = useRouter();
    const shopId = useShopStore((state: ShopStore) => state.shop?.id);
    const isOnline = useShopStore((state: ShopStore) => state.shop?.is_online ?? false);

    const accept = useServiceRequestStore((s) => s.accept);
    const claimOnline = useServiceRequestStore((s) => s.claimOnline);
    const reject = useServiceRequestStore((s) => s.reject);
    const fetchRequests = useServiceRequestStore((s) => s.fetchRequests);
    const setHighlightedRequestId = useServiceRequestStore((s) => s.setHighlightedRequestId);
    const { incoming, dismiss } = useMqttNewRequest(shopId, Boolean(shopId));

    const activeIncoming = incoming;

    const lastNotifiedId = useRef<string | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    // Stop alert sound
    const stopAlert = useCallback(() => {
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
            audioRef.current = null;
        }
    }, []);

    // Request notification permission on mount
    useEffect(() => {
        if ("Notification" in window && Notification.permission === "default") {
            Notification.requestPermission();
        }
        return () => stopAlert();
    }, [stopAlert]);

    // ── On visibility restore: re-fetch requests to catch anything that arrived
    //    while the WebSocket was disconnected (tab was closed / backgrounded) ──
    useEffect(() => {
        if (!shopId || !isOnline) return;

        const handleVisibilityChange = () => {
            if (document.visibilityState === "visible") {
                // Small delay so auth store hydrates first (same guard as AppProvider)
                setTimeout(() => {
                    fetchRequests(shopId, false);
                }, 500);
            }
        };

        document.addEventListener("visibilitychange", handleVisibilityChange);
        return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
    }, [shopId, isOnline, fetchRequests]);

    // Handle Notifications and Sound when new request arrives
    useEffect(() => {
        if (!activeIncoming || lastNotifiedId.current === activeIncoming.request.id) return;

        // Play alert sound
        const playAlert = () => {
            stopAlert();
            const audio = new Audio("/assets/audio/alert_msg.mp3");
            audio.loop = true;
            audioRef.current = audio;
            audio.play().catch(err => {
                console.warn("Audio playback blocked by browser policy:", err);
            });
        };

        playAlert();

        if (document.visibilityState === "hidden") {
            if ("Notification" in window && Notification.permission === "granted") {
                const notification = new Notification("New Service Request! 🔔", {
                    body: `${activeIncoming.request.customerName} requested ${activeIncoming.request.serviceName}`,
                    icon: "/favicon.ico",
                    tag: activeIncoming.request.id,
                    requireInteraction: true,
                });

                notification.onclick = () => {
                    window.focus();
                    notification.close();
                    router.push("/dashboard/requests");
                };
            }
        }

        lastNotifiedId.current = activeIncoming.request.id;
    }, [activeIncoming, router, stopAlert]);

    const resolveShopId = useCallback(() => {
        const activeShopId = shopId?.trim() || "";
        if (!activeShopId) {
            toast.error("Shop information not available");
            return "";
        }
        return activeShopId;
    }, [shopId]);

    const handleAccept = useCallback(async () => {
        if (!activeIncoming) return;
        const isOnlineUpload = activeIncoming.request.deliveryMode === "online_upload";
        if (isOnlineUpload) {
            const claimId = claimRequestId(activeIncoming.request);
            if (!claimId) {
                toast.error(ONLINE_CLAIM_QUEUE_ID_REQUIRED_MESSAGE);
                return;
            }
            try {
                const claimed = await claimOnline(claimId);
                toast.success("Order claimed. Live chat is open.");
                stopAlert();
                const detailsId = claimed.queueId || claimed.id || claimId;
                const params = new URLSearchParams({
                    tab: "online",
                    status: "taken",
                    id: detailsId,
                });
                router.push(`/dashboard/requests?${params.toString()}`);
                setHighlightedRequestId(detailsId);
                if (incoming) dismiss();
                setTimeout(() => shopId && fetchRequests(shopId, false), 1500);
            } catch (err: unknown) {
                const status = (err as { status?: number; response?: { status?: number } })?.status
                    ?? (err as { response?: { status?: number } })?.response?.status;
                const message = err instanceof Error ? err.message : "Failed to claim order";
                if (status === 409 || message.includes("already been claimed")) {
                    toast.error("This order has already been claimed by another center.");
                    stopAlert();
                    if (incoming) dismiss();
                    return;
                }
                toast.error(message);
            }
            return;
        }

        const requestId = queueActionId(activeIncoming.request);
        const activeShopId = resolveShopId();
        if (!activeShopId) return;
        if (!requestId) {
            toast.error(QUEUE_ID_REQUIRED_MESSAGE);
            return;
        }

        try {
            const accepted = await accept(requestId, activeShopId);
            toast.success(
                accepted.deliveryMode === "direct_visit" || activeIncoming.request.deliveryMode === "direct_visit"
                    ? "Request accepted. Waiting for customer OTP."
                    : "Request accepted.",
            );
            if (!requestDetailId(accepted)) {
                toast.error(DETAIL_ID_UNRESOLVED_MESSAGE);
            }
            stopAlert();
            const detailsId = requestDetailId(accepted) || accepted.id || requestId;
            const isDirectVisit =
                accepted.deliveryMode === "direct_visit" ||
                activeIncoming.request.deliveryMode === "direct_visit";
            const params = new URLSearchParams({
                tab: isDirectVisit ? "direct_visit" : "online",
                id: detailsId,
            });
            if (isDirectVisit) params.set("status", "taken");
            router.push(`/dashboard/requests?${params.toString()}`);
            setHighlightedRequestId(detailsId);
            if (incoming) dismiss();
            setTimeout(() => shopId && fetchRequests(shopId, false), 1500);
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Failed to accept request";
            toast.error(message);
        }
    }, [activeIncoming, resolveShopId, shopId, accept, claimOnline, stopAlert, router, setHighlightedRequestId, incoming, dismiss, fetchRequests]);

    const handleReject = useCallback(async () => {
        if (!activeIncoming) return;
        const requestId = queueActionId(activeIncoming.request);
        const activeShopId = resolveShopId();
        if (!activeShopId) return;
        if (!requestId) {
            toast.error(QUEUE_ID_REQUIRED_MESSAGE);
            return;
        }
        if (activeIncoming.request.deliveryMode === "online_upload") {
            stopAlert();
            if (incoming) dismiss();
            return;
        }
        const reason = "Shop unavailable at this time";

        try {
            await reject(requestId, activeShopId, reason);
            toast.success("Request rejected");
            stopAlert();
            if (incoming) dismiss();
            setTimeout(() => shopId && fetchRequests(shopId, false), 1500);
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Failed to reject request";
            toast.error(message);
        }
    }, [activeIncoming, resolveShopId, shopId, reject, fetchRequests, stopAlert, dismiss, incoming]);

    // Close / timer expiry only — never calls Reject.
    const handleClose = useCallback(() => {
        stopAlert();
        dismiss();
    }, [stopAlert, dismiss]);

    return (
        <>
            {activeIncoming && (
                <NewRequestAlert
                    request={activeIncoming.request}
                    onAccept={handleAccept}
                    onReject={handleReject}
                    onClose={handleClose}
                />
            )}

        </>
    );
}
