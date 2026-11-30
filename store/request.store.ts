import { create } from 'zustand';
import api, { getDashboardStats, getServiceRequestById, getTrackedServiceRequestList, parseTrackingListItems, startServiceOrder, cancelServiceRequestByShop, claimServiceRequest, uploadAcknowledgment, requestExtraTime as requestExtraTimeApi, unassignShopServiceRequest, getPhonePeCheckoutUrl, getPhonePePaymentStatus, verifyServiceRequestPayment, isAvailablePoolClaimEligible, getAvailablePool, getServiceRequestReturnFile, onlineActiveOrderCount, onlineClaimLimit, DashboardStatsData, TrackingListItem, PhonePeCheckoutResult, PhonePeStatusResult, ReturnFileItem } from '@/lib/api';
import { useShopStore } from '@/store/shopStore';
import { ENDPOINTS } from '@/lib/endpoints';
import { ProvidedDocument, RawServiceRequest, RequestStatus, ServiceRequest, TimelineEvent } from '@/types/myrequest';

const REQUEST_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Accept/Reject use the queue row. Read/OTP use the detail row. These are not the same id. */
export const DETAIL_ID_UNRESOLVED_MESSAGE =
    "The API did not return service_request_detail.id after Accept. POST /v2/service-request/accept currently returns { success, message } with no data.id. GET /v2/service-request/list items use id as the detail row and request_id as the batch grouping UUID, which is not MQTT requestId (service_request.id). MQTT does not include the batch request_id. Backend must return the new detail id in Accept data.id, or include the batch request_id on MQTT matching list[].request_id.";

export const QUEUE_ID_REQUIRED_MESSAGE =
    "This request cannot be accepted or rejected because the original queue ID is not available.";

export const ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE =
    "Start Order and Upload Acknowledgment need tracking/list item.request_id matched by item.detail_id to this Online Upload detailId. detail_id, MQTT queue id, and logs[].id are not sent as request_id.";

export const ONLINE_CLAIM_QUEUE_ID_REQUIRED_MESSAGE =
    "This Online Upload order cannot be claimed because request_id is missing."

export const EXTRA_TIME_REQUEST_ID_REQUIRED_MESSAGE =
    "Request extra time needs a Service Request UUID or Detail UUID. Tracking-record id is not used.";

export const SHOP_UNASSIGN_REQUEST_ID_REQUIRED_MESSAGE =
    "Shop unassign needs the service request id. POST /{requestId}/shop-unassign does not use detail id or tracking-record id.";

export const PHONEPE_CHECKOUT_REQUEST_ID_REQUIRED_MESSAGE =
    "PhonePe checkout needs the service request id. GET /phonepe/checkout-url/{requestId} does not use detail id, tracking-record id, or merchantOrderId.";

export const PHONEPE_TRACKING_ID_REQUIRED_MESSAGE =
    "Verify payment needs tracking-record id (VerifyPaymentDto.request_id). Queue id, detail id, and merchantOrderId are not used.";

export const PHONEPE_MERCHANT_ORDER_ID_REQUIRED_MESSAGE =
    "Payment status check needs merchantOrderId returned by PhonePe checkout.";

/** MQTT `requestId` / `service_request.id` only. Never the list detail id or batchRequestId. */
export function queueActionId(request: ServiceRequest | null | undefined): string | null {
    const id = request?.queueId;
    return typeof id === "string" && id.trim() ? id : null;
}

/** POST /v2/service-request/{requestId}/shop-claim uses `service_request_id || request_id`. */
export function claimRequestId(request: ServiceRequest | null | undefined): string | null {
    if (!request) return null;
    const queue = queueActionId(request);
    const batch = typeof request.batchRequestId === "string" ? request.batchRequestId.trim() : "";
    const candidate = queue || batch || null;
    if (!candidate) return null;
    // Backend: available-pool `request_id` is a valid shop-claim path id.
    if (batch && sameRequestUuid(candidate, batch)) return candidate;
    const detail = requestDetailId(request);
    const tracking = onlineTrackingRecordId(request);
    if (detail && sameRequestUuid(candidate, detail)) return null;
    if (tracking && sameRequestUuid(candidate, tracking)) return null;
    return candidate;
}

/** StartOrderDto.request_id only. Do not fall back to list detail id or queue id. */
export function onlineTrackingRecordId(request: ServiceRequest | null | undefined): string | null {
    const id = request?.trackingRecordId;
    return typeof id === "string" && id.trim() ? id.trim() : null;
}

/**
 * Canonical Service Request ID for Shop ↔ Customer chat.
 * GET `/v2/service-request/chat/messages/{requestId}` and POST `request_id`
 * use list/read `request_id` (UI `batchRequestId`).
 * Not used: `service_request_detail.id`, `trackingRecordId`, MQTT queue ID.
 */
export const CHAT_SERVICE_REQUEST_ID_REQUIRED_MESSAGE =
    "Customer chat needs list/read request_id (the service request UUID stored as batchRequestId). Detail id, tracking record id, and MQTT queue id are not used.";

export function sameRequestUuid(a: string, b: string): boolean {
    return a.toLowerCase() === b.toLowerCase();
}

/** List/read item `request_id` only. Never detail `id`. */
export function listReadServiceRequestId(
    item: { id?: unknown; request_id?: unknown; detail_id?: unknown } | null | undefined,
): string | null {
    if (!item) return null;
    const raw = item as Record<string, unknown>;
    const requestId =
        (typeof raw.request_id === "string" && raw.request_id.trim()) ||
        (typeof raw.requestId === "string" && raw.requestId.trim()) ||
        "";
    if (!requestId) return null;
    const detailId =
        (typeof raw.detail_id === "string" && raw.detail_id.trim()) ||
        (typeof raw.detailId === "string" && raw.detailId.trim()) ||
        "";
    if (detailId && sameRequestUuid(requestId, detailId)) return null;
    return requestId;
}

/**
 * Customer-visible booking UUID shown in the Customer App.
 * Create APIs return `data.request_id`. Shop list/read/pool map that field to `customerRequestId` / `batchRequestId`.
 * MQTT maps `requestIdGroup` / `request_id` to `customerRequestId` / `batchRequestId` when the payload includes it.
 * Never queue `requestId`, detail id, tracking-record id, or UI `id`.
 */
export function customerVisibleRequestId(
    request: {
        batchRequestId?: string | null;
        customerRequestId?: string | null;
        request_id?: string | null;
        requestId?: string | null;
        detailId?: string | null;
    } | null | undefined,
): string | null {
    if (!request) return null;
    const req = request as Record<string, unknown>;
    const candidate =
        (typeof req.customerRequestId === "string" && req.customerRequestId.trim()) ||
        (typeof req.batchRequestId === "string" && req.batchRequestId.trim()) ||
        (typeof req.request_id === "string" && req.request_id.trim()) ||
        (typeof req.requestId === "string" && req.requestId.trim()) ||
        "";
    if (!candidate) return null;

    // Never return the service request detail ID as the Customer Request ID
    const detailId =
        (typeof req.detailId === "string" && req.detailId.trim()) ||
        (typeof req.detail_id === "string" && req.detail_id.trim()) ||
        "";
    if (detailId && sameRequestUuid(candidate, detailId)) {
        return null;
    }

    return candidate;
}

export function formatCustomerVisibleRequestId(
    request: {
        batchRequestId?: string | null;
        customerRequestId?: string | null;
        request_id?: string | null;
        requestId?: string | null;
        detailId?: string | null;
    } | null | undefined,
    length?: number,
): string {
    const id = customerVisibleRequestId(request);
    if (!id) return "—";
    if (typeof length === "number" && length > 0) {
        return id.slice(0, length).toUpperCase();
    }
    return id.toUpperCase();
}

function canonicalChatRequestId(request: ServiceRequest | null | undefined): string | null {
    if (!request) return null;
    const batch = typeof request.batchRequestId === "string" ? request.batchRequestId.trim() : "";
    if (!batch) return null;
    const detailId = requestDetailId(request);
    if (detailId && sameRequestUuid(batch, detailId)) return null;
    return batch;
}

export function chatServiceRequestId(
    request: ServiceRequest | null | undefined,
    requests?: ServiceRequest[],
): string | null {
    const own = canonicalChatRequestId(request);
    if (own) return own;
    if (!request || !requests?.length) return null;
    const queueId = queueActionId(request);
    const live = requests.find((row) => {
        if (row.id === request.id) return true;
        if (queueId && (row.queueId === queueId || row.id === queueId)) return true;
        return false;
    });
    const fromLive = canonicalChatRequestId(live);
    if (fromLive) return fromLive;
    if (!queueId) return null;
    const siblingIds: string[] = [];
    for (const row of requests) {
        if (row.id === request.id) continue;
        if (live && row.id === live.id) continue;
        if (row.queueId !== queueId) continue;
        const siblingId = canonicalChatRequestId(row);
        if (siblingId && !siblingIds.some((id) => sameRequestUuid(id, siblingId))) {
            siblingIds.push(siblingId);
        }
    }
    return siblingIds.length === 1 ? siblingIds[0] : null;
}

/**
 * Persist GET `data.request_id` onto the selected conversation only.
 * The GET path must be this conversation's chat id. Do not copy queue, detail, or tracking ids.
 */
export function applyChatGetRequestId(
    selected: ServiceRequest,
    requestedPathId: string,
    threadRequestId: string | null | undefined,
    requests?: ServiceRequest[],
): string | null {
    const path = typeof requestedPathId === "string" ? requestedPathId.trim() : "";
    const used = chatServiceRequestId(selected, requests);
    if (!used || !path || !sameRequestUuid(used, path)) return used;
    const fromGet = typeof threadRequestId === "string" ? threadRequestId.trim() : "";
    if (!fromGet) return used;
    const queueId = queueActionId(selected);
    const detailId = requestDetailId(selected);
    const trackingId = onlineTrackingRecordId(selected);
    if (queueId && sameRequestUuid(fromGet, queueId)) return used;
    if (detailId && sameRequestUuid(fromGet, detailId)) return used;
    if (trackingId && sameRequestUuid(fromGet, trackingId)) return used;
    return fromGet;
}

/**
 * GET `/v2/service-request/return-file/{requestId}` uses the same service-request UUID
 * as chat: list/read `request_id` (UI `batchRequestId`).
 * Not used: `service_request_detail.id`, `trackingRecordId`, MQTT queue ID.
 */
export const RETURN_FILE_SERVICE_REQUEST_ID_REQUIRED_MESSAGE =
    "Returned document needs list/read request_id (the service request UUID stored as batchRequestId). Detail id, tracking record id, and MQTT queue id are not used.";

export function returnFileServiceRequestId(
    request: ServiceRequest | null | undefined,
    requests?: ServiceRequest[],
): string | null {
    const chatReqId = chatServiceRequestId(request, requests);
    if (chatReqId) return chatReqId;
    if (!request) return null;
    const detailId = requestDetailId(request);
    if (detailId) return detailId;
    if (typeof request.id === "string" && request.id.trim()) return request.id.trim();
    if (typeof request.batchRequestId === "string" && request.batchRequestId.trim()) return request.batchRequestId.trim();
    return null;
}

export function returnFileServiceRequestIdMissingReason(
    request: ServiceRequest | null | undefined,
): string {
    if (!request) {
        return "No service request is selected for the returned document.";
    }
    const batch = typeof request.batchRequestId === "string" ? request.batchRequestId.trim() : "";
    const queueId = queueActionId(request);
    const detailId = requestDetailId(request);
    if (!batch) {
        if (queueId && request.id === queueId) {
            return "This order is an MQTT/queue row (id is service_request.id). No service request UUID is mapped to batchRequestId, so return-file cannot use MQTT queue id, detail id, or tracking id.";
        }
        return "The list/read response did not include a usable request_id, so batchRequestId is empty. Return-file will not use detail id, trackingRecordId, or MQTT queue ID.";
    }
    if (detailId && sameRequestUuid(batch, detailId)) {
        return "list/read request_id equals service_request_detail.id; that value is not used for return-file.";
    }
    return RETURN_FILE_SERVICE_REQUEST_ID_REQUIRED_MESSAGE;
}

function mapReturnFileItemsToDocuments(items: ReturnFileItem[], requestId: string): ProvidedDocument[] {
    return items.map((item, idx) => {
        const url = normalizeDocumentUrl(item.url);
        const fileName =
            item.fileName ||
            (url ? url.split("?")[0].split("/").pop() : "") ||
            "returned-document";
        const fileType = item.fileType || inferDocumentFileType(fileName || url || "");
        return {
            id: item.id || `return-file-${requestId}-${idx}`,
            label: item.label || "Returned document",
            kind: "return_file" as const,
            fileName,
            fileSize: item.fileSize || (fileType === "PDF" ? "PDF Document" : `${fileType} File`),
            fileType,
            uploadedAt: item.uploadedAt ?? null,
            url,
            invoiceRequestId: null,
            unavailableDetail: url ? null : "File download URL not provided by server",
        };
    });
}

function withPreservedReturnFile(
    mapped: ServiceRequest,
    existing?: ServiceRequest | null,
): ServiceRequest {
    const returnFiles = (existing?.documents ?? []).filter((doc) => doc.kind === "return_file");
    return {
        ...mapped,
        referenceNumber: mapped.referenceNumber || existing?.referenceNumber,
        finalDeliverableUrl: mapped.finalDeliverableUrl || existing?.finalDeliverableUrl,
        finalDeliverableName: mapped.finalDeliverableName || existing?.finalDeliverableName,
        documents: [...(mapped.documents ?? []).filter((doc) => doc.kind !== "return_file"), ...returnFiles],
        returnFileStatus: existing?.returnFileStatus ?? mapped.returnFileStatus ?? "idle",
        returnFileError: existing?.returnFileError ?? mapped.returnFileError ?? "",
    };
}

function isSameOrderRow(row: ServiceRequest, target: ServiceRequest): boolean {
    if (row.id === target.id) return true;
    if (target.queueId && (row.queueId === target.queueId || row.id === target.queueId)) return true;
    if (
        target.batchRequestId &&
        row.batchRequestId &&
        sameRequestUuid(row.batchRequestId, target.batchRequestId)
    ) {
        return true;
    }
    return false;
}

