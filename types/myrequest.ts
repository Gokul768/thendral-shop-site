export type RequestStatus =
  | "upcoming"
  | "pending"
  | "accepted"
  | "active"
  | "in_progress"
  | "applied"
  | "acknowledgment_sent"
  | "completed"
  | "rejected"
  | "cancelled_by_shop";

export const REQUEST_TRANSITIONS: Record<
  RequestStatus,
  RequestStatus[]
> = {
  upcoming: ["active", "pending", "accepted", "rejected"],

  pending: ["active", "in_progress"],

  accepted: ["in_progress", "active", "rejected", "cancelled_by_shop"],

  "active": ["applied", "acknowledgment_sent", "rejected", "cancelled_by_shop"],

  in_progress: ["applied", "acknowledgment_sent", "rejected", "cancelled_by_shop"],

  applied: ["completed", "cancelled_by_shop"],

  acknowledgment_sent: ["completed", "cancelled_by_shop"],

  completed: [],

  rejected: [],

  cancelled_by_shop: [],
};

export type RequestPriority = 'high' | 'medium' | 'low';

export type RejectionSource = 'shop' | 'customer';
export type RejectionType = 'pre_acceptance' | 'work_abandonment' | 'customer_cancellation';
export type AdminReviewStatus = 'pending' | 'approved' | 'waived' | 'rejected';
export type PenaltyStatus = 'none' | 'under_review' | 'waived' | 'deducted';
export type RebroadcastStatus = 'rebroadcast_active' | 'not_eligible' | 'customer_cancelled' | 'claimed_by_other_shop';

export interface TimelineEvent {
  id: string;
  timestamp: string;
  title: string;
  description: string;
  status: 'success' | 'warning' | 'info' | 'error';
}

export type PriceCategory = 'service' | 'additional';
export interface PriceItem {
  id: string;
  label: string;
  amount: number;
  category: PriceCategory;
  isAdditional?: boolean;
  isMandatory?: boolean;
  isCustom?: boolean;
}

export interface ServiceType {
  id: string;
  name: string;
}

export type ReturnFileStatus = "idle" | "loading" | "loaded" | "missing" | "error";

/** A document value already present on the shop request response or verified attachment. */
export interface ProvidedDocument {
  id?: string;
  label: string;
  kind: "invoice" | "service_doc" | "customer_doc" | "return_file";
  fileName?: string;
  fileSize?: string;
  fileType?: string;
  uploadedAt?: string | null;
  url?: string | null;
  /** Set only when the value is this request's verified invoice download URL. */
  invoiceRequestId: string | null;
  /** Shown when the value cannot be opened. */
  unavailableDetail: string | null;
}


