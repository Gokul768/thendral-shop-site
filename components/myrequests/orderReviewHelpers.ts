import { ServiceRequest } from "@/types/myrequest";

/**
 * Filter customer-uploaded documents only.
 * Explicitly excludes service payment slips, payment receipts, tax invoices,
 * checkout receipts, and unrelated payment records from customer document review.
 */
export function isCustomerUploadedDocument(doc: {
  id?: string;
  kind?: string;
  label?: string;
  fileName?: string;
  name?: string;
  invoiceRequestId?: string | null;
}): boolean {
  if (!doc) return false;

  // Exclude invoices and invoice downloads
  if (doc.kind === "invoice" || Boolean(doc.invoiceRequestId)) {
    return false;
  }

  // Exclude explicit payment kinds
  if (
    doc.kind === "payment_slip" ||
    doc.kind === "payment_receipt" ||
    doc.kind === "payment"
  ) {
    return false;
  }

  const combined = `${doc.label || ""} ${doc.fileName || ""} ${doc.name || ""}`.toLowerCase();

  // Exclude service payment slips, payment receipts, challans, fee confirmations
  const paymentKeywords = [
    "payment slip",
    "payment_slip",
    "payment-slip",
    "payment receipt",
    "payment_receipt",
    "payment-receipt",
    "service payment",
    "service fee receipt",
    "tax invoice",
    "order receipt",
    "payment confirmation",
    "fee receipt",
    "transaction receipt",
    "payment challan",
    "phonepe receipt",
    "gateway receipt",
  ];

  if (paymentKeywords.some((kw) => combined.includes(kw))) {
    return false;
  }

  // Check file name patterns
  if (/^invoice[_-]/i.test(doc.fileName || "") || /^payment[_-]slip/i.test(doc.fileName || "")) {
    return false;
  }

  return true;
}

/**
 * Check if the customer has requested order cancellation.
 * Keeps cancellation-request state separate from confirmed cancellation (status === 'rejected').
 */
export function isCustomerCancellationRequested(
  request: ServiceRequest | null | undefined
): boolean {
  if (!request) return false;
  // If order is already completed or rejected, it is finalized, not an active pending request
  if (request.status === "rejected" || request.status === "completed") {
    return false;
  }

  const raw = request as unknown as Record<string, unknown>;
  if (
    raw.cancellation_requested === true ||
    raw.cancellationRequested === true ||
    raw.customer_cancellation_requested === true ||
    raw.is_cancellation_requested === true
  ) {
    return true;
  }

  if (
    raw.status === "cancellation_requested" ||
    raw.status === "cancel_requested" ||
    raw.status === "customer_cancelled_pending"
  ) {
    return true;
  }

  if (request.rejectionType === "customer_cancellation") {
    return true;
  }

  if (
    request.timeline?.some((t) =>
      /customer\s*(has\s*)?requested\s*cancell|cancellation\s*requested/i.test(
        `${t.title} ${t.description}`
      )
    )
  ) {
    return true;
  }

  if (
    Array.isArray(raw.logs) &&
    raw.logs.some(
      (l: unknown) =>
        typeof l === "object" &&
        l !== null &&
        typeof (l as { log?: unknown }).log === "string" &&
        /customer.*cancell|cancellation.*request/i.test((l as { log: string }).log)
    )
  ) {
    return true;
  }

  return false;
}

/**
 * Retrieve the customer's cancellation reason if provided.
 */
export function getCustomerCancellationReason(
  request: ServiceRequest | null | undefined
): string | null {
  if (!request) return null;
  const raw = request as unknown as Record<string, unknown>;

  if (typeof raw.cancellation_reason === "string" && raw.cancellation_reason.trim()) {
    return raw.cancellation_reason.trim();
  }
  if (typeof raw.cancel_reason === "string" && raw.cancel_reason.trim()) {
    return raw.cancel_reason.trim();
  }
  if (typeof request.rejectionReason === "string" && request.rejectionReason.trim()) {
    return request.rejectionReason.trim();
  }

  const timelineItem = request.timeline?.find((t) =>
    /customer.*cancell|cancellation.*request/i.test(`${t.title} ${t.description}`)
  );
  if (timelineItem && timelineItem.description) {
    return timelineItem.description;
  }

  return null;
}

/**
 * Check if an actual extra-time request has been received from the admin for this order.
 * If false, the "Need More Time" section is completely hidden by default.
 */
export function hasAdminExtraTimeRequest(
  request: ServiceRequest | null | undefined
): boolean {
  if (!request) return false;
  const raw = request as unknown as Record<string, unknown>;

  if (
    raw.adminExtraTimeRequested === true ||
    raw.extra_time_requested_by_admin === true ||
    raw.admin_extra_time_requested === true ||
    raw.is_extra_time_requested === true ||
    raw.adminTimeRequest === true
  ) {
    return true;
  }

  if (
    request.timeline?.some((t) =>
      /admin.*(requested|asked).*extra\s*time|extra\s*time.*requested\s*by\s*admin/i.test(
        `${t.title} ${t.description}`
      )
    )
  ) {
    return true;
  }

  if (
    Array.isArray(raw.logs) &&
    raw.logs.some(
      (l: unknown) =>
        typeof l === "object" &&
        l !== null &&
        typeof (l as { log?: unknown }).log === "string" &&
        /admin.*extra.*time/i.test((l as { log: string }).log)
    )
  ) {
    return true;
  }

  return false;
}

/**
 * Retrieve previously submitted estimated additional minutes, if any.
 */
export function getSubmittedExtraTime(
  request: ServiceRequest | null | undefined
): number | null {
  if (!request) return null;
  const raw = request as unknown as Record<string, unknown>;

  if (typeof raw.submittedExtraMinutes === "number" && raw.submittedExtraMinutes > 0) {
    return raw.submittedExtraMinutes;
  }
  if (typeof raw.extra_minutes === "number" && raw.extra_minutes > 0) {
    return raw.extra_minutes;
  }

  const extraTimeline = request.timeline?.find((t) =>
    /extra time requested/i.test(t.title)
  );
  if (extraTimeline) {
    const match = extraTimeline.description.match(/Requested (\d+) extra minute/i);
    if (match) return parseInt(match[1], 10);
  }

  return null;
}

/**
 * Check if the customer opted for physical doorstep delivery.
 * Checks request.is_delivery_opted or nested request_data/service_data flags.
 */
export function isOrderDeliveryOpted(
  request: ServiceRequest | null | undefined
): boolean {
  if (!request) return false;
  const raw = request as unknown as Record<string, unknown>;

  if (typeof raw.is_delivery_opted === "boolean") return raw.is_delivery_opted;
  if (typeof raw.delivery_opted === "boolean") return raw.delivery_opted;
  if (typeof raw.isDeliveryOpted === "boolean") return raw.isDeliveryOpted;

  const reqData = raw.request_data as Record<string, unknown> | undefined;
  if (reqData && typeof reqData.is_delivery_opted === "boolean") return reqData.is_delivery_opted;
  if (reqData && typeof reqData.delivery_opted === "boolean") return reqData.delivery_opted;

  const sData = raw.service_data as Record<string, unknown> | undefined;
  if (sData && typeof sData.is_delivery_opted === "boolean") return sData.is_delivery_opted;
  if (sData && typeof sData.delivery_opted === "boolean") return sData.delivery_opted;

  return request.deliveryMode === "doorstep_delivery";
}