export function chatServiceRequestIdMissingReason(
    request: ServiceRequest | null | undefined,
): string {
    if (!request) {
        return "No service request is selected for customer chat.";
    }
    const batch = typeof request.batchRequestId === "string" ? request.batchRequestId.trim() : "";
    const queueId = queueActionId(request);
    const detailId = requestDetailId(request);
    if (!batch) {
        if (queueId && request.id === queueId) {
            return "This conversation is an MQTT/queue row (id is service_request.id). No service request UUID is mapped to batchRequestId, so customer chat cannot use MQTT queue id, detail id, or tracking id.";
        }
        return "The list/read response did not include a usable request_id, so batchRequestId is empty. Customer chat will not use detail id, trackingRecordId, or MQTT queue ID.";
    }
    if (detailId && sameRequestUuid(batch, detailId)) {
        return "list/read request_id equals service_request_detail.id; that value is not used for chat.";
    }
    return CHAT_SERVICE_REQUEST_ID_REQUIRED_MESSAGE;
}

function resolveQueueIdForMutation(requestId: string, requests: ServiceRequest[]): string {
    const trimmed = typeof requestId === "string" ? requestId.trim() : "";
    if (!trimmed) {
        throw new Error(QUEUE_ID_REQUIRED_MESSAGE);
    }
    const existing = findRequestByAnyId(requests, trimmed);
    const queueId = existing ? queueActionId(existing) : (asUuid(trimmed) ? trimmed : null);
    if (!queueId || !asUuid(queueId)) {
        throw new Error(QUEUE_ID_REQUIRED_MESSAGE);
    }
    return queueId;
}

export function requestDetailId(request: ServiceRequest | null | undefined): string | null {
    if (!request) return null;
    const queueId = request.queueId?.trim() || "";
    const batchId = request.batchRequestId?.trim() || "";
    const customerReqId = request.customerRequestId?.trim() || "";
    const trackingId = request.trackingRecordId?.trim() || "";

    const stored = typeof request.detailId === "string" ? request.detailId.trim() : "";
    if (stored) {
        if (queueId && sameRequestUuid(stored, queueId)) {
            /* stored value is the queue id, not a detail row */
        } else if (batchId && sameRequestUuid(stored, batchId)) {
            /* stored value is the batch id, not a detail row */
        } else if (customerReqId && sameRequestUuid(stored, customerReqId)) {
            /* stored value is the customer request id */
        } else if (trackingId && sameRequestUuid(stored, trackingId)) {
            /* stored value is the tracking record, not a detail row */
        } else {
            return stored;
        }
    }
    const id = typeof request.id === "string" ? request.id.trim() : "";
    if (!id) return null;
    if (queueId && sameRequestUuid(id, queueId)) return null;
    if (batchId && sameRequestUuid(id, batchId)) return null;
    if (customerReqId && sameRequestUuid(id, customerReqId)) return null;
    if (trackingId && sameRequestUuid(id, trackingId)) return null;
    return id;
}

function notTrackingId(value: string | null | undefined, request: ServiceRequest | null | undefined): string | null {
    const id = typeof value === "string" ? value.trim() : "";
    if (!id) return null;
    const trackingId = onlineTrackingRecordId(request);
    if (trackingId && sameRequestUuid(id, trackingId)) return null;
    return id;
}

/**
 * RequestExtraTimeDto.request_id: Service Request UUID or Detail UUID.
 * Never tracking-record id.
 */
export function extraTimeRequestId(request: ServiceRequest | null | undefined): string | null {
    if (!request) return null;
    const detail = notTrackingId(requestDetailId(request), request);
    if (detail) return detail;
    const batch = notTrackingId(
        typeof request.batchRequestId === "string" ? request.batchRequestId : null,
        request,
    );
    if (batch) return batch;
    return notTrackingId(queueActionId(request), request);
}

/**
 * POST /v2/service-request/{requestId}/shop-unassign path id.
 * Prefer queue `service_request.id` (same path space as shop-claim).
 * Fall back to list/read `request_id`. Never detail id or tracking-record id.
 */
export function shopUnassignRequestId(request: ServiceRequest | null | undefined): string | null {
    if (!request) return null;
    const queue = queueActionId(request);
    if (queue) return queue;
    const chatReq = canonicalChatRequestId(request);
    if (chatReq) return chatReq;
    const detailId = requestDetailId(request);
    const trackingId = onlineTrackingRecordId(request);
    const candidates = [
        request.batchRequestId,
        request.customerRequestId,
        request.request_id,
        request.id,
    ];
    for (const c of candidates) {
        const u = asUuid(c);
        if (u && (!detailId || !sameRequestUuid(u, detailId)) && (!trackingId || !sameRequestUuid(u, trackingId))) {
            return u;
        }
    }
    return null;
}

/**
 * GET /phonepe/checkout-url/{requestId} uses the service request id.
 * Prefer list/read `request_id`, then queue `service_request.id`.
 * Never tracking-record id, detail id, or merchantOrderId.
 */
export function phonePeCheckoutRequestId(request: ServiceRequest | null | undefined): string | null {
    if (!request) return null;
    const batch = canonicalChatRequestId(request);
    if (batch) return batch;
    const queue = queueActionId(request);
    const tracking = onlineTrackingRecordId(request);
    const detail = requestDetailId(request);
    if (!queue) return null;
    if (tracking && sameRequestUuid(queue, tracking)) return null;
    if (detail && sameRequestUuid(queue, detail)) return null;
    return queue;
}

const PHONEPE_MERCHANT_STORAGE_PREFIX = "tb.phonepe.merchantOrderId.";

export function persistPhonePeMerchantOrderId(requestKey: string, merchantOrderId: string): void {
    if (typeof window === "undefined" || !requestKey || !merchantOrderId) return;
    try {
        sessionStorage.setItem(`${PHONEPE_MERCHANT_STORAGE_PREFIX}${requestKey}`, merchantOrderId);
    } catch {
        /* ignore quota / private mode */
    }
}

export function readPersistedPhonePeMerchantOrderId(requestKey: string | null | undefined): string | null {
    if (typeof window === "undefined" || !requestKey) return null;
    try {
        const value = sessionStorage.getItem(`${PHONEPE_MERCHANT_STORAGE_PREFIX}${requestKey}`);
        return value && value.trim() ? value.trim() : null;
    } catch {
        return null;
    }
}

export function resolvePhonePeMerchantOrderId(request: ServiceRequest | null | undefined): string | null {
    const stored = typeof request?.phonePeMerchantOrderId === "string" ? request.phonePeMerchantOrderId.trim() : "";
    if (stored) return stored;
    const checkoutId = phonePeCheckoutRequestId(request);
    return (
        readPersistedPhonePeMerchantOrderId(checkoutId) ||
        readPersistedPhonePeMerchantOrderId(request?.id) ||
        readPersistedPhonePeMerchantOrderId(queueActionId(request))
    );
}

function applyOnlineUploadTrackingIds(
    requests: ServiceRequest[],
    items: TrackingListItem[],
): ServiceRequest[] {
    if (items.length === 0) return requests;
    const ackRequestIdByDetailId = new Map<string, string>();
    for (const item of items) {
        const detailId = item.detail_id.trim();
        const ackRequestId = item.request_id.trim();
        if (!detailId || !ackRequestId) continue;
        if (sameRequestUuid(ackRequestId, detailId)) continue;
        ackRequestIdByDetailId.set(detailId.toLowerCase(), ackRequestId);
    }
    return requests.map((req) => {
        const isOnlineUpload = req.deliveryMode === "online_upload";
        const isDirectVisit = req.deliveryMode === "direct_visit";
        if (!isOnlineUpload && !isDirectVisit) return req;
        const storedDetailId = typeof req.detailId === "string" ? req.detailId.trim() : "";
        const detailId = storedDetailId || requestDetailId(req);
        if (!detailId) return req;
        const ackRequestId = ackRequestIdByDetailId.get(detailId.toLowerCase());
        if (!ackRequestId) return req;
        if (sameRequestUuid(ackRequestId, detailId)) return req;
        if (isDirectVisit) {
            return { ...req, trackingRecordId: ackRequestId };
        }
        return {
            ...req,
            trackingRecordId: ackRequestId,
            batchRequestId: req.batchRequestId || ackRequestId,
            customerRequestId: req.customerRequestId || req.batchRequestId || ackRequestId,
            request_id: req.request_id || req.customerRequestId || req.batchRequestId || ackRequestId,
        };
    });
}

export function findRequestByAnyId(
    requests: ServiceRequest[],
    id: string | null | undefined,
): ServiceRequest | null {
    if (!id) return null;
    const target = id.trim().toLowerCase();
    return (
        requests.find((row) => {
            if (row.id?.toLowerCase() === target) return true;
            if (row.queueId?.toLowerCase() === target) return true;
            if (row.detailId?.toLowerCase() === target) return true;
            if (row.trackingRecordId?.toLowerCase() === target) return true;
            if (row.batchRequestId?.toLowerCase() === target) return true;
            if (row.customerRequestId?.toLowerCase() === target) return true;
            if (row.request_id?.toLowerCase() === target) return true;
            return false;
        }) || null
    );
}

function asUuid(value: unknown): string | null {
    return typeof value === "string" && REQUEST_UUID.test(value) ? value : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    return value as Record<string, unknown>;
}

function extractBatchRequestId(source: unknown, queueId: string): string | null {
    const root = asRecord(source);
    if (!root) return null;
    const nested = asRecord(root.data) || asRecord(root.request_data) || root;
    const candidates = [
        root.requestIdGroup,
        root.request_id_group,
        nested.requestIdGroup,
        nested.request_id_group,
        root.request_id,
        root.batch_request_id,
        root.batchRequestId,
        nested.request_id,
        nested.batch_request_id,
        nested.batchRequestId,
    ];
    for (const candidate of candidates) {
        const id = asUuid(candidate);
        if (id && id.toLowerCase() !== queueId.toLowerCase()) return id;
    }
    return null;
}

function uuidIfNotQueue(value: unknown, queueId: string): string | null {
    const found = asUuid(value);
    if (found && found.toLowerCase() !== queueId.toLowerCase()) return found;
    return null;
}

/** Accept `data.id` is service_request_detail.id. Do not treat shop/service/batch UUIDs as the detail id. */
function extractDetailIdFromAccept(body: unknown, queueId: string): string | null {
    const namedKeys = [
        "id",
        "detail_id",
        "service_request_detail_id",
        "detailId",
        "serviceRequestDetailId",
    ] as const;
    const fromRecord = (rec: Record<string, unknown> | null): string | null => {
        if (!rec) return null;
        for (const key of namedKeys) {
            const found = uuidIfNotQueue(rec[key], queueId);
            if (found) return found;
        }
        return null;
    };

    const direct = uuidIfNotQueue(body, queueId);
    if (direct) return direct;

    const root = asRecord(body);
    if (!root) return null;
    const dataField = root.data;
    const dataAsUuid = uuidIfNotQueue(dataField, queueId);
    if (dataAsUuid) return dataAsUuid;

    const data = asRecord(dataField);
    return (
        fromRecord(data) ||
        fromRecord(asRecord(data?.service_request_detail)) ||
        fromRecord(asRecord(data?.detail))
    );
}

function phoneDigits(value: unknown): string {
    if (typeof value !== "string") return "";
    const digits = value.replace(/\D/g, "");
    return digits.length >= 10 ? digits.slice(-10) : "";
}

function catalogServiceIdFromRequest(request: ServiceRequest): string | null {
    const stored = asUuid(request.catalogServiceId);
    if (stored) return stored;
    const feeId =
        request.priceDetails?.find((item) => item.category === "service")?.id ||
        request.priceDetails?.[0]?.id;
    if (typeof feeId === "string" && feeId.endsWith("-service-fee")) {
        return asUuid(feeId.slice(0, -"-service-fee".length));
    }
    return null;
}

function rawCustomerUserId(item: RawServiceRequest): string | null {
    const rec = item as unknown as Record<string, unknown>;
    return asUuid(item.user_data?.id) || asUuid(rec.user_id);
}

function rawServiceId(item: RawServiceRequest): string | null {
    const rec = item as unknown as Record<string, unknown>;
    const serviceData = (item.service_data || {}) as Record<string, unknown>;
    const serviceObj = (serviceData.service || serviceData) as Record<string, unknown>;
    return asUuid(serviceObj.id) || asUuid(rec.service_id);
}

/**
 * Identify the accepted detail row from GET /v2/service-request/list?status=pending.
 * Requires customer UUID or phone. Uses catalog service UUID only to break remaining ties.
 * Returns a row only when exactly one candidate remains.
 */
function pickUniquePendingDetail(
    hint: ServiceRequest,
    items: RawServiceRequest[],
    queueId: string,
): RawServiceRequest | null {
    const customerUserId = asUuid(hint.customerUserId);
    const phone = phoneDigits(hint.customerPhone);
    const serviceId = catalogServiceIdFromRequest(hint);
    const batchId = hint.batchRequestId || hint.customerRequestId;

    const isEligibleStatus = (status?: string | null) =>
        !status || status === "pending" || status === "active" || status === "in_progress";

    // 1. Primary match: parent batch/service request grouping ID
    if (batchId) {
        const batchMatches = items.filter((item) => {
            const id = uuidIfNotQueue(item.id, queueId);
            if (!id) return false;
            const itemBatch = (typeof item.request_id === "string" && item.request_id.trim()) || "";
            return isEligibleStatus(item.status) && itemBatch && sameRequestUuid(itemBatch, batchId);
        });
        if (batchMatches.length === 1) return batchMatches[0];
    }

    // 2. Secondary match: filter out queue ID and check eligible statuses
    let matches = items.filter((item) => {
        const id = uuidIfNotQueue(item.id, queueId);
        if (!id) return false;
        return isEligibleStatus(item.status);
    });

    if (!customerUserId && phone.length < 10) {
        if (!serviceId) return null;
        matches = matches.filter((item) => {
            const sid = rawServiceId(item);
            return Boolean(sid && sid.toLowerCase() === serviceId.toLowerCase());
        });
        return matches.length === 1 ? matches[0] : null;
    }

    if (customerUserId) {
        matches = matches.filter((item) => {
            const uid = rawCustomerUserId(item);
            return Boolean(uid && uid.toLowerCase() === customerUserId.toLowerCase());
        });
    } else {
        matches = matches.filter((item) => phoneDigits(item.user_data?.mobile_number) === phone);
    }

    if (serviceId && matches.length > 1) {
        matches = matches.filter((item) => {
            const sid = rawServiceId(item);
            return Boolean(sid && sid.toLowerCase() === serviceId.toLowerCase());
        });
    }

    return matches.length === 1 ? matches[0] : null;
}

