export const ENDPOINTS = {
    AUTH: {
        SEND_OTP: "/auth/send-otp",
        REGISTER_SEND_OTP: "/auth/register-send-otp",
        VERIFY_OTP: "/auth/verify-otp",
        REGISTER_VERIFY_OTP: "/auth/register-verify-otp",
        REFRESH_TOKEN: "/auth/refresh-token",
        REGISTER_USER_SHOP: "/auth/register-user-shop",
        LOGOUT: "/auth/logout",
        ME: "/auth/me",
        SESSIONS: "/auth/sessions",
    },

    USER: {
        PROFILE: "/user/profile",
        READ: (id: string) => `/user/read/${id}`,
        UPDATE: (userId: string) => `/user/update/${userId}`,
        FCM_TOKEN: "/user/fcm-token",
    },

    SHOP: {
        BY_USER: (userId: string) => `/shop/by-user/${userId}`,
        READ: (id: string) => `/shop/read/${id}`,
        UPDATE: (shopId: string) => `/shop/update/${shopId}`,
        TOGGLE_ONLINE: (shopId: string) => `/shop/online/${shopId}`,
        AUTO_ACCEPT_TOGGLE: "/shop/auto-accept-toggle",
        UPLOAD_SERVICE_AGREEMENT: (shopId: string) => `/shop/upload-service-agreement/${shopId}`,
        BANK_DETAILS: "/shop/bank-details",
        WALLET: "/shop/wallet",
        PAYOUT_REQUEST: "/shop/wallet/payout-request",
        TOPUP_INITIATE: "/shop/wallet/topup/initiate",
        TOPUP_CHECK_STATUS: "/shop/wallet/topup/check-status",
    },

    REFERRAL: {
        GENERATE_CODE: "/referral/generate-code",
        VALIDATE: "/referral/validate",
        BY_REFERRER: "/referral/by-referrer",
        BY_REFEREE: (userId: string) => `/referral/by-referee/${userId}`,
    },

    SERVICE_CATEGORY: {
        LIST: "/service-category/list",
    },

    SERVICES: {
        ACTIVE: "/services/active",
        LIST: "/services/list",
        READ: (id: string) => `/services/read/${id}`,
    },

    MAP_SHOP_SERVICE: {
        LIST: "/map-shop-service/list",
        CREATE: "/map-shop-service",
        SOFT_DELETE: (id: string) => `/map-shop-service/soft-delete/${id}`,
        DELETE: (id: string) => `/map-shop-service/delete/${id}`,
    },

    MAPS: {
        PLACE: "/maps/place",
        GEOCODE: "/maps/geocode",
    },

    SERVICE_REQUEST: {
        LIST: (shopId: string) => `/service-request/list?shop_id=${shopId}`,
        READ: (id: string) => `/service-request/read/${id}`,
        TRACKING_LIST: "/service-request/tracking/list",
        TRACKING_READ: (id: string) => `/service-request/tracking/read/${id}`,
        ACCEPT: "/service-request/accept",
        REJECT: "/service-request/reject",
        STATUS_UPDATE: "/service-request/shop/status-update",
        START_ORDER: "/service-request/shop/start-order",
        SHOP_CANCEL: "/service-request/shop/cancel",
        PAYMENT: "/service-request/shop/payment",
        PHONEPE_CHECKOUT_URL: (requestId: string) => `/service-request/phonepe/checkout-url/${requestId}`,
        PHONEPE_STATUS: (merchantOrderId: string) => `/service-request/phonepe/status/${merchantOrderId}`,
        VERIFY_PAYMENT: "/service-request/verify-payment",
        PRICE_DETAILS: "/service-request/shop/price-details",
        DASHBOARD: (shopId: string) => `/service-request/shop/dashboard/${shopId}`,
        HANDOVER: "/service-request/shop/delivery/handover",
        AVAILABLE_POOL: "/service-request/shop/available-pool",
        SHOP_CLAIM: (requestId: string) => `/service-request/${requestId}/shop-claim`,
        SHOP_UNASSIGN: (requestId: string) => `/service-request/${requestId}/shop-unassign`,
        REQUEST_EXTRA_TIME: "/service-request/shop/request-extra-time",
        RETURN_FILE: (requestId: string) => `/service-request/return-file/${encodeURIComponent(requestId)}`,
        UPLOAD_RETURN_FILE: "/service-request/shop/upload-return-file",
        UPLOAD_ACKNOWLEDGMENT: "/service-request/shop/upload-acknowledgment",
        INVOICE: (id: string) => `/service-request/invoice/${id}`,
        CHAT_MESSAGES: (requestId: string) => `/service-request/chat/messages/${encodeURIComponent(requestId)}`,
        CHAT_SEND: "/service-request/chat/send",
    },

    TRANSACTION: {
        BY_SHOP: (shopId: string) => `/transactions/shop/${shopId}`,
    },

    PLATFORM_CONFIG: {
        GET: "/platform-config",
    },

    NEWS: {
        LIST: "/news/list",
        READ: (id: string) => `/news/read/${id}`,
    },
    ALERT_MESSAGE: {
        LIST: "/alert-message/list",
    },
    SUPPORT_TICKET: {
        CREATE: "/v1/support-ticket",
        MY: "/v1/support-ticket/my",
        DETAIL: (id: string) => `/v1/support-ticket/${encodeURIComponent(id)}`,
        REPLY: (id: string) => `/v1/support-ticket/${encodeURIComponent(id)}/reply`,
        ADMIN_LIST: "/v1/support-ticket/admin/list",
        UPDATE_STATUS: (id: string) => `/v1/support-ticket/${encodeURIComponent(id)}/status`,
    },
    SHOP_MESSAGE: {
        CONVERSATIONS: "/v1/support-ticket/my",
        START_CONVERSATION: "/v1/support-ticket",
        UNREAD: "/v1/support-ticket/my",
        MESSAGES: (id: string) => `/v1/support-ticket/${encodeURIComponent(id)}`,
        SEND: (id: string) => `/v1/support-ticket/${encodeURIComponent(id)}/reply`,
        READ: (id: string) => `/v1/support-ticket/${encodeURIComponent(id)}`,
    },
    NEXT_API: {
        REFERRAL_VALIDATE: "/api/referral/validate",
    },
} as const;

// Auth-free routes
export const AUTH_FREE_ROUTES = [
    ENDPOINTS.AUTH.SEND_OTP,
    ENDPOINTS.AUTH.REGISTER_SEND_OTP,
    ENDPOINTS.AUTH.VERIFY_OTP,
    ENDPOINTS.AUTH.REGISTER_VERIFY_OTP,
    ENDPOINTS.AUTH.REFRESH_TOKEN,
] as const;