export interface ServiceRequest {
  id: string;
  /** Queue row (`service_request.id`) used for Accept/Reject. Absent on list/read details. */
  queueId?: string | null;
  /**
   * Customer-visible booking UUID from create `data.request_id`.
   * Shop sources: list/read `request_id`, available-pool `request_id`, MQTT `requestIdGroup`.
   * Display only. Not the queue, detail, or tracking-record id used by Shop APIs.
   */
  batchRequestId?: string | null;
  /** Explicit customer request ID from API `request_id` */
  customerRequestId?: string | null;
  request_id?: string | null;
  /** Customer user UUID from MQTT `customer.id` or list `user_data.id`. */
  customerUserId?: string | null;
  /** Catalog service UUID from MQTT `service.id` or list `service_data.service.id`. */
  catalogServiceId?: string | null;
  /**
   * `service_request_detail.id`: pool `detail_id` or list/read `id`.
   * Kept separate from `id` / `queueId` so claim mapping cannot overwrite it.
   */
  detailId?: string | null;
  /**
   * POST upload-acknowledgment `request_id` from tracking/list `data.items[].request_id`
   * (identical to `items[].id`). Matched when `items[].detail_id` equals this row's `detailId`.
   * Not `detail_id`, queue id, or `logs[].id`.
   */
  trackingRecordId?: string | null;
  /** Merchant order id returned by GET phonepe/checkout-url. Not a queue/detail/tracking id. */
  phonePeMerchantOrderId?: string | null;
  /** GET `/service-request/return-file/{requestId}` using list/read `request_id`. */
  returnFileStatus?: ReturnFileStatus;
  returnFileError?: string;
  customerName: string;
  customerPhone: string;
  serviceName: string;
  serviceType: string;
  serviceDetails: string;
  location: string;
  requestedDate: string;
  requestedTime: string;
  createdAt?: string;
  status: RequestStatus;
  priority: RequestPriority;
  amount: number;
  shopName: string;
  shopLocation: string;
  shopRating: number;
  timeline?: TimelineEvent[];
  priceDetails: PriceItem[];
  otp?: string;
  referenceNumber?: string;
  notes?: string[];
  rejectionReason?: string;
  payment_status: RawServiceRequest['payment_status'];
  payment_mode?: 'cash' | 'online' | string;
  documents?: ProvidedDocument[];
  deliveryMode: 'direct_visit' | 'doorstep_delivery' | 'online_upload';
  is_delivery_opted?: boolean;
  deliveryStatus: string;
  trackingNumber: string | null;
  handoverInitiatedAt: string | null;
  receivedAt: string | null;
  deliveryStartedAt: string | null;
  deliveredAt: string | null;
  rejectionSource?: RejectionSource;
  rejectionType?: RejectionType;
  rejectedAt?: string;
  adminReviewStatus?: AdminReviewStatus;
  penaltyStatus?: PenaltyStatus;
  penaltyAmount?: number | null;
  rebroadcastStatus?: RebroadcastStatus;
  finalDeliverableUrl?: string | null;
  finalDeliverableName?: string | null;
  finalDeliverableUploadedAt?: string | null;
  adminDeliveryRoutingStatus?: 'not_applicable' | 'sent_to_admin' | 'dispatched' | 'delivered';
  walletCreditStatus?: 'pending' | 'credited' | 'hold';
  walletCreditedAmount?: number | null;
  walletCreditedAt?: string | null;
  walletTxId?: string | null;
  unassigned_at?: string | null;
  unserved_reason?: string | null;
  shopId?: string | null;
}

export interface RawServiceRequest {
  id: string;
  request_id: string;
  status: RequestStatus;
  payment_status: 'pending' | 'paid';
  payment_mode?: 'cash' | 'online' | string;
  unassigned_at?: string | null;
  unserved_reason?: string | null;
  shop_id?: string | null;
  otp: string;
  created_at: string;

  shop_data: {
    id: string;
    name: string;
    address: string;
    latitude: number;
    longitude: number;
    mobile_number: string;
  };

  user_data: {
    id: string;
    name: string;
    mobile_number: string;
  };

  service_data: {
    address: string;
    service: {
      id: string;
      name: string;
      description: string;
      total_price: number;
      service_fee?: number;
      service_fees?: RawServiceFee[];
      additional_price?: number;
    };
    service_fee?: RawServiceFee[];
    service_type?: ServiceType;
  };

  logs?: RawLog[];
  service_fee?: number;
  /** Protected invoice URL when a stored invoice exists; otherwise null. */
  invoice_path?: string | null;
  /** Service document object from the request. Shape is not fixed. */
  service_doc?: Record<string, unknown> | null;
  delivery_mode?: 'direct_visit' | 'doorstep_delivery' | string;
  is_delivery_opted?: boolean;
  delivery_status?: string;
  tracking_number?: string | null;
  handover_initiated_at?: string | null;
  received_at?: string | null;
  delivery_started_at?: string | null;
  delivered_at?: string | null;
}


export interface RawServiceFee {
  id: string;
  name: string;
  charge?: number;
  price?: number;
  is_mandatory?: boolean;
  active?: boolean;
  type?: 'system' | 'custom';
}

export interface RawLog {
  id: string;
  log: string;
  created_at: string;
  created_by: {
    id: string;
    name: string;
  } | null;
}