function extractMqttQueueId(envelope: Record<string, unknown>): string | null {
    const nested = asRecord(envelope.data) || asRecord(envelope.payload) || asRecord(envelope.body);
    const candidates = [envelope.requestId, nested?.requestId, envelope.id, nested?.id];
    for (const candidate of candidates) {
        const id = asUuid(candidate);
        if (id) return id;
    }
    return null;
}

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function getFileBaseUrl(): string {
    const raw = process.env.NEXT_PUBLIC_API_IMAGE_URL || process.env.NEXT_PUBLIC_API_URL || "https://api2.thendralbooking.com";
    return raw.replace(/\/v2\/?$/, "").replace(/\/+$/, "");
}

export function normalizeDocumentUrl(rawUrl: unknown): string | null {
    if (typeof rawUrl !== "string") return null;
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;
    if (/^(https?:\/\/|blob:|data:)/i.test(trimmed)) {
        return trimmed;
    }
    const base = getFileBaseUrl();
    if (trimmed.startsWith("/")) {
        return `${base}${trimmed}`;
    }
    return `${base}/${trimmed}`;
}

export function inferDocumentFileType(nameOrUrl: string): string {
    const clean = nameOrUrl.split("?")[0].split("#")[0].toLowerCase();
    if (clean.endsWith(".pdf")) return "PDF";
    if (clean.endsWith(".png")) return "PNG";
    if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "JPG";
    if (clean.endsWith(".webp")) return "WEBP";
    if (clean.endsWith(".svg")) return "SVG";
    if (clean.endsWith(".gif")) return "GIF";
    if (clean.endsWith(".doc") || clean.endsWith(".docx")) return "DOC";
    if (clean.endsWith(".xls") || clean.endsWith(".xlsx")) return "XLS";
    return "DOCUMENT";
}

function isDocumentUrl(value: string): boolean {
    if (!value || typeof value !== "string") return false;
    const trimmed = value.trim();
    if (/^(https?:\/\/|blob:|data:)/i.test(trimmed)) return true;
    if (trimmed.startsWith("/") && (trimmed.includes("/uploads/") || trimmed.includes("/documents/") || trimmed.includes("/files/") || trimmed.includes("/invoice/"))) return true;
    if (/\.(pdf|jpe?g|png|webp|gif|svg|docx?|xlsx?)$/i.test(trimmed.split("?")[0])) return true;
    return false;
}

