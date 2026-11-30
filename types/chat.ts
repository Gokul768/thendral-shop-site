export type SupportCategory =
  | "general"
  | "wallet"
  | "delayed_request"
  | "status_update"
  | "Account / Verification"
  | "Wallet / Payments"
  | "Orders / Service Requests"
  | "Technical Support"
  | "General Enquiry"
  | string;

export type SupportTicketStatus = "open" | "in_progress" | "resolved" | "closed";

export interface CreateSupportTicketDto {
  subject: string;
  description: string;
  priority?: "low" | "medium" | "high" | "urgent";
  scheme_id?: string;
  service_category_id?: string;
  service_id?: string;
  attachment_url?: string;
  attachment_name?: string;
}

export interface ReplySupportTicketDto {
  message: string;
  attachment_url?: string;
  attachment_name?: string;
}

export interface SupportTicketMessage {
  id: string;
  ticket_id: string;
  sender_id?: string;
  sender_role: "admin" | "shop" | "customer" | "user" | string;
  message: string;
  attachment_url?: string | null;
  attachment_name?: string | null;
  created_at: string;
  read_at?: string | null;
}

export interface SupportTicketItem {
  id: string;
  ticket_number?: string;
  subject: string;
  description?: string;
  status: SupportTicketStatus;
  priority?: "low" | "medium" | "high" | "urgent" | string;
  user_id?: string;
  user_role?: "shop" | "customer" | string;
  shop_id?: string;
  scheme_id?: string | null;
  service_category_id?: string | null;
  service_id?: string | null;
  attachment_url?: string | null;
  attachment_name?: string | null;
  created_at: string;
  updated_at?: string | null;
  messages?: SupportTicketMessage[];
  replies?: SupportTicketMessage[];
  unread_count?: number;
}

export interface ShopMessageItem {
  id: string;
  conversation_id?: string;
  ticket_id?: string;
  sender_role: "admin" | "shop" | "customer" | "user" | string;
  sender_user_id?: string;
  body: string;
  message?: string;
  category?: string | null;
  request_id?: string | null;
  attachment_url?: string | null;
  attachment_name?: string | null;
  created_at: string;
  read_at?: string | null;
}

export interface ShopConversationItem {
  id: string;
  shop_id?: string;
  ticket_number?: string;
  subject?: string;
  status?: SupportTicketStatus;
  description?: string;
  shop?: {
    id: string;
    name?: string;
    shop_id?: string;
    mobile_number?: string;
  };
  last_message_at?: string | null;
  last_message_preview?: string | null;
  last_sender_role?: string | null;
  admin_unread_count?: number;
  shop_unread_count?: number;
  unread_count?: number;
  created_at: string;
  updated_at?: string | null;
}

export interface StartConversationDto {
  shop_id: string;
  body: string;
  category?: string;
  request_id?: string;
}

export interface SendShopReplyDto {
  body: string;
  category?: string;
  request_id?: string;
}

export interface ShopInboxApiResponse {
  success: boolean;
  data: ShopConversationItem[];
  message?: string;
}

export interface ShopInboxMessagesApiResponse {
  success: boolean;
  data: ShopMessageItem[];
  message?: string;
}

export interface ShopInboxUnreadApiResponse {
  success: boolean;
  data: {
    unread_count: number;
  };
  message?: string;
}

export interface CustomerChatMessage {
  id: string;
  request_id: string;
  sender_id: string;
  sender_role: "shop" | "customer";
  message: string;
  attachment_url?: string | null;
  attachment_name?: string | null;
  created_at: string;
}

export interface CustomerChatThread {
  request_id: string;
  delivery_mode: string | null;
  chat_status: string | null;
  can_send: boolean;
  messages: CustomerChatMessage[];
}

/**
 * POST /v2/service-request/chat/send body used by Shop Site.
 * Swagger documents no requestBody. Send request_id + message only.
 * Do not send sender_type or attachment_url unless the deployed contract confirms them.
 */
export interface SendCustomerChatMessageDto {
  request_id: string;
  message?: string;
  attachment?: File | Blob;
}

export interface CustomerChatApiResponse {
  success: boolean;
  message?: string;
  data?: unknown;
}

export interface ChatAttachment {
  id: string;
  name: string;
  type: "image" | "pdf" | string;
  url: string;
  size?: string;
}

