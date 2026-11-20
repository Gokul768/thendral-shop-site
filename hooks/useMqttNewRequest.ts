"use client";

import { useEffect, useState, useCallback } from "react";
import { subscribeToTopic, newRequestTopic } from "@/lib/mqtt-service";
import { useServiceRequestStore, mapMqttToUI, queueActionId } from "@/store/request.store";
import { ServiceRequest } from "@/types/myrequest";

export interface IncomingRequest {
    request: ServiceRequest;
    receivedAt: string;
}

interface UseMqttNewRequestReturn {
    incoming: IncomingRequest | null;
    dismiss: () => void;
    connected: boolean;
}

// ─── Offline-request persistence helpers ──────────────────────────────────────
// When a customer sends a request while the shop owner has closed/backgrounded
// the app, the MQTT broker won't deliver the message (the WebSocket disconnects).
// But the BACKEND still stores the request. We periodically fetch requests to
// cover this gap. However, if the MQTT message DID arrive just before the app
// closed, we persist it in localStorage so it pops up when the app reopens.

const PENDING_KEY = "mqtt_pending_request";
const DISMISSED_KEY = "mqtt_dismissed_popup_ids";
const SEEN_KEY = "mqtt_seen_popup_ids";
const DISMISSED_CAP = 100;

function popupIds(req: ServiceRequest): string[] {
    const ids = [req.id, req.queueId, queueActionId(req)];
    return [...new Set(ids.filter((id): id is string => Boolean(id)).map((id) => id.toLowerCase()))];
}

function readIdSet(storage: Storage, key: string): Set<string> {
    try {
        const raw = storage.getItem(key);
        if (!raw) return new Set();
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return new Set();
        return new Set(parsed.filter((id): id is string => typeof id === "string").map((id) => id.toLowerCase()));
    } catch {
        return new Set();
    }
}

function loadDismissedIds(): Set<string> {
    const fromLocal = typeof localStorage !== "undefined" ? readIdSet(localStorage, DISMISSED_KEY) : new Set<string>();
    const fromSession = typeof sessionStorage !== "undefined" ? readIdSet(sessionStorage, DISMISSED_KEY) : new Set<string>();
    return new Set([...fromLocal, ...fromSession]);
}

function loadSeenIds(): Set<string> {
    const fromLocal = typeof localStorage !== "undefined" ? readIdSet(localStorage, SEEN_KEY) : new Set<string>();
    return new Set([...fromLocal, ...loadDismissedIds()]);
}

const dismissedPopupIds = loadDismissedIds();
const seenPopupIds = loadSeenIds();

function persistIdSet(key: string, ids: Set<string>): void {
    const payload = JSON.stringify([...ids]);
    try {
        localStorage.setItem(key, payload);
    } catch { /* localStorage not available */ }
    try {
        sessionStorage.setItem(key, payload);
    } catch { /* sessionStorage not available */ }
}

function persistDismissedIds(): void {
    persistIdSet(DISMISSED_KEY, dismissedPopupIds);
}

function persistSeenIds(): void {
    persistIdSet(SEEN_KEY, seenPopupIds);
}

function capSet(ids: Set<string>): void {
    if (ids.size <= DISMISSED_CAP) return;
    const extra = ids.size - DISMISSED_CAP;
    const iterator = ids.values();
    for (let i = 0; i < extra; i++) {
        const oldest = iterator.next().value;
        if (oldest) ids.delete(oldest);
    }
}

function markPopupDismissed(req: ServiceRequest): void {
    for (const id of popupIds(req)) {
        dismissedPopupIds.add(id);
        seenPopupIds.add(id);
    }
    capSet(dismissedPopupIds);
    capSet(seenPopupIds);
    persistDismissedIds();
    persistSeenIds();
}

function markPopupSeen(req: ServiceRequest): void {
    for (const id of popupIds(req)) seenPopupIds.add(id);
    capSet(seenPopupIds);
    persistSeenIds();
}

function wasPopupDismissed(req: ServiceRequest): boolean {
    return popupIds(req).some((id) => dismissedPopupIds.has(id));
}

function wasPopupSeen(req: ServiceRequest): boolean {
    return popupIds(req).some((id) => seenPopupIds.has(id) || dismissedPopupIds.has(id));
}

function savePendingRequest(req: ServiceRequest): void {
    try {
        const entry = { request: req, receivedAt: new Date().toISOString() };
        localStorage.setItem(PENDING_KEY, JSON.stringify(entry));
    } catch { /* localStorage not available */ }
}

function pendingMatches(stored: IncomingRequest | null, req: ServiceRequest): boolean {
    if (!stored?.request) return false;
    const storedIds = new Set(popupIds(stored.request));
    return popupIds(req).some((id) => storedIds.has(id));
}

function removeMatchingPending(req?: ServiceRequest): void {
    try {
        const raw = localStorage.getItem(PENDING_KEY);
        if (!raw) return;
        if (!req) {
            localStorage.removeItem(PENDING_KEY);
            return;
        }
        const parsed = JSON.parse(raw) as IncomingRequest;
        if (pendingMatches(parsed, req)) {
            localStorage.removeItem(PENDING_KEY);
        }
    } catch {
        try { localStorage.removeItem(PENDING_KEY); } catch { /* ignore */ }
    }
}

function loadAndClearPendingRequest(): IncomingRequest | null {
    try {
        const raw = localStorage.getItem(PENDING_KEY);
        if (!raw) return null;
        localStorage.removeItem(PENDING_KEY);
        const parsed = JSON.parse(raw) as IncomingRequest;
        // Only replay if the request arrived in the last 5 minutes
        const age = Date.now() - new Date(parsed.receivedAt).getTime();
        if (age > 5 * 60 * 1000) return null; // stale – ignore
        if (parsed.request && (wasPopupDismissed(parsed.request) || wasPopupSeen(parsed.request))) return null;
        return parsed;
    } catch {
        return null;
    }
}
// ──────────────────────────────────────────────────────────────────────────────

export function useMqttNewRequest(shopId: string | undefined, isOnline: boolean = true): UseMqttNewRequestReturn {
    const [incoming, setIncoming] = useState<IncomingRequest | null>(null);
    const [connected, setConnected] = useState(false);
    const { addRequest } = useServiceRequestStore();

    const dismiss = useCallback(() => {
        setIncoming((current) => {
            if (current?.request) {
                markPopupDismissed(current.request);
                removeMatchingPending(current.request);
            }
            return null;
        });
    }, []);

    // ── On mount: replay any request that was received when the app was closed ──
    useEffect(() => {
        if (!isOnline) return;

        const pending = loadAndClearPendingRequest();
        if (pending && queueActionId(pending.request)) {
            console.log("📦 [MQTT] Replaying offline-received request:", pending.request.id);
            markPopupSeen(pending.request);
            addRequest(pending.request);
            setIncoming(pending);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // run once on mount only

    // ── Subscribe to live MQTT topic ───────────────────────────────────────────
    useEffect(() => {
        if (!shopId || !isOnline) {
            setConnected(false);
            return;
        }

        const topic = newRequestTopic(shopId);
        if (process.env.NODE_ENV !== "production") {
            console.log("MQTT listening on", topic);
        }

        const handleMessage = (payload: unknown) => {
            setConnected(true);

            let serviceRequest: ServiceRequest | null = null;

            if (payload && typeof payload === "object") {
                try {
                    serviceRequest = mapMqttToUI(payload);
                } catch (err) {
                    console.warn("MQTT request ignored: missing queue requestId", err);
                }
            }

            if (serviceRequest && queueActionId(serviceRequest)) {
                addRequest(serviceRequest);

                // Already shown/dismissed IDs stay in the request list but must not reopen the popup.
                // Broker retained / reconnect deliveries of the same request are blocked here.
                if (wasPopupDismissed(serviceRequest) || wasPopupSeen(serviceRequest)) {
                    removeMatchingPending(serviceRequest);
                    return;
                }

                const entry: IncomingRequest = {
                    request: serviceRequest,
                    receivedAt: new Date().toISOString(),
                };

                setIncoming((current) => {
                    if (current && pendingMatches(current, serviceRequest)) {
                        return current;
                    }
                    markPopupSeen(serviceRequest);
                    // Persist only when this is a new popup, so a killed app can replay it once.
                    savePendingRequest(serviceRequest);
                    return entry;
                });
            }
        };

        const unsubscribe = subscribeToTopic(topic, handleMessage, (granted) => {
            setConnected(granted);
        });
        setConnected(false);

        return () => {
            unsubscribe();
            setConnected(false);
        };
    }, [shopId, isOnline, addRequest]);

    return { incoming, dismiss, connected };
}