function formatDocBytes(bytes: number, decimals = 1): string {
    if (!bytes || bytes <= 0) return "0 B";
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i] || "B"}`;
}

function _isHttpUrl(value: string): boolean {
    try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
    } catch {
        return false;
    }
}

/** The list DTO rewrites a stored invoice into this protected download URL. */
function verifiedInvoiceRequestId(invoicePath: unknown, requestId: string): string | null {
    if (typeof invoicePath !== "string" || !REQUEST_UUID.test(requestId)) return null;
    const trimmed = invoicePath.trim();
    try {
        const normalized = normalizeDocumentUrl(trimmed) || trimmed;
        const match = normalized.match(/\/service-request\/invoice\/([0-9a-f-]{36})\/?$/i);
        if (!match || match[1].toLowerCase() !== requestId.toLowerCase()) return null;
        return requestId;
    } catch {
        return null;
    }
}

function serviceDocEntries(value: unknown, label = "Service document"): { label: string; detail: string }[] {
    if (typeof value === "string") {
        const detail = value.trim();
        return detail ? [{ label, detail }] : [];
    }
    if (Array.isArray(value)) {
        return value.flatMap((item, index) => serviceDocEntries(item, `${label} ${index + 1}`));
    }
    if (value && typeof value === "object") {
        return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => {
            const nextLabel = key.replace(/[_-]+/g, " ").trim() || label;
            return serviceDocEntries(child, nextLabel);
        });
    }
    return [];
}

export function mapProvidedDocuments(item: RawServiceRequest): ProvidedDocument[] {
    const documents: ProvidedDocument[] = [];
    const seenKeys = new Set<string>();

    const invoicePath = typeof item.invoice_path === "string" ? item.invoice_path.trim() : "";
    if (invoicePath) {
        const invoiceRequestId = verifiedInvoiceRequestId(invoicePath, item.id);
        const normUrl = normalizeDocumentUrl(invoicePath);
        const dedupeKey = normUrl || `inv-${item.id}`;
        seenKeys.add(dedupeKey);
        documents.push({
            id: `inv-${item.id}`,
            label: "Tax Invoice & Receipt",
            kind: "invoice",
            fileName: "Invoice.pdf",
            fileSize: "PDF Document",
            fileType: "PDF",
            uploadedAt: item.created_at || null,
            url: normUrl,
            invoiceRequestId,
            unavailableDetail: invoiceRequestId ? null : invoicePath,
        });
    }

    const addDoc = (rawFile: unknown, fallbackLabel: string, kind: "customer_doc" | "service_doc" = "customer_doc") => {
        if (!rawFile) return;
        let fileName = "";
        let fileUrl: string | null = null;
        let label = fallbackLabel;
        let fileSize = "";
        let uploadedAt: string | null = item.created_at || null;
        let docId = "";

        if (typeof rawFile === "string") {
            const trimmed = rawFile.trim();
            if (!trimmed) return;
            const urlPart = trimmed.split("?")[0];
            fileName = urlPart.split("/").pop() || fallbackLabel;
            if (isDocumentUrl(trimmed)) {
                fileUrl = normalizeDocumentUrl(trimmed);
            }
            label = fallbackLabel || fileName.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ");
        } else if (typeof rawFile === "object" && rawFile !== null) {
            const obj = rawFile as Record<string, unknown>;
            const rawUrl = typeof obj.url === "string" ? obj.url : (typeof obj.path === "string" ? obj.path : (typeof obj.file_url === "string" ? obj.file_url : (typeof obj.download_url === "string" ? obj.download_url : null)));
            if (rawUrl && isDocumentUrl(rawUrl)) {
                fileUrl = normalizeDocumentUrl(rawUrl);
            }
            fileName = typeof obj.name === "string" ? obj.name : (typeof obj.filename === "string" ? obj.filename : (typeof obj.fileName === "string" ? obj.fileName : (fileUrl ? fileUrl.split("/").pop() || fallbackLabel : fallbackLabel)));
            label = (typeof obj.label === "string" ? obj.label : (typeof obj.title === "string" ? obj.title : null)) || fallbackLabel || fileName;
            if (typeof obj.size === "number") {
                fileSize = formatDocBytes(obj.size);
            } else if (typeof obj.fileSize === "string") {
                fileSize = obj.fileSize;
            }
            if (typeof obj.created_at === "string") {
                uploadedAt = obj.created_at;
            } else if (typeof obj.uploaded_at === "string") {
                uploadedAt = obj.uploaded_at;
            }
            if (typeof obj.id === "string") {
                docId = obj.id;
            }
        }

        if (!fileName && !fileUrl) return;
        const resolvedFileName = fileName || `${label}.pdf`;
        const fileType = inferDocumentFileType(resolvedFileName || fileUrl || "");
        const finalSize = fileSize || (fileType === "PDF" ? "PDF Document" : `${fileType} File`);

        const dedupeKey = fileUrl || `${label}:${resolvedFileName}`;
        if (seenKeys.has(dedupeKey)) return;
        seenKeys.add(dedupeKey);

        documents.push({
            id: docId || `doc-${item.id}-${documents.length + 1}`,
            label: label.replace(/[_-]+/g, " ").trim(),
            kind,
            fileName: resolvedFileName,
            fileSize: finalSize,
            fileType,
            uploadedAt,
            url: fileUrl,
            invoiceRequestId: null,
            unavailableDetail: fileUrl ? null : "File download URL not provided by server",
        });
    };

    // 1. Process service_doc entries
    for (const entry of serviceDocEntries(item.service_doc)) {
        addDoc(entry.detail, entry.label, "service_doc");
    }

    // 2. Inspect rec, service_data, request_data collections
    const rec = item as unknown as Record<string, unknown>;
    const sData = (rec.service_data || {}) as Record<string, unknown>;
    const rData = (rec.request_data || {}) as Record<string, unknown>;

    const collectionCandidates = [
        rec.files,
        rec.documents,
        rec.uploaded_documents,
        rec.attachments,
        rec.docs,
        rec.customer_documents,
        sData.files,
        sData.documents,
        sData.uploaded_documents,
        sData.attachments,
        sData.docs,
        sData.customer_documents,
        rData.files,
        rData.documents,
        rData.uploaded_documents,
        rData.attachments,
        rData.docs,
        rData.customer_documents,
    ];

    for (const cand of collectionCandidates) {
        if (Array.isArray(cand)) {
            cand.forEach((file: unknown, idx: number) => {
                addDoc(file, `Customer Document ${idx + 1}`, "customer_doc");
            });
        }
    }

    // 3. Inspect dynamic key-value pairs in service_data and request_data (e.g. aadhaar_card, photo, proof)
    const ignoredKeys = new Set([
        "service",
        "shop",
        "user",
        "notes",
        "customer_notes",
        "delivery_mode",
        "latitude",
        "longitude",
        "price",
        "amount",
        "total_price",
        "service_fee",
        "additional_price",
        "status",
        "request_mode",
        "description",
        "name",
        "phone",
        "mobile_number",
        "address",
        "shop_id",
        "user_id",
        "service_id",
        "id",
        "request_id",
    ]);

    const inspectObjectFields = (obj: Record<string, unknown>) => {
        for (const [key, val] of Object.entries(obj)) {
            if (ignoredKeys.has(key.toLowerCase())) continue;
            if (Array.isArray(val)) {
                val.forEach((sub, subIdx) => {
                    if (typeof sub === "string" && isDocumentUrl(sub)) {
                        addDoc(sub, `${key} ${subIdx + 1}`);
                    } else if (typeof sub === "object" && sub !== null) {
                        addDoc(sub, `${key} ${subIdx + 1}`);
                    }
                });
            } else if (typeof val === "object" && val !== null) {
                const subObj = val as Record<string, unknown>;
                const hasUrl = typeof subObj.url === "string" || typeof subObj.path === "string" || typeof subObj.file_url === "string";
                if (hasUrl) {
                    addDoc(subObj, key);
                }
            } else if (typeof val === "string" && isDocumentUrl(val)) {
                addDoc(val, key);
            }
        }
    };

    inspectObjectFields(sData);
    inspectObjectFields(rData);

    return documents;
}

const mapTimelineStatus = (log: string): TimelineEvent['status'] => {
    if (log.toLowerCase().includes('completed')) return 'success';
    if (log.toLowerCase().includes('paid')) return 'success';
    if (log.toLowerCase().includes('rejected')) return 'error';
    return 'info';
};

export const mapToUI = (item: RawServiceRequest): ServiceRequest => {
    const date = new Date(item.created_at);
    const userData = (item.user_data || {}) as Record<string, unknown>;
    const shopData = (item.shop_data || {}) as Record<string, unknown>;
    const serviceData = (item.service_data || {}) as Record<string, unknown>;
    const serviceObj = (serviceData.service || serviceData) as Record<string, unknown>;

    const customerName = (userData.name || userData.user_name || "Citizen Customer") as string;
    const customerPhone = (userData.mobile_number || userData.phone || "") as string;
    const serviceName = (serviceObj.name || serviceData.name || "Government E-Sevai Service") as string;
    const sType = serviceData.service_type as { name?: string } | undefined;
    const serviceType = sType?.name ?? "General";
    const serviceDetails = String(serviceObj.description || serviceData.description || "").replace(/<[^>]*>/g, '');
    const location = String(serviceData.address || shopData.address || "");
    const amount = Number(serviceObj.total_price || serviceObj.service_fee || item.service_fee || 0);

    const raw = item as unknown as Record<string, unknown>;
    const listDetailId = asUuid(raw.detail_id) || (typeof item.id === "string" && item.id.trim() ? item.id.trim() : null);
    const customerReqId = listReadServiceRequestId(item);

    return {
        id: item.id,
        queueId: null,
        batchRequestId: customerReqId,
        customerRequestId: customerReqId,
        request_id: customerReqId,
        detailId: listDetailId,
        trackingRecordId: null,
        customerUserId: asUuid(userData.id),
        catalogServiceId: asUuid(serviceObj.id),
        customerName,
        customerPhone,
        serviceName,
        serviceType,
        serviceDetails,
        location,

        requestedDate: date.toLocaleDateString(),
        requestedTime: date.toLocaleTimeString(),
        createdAt: item.created_at,

        status: item.status,
        unassigned_at: (item.unassigned_at as string | undefined) || (raw.unassigned_at as string | undefined) || null,
        unserved_reason: (item.unserved_reason as string | undefined) || (raw.unserved_reason as string | undefined) || null,
        shopId: asUuid(shopData.id) || asUuid(raw.shop_id as string | undefined) || asUuid((item as unknown as Record<string, unknown>).shop_id) || null,
        priority: 'medium',

        amount,

        finalDeliverableUrl: (() => {
            const rec = item as unknown as Record<string, unknown>;
            const rData = rec.request_data as Record<string, unknown> | undefined;
            const sData = rec.service_data as Record<string, unknown> | undefined;
            const url =
                rec.final_deliverable_url ||
                rec.finalDeliverableUrl ||
                rec.deliverable_url ||
                rec.certificate_url ||
                rec.return_file_url ||
                rec.file_url ||
                rData?.final_deliverable_url ||
                rData?.finalDeliverableUrl ||
                rData?.deliverable_url ||
                rData?.certificate_url ||
                rData?.file_url ||
                sData?.final_deliverable_url ||
                sData?.finalDeliverableUrl ||
                sData?.deliverable_url ||
                sData?.certificate_url ||
                sData?.file_url;
            return typeof url === "string" && url.trim() ? normalizeDocumentUrl(url.trim()) || url.trim() : undefined;
        })(),
        finalDeliverableName: (() => {
            const rec = item as unknown as Record<string, unknown>;
            const rData = rec.request_data as Record<string, unknown> | undefined;
            const sData = rec.service_data as Record<string, unknown> | undefined;
            const name =
                rec.final_deliverable_name ||
                rec.finalDeliverableName ||
                rec.deliverable_name ||
                rec.certificate_name ||
                rData?.final_deliverable_name ||
                rData?.finalDeliverableName ||
                rData?.deliverable_name ||
                rData?.certificate_name ||
                sData?.final_deliverable_name ||
                sData?.finalDeliverableName ||
                sData?.deliverable_name ||
                sData?.certificate_name;
            return typeof name === "string" && name.trim() ? name.trim() : undefined;
        })(),

        shopName: (shopData.name as string) || "Shop Center",
        shopLocation: (shopData.address as string) || "",
        shopRating: 4.5,

        timeline: item.logs?.map((log) => ({
            id: log.id,
            timestamp: log.created_at,
            title: log.log.split(':')[0]?.trim() || 'Update',
            description: log.log,
            status: mapTimelineStatus(log.log),
        })) ?? [],

        priceDetails: [
            // 1️⃣ Service Fee
            {
                id: `${serviceObj.id || item.id}-service-fee`,
                label: serviceName,
                amount: Number(serviceObj.service_fee ?? item.service_fee ?? amount),
                category: 'service',
                isMandatory: true,
                isCustom: false,
            },

            // 2️⃣ Platform / additional fees 
            ...((serviceData.service_fee || (serviceData as Record<string, unknown>).service_fees || []) as Array<Record<string, unknown>>).map((fee) => {
                const isCustom = fee.is_mandatory === false && fee.active !== true;
                return {
                    id: (typeof fee.id === "string" ? fee.id : null) || `${item.id}-fee-${Math.random()}`,
                    label: (typeof fee.name === "string" ? fee.name : null) || "Fee",
                    amount: Number(fee.price ?? fee.charge ?? 0),
                    category: 'additional' as const,
                    isMandatory: !isCustom,
                    isCustom,
                };
            }),
        ],

        payment_status: item.payment_status,
        payment_mode: item.payment_mode,
        otp: item.otp,
        documents: mapProvidedDocuments(item),
        referenceNumber: (() => {
            const rec = item as unknown as Record<string, unknown>;
            const rData = rec.request_data as Record<string, unknown> | undefined;
            const sData = rec.service_data as Record<string, unknown> | undefined;
            const ref = rec.reference_number ?? rec.acknowledgment_number ?? rec.referenceNumber ?? rData?.reference_number ?? rData?.acknowledgment_number ?? sData?.reference_number ?? sData?.acknowledgment_number;
            return typeof ref === "string" && ref.trim() ? ref.trim() : undefined;
        })(),
        returnFileStatus: "idle",
        returnFileError: "",
        notes: (() => {
            const rec = item as unknown as Record<string, unknown>;
            const sData = rec.service_data as Record<string, unknown> | undefined;
            const rData = rec.request_data as Record<string, unknown> | undefined;
            const rawNotes = rec.notes ?? sData?.notes ?? sData?.customer_notes ?? rData?.notes;
            if (Array.isArray(rawNotes)) return rawNotes.map(String).filter(Boolean);
            if (typeof rawNotes === 'string' && rawNotes.trim()) return [rawNotes.trim()];
            return undefined;
        })(),
        is_delivery_opted: typeof (item as { is_delivery_opted?: unknown }).is_delivery_opted === "boolean"
            ? (item as { is_delivery_opted: boolean }).is_delivery_opted
            : typeof ((item as { request_data?: unknown }).request_data as { is_delivery_opted?: unknown } | undefined)?.is_delivery_opted === "boolean"
                ? (((item as { request_data?: unknown }).request_data as unknown) as { is_delivery_opted: boolean }).is_delivery_opted
                : undefined,
        ...mapDeliveryFields({
            ...item,
            delivery_mode: item.delivery_mode ?? (item as unknown as Record<string, unknown>).delivery_mode,
        }),
    };
};

interface ServiceRequestStore {
    loading: boolean;
    fetchError: string | null;
    requests: ServiceRequest[];
    startPolling: (shopId: string) => void;
    stopPolling: () => void;
    pollingInterval: NodeJS.Timeout | null;
    fetchRequests: (shopId: string, showLoader?: boolean) => Promise<void>;
    fetchOnlineTrackingList: () => Promise<void>;
    fetchRequestById: (id: string) => Promise<ServiceRequest | null>;
    fetchReturnFile: (requestId: string, opts?: { force?: boolean }) => Promise<void>;
    resolveAcceptedDetail: (request: ServiceRequest, shopId: string) => Promise<ServiceRequest | null>;
    loadDashboardStats: (shopId: string) => Promise<void>;
    dashboardStats: DashboardStatsData | null;
    startOrder: (requestId: string) => Promise<void>;
    claimOnline: (requestId: string) => Promise<ServiceRequest>;
    uploadOnlineAcknowledgment: (requestId: string, acknowledgmentNumber: string, file: File) => Promise<void>;
    requestExtraTime: (requestId: string, extraMinutes: number) => Promise<string>;
    unassignShopOrder: (requestId: string, reason?: string) => Promise<string>;
    startPhonePeCheckout: (requestId: string) => Promise<PhonePeCheckoutResult>;
    reconcilePhonePePayment: (requestId: string) => Promise<{
        status: PhonePeStatusResult;
        confirmedPaid: boolean;
        verifyAttempted: boolean;
        message: string;
    }>;
    availablePoolCanClaim: boolean | null;
    availablePoolActiveOrders: number | null;
    availablePoolCapacityLimit: number | null;
    setAvailablePoolCapacity: (meta: {
        can_claim: boolean | null;
        active_orders_count: number | null;
        capacity_limit: number | null;
    }) => void;
    cancelShopOrder: (requestId: string, reason: string, shopId?: string) => Promise<void>;

    upcoming: () => ServiceRequest[];
    applied: () => ServiceRequest[];
    processing: () => ServiceRequest[];
    completed: () => ServiceRequest[];
    rejected: () => ServiceRequest[];

    accept: (requestId: string, shopId: string) => Promise<ServiceRequest>;
    reject: (
        requestId: string,
        shopId: string,
        reason: string,
        options?: {
            source?: 'shop' | 'customer';
            type?: 'pre_acceptance' | 'work_abandonment' | 'customer_cancellation';
            adminReviewStatus?: 'pending' | 'approved' | 'waived' | 'rejected';
            penaltyStatus?: 'none' | 'under_review' | 'waived' | 'deducted';
            penaltyAmount?: number | null;
            rebroadcastStatus?: 'rebroadcast_active' | 'not_eligible' | 'customer_cancelled' | 'claimed_by_other_shop';
        }
    ) => Promise<void>;
    updateStatus: (payload: {
        request_id: string;
        shop_id: string;
        status: string;
        otp?: string;
        note?: string;
    }) => Promise<void>;

    updatePriceDetails: (payload: {
        request_id: string;
        shop_id: string;
        removed_fee_ids?: string[];
        custom_charges?: {
            id?: string;
            name: string;
            price: number
        }[];
    }) => Promise<void>;

    payment: (payload: {
        request_id: string;
        shop_id: string;
        payment_status: string;
        payment_mode: string;
        note?: string;
    }) => Promise<void>;
    initiateHandover: (requestId: string) => Promise<void>;

    updateLocalRequest: (requestId: string, updater: (req: ServiceRequest) => ServiceRequest) => void;
    addRequest: (request: ServiceRequest) => void;
    newRequestIds: Set<string>;
    optimisticIds: Set<string>;
    onlineTrackingItems: TrackingListItem[];
    highlightedRequestId: string | null;
    setHighlightedRequestId: (id: string | null) => void;
    clearNewRequestId: (id: string) => void;
}

// Helper for robust deduplication across different sources (MQTT vs API)
// Uses customerPhone+service (most reliable) or customerName+service (fallback).
// Deliberately avoids date/time comparison since locale-formatted strings are brittle.
const acceptInFlight = new Set<string>();
const claimInFlight = new Set<string>();
const extraTimeInFlight = new Set<string>();
const unassignInFlight = new Set<string>();
const phonePeCheckoutInFlight = new Set<string>();
const phonePeStatusInFlight = new Set<string>();
const resolveDetailInFlight = new Set<string>();
const statusInFlight = new Set<string>();
const paymentInFlight = new Set<string>();
const handoverInFlight = new Set<string>();
const returnFileInFlight = new Set<string>();

function parseDeliveryMode(raw: unknown): 'direct_visit' | 'doorstep_delivery' | 'online_upload' {
    if (typeof raw !== 'string') return 'online_upload';
    const clean = raw.trim().toLowerCase();
    if (clean === 'direct_visit' || clean === 'direct' || clean === 'counter_visit') {
        return 'direct_visit';
    }
    if (clean === 'doorstep_delivery' || clean === 'doorstep') {
        return 'doorstep_delivery';
    }
    return 'online_upload';
}

function mapDeliveryFields(item: {
    delivery_mode?: unknown;
    delivery_status?: unknown;
    tracking_number?: unknown;
    handover_initiated_at?: unknown;
    received_at?: unknown;
    delivery_started_at?: unknown;
    delivered_at?: unknown;
}): Pick<
    ServiceRequest,
    'deliveryMode' | 'deliveryStatus' | 'trackingNumber' | 'handoverInitiatedAt' | 'receivedAt' | 'deliveryStartedAt' | 'deliveredAt'
> {
    const mode = parseDeliveryMode(item.delivery_mode);
    return {
        deliveryMode: mode,
        deliveryStatus: typeof item.delivery_status === 'string' && item.delivery_status
            ? item.delivery_status
            : mode === 'doorstep_delivery'
                ? 'awaiting_service'
                : 'not_applicable',
        trackingNumber: typeof item.tracking_number === 'string' ? item.tracking_number : null,
        handoverInitiatedAt: typeof item.handover_initiated_at === 'string' ? item.handover_initiated_at : null,
        receivedAt: typeof item.received_at === 'string' ? item.received_at : null,
        deliveryStartedAt: typeof item.delivery_started_at === 'string' ? item.delivery_started_at : null,
        deliveredAt: typeof item.delivered_at === 'string' ? item.delivered_at : null,
    };
}

function apiFailureMessage(data: unknown, fallback: string): string | null {
    if (!data || typeof data !== "object") return null;
    const body = data as { success?: boolean; message?: unknown };
    if (body.success !== false) return null;
    if (typeof body.message === "string" && body.message.trim()) return body.message.trim();
    if (Array.isArray(body.message)) {
        const text = body.message.filter((item) => typeof item === "string" && item.trim()).join(". ");
        if (text) return text;
    }
    return fallback;
}

function errorMessage(err: unknown, fallback: string): string {
    if (err && typeof err === "object" && "response" in err) {
        const message = (err as { response?: { data?: { message?: unknown } } }).response?.data?.message;
        if (typeof message === "string" && message.trim()) return message.trim();
        if (Array.isArray(message)) {
            const text = message.filter((item) => typeof item === "string" && item.trim()).join(". ");
            if (text) return text;
        }
    }
    if (err instanceof Error && err.message.trim()) return err.message.trim();
    return fallback;
}

const SHOP_LIST_PAGE_SIZE = 100;
const SHOP_LIST_MAX_PAGES = 20;

function listPageMetaTotal(data: unknown): number | null {
    if (!data || typeof data !== "object") return null;
    const root = data as Record<string, unknown>;
    const inner = root.data && typeof root.data === "object" && !Array.isArray(root.data)
        ? (root.data as Record<string, unknown>)
        : root;
    const meta = inner.meta && typeof inner.meta === "object" && !Array.isArray(inner.meta)
        ? (inner.meta as Record<string, unknown>)
        : null;
    const candidates = [meta?.totalItems, meta?.total, inner.total, inner.count, inner.totalItems];
    for (const value of candidates) {
        const n = Number(value);
        if (Number.isFinite(n) && n >= 0) return n;
    }
    return null;
}

async function fetchAllShopRequestListPages(shopId: string): Promise<RawServiceRequest[]> {
    const collected: RawServiceRequest[] = [];
    const seen = new Set<string>();
    let offset = 0;

    for (let page = 0; page < SHOP_LIST_MAX_PAGES; page += 1) {
        const res = await api.get(ENDPOINTS.SERVICE_REQUEST.LIST(shopId), {
            params: { limit: SHOP_LIST_PAGE_SIZE, offset },
        });
        const failure = apiFailureMessage(res.data, "Failed to fetch requests");
        if (failure) throw new Error(failure);

        const items: RawServiceRequest[] = res.data?.data?.items || [];
        let added = 0;
        for (const item of items) {
            const id = typeof item?.id === "string" ? item.id : "";
            if (!id || seen.has(id)) continue;
            seen.add(id);
            collected.push(item);
            added += 1;
        }

        const total = listPageMetaTotal(res.data);
        offset += items.length;

        if (items.length === 0) break;
        if (added === 0) break;
        if (items.length < SHOP_LIST_PAGE_SIZE) break;
        if (total !== null && collected.length >= total) break;
        if (total !== null && offset >= total) break;
    }

    return collected;
}

const isConceptualDuplicate = (a: ServiceRequest, b: ServiceRequest): boolean => {
    // 1. Exact ID match (cheapest check, do first)
    if (a.id === b.id) return true;

    // 2. Phone + service name — most reliable unique combo
    if (
        a.customerPhone &&
        b.customerPhone &&
        a.customerPhone === b.customerPhone &&
        a.serviceName === b.serviceName
    ) return true;

    // 3. Name + service name fallback (when phone is missing)
    if (
        a.customerName === b.customerName &&
        a.serviceName === b.serviceName &&
        a.requestedDate === b.requestedDate  // same calendar date is enough
    ) return true;

    return false;
};

function onlineClaimEligibility(
    requests: ServiceRequest[],
    meta: {
        can_claim: boolean | null;
        active_orders_count: number | null;
        capacity_limit: number | null;
    },
) {
    const activeCount = onlineActiveOrderCount(requests);
    const limit = onlineClaimLimit(meta.capacity_limit);
    return {
        availablePoolActiveOrders: activeCount,
        availablePoolCapacityLimit: limit,
        availablePoolCanClaim: isAvailablePoolClaimEligible(
            {
                can_claim: meta.can_claim,
                active_orders_count: meta.active_orders_count,
                capacity_limit: limit,
            },
            requests.length > 0 ? activeCount : null,
        ),
    };
}

export const useServiceRequestStore = create<ServiceRequestStore>((set, get) => ({
    loading: false,
    fetchError: null,
    requests: [],
    onlineTrackingItems: [],
    dashboardStats: null,
    pollingInterval: null,
    newRequestIds: new Set(),
    optimisticIds: new Set(),
    highlightedRequestId: null,
    availablePoolCanClaim: null,
    availablePoolActiveOrders: null,
    availablePoolCapacityLimit: null,

    setAvailablePoolCapacity: (meta) => {
        set((state) => onlineClaimEligibility(state.requests, meta));
    },

    addRequest: (request) => {
        set((state) => {
            // Strict ID check ONLY — conceptual matching is too risky here because
            // historical requests from the same customer/service would falsely match.
            // Conceptual matching happens only in fetchRequests where we compare
            // known-pending MQTT temp entries against fresh API results.
            const alreadyPresent = state.requests.some(
                (r) =>
                    r.id === request.id ||
                    (request.queueId && r.queueId === request.queueId) ||
                    (request.queueId && r.id === request.queueId) ||
                    (r.queueId && r.queueId === request.id),
            );
            if (alreadyPresent) {
                // Exact duplicate (e.g. MQTT delivered twice) — just re-trigger highlight
                return { highlightedRequestId: request.id };
            }

            const newIds = new Set(state.newRequestIds);
            newIds.add(request.id);
            const attached = applyOnlineUploadTrackingIds([request], state.onlineTrackingItems)[0];

            return {
                requests: [attached, ...state.requests],
                newRequestIds: newIds,
                highlightedRequestId: request.id
            };
        });
    },

    setHighlightedRequestId: (id) => set({ highlightedRequestId: id }),

    clearNewRequestId: (id) => {
        set((state) => {
            const newIds = new Set(state.newRequestIds);
            newIds.delete(id);
            return { newRequestIds: newIds };
        });
    },

    startPolling: (shopId: string) => {
        const { pollingInterval } = get();
        if (pollingInterval) return;

        const interval = setInterval(() => {
            get().fetchRequests(shopId, false);
        }, 60000);

        set({ pollingInterval: interval });
    },

    stopPolling: () => {
        const { pollingInterval } = get();
        if (pollingInterval) {
            clearInterval(pollingInterval);
            set({ pollingInterval: null });
        }
    },

    fetchRequests: async (shopId: string, showLoader = true) => {
        if (!shopId) return; // guard: never fetch without a shop context
        const shouldShowLoader = showLoader && get().requests.length === 0;

        if (get().loading && shouldShowLoader) return;
        if (shouldShowLoader) set({ loading: true, fetchError: null });
        else set({ fetchError: null });

        try {
            const items = await fetchAllShopRequestListPages(shopId);
            const fetchedRequests = items.map(mapToUI);

            set((state) => {
                const pendingIds = new Set([...state.newRequestIds, ...state.optimisticIds]);
                const existingPendingRequests = state.requests.filter(
                    r => pendingIds.has(r.id)
                );

                const mergedRequests = fetchedRequests.map((mapped) => {
                    const prev = state.requests.find(
                        (row) =>
                            Boolean(row.queueId) &&
                            (row.id === mapped.id ||
                                row.queueId === mapped.id ||
                                (mapped.batchRequestId &&
                                    row.batchRequestId &&
                                    mapped.batchRequestId === row.batchRequestId)),
                    );
                    return withPreservedReturnFile({
                        ...mapped,
                        queueId: mapped.queueId || prev?.queueId || null,
                        customerUserId: mapped.customerUserId || prev?.customerUserId || null,
                        catalogServiceId: mapped.catalogServiceId || prev?.catalogServiceId || null,
                        detailId: mapped.detailId || prev?.detailId || null,
                        trackingRecordId: mapped.trackingRecordId || prev?.trackingRecordId || null,
                        phonePeMerchantOrderId: mapped.phonePeMerchantOrderId ?? prev?.phonePeMerchantOrderId ?? null,
                        referenceNumber: mapped.referenceNumber || prev?.referenceNumber,
                        finalDeliverableUrl: mapped.finalDeliverableUrl || prev?.finalDeliverableUrl,
                        finalDeliverableName: mapped.finalDeliverableName || prev?.finalDeliverableName,
                        unassigned_at: mapped.unassigned_at || prev?.unassigned_at || null,
                        unserved_reason: mapped.unserved_reason || prev?.unserved_reason || null,
                        shopId: mapped.shopId || prev?.shopId || null,
                    }, prev);
                });
                const newOptimisticIds = new Set(state.optimisticIds);
                const newRequestIds = new Set(state.newRequestIds);
                // Track which real API ID should be highlighted after the merge
                let newHighlightId: string | null = null;

                existingPendingRequests.forEach(pendingReq => {
                    const matchIndex = mergedRequests.findIndex((candidate) => {
                        if (candidate.id === pendingReq.id) return true;
                        if (pendingReq.queueId && candidate.id === pendingReq.queueId) return true;
                        if (candidate.queueId && candidate.queueId === pendingReq.id) return true;
                        if (
                            pendingReq.batchRequestId &&
                            candidate.batchRequestId &&
                            (pendingReq.batchRequestId === candidate.batchRequestId ||
                                sameRequestUuid(pendingReq.batchRequestId, candidate.batchRequestId))
                        ) {
                            return true;
                        }
                        if (
                            candidate.batchRequestId &&
                            (candidate.batchRequestId === pendingReq.id ||
                                sameRequestUuid(candidate.batchRequestId, pendingReq.id) ||
                                (pendingReq.queueId &&
                                    (candidate.batchRequestId === pendingReq.queueId ||
                                        sameRequestUuid(candidate.batchRequestId, pendingReq.queueId))))
                        ) {
                            return true;
                        }
                        if (
                            (pendingReq.detailId && (candidate.detailId === pendingReq.detailId || candidate.id === pendingReq.detailId)) ||
                            (candidate.detailId && (pendingReq.detailId === candidate.detailId || pendingReq.id === candidate.detailId))
                        ) {
                            return true;
                        }
                        // Only merge an unaccepted MQTT queue row into a still-open
                        // list row. Cancelled/completed details from the same customer
                        // and service must not swallow a new Direct Visit.
                        return (
                            (pendingReq.status === "upcoming" || pendingReq.status === "pending") &&
                            (candidate.status === "upcoming" || candidate.status === "pending") &&
                            isConceptualDuplicate(candidate, pendingReq)
                        );
                    });

                    if (matchIndex === -1) {
                        // Check if an accepted/pending version already exists for this same conceptual request
                        const alreadyAccepted = mergedRequests.some(
                            (r) => (r.status === "pending" || r.status === "active") && isConceptualDuplicate(r, pendingReq)
                        );
                        if (!alreadyAccepted) {
                            // Not on server yet — keep the in-memory (temp) entry at top
                            mergedRequests.unshift({
                                ...pendingReq,
                                queueId: pendingReq.queueId ?? null,
                                customerUserId: pendingReq.customerUserId ?? null,
                                catalogServiceId: pendingReq.catalogServiceId ?? null,
                                detailId: pendingReq.detailId ?? null,
                                trackingRecordId: pendingReq.trackingRecordId ?? null,
                                phonePeMerchantOrderId: pendingReq.phonePeMerchantOrderId ?? null,
                            });
                        }
                    } else {
                        const matched = mergedRequests[matchIndex];
                        const realId = matched.id;
                        mergedRequests[matchIndex] = {
                            ...matched,
                            queueId: pendingReq.queueId || matched.queueId || null,
                            batchRequestId: matched.batchRequestId || pendingReq.batchRequestId || null,
                            detailId: matched.detailId || pendingReq.detailId || null,
                            trackingRecordId: matched.trackingRecordId || pendingReq.trackingRecordId || null,
                            phonePeMerchantOrderId:
                                matched.phonePeMerchantOrderId || pendingReq.phonePeMerchantOrderId || null,
                            status:
                                (pendingReq.status === "pending" || pendingReq.status === "active") && matched.status === "upcoming"
                                    ? pendingReq.status
                                    : matched.status,
                        };

                        // Transfer "new" tracking from temp ID → real ID
                        if (newRequestIds.has(pendingReq.id)) {
                            newRequestIds.delete(pendingReq.id);
                            newRequestIds.add(realId);
                        }

                        // ALWAYS re-highlight the real entry when a temp entry is merged.
                        // This works even if the highlight timer already fired and cleared
                        // newRequestIds/highlightedRequestId before fetchRequests ran.
                        newHighlightId = realId;

                        newOptimisticIds.delete(pendingReq.id);
                    }
                });

                // Strict ID dedup — conceptual matching would risk merging distinct
                // real API records (e.g. same customer, same service, different day).
                const finalRequests = applyOnlineUploadTrackingIds(
                    mergedRequests.filter((req, index, self) =>
                        index === self.findIndex((r) => r.id === req.id)
                    ),
                    state.onlineTrackingItems,
                );

                return {
                    requests: finalRequests,
                    optimisticIds: newOptimisticIds,
                    newRequestIds,
                    // Use the newly computed highlight; fall back to existing if no merge happened
                    highlightedRequestId: newHighlightId !== null ? newHighlightId : state.highlightedRequestId,
                    loading: false,
                    fetchError: null,
                    ...onlineClaimEligibility(finalRequests, {
                        can_claim: state.availablePoolCanClaim,
                        active_orders_count: state.availablePoolActiveOrders,
                        capacity_limit: state.availablePoolCapacityLimit,
                    }),
                };
            });
        } catch (err) {
            console.error('Failed to fetch requests:', err);
            set({ loading: false, fetchError: errorMessage(err, "Failed to fetch requests") });
        }
        await get().fetchOnlineTrackingList();
    },

    fetchOnlineTrackingList: async () => {
        try {
            const res = await getTrackedServiceRequestList();
            const items = parseTrackingListItems(res.data);
            set((state) => {
                const requests = applyOnlineUploadTrackingIds(state.requests, items);
                return {
                    onlineTrackingItems: items,
                    requests,
                    ...onlineClaimEligibility(requests, {
                        can_claim: state.availablePoolCanClaim,
                        active_orders_count: state.availablePoolActiveOrders,
                        capacity_limit: state.availablePoolCapacityLimit,
                    }),
                };
            });
        } catch (err) {
            console.warn("Failed to fetch tracking/list:", err);
        }
    },

    fetchRequestById: async (id: string) => {
        if (!id || !asUuid(id)) return null;

        // Guard: Prevent calling /service-request/read with an unverified queue ID or tracking ID
        const known = findRequestByAnyId(get().requests, id);
        if (known) {
            const queue = queueActionId(known);
            const tracking = onlineTrackingRecordId(known);
            if (queue && sameRequestUuid(id, queue)) {
                const actualDetail = requestDetailId(known);
                if (!actualDetail || sameRequestUuid(actualDetail, queue)) {
                    // Do not call GET /read with a queue ID
                    return known;
                }
                id = actualDetail;
            } else if (tracking && sameRequestUuid(id, tracking)) {
                const actualDetail = requestDetailId(known);
                if (!actualDetail || sameRequestUuid(actualDetail, tracking)) {
                    return known;
                }
                id = actualDetail;
            }
        }

        try {
            const raw = await getServiceRequestById(id);
            if (!raw) return null;
            const mapped = mapToUI(raw);
            set((state) => {
                const existing = state.requests.find(
                    (row) => row.id === id || row.id === mapped.id || row.queueId === id,
                );
                const merged: ServiceRequest = applyOnlineUploadTrackingIds(
                    [withPreservedReturnFile({
                        ...mapped,
                        queueId: mapped.queueId || existing?.queueId || null,
                        batchRequestId: mapped.batchRequestId || existing?.batchRequestId || null,
                        customerRequestId: mapped.customerRequestId || mapped.batchRequestId || existing?.customerRequestId || existing?.batchRequestId || null,
                        request_id: mapped.request_id || mapped.customerRequestId || existing?.request_id || existing?.customerRequestId || null,
                        customerUserId: mapped.customerUserId || existing?.customerUserId || null,
                        catalogServiceId: mapped.catalogServiceId || existing?.catalogServiceId || null,
                        detailId: mapped.detailId || existing?.detailId || null,
                        trackingRecordId: mapped.trackingRecordId || existing?.trackingRecordId || null,
                        phonePeMerchantOrderId: mapped.phonePeMerchantOrderId ?? existing?.phonePeMerchantOrderId ?? null,
                        referenceNumber: mapped.referenceNumber || existing?.referenceNumber,
                        finalDeliverableUrl: mapped.finalDeliverableUrl || existing?.finalDeliverableUrl,
                        finalDeliverableName: mapped.finalDeliverableName || existing?.finalDeliverableName,
                        unassigned_at: mapped.unassigned_at || existing?.unassigned_at || null,
                        unserved_reason: mapped.unserved_reason || existing?.unserved_reason || null,
                        shopId: mapped.shopId || existing?.shopId || null,
                    }, existing)],
                    get().onlineTrackingItems,
                )[0];
                return {
                    requests: [
                        merged,
                        ...state.requests.filter(
                            (row) => row.id !== id && row.id !== mapped.id && row.queueId !== id,
                        ),
                    ],
                };
            });
            return findRequestByAnyId(get().requests, mapped.id);
        } catch (err) {
            console.error(`Failed to fetch request ${id}:`, err);
            return null;
        }
    },

    fetchReturnFile: async (requestId, opts) => {
        const existing = findRequestByAnyId(get().requests, requestId);
        if (!existing) return;

        const pathId = returnFileServiceRequestId(existing, get().requests);
        if (!pathId) {
            set((state) => ({
                requests: state.requests.map((row) =>
                    isSameOrderRow(row, existing)
                        ? {
                            ...row,
                            returnFileStatus: "error",
                            returnFileError: returnFileServiceRequestIdMissingReason(row),
                        }
                        : row,
                ),
            }));
            return;
        }

        const status = existing.returnFileStatus ?? "idle";
        if (!opts?.force && (status === "loaded" || status === "missing" || status === "loading")) {
            return;
        }
        if (returnFileInFlight.has(pathId)) return;
        returnFileInFlight.add(pathId);

        set((state) => ({
            requests: state.requests.map((row) =>
                isSameOrderRow(row, existing)
                    ? { ...row, returnFileStatus: "loading", returnFileError: "" }
                    : row,
            ),
        }));

        try {
            const items = await getServiceRequestReturnFile(pathId);
            const docs = mapReturnFileItemsToDocuments(items, existing.id);
            const returnUrl = docs[0]?.url || null;
            const returnName = docs[0]?.fileName || docs[0]?.label || null;
            set((state) => ({
                requests: state.requests.map((row) => {
                    if (!isSameOrderRow(row, existing)) return row;
                    return {
                        ...row,
                        finalDeliverableUrl: returnUrl || row.finalDeliverableUrl,
                        finalDeliverableName: returnName || row.finalDeliverableName,
                        documents: [
                            ...(row.documents ?? []).filter((doc) => doc.kind !== "return_file"),
                            ...docs,
                        ],
                        returnFileStatus: docs.length > 0 ? "loaded" : "missing",
                        returnFileError: "",
                    };
                }),
            }));
        } catch (err) {
            const message = err instanceof Error ? err.message : "Failed to load return file";
            set((state) => ({
                requests: state.requests.map((row) =>
                    isSameOrderRow(row, existing)
                        ? { ...row, returnFileStatus: "error", returnFileError: message }
                        : row,
                ),
            }));
        } finally {
            returnFileInFlight.delete(pathId);
        }
    },

    resolveAcceptedDetail: async (request, shopId) => {
        const queueId = queueActionId(request) || asUuid(request.id);
        const resolvedShopId = typeof shopId === "string" ? shopId.trim() : "";
        if (!queueId || !asUuid(resolvedShopId)) return null;

        const current = findRequestByAnyId(get().requests, queueId) || request;
        if (requestDetailId(current)) return current;
        if (resolveDetailInFlight.has(queueId)) {
            return findRequestByAnyId(get().requests, queueId);
        }
        resolveDetailInFlight.add(queueId);

        try {
            const identity = findRequestByAnyId(get().requests, queueId) || request;
            const customerUserId = asUuid(identity.customerUserId);
            const params: Record<string, string | number> = {
                limit: 100,
                offset: 0,
            };
            if (customerUserId) params.user_id = customerUserId;

            let picked: RawServiceRequest | null = null;
            for (let attempt = 0; attempt < 3 && !picked; attempt += 1) {
                if (attempt > 0) await sleep(400);
                const res = await api.get(ENDPOINTS.SERVICE_REQUEST.LIST(resolvedShopId), { params });
                const failure = apiFailureMessage(res.data, "Failed to fetch requests");
                if (failure) continue;
                const items: RawServiceRequest[] = res.data?.data?.items || [];
                picked = pickUniquePendingDetail(identity, items, queueId);
            }
            if (!picked) return findRequestByAnyId(get().requests, queueId);

            const mapped = mapToUI(picked);
            const merged: ServiceRequest = applyOnlineUploadTrackingIds(
                [withPreservedReturnFile({
                    ...mapped,
                    id: mapped.id,
                    detailId: mapped.detailId || mapped.id || identity.detailId || null,
                    queueId,
                    batchRequestId: mapped.batchRequestId || identity.batchRequestId || null,
                    customerUserId: mapped.customerUserId || identity.customerUserId || null,
                    catalogServiceId: mapped.catalogServiceId || catalogServiceIdFromRequest(identity),
                    trackingRecordId: mapped.trackingRecordId || identity.trackingRecordId || null,
                    status: mapped.status === "upcoming" ? "pending" : mapped.status,
                    unassigned_at: mapped.unassigned_at || identity.unassigned_at || null,
                    unserved_reason: mapped.unserved_reason || identity.unserved_reason || null,
                    shopId: mapped.shopId || identity.shopId || null,
                }, identity)],
                get().onlineTrackingItems,
            )[0];
            set((state) => {
                const newIds = new Set(state.newRequestIds);
                if (newIds.has(queueId)) {
                    newIds.delete(queueId);
                    newIds.add(merged.id);
                }
                const optimistic = new Set(state.optimisticIds);
                optimistic.delete(queueId);
                optimistic.add(merged.id);
                return {
                    requests: [
                        merged,
                        ...state.requests.filter(
                            (row) => row.id !== queueId && row.id !== merged.id && row.queueId !== queueId,
                        ),
                    ],
                    newRequestIds: newIds,
                    optimisticIds: optimistic,
                    highlightedRequestId: merged.id,
                };
            });
            return findRequestByAnyId(get().requests, merged.id);
        } catch (err) {
            console.error("Failed to resolve accepted request detail:", err);
            return findRequestByAnyId(get().requests, queueId);
        } finally {
            resolveDetailInFlight.delete(queueId);
        }
    },

    loadDashboardStats: async (shopId: string) => {
        if (!shopId) return;
        try {
            const res = await getDashboardStats(shopId);
            if (res?.success && res.data?.status_counts) {
                set({ dashboardStats: res.data });
            }
        } catch (err) {
            console.warn("Could not load dashboard stats:", err);
        }
    },

    startOrder: async (requestId: string) => {
        const existing = findRequestByAnyId(get().requests, requestId);
        const trackingId = existing ? onlineTrackingRecordId(existing) : asUuid(requestId);
        if (!trackingId) {
            throw new Error(ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE);
        }
        await startServiceOrder(trackingId);
        get().updateLocalRequest(existing?.id || trackingId, (req) => ({
            ...req,
            status: 'in_progress',
            timeline: [
                ...(req.timeline || []),
                {
                    id: crypto.randomUUID(),
                    timestamp: new Date().toISOString(),
                    title: 'Work Started',
                    description: 'Shop began processing the order',
                    status: 'info',
                },
            ],
        }));
    },

    claimOnline: async (requestId: string) => {
        const existing = findRequestByAnyId(get().requests, requestId);
        if (existing?.deliveryMode === "direct_visit") {
            throw new Error("Direct Visit requests use Accept, not shop-claim.");
        }
        const claimId = claimRequestId(existing) || (existing ? null : asUuid(requestId));
        if (!claimId) {
            throw new Error(ONLINE_CLAIM_QUEUE_ID_REQUIRED_MESSAGE);
        }
        const poolState = get();
        const activeCount = onlineActiveOrderCount(poolState.requests);
        const claimLimit = onlineClaimLimit(poolState.availablePoolCapacityLimit);
        const blocked =
            poolState.requests.length > 0
                ? activeCount >= claimLimit
                : poolState.availablePoolCanClaim === false;
        if (blocked) {
            throw new Error(
                `This shop cannot claim another online upload order (${activeCount}/${claimLimit} active).`
            );
        }
        if (claimInFlight.has(claimId)) {
            throw new Error("This order is already being claimed");
        }
        claimInFlight.add(claimId);
        try {
            await claimServiceRequest(claimId);
            const claimedAt = new Date().toISOString();
            const present = findRequestByAnyId(get().requests, claimId) || existing;
            if (present) {
                get().updateLocalRequest(present.id, (req) => ({
                    ...req,
                    queueId: req.queueId || claimId,
                    batchRequestId: req.batchRequestId || claimId,
                    status: "accepted",
                    trackingRecordId: req.trackingRecordId ?? null,
                    timeline: [
                        ...(req.timeline || []),
                        {
                            id: crypto.randomUUID(),
                            timestamp: claimedAt,
                            title: "Order claimed",
                            description: "Broadcast order claimed. Live chat is open. Start processing when the tracking record id is known.",
                            status: "success",
                        },
                    ],
                }));
            } else {
                get().addRequest({
                    id: claimId,
                    queueId: claimId,
                    batchRequestId: claimId,
                    detailId: null,
                    trackingRecordId: null,
                    customerUserId: null,
                    catalogServiceId: null,
                    customerName: "Customer",
                    customerPhone: "",
                    serviceName: "Online Upload",
                    serviceType: "General",
                    serviceDetails: "",
                    location: "",
                    requestedDate: new Date().toLocaleDateString(),
                    requestedTime: new Date().toLocaleTimeString(),
                    createdAt: claimedAt,
                    status: "accepted",
                    priority: "medium",
                    amount: 0,
                    shopName: "",
                    shopLocation: "",
                    shopRating: 4.5,
                    timeline: [{
                        id: crypto.randomUUID(),
                        timestamp: claimedAt,
                        title: "Order claimed",
                        description: "Broadcast order claimed. Live chat is open. Start processing when the tracking record id is known.",
                        status: "success",
                    }],
                    priceDetails: [],
                    payment_status: "pending",
                    deliveryMode: "online_upload",
                    deliveryStatus: "not_applicable",
                    trackingNumber: null,
                    handoverInitiatedAt: null,
                    receivedAt: null,
                    deliveryStartedAt: null,
                    deliveredAt: null,
                });
            }
            await get().fetchOnlineTrackingList();
            const fallback = findRequestByAnyId(get().requests, claimId) || existing;
            const detailId = fallback ? requestDetailId(fallback) : null;
            if (detailId) {
                try {
                    await get().fetchRequestById(detailId);
                } catch {
                    // Non-fatal if detail read fails
                }
            }
            const refreshedFallback = findRequestByAnyId(get().requests, claimId) || fallback || existing;
            if (refreshedFallback) {
                return { ...refreshedFallback, status: "accepted" as const, queueId: refreshedFallback.queueId || claimId };
            }
            throw new Error("Order was claimed but this session has no local row to attach. Refresh My Requests after the list returns the tracking record.");
        } finally {
            claimInFlight.delete(claimId);
        }
    },

    uploadOnlineAcknowledgment: async (requestId: string, acknowledgmentNumber: string, file: File) => {
        const existing = findRequestByAnyId(get().requests, requestId);
        const trackingId = existing ? onlineTrackingRecordId(existing) : asUuid(requestId);
        if (!trackingId) {
            throw new Error(ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE);
        }
        const number = acknowledgmentNumber.trim();
        if (!number) {
            throw new Error("Acknowledgment number is required.");
        }
        if (!(file instanceof File)) {
            throw new Error("Acknowledgment slip is required.");
        }
        await uploadAcknowledgment(trackingId, number, file);
        get().updateLocalRequest(trackingId, (req) => ({
            ...req,
            status: "acknowledgment_sent",
            referenceNumber: number,
        }));
        const row = findRequestByAnyId(get().requests, trackingId);
        const detail = row ? requestDetailId(row) : null;
        if (detail) {
            try {
                await get().fetchRequestById(detail);
            } catch {
                // Upload already succeeded; backend sets acknowledgment_sent.
            }
        }
    },

    requestExtraTime: async (requestId: string, extraMinutes: number) => {
        const minutes = Number(extraMinutes);
        if (!Number.isFinite(minutes) || !Number.isInteger(minutes) || minutes < 1) {
            throw new Error("extra_minutes must be a positive whole number.");
        }
        const existing = findRequestByAnyId(get().requests, requestId);
        const extraId = existing ? extraTimeRequestId(existing) : asUuid(requestId);
        if (!extraId) {
            throw new Error(EXTRA_TIME_REQUEST_ID_REQUIRED_MESSAGE);
        }
        if (existing && onlineTrackingRecordId(existing) && sameRequestUuid(extraId, onlineTrackingRecordId(existing) as string)) {
            throw new Error(EXTRA_TIME_REQUEST_ID_REQUIRED_MESSAGE);
        }
        if (extraTimeInFlight.has(extraId)) {
            throw new Error("Extra time is already being requested for this order");
        }
        extraTimeInFlight.add(extraId);
        try {
            const res = await requestExtraTimeApi({ request_id: extraId, extra_minutes: minutes });
            const message =
                res && typeof res === "object" && typeof (res as { message?: unknown }).message === "string"
                    ? (res as { message: string }).message.trim()
                    : "";
            get().updateLocalRequest(existing?.id || extraId, (req) => ({
                ...req,
                timeline: [
                    ...(req.timeline || []),
                    {
                        id: crypto.randomUUID(),
                        timestamp: new Date().toISOString(),
                        title: "Extra time requested",
                        description: `Requested ${minutes} extra minute${minutes === 1 ? "" : "s"}.`,
                        status: "info",
                    },
                ],
            }));
            const shopId = useShopStore.getState().shop?.id;
            const detail = existing ? requestDetailId(existing) : extraId;
            if (detail) {
                try {
                    await get().fetchRequestById(detail);
                } catch (err) {
                    console.warn("Failed to refresh order after extra time:", err);
                }
            }
            if (shopId) {
                await get().fetchRequests(shopId, false);
            }
            if (existing?.deliveryMode === "online_upload") {
                await get().fetchOnlineTrackingList();
            }
            return message || "Extra time request submitted.";
        } finally {
            extraTimeInFlight.delete(extraId);
        }
    },

    unassignShopOrder: async (requestId: string, reason?: string) => {
        const existing = findRequestByAnyId(get().requests, requestId);
        const pathId = existing ? shopUnassignRequestId(existing) : asUuid(requestId);
        if (!pathId) {
            throw new Error(SHOP_UNASSIGN_REQUEST_ID_REQUIRED_MESSAGE);
        }
        if (existing) {
            const detail = requestDetailId(existing);
            const tracking = onlineTrackingRecordId(existing);
            if (detail && sameRequestUuid(pathId, detail) && pathId !== queueActionId(existing)) {
                throw new Error(SHOP_UNASSIGN_REQUEST_ID_REQUIRED_MESSAGE);
            }
            if (tracking && sameRequestUuid(pathId, tracking)) {
                const batch = typeof existing.batchRequestId === "string" ? existing.batchRequestId.trim() : "";
                if (!(batch && sameRequestUuid(pathId, batch))) {
                    throw new Error(SHOP_UNASSIGN_REQUEST_ID_REQUIRED_MESSAGE);
                }
            }
        }
        if (unassignInFlight.has(pathId)) {
            throw new Error("This order is already being unassigned");
        }
        unassignInFlight.add(pathId);
        try {
            const res = await unassignShopServiceRequest(pathId, reason);
            const message =
                res && typeof res === "object" && typeof (res as { message?: unknown }).message === "string"
                    ? (res as { message: string }).message.trim()
                    : "";
            const shopId = useShopStore.getState().shop?.id;
            set((state) => ({
                requests: state.requests.filter(
                    (row) => row.id !== pathId && row.queueId !== pathId && row.id !== existing?.id,
                ),
            }));
            if (shopId) {
                await get().fetchRequests(shopId, false);
            }
            if (existing?.deliveryMode === "online_upload") {
                await get().fetchOnlineTrackingList();
            }
            return message || "Order unassigned.";
        } catch (err: unknown) {
            const errMsg = err instanceof Error ? err.message : String(err);
            if (errMsg.toLowerCase().includes("needs_reassignment") || errMsg.toLowerCase().includes("already unassigned")) {
                const shopId = useShopStore.getState().shop?.id;
                set((state) => ({
                    requests: state.requests.filter(
                        (row) => row.id !== pathId && row.queueId !== pathId && row.id !== existing?.id,
                    ),
                }));
                if (shopId) {
                    await get().fetchRequests(shopId, false);
                }
                if (existing?.deliveryMode === "online_upload") {
                    await get().fetchOnlineTrackingList();
                }
                return "Order has already been unassigned and queued for reassignment.";
            }
            throw err;
        } finally {
            unassignInFlight.delete(pathId);
        }
    },

    startPhonePeCheckout: async (requestId: string) => {
        const existing = findRequestByAnyId(get().requests, requestId);
        const checkoutId = existing ? phonePeCheckoutRequestId(existing) : asUuid(requestId);
        if (!checkoutId) {
            throw new Error(PHONEPE_CHECKOUT_REQUEST_ID_REQUIRED_MESSAGE);
        }
        if (existing) {
            const tracking = onlineTrackingRecordId(existing);
            const detail = requestDetailId(existing);
            if (tracking && sameRequestUuid(checkoutId, tracking)) {
                const batch = typeof existing.batchRequestId === "string" ? existing.batchRequestId.trim() : "";
                if (!(batch && sameRequestUuid(checkoutId, batch))) {
                    throw new Error(PHONEPE_CHECKOUT_REQUEST_ID_REQUIRED_MESSAGE);
                }
            }
            if (detail && sameRequestUuid(checkoutId, detail) && checkoutId !== queueActionId(existing)) {
                throw new Error(PHONEPE_CHECKOUT_REQUEST_ID_REQUIRED_MESSAGE);
            }
        }
        if (phonePeCheckoutInFlight.has(checkoutId)) {
            throw new Error("PhonePe checkout is already in progress for this order");
        }
        phonePeCheckoutInFlight.add(checkoutId);
        try {
            const result = await getPhonePeCheckoutUrl(checkoutId);
            persistPhonePeMerchantOrderId(checkoutId, result.merchantOrderId);
            if (existing?.id) persistPhonePeMerchantOrderId(existing.id, result.merchantOrderId);
            get().updateLocalRequest(existing?.id || checkoutId, (req) => ({
                ...req,
                phonePeMerchantOrderId: result.merchantOrderId,
            }));
            return result;
        } finally {
            phonePeCheckoutInFlight.delete(checkoutId);
        }
    },

    reconcilePhonePePayment: async (requestId: string) => {
        const existing = findRequestByAnyId(get().requests, requestId);
        const merchantOrderId = existing
            ? resolvePhonePeMerchantOrderId(existing)
            : (typeof requestId === "string" ? requestId.trim() : "");
        if (!merchantOrderId) {
            throw new Error(PHONEPE_MERCHANT_ORDER_ID_REQUIRED_MESSAGE);
        }
        if (phonePeStatusInFlight.has(merchantOrderId)) {
            throw new Error("PhonePe payment status is already being checked");
        }
        phonePeStatusInFlight.add(merchantOrderId);
        try {
            const status = await getPhonePePaymentStatus(merchantOrderId);
            let verifyAttempted = false;
            let verifyError: string | null = null;
            if (status.paymentState === "paid" && status.gatewayPaymentId) {
                const trackingId = existing ? onlineTrackingRecordId(existing) : null;
                if (!trackingId) {
                    verifyError = PHONEPE_TRACKING_ID_REQUIRED_MESSAGE;
                } else {
                    verifyAttempted = true;
                    try {
                        await verifyServiceRequestPayment({
                            request_id: trackingId,
                            gateway_payment_id: status.gatewayPaymentId,
                            gateway_signature: status.gatewaySignature || undefined,
                            payment_mode: status.paymentMode || undefined,
                        });
                    } catch (err: unknown) {
                        verifyError = err instanceof Error ? err.message : "Failed to verify payment";
                    }
                }
            }

            const shopId = useShopStore.getState().shop?.id;
            const detail = existing ? requestDetailId(existing) : null;
            if (detail) {
                try {
                    await get().fetchRequestById(detail);
                } catch (err) {
                    console.warn("Failed to refresh order after PhonePe status:", err);
                }
            }
            if (shopId) {
                await get().fetchRequests(shopId, false);
            }
            if (existing?.deliveryMode === "online_upload") {
                await get().fetchOnlineTrackingList();
            }

            const refreshed = findRequestByAnyId(get().requests, existing?.id || requestId);
            const confirmedPaid = refreshed?.payment_status === "paid";
            if (confirmedPaid) {
                get().updateLocalRequest(refreshed.id, (req) => ({
                    ...req,
                    phonePeMerchantOrderId: merchantOrderId,
                    timeline: [
                        ...(req.timeline || []),
                        {
                            id: crypto.randomUUID(),
                            timestamp: new Date().toISOString(),
                            title: "PhonePe payment confirmed",
                            description: status.message || "Backend payment status is paid.",
                            status: "success",
                        },
                    ],
                }));
            } else if (status.paymentState === "paid" && verifyError) {
                throw new Error(verifyError);
            }

            const message = confirmedPaid
                ? (status.message || "Payment confirmed.")
                : status.paymentState === "paid" && !status.gatewayPaymentId
                    ? "PhonePe status is completed but gateway_payment_id was not returned, so verify-payment was not sent."
                    : status.paymentState === "paid" && !verifyAttempted
                        ? PHONEPE_TRACKING_ID_REQUIRED_MESSAGE
                        : status.message ||
                        (status.paymentState === "pending"
                            ? "PhonePe payment is still pending."
                            : status.paymentState === "failed"
                                ? "PhonePe payment failed."
                                : status.paymentState === "cancelled"
                                    ? "PhonePe payment was cancelled."
                                    : "PhonePe payment is not confirmed yet.");

            return { status, confirmedPaid, verifyAttempted, message };
        } finally {
            phonePeStatusInFlight.delete(merchantOrderId);
        }
    },

    cancelShopOrder: async (requestId: string, reason: string, shopId?: string) => {
        try {
            const resolvedShopId = shopId || useShopStore.getState().shop?.id;
            await cancelServiceRequestByShop(requestId, reason, resolvedShopId);
            get().updateLocalRequest(requestId, (req) => ({
                ...req,
                status: 'cancelled_by_shop',
                rejectionReason: reason,
                rejectionSource: 'shop',
                rejectionType: 'work_abandonment',
                timeline: [
                    ...(req.timeline || []),
                    {
                        id: crypto.randomUUID(),
                        timestamp: new Date().toISOString(),
                        title: 'Work Cancelled by Shop',
                        description: reason,
                        status: 'error',
                    },
                ],
            }));
            const activeShop = useShopStore.getState().shop?.id;
            if (activeShop) {
                await get().fetchRequests(activeShop, false);
            }
        } catch (err: unknown) {
            throw err;
        }
    },

    upcoming: () => get().requests.filter((r) => r.status === 'upcoming' || r.status === 'pending'),
    applied: () => get().requests.filter((r) => r.status === 'applied'),
    processing: () => get().requests.filter((r) => r.status === 'active' || r.status === 'in_progress'),
    completed: () => get().requests.filter((r) => r.status === 'completed'),
    rejected: () => get().requests.filter((r) => r.status === 'rejected'),

    updateLocalRequest: (requestId: string, updater: (req: ServiceRequest) => ServiceRequest) => {
        set((state) => ({
            requests: state.requests.map((req) =>
                req.id === requestId ||
                    req.queueId === requestId ||
                    req.trackingRecordId === requestId ||
                    (req.batchRequestId && req.batchRequestId === requestId) ||
                    (req.detailId && req.detailId === requestId)
                    ? updater(req)
                    : req
            ),
        }));
    },

    accept: async (requestId, shopId) => {
        const queueId = resolveQueueIdForMutation(requestId, get().requests);
        if (acceptInFlight.has(requestId) || (queueId && acceptInFlight.has(queueId))) {
            throw new Error("This request is already being accepted");
        }
        acceptInFlight.add(requestId);
        if (queueId) acceptInFlight.add(queueId);

        try {
            const resolvedShopId = typeof shopId === "string" ? shopId.trim() : "";
            if (!asUuid(resolvedShopId)) {
                throw new Error("Shop ID is missing or invalid");
            }
            const existing = findRequestByAnyId(get().requests, requestId);
            const res = await api.post(ENDPOINTS.SERVICE_REQUEST.ACCEPT, {
                request_id: queueId,
                shop_id: resolvedShopId,
            });
            const failure = apiFailureMessage(res.data, "Failed to accept request");
            if (failure) throw new Error(failure);

            const acceptedAt = new Date().toISOString();
            get().updateLocalRequest(queueId, (req) => ({
                ...req,
                queueId: req.queueId || queueId,
                status: "pending",
                timeline: [
                    ...(req.timeline || []),
                    {
                        id: crypto.randomUUID(),
                        timestamp: acceptedAt,
                        title: "Request Accepted",
                        description: "Waiting for customer OTP verification",
                        status: "info",
                    },
                ],
            }));
            if (existing && existing.id !== queueId) {
                get().updateLocalRequest(existing.id, (req) => ({
                    ...req,
                    queueId: req.queueId || queueId,
                    status: "pending",
                }));
            }

            const detailFromAccept = extractDetailIdFromAccept(res.data, queueId);
            const batchFromAccept = extractBatchRequestId(res.data, queueId);
            const batchId = batchFromAccept || existing?.batchRequestId || null;

            let resolved: ServiceRequest | null = null;
            if (detailFromAccept) {
                resolved = await get().fetchRequestById(detailFromAccept);
            }

            if (!resolved) {
                const hint = findRequestByAnyId(get().requests, queueId) || existing;
                if (hint) {
                    resolved = await get().resolveAcceptedDetail(hint, resolvedShopId);
                }
            }

            const commitResolved = (detail: ServiceRequest): ServiceRequest => {
                const hint = findRequestByAnyId(get().requests, queueId) || existing;
                const merged: ServiceRequest = {
                    ...detail,
                    id: detail.id,
                    detailId: detail.detailId || (detail.id !== queueId ? detail.id : null),
                    queueId,
                    batchRequestId: detail.batchRequestId || batchId,
                    customerUserId: detail.customerUserId || hint?.customerUserId || null,
                    catalogServiceId: detail.catalogServiceId || (hint ? catalogServiceIdFromRequest(hint) : null),
                    status: detail.status === "upcoming" ? "pending" : detail.status,
                };
                set((state) => {
                    const newIds = new Set(state.newRequestIds);
                    if (newIds.has(queueId)) {
                        newIds.delete(queueId);
                        newIds.add(merged.id);
                    }
                    const optimistic = new Set(state.optimisticIds);
                    optimistic.delete(queueId);
                    optimistic.add(merged.id);
                    return {
                        requests: [
                            merged,
                            ...state.requests.filter(
                                (row) =>
                                    row.id !== queueId &&
                                    row.id !== merged.id &&
                                    row.queueId !== queueId &&
                                    !(row.status === "upcoming" && isConceptualDuplicate(row, merged)),
                            ),
                        ],
                        newRequestIds: newIds,
                        optimisticIds: optimistic,
                        highlightedRequestId: merged.id,
                    };
                });
                return merged;
            };

            if (resolved) {
                const merged = commitResolved(resolved);
                void get().loadDashboardStats(resolvedShopId);
                return merged;
            }

            if (detailFromAccept) {
                const current = findRequestByAnyId(get().requests, queueId);
                if (current) {
                    const merged = commitResolved({
                        ...current,
                        id: detailFromAccept,
                        detailId: detailFromAccept,
                    });
                    void get().loadDashboardStats(resolvedShopId);
                    return merged;
                }
            }

            if (!resolved) {
                const hint = findRequestByAnyId(get().requests, queueId) || existing;
                if (hint) {
                    resolved = await get().resolveAcceptedDetail(hint, resolvedShopId);
                }
            }

            if (resolved) {
                const merged = commitResolved(resolved);
                void get().loadDashboardStats(resolvedShopId);
                return merged;
            }

            void get().loadDashboardStats(resolvedShopId);
            const after = findRequestByAnyId(get().requests, queueId);
            if (after) return after;
            if (existing) {
                return {
                    ...existing,
                    queueId,
                    batchRequestId: existing.batchRequestId || batchId,
                    status: "pending",
                };
            }
            throw new Error(
                "Accept succeeded, but the API did not return service_request_detail.id for the OTP step.",
            );
        } catch (err: unknown) {
            throw new Error(errorMessage(err, "Failed to accept request"));
        } finally {
            acceptInFlight.delete(requestId);
            if (queueId) acceptInFlight.delete(queueId);
        }
    },

    reject: async (requestId, shopId, reason, options) => {
        try {
            const queueId = resolveQueueIdForMutation(requestId, get().requests);
            const res = await api.post(ENDPOINTS.SERVICE_REQUEST.REJECT, { request_id: queueId, shop_id: shopId, reason });
            const failure = apiFailureMessage(res.data, "Failed to reject request");
            if (failure) throw new Error(failure);

            const source = options?.source || 'shop';
            const type = options?.type || (source === 'customer' ? 'customer_cancellation' : 'pre_acceptance');
            const adminReviewStatus = options?.adminReviewStatus || (type === 'work_abandonment' ? 'pending' : (source === 'customer' ? 'waived' : 'approved'));
            const penaltyStatus = options?.penaltyStatus || (type === 'work_abandonment' ? 'under_review' : 'none');
            const penaltyAmount = options?.penaltyAmount ?? (penaltyStatus === 'none' ? 0 : null);
            const rebroadcastStatus = options?.rebroadcastStatus || (type === 'pre_acceptance' ? 'rebroadcast_active' : (source === 'customer' ? 'customer_cancelled' : 'not_eligible'));

            get().updateLocalRequest(queueId, (req) => ({
                ...req,
                status: 'rejected',
                rejectionReason: reason,
                rejectionSource: source,
                rejectionType: type,
                rejectedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                adminReviewStatus,
                penaltyStatus,
                penaltyAmount,
                rebroadcastStatus,
                timeline: [
                    ...(req.timeline || []),
                    {
                        id: crypto.randomUUID(),
                        timestamp: new Date().toISOString(),
                        title: type === 'work_abandonment' ? 'Work Abandoned (Under Admin Review)' : (source === 'customer' ? 'Customer Cancelled' : 'Rejected & Rebroadcast'),
                        description: reason || 'No reason provided',
                        status: 'error',
                    },
                ],
            }));
            set(state => ({ optimisticIds: new Set(state.optimisticIds).add(queueId) }));
        } catch (err: unknown) {
            throw new Error(errorMessage(err, "Failed to reject request"));
        }
    },

    updateStatus: async (payload) => {
        const { request_id, status, note } = payload;
        if (statusInFlight.has(request_id)) {
            throw new Error("Status update already in progress");
        }
        statusInFlight.add(request_id);
        const originalRequests = get().requests;

        try {
            const res = await api.put(ENDPOINTS.SERVICE_REQUEST.STATUS_UPDATE, payload);
            const failure = apiFailureMessage(res.data, "Failed to update status");
            if (failure) throw new Error(failure);

            const responseData = asRecord(res.data)?.data;
            const confirmedStatus = asRecord(responseData)?.status;
            const nextStatus = (
                typeof confirmedStatus === "string" ? confirmedStatus : status
            ) as RequestStatus;

            get().updateLocalRequest(request_id, (req) => ({
                ...req,
                status: nextStatus,
                timeline: [
                    ...(req.timeline || []),
                    {
                        id: crypto.randomUUID(),
                        timestamp: new Date().toISOString(),
                        title: `Status updated`,
                        description: `Changed to ${nextStatus}${note ? ` - ${note}` : ''}`,
                        status: (nextStatus === 'completed' || nextStatus === 'applied') ? 'success' : 'info',
                    },
                ],
                ...(nextStatus === 'completed' && { paymentCollected: true }),
                ...(nextStatus === 'completed' && req.deliveryMode === 'doorstep_delivery' && req.deliveryStatus === 'awaiting_service'
                    ? { deliveryStatus: 'awaiting_handover' }
                    : {}),
            }));
            if (nextStatus === "completed") {
                set((state) =>
                    onlineClaimEligibility(state.requests, {
                        can_claim: state.availablePoolCanClaim,
                        active_orders_count: state.availablePoolActiveOrders,
                        capacity_limit: state.availablePoolCapacityLimit,
                    }),
                );
            }

            if (payload.shop_id) {
                await get().fetchRequestById(request_id);
                await get().fetchRequests(payload.shop_id, false);
                await get().loadDashboardStats(payload.shop_id);
            }
            if (nextStatus === "completed") {
                try {
                    const pool = await getAvailablePool();
                    get().setAvailablePoolCapacity({
                        can_claim: pool.can_claim,
                        active_orders_count: pool.active_orders_count,
                        capacity_limit: pool.capacity_limit,
                    });
                } catch (err) {
                    console.warn("Failed to refresh available-pool after complete:", err);
                    set((state) =>
                        onlineClaimEligibility(state.requests, {
                            can_claim: state.availablePoolCanClaim,
                            active_orders_count: state.availablePoolActiveOrders,
                            capacity_limit: state.availablePoolCapacityLimit,
                        }),
                    );
                }
            }
        } catch (err: unknown) {
            set({ requests: originalRequests });
            throw new Error(errorMessage(err, "Failed to update status"));
        } finally {
            statusInFlight.delete(request_id);
        }
    },

    payment: async (payload) => {
        const { request_id } = payload;
        if (paymentInFlight.has(request_id)) {
            throw new Error("Payment update already in progress");
        }
        paymentInFlight.add(request_id);

        try {
            const res = await api.put(ENDPOINTS.SERVICE_REQUEST.PAYMENT, payload);
            const failure = apiFailureMessage(res.data, "Failed to collect payment");
            if (failure) throw new Error(failure);

            get().updateLocalRequest(request_id, (req) => ({
                ...req,
                payment_status: 'paid',
                payment_mode: payload.payment_mode,
                paymentCollected: true,
                timeline: [
                    ...(req.timeline || []),
                    {
                        id: crypto.randomUUID(),
                        timestamp: new Date().toISOString(),
                        title: 'Payment Collected',
                        description: `Cash collected - ${payload.note || ''}`,
                        status: 'success',
                    },
                ],
            }));
        } catch (err: unknown) {
            throw new Error(errorMessage(err, "Failed to collect payment"));
        } finally {
            paymentInFlight.delete(request_id);
        }
    },

    updatePriceDetails: async (payload) => {
        try {
            await api.patch(ENDPOINTS.SERVICE_REQUEST.PRICE_DETAILS, payload);
        } catch (err: unknown) {
            console.error('updatePriceDetails failed:', err);
            throw err;
        }
    },

    initiateHandover: async (requestId) => {
        if (handoverInFlight.has(requestId)) {
            throw new Error("Handover is already in progress");
        }
        handoverInFlight.add(requestId);
        try {
            const res = await api.post(ENDPOINTS.SERVICE_REQUEST.HANDOVER, { request_id: requestId });
            const failure = apiFailureMessage(res.data, "Failed to initiate handover");
            if (failure) throw new Error(failure);
            const payload = (res.data as { data?: Record<string, unknown> })?.data;
            get().updateLocalRequest(requestId, (req) => ({
                ...req,
                ...(payload && typeof payload === 'object' ? mapDeliveryFields(payload) : {
                    deliveryStatus: 'handover_initiated',
                    handoverInitiatedAt: new Date().toISOString(),
                }),
                timeline: [
                    ...(req.timeline || []),
                    {
                        id: crypto.randomUUID(),
                        timestamp: new Date().toISOString(),
                        title: 'Handover initiated',
                        description: 'Document handover to Admin was initiated',
                        status: 'success',
                    },
                ],
            }));
        } catch (err: unknown) {
            throw new Error(errorMessage(err, "Failed to initiate handover"));
        } finally {
            handoverInFlight.delete(requestId);
        }
    },
}));


// MQTT Service
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const mapMqttToUI = (rawItem: any): ServiceRequest => {
    let data = rawItem;
    if (typeof rawItem === 'string') {
        try {
            data = JSON.parse(rawItem);
        } catch {
            data = rawItem;
        }
    }

    const innerData = data?.request_data ?? (data?.data ?? (data?.body ?? data));
    const date = data.timestamp ? new Date(data.timestamp) : (innerData.created_at ? new Date(innerData.created_at) : new Date());

    const named = (...values: unknown[]) => {
        for (const value of values) {
            if (typeof value === "string" && value.trim()) return value.trim();
        }
        return "";
    };
    const customer = innerData.customer ?? innerData.user_data ?? innerData.user ?? {};
    const userData = {
        id: named(customer.id, innerData.customer_id, innerData.user_id),
        name: named(customer.name, innerData.customerName, innerData.customer_name, innerData.name, innerData.user_name) || "Unknown",
        mobile_number: named(
            customer.mobile_number,
            customer.phone,
            innerData.customerPhone,
            innerData.mobile_number,
            innerData.phone
        )
    };

    const serviceRaw = innerData.service;
    const service = {
        id: serviceRaw?.id ?? (innerData.service_id ?? crypto.randomUUID()),
        name: serviceRaw?.name ?? (innerData.serviceName ?? innerData.service_name ?? "Service"),
        description: serviceRaw?.description ?? (innerData.description ?? ""),
        total_price: Number(serviceRaw?.total_price ?? (innerData.total_price ?? 0)),
        service_fee: Number(serviceRaw?.service_fee ?? (innerData.total_service_fee ?? (innerData.service_fee_amount ?? 0)))
    };

    const serviceTypeRaw = innerData.service_type;
    const serviceType = {
        id: serviceTypeRaw?.id ?? "1",
        name: serviceTypeRaw?.name ?? "General"
    };

    const serviceData = {
        address: innerData.address ?? (innerData.location ?? ""),
        service: service,
        service_type: serviceType,
        service_fee: innerData.service_fee ?? (innerData.service_fees ?? [])
    };

    const shopData = {
        id: data.shopId ?? (innerData.shop_id ?? ""),
        name: data.shopName ?? (innerData.shop_name ?? ""),
        address: data.shopAddress ?? (innerData.shop_address ?? ""),
        mobile_number: ""
    };

    const queueId = extractMqttQueueId(data as Record<string, unknown>);
    if (!queueId) {
        throw new Error("MQTT payload is missing queue requestId (service_request.id)");
    }
    const batchRequestId = extractBatchRequestId(data, queueId) || extractBatchRequestId(innerData, queueId);

    if (process.env.NODE_ENV !== 'production') {
        console.log(`🎯 [MQTT MAPPED ID]: ${queueId}`);
    }

    return {
        id: queueId,
        queueId,
        detailId: uuidIfNotQueue(data.detail_id, queueId) || uuidIfNotQueue(innerData.detail_id, queueId),
        trackingRecordId: null,
        batchRequestId,
        customerUserId: asUuid(userData.id),
        catalogServiceId: asUuid(serviceRaw?.id) || asUuid(innerData.service_id),
        customerName: userData.name,
        customerPhone: userData.mobile_number,
        serviceName: service.name,
        serviceType: serviceType.name,
        serviceDetails: (service.description || "").replace(/<[^>]*>/g, ''),
        location: serviceData.address,

        requestedDate: date.toLocaleDateString(),
        requestedTime: date.toLocaleTimeString(),
        createdAt: date.toISOString(),

        status: (data.status === 'queued' || data.type === 'request_published' ? 'upcoming' : (data.status || 'upcoming')),
        priority: 'medium',

        amount: service.total_price,

        shopName: shopData.name,
        shopLocation: shopData.address,
        shopRating: 4.5,

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        timeline: innerData.logs?.map((log: any) => ({
            id: log.id,
            timestamp: log.created_at,
            title: log.log.split(':')[0]?.trim() || 'Update',
            description: log.log,
            status: mapTimelineStatus(log.log),
        })) ?? [],

        priceDetails: [
            {
                id: `${service.id}-service-fee`,
                label: service.name,
                amount: service.service_fee,
                category: 'service',
                isMandatory: true,
                isCustom: false,
            },
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            ...(serviceData.service_fee ?? []).map((fee: any) => {
                const isCustom = fee.is_mandatory === false && fee.active !== true;
                return {
                    id: fee.id || crypto.randomUUID(),
                    label: fee.name || "Additional Fee",
                    amount: Number(fee.price ?? (fee.charge ?? 0)),
                    category: 'additional' as const,
                    isMandatory: !isCustom,
                    isCustom,
                };
            }),
        ],

        payment_status: innerData.payment_status || 'pending',
        otp: innerData.otp || '',
        ...mapDeliveryFields({
            ...innerData,
            delivery_mode: innerData.delivery_mode ?? data.delivery_mode ?? 'direct_visit',
            delivery_status: innerData.delivery_status ?? data.delivery_status,
            tracking_number: innerData.tracking_number ?? data.tracking_number,
            handover_initiated_at: innerData.handover_initiated_at,
            received_at: innerData.received_at,
            delivery_started_at: innerData.delivery_started_at,
            delivered_at: innerData.delivered_at,
        }),
    };
};

function poolItemRecords(item: unknown): {
    rec: Record<string, unknown>;
    nested: Record<string, unknown> | null;
} | null {
    const rec = asRecord(item);
    if (!rec) return null;
    const nested =
        asRecord(rec.data) ||
        asRecord(rec.request_data) ||
        asRecord(rec.body) ||
        asRecord(rec.payload);
    return { rec, nested };
}

function poolBatchDetailTracking(item: unknown): {
    batchId: string | null;
    detailId: string | null;
    trackingId: string | null;
} {
    const parts = poolItemRecords(item);
    if (!parts) return { batchId: null, detailId: null, trackingId: null };
    const { rec, nested } = parts;
    return {
        batchId: asUuid(rec.request_id) || asUuid(nested?.request_id),
        detailId: asUuid(rec.detail_id) || asUuid(nested?.detail_id),
        trackingId:
            asUuid(rec.tracking_record_id) ||
            asUuid(rec.trackingRecordId) ||
            asUuid(nested?.tracking_record_id) ||
            asUuid(nested?.trackingRecordId),
    };
}

/**
 * Online Upload shop-claim path id from available-pool:
 * `service_request_id || request_id`. Never `detail_id` or tracking-record id.
 */
export function extractQueueServiceRequestId(item: unknown): string | null {
    const parts = poolItemRecords(item);
    if (!parts) return null;
    const { rec, nested } = parts;
    const { batchId, detailId, trackingId } = poolBatchDetailTracking(item);
    const serviceRequest = asRecord(rec.service_request) || asRecord(nested?.service_request);

    const fromServiceRequestId =
        asUuid(rec.service_request_id) ||
        asUuid(nested?.service_request_id) ||
        asUuid(serviceRequest?.id);
    const fromRequestId = batchId || asUuid(rec.request_id) || asUuid(nested?.request_id);
    const fromMqttAlias = asUuid(rec.requestId) || asUuid(nested?.requestId);

    if (fromServiceRequestId) {
        const clashesDetail =
            Boolean(
                detailId &&
                sameRequestUuid(fromServiceRequestId, detailId) &&
                !(fromRequestId && sameRequestUuid(fromServiceRequestId, fromRequestId)),
            );
        const clashesTracking =
            Boolean(
                trackingId &&
                sameRequestUuid(fromServiceRequestId, trackingId) &&
                !(fromRequestId && sameRequestUuid(fromServiceRequestId, fromRequestId)),
            );
        if (!clashesDetail && !clashesTracking) return fromServiceRequestId;
    }
    if (fromRequestId) return fromRequestId;
    if (
        fromMqttAlias &&
        !(detailId && sameRequestUuid(fromMqttAlias, detailId)) &&
        !(trackingId && sameRequestUuid(fromMqttAlias, trackingId))
    ) {
        return fromMqttAlias;
    }
    return null;
}

/**
 * Map GET /v2/service-request/shop/available-pool `data.pool[]` items.
 * Online Upload only. Claim path id is `service_request_id || request_id`.
 */
export function mapAvailablePoolItem(item: unknown): ServiceRequest | null {
    const rec = asRecord(item);
    if (!rec) return null;
    const claimId = extractQueueServiceRequestId(item);
    const { batchId, detailId } = poolBatchDetailTracking(item);
    if (!claimId && !detailId && !batchId) {
        if (process.env.NODE_ENV !== "production") {
            console.warn("Available-pool item skipped: no request_id, detail_id, or queue id", Object.keys(rec));
        }
        return null;
    }

    const rowId = detailId || (typeof rec.id === "string" ? rec.id.trim() : "") || claimId || "";
    let mapped: ServiceRequest | null = null;
    const looksLikeList =
        typeof rec.id === "string" &&
        (typeof rec.request_id === "string" || Boolean(rec.user_data) || Boolean(rec.service_data));
    if (looksLikeList) {
        mapped = mapToUI(item as RawServiceRequest);
    } else {
        mapped = mapToUI({
            ...(item as RawServiceRequest),
            id: rowId,
            request_id: batchId || (typeof rec.request_id === "string" ? rec.request_id : "") || "",
            created_at:
                typeof rec.created_at === "string"
                    ? rec.created_at
                    : new Date().toISOString(),
        } as RawServiceRequest);
    }

    if (!mapped && claimId) {
        try {
            mapped = mapMqttToUI({ ...rec, requestId: claimId });
        } catch {
            mapped = null;
        }
    }

    if (!mapped) return null;

    return {
        ...mapped,
        id: detailId || mapped.id,
        queueId: claimId,
        batchRequestId: batchId || mapped.batchRequestId || null,
        detailId: detailId || mapped.detailId || null,
        deliveryMode: "online_upload",
        status: mapped.status === "pending" ? "pending" : "upcoming",
    };
}