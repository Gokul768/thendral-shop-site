"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FiAlertCircle,
  FiArrowLeft,
  FiChevronRight,
  FiEdit3,
  FiFileText,
  FiMic,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiSend,
  FiShield,
  FiUsers,
  FiX,
} from "react-icons/fi";
import toast from "react-hot-toast";

import {
  applyChatGetRequestId,
  chatServiceRequestId,
  chatServiceRequestIdMissingReason,
  findRequestByAnyId,
  sameRequestUuid,
  useServiceRequestStore,
} from "@/store/request.store";
import { useShopStore } from "@/store/shopStore";

// Real Backend APIs
import {
  chatHttpStatus,
  customerChatErrorMessage,
  fetchShopInbox,
  fetchShopInboxMessages,
  fetchShopInboxUnread,
  sendShopInboxReply,
  markShopInboxRead,
  startShopConversation,
  getServiceRequestChatMessages,
  parseCustomerChatThread,
  sendServiceRequestChatMessage,
} from "@/lib/api";
import { snapshotChatAttachment } from "@/lib/chatAttachmentFile";

// Chat Types
import {
  SupportCategory,
  SupportTicketStatus,
  ShopConversationItem,
  ShopMessageItem,
} from "@/types/chat";

// Document preview helper
import { createSvgDocument } from "@/lib/mockCustomerDocuments";

// Sub-components
import { ConversationListItem } from "@/components/messages/ConversationListItem";
import { ChatHeader } from "@/components/messages/ChatHeader";
import { MessageBubble, MessageBubbleAttachment } from "@/components/messages/MessageBubble";
import { ChatComposer, PendingFileState } from "@/components/messages/ChatComposer";
import {
  NewAdminTicketModal,
  NewTicketFileState,
} from "@/components/messages/NewAdminTicketModal";
import {
  DocumentPreviewModal,
  PreviewDocState,
} from "@/components/messages/DocumentPreviewModal";
import { OrderDocumentsPickerModal } from "@/components/messages/OrderDocumentsPickerModal";
import { OrderInfoPanel } from "@/components/messages/OrderInfoPanel";

interface CustomerConversationView {
  id: string;
  requestId: string;
  customerName: string;
  customerPhone?: string;
  serviceName: string;
  amount: number;
  status: string;
  lastMessage: string;
  lastMessageTime: string;
  lastSender?: "shop" | "customer" | "system";
  unreadCount: number;
  isOnline?: boolean;
}

interface AdminTicketView {
  id: string;
  shopId: string;
  subject: string;
  category: SupportCategory;
  status: SupportTicketStatus;
  lastMessage: string;
  lastMessageTime: string;
  lastSender: "shop" | "admin" | "system";
  unreadCount: number;
  updatedAt?: string;
}

interface DisplayChatMessage {
  id: string;
  body: string;
  date: string;
  timestamp: string;
  sender: "shop" | "customer" | "admin" | "system";
  senderName?: string;
  senderRole?: string;
  status?: "sent" | "delivered" | "read";
  attachment?: MessageBubbleAttachment;
}

function formatChatDateSeparator(dateStr: string): string {
  if (!dateStr) return "Today";
  const today = new Date().toISOString().split("T")[0];
  if (dateStr === today || dateStr.toLowerCase() === "today") return "Today";

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yestStr = yesterday.toISOString().split("T")[0];
  if (dateStr === yestStr || dateStr.toLowerCase() === "yesterday") return "Yesterday";

  const parsed = new Date(dateStr);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }
  return dateStr;
}

function formatTime(isoString?: string | null): string {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function formatDate(isoString?: string | null): string {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().split("T")[0];
}

function mapToBackendCategory(cat: string): "general" | "wallet" | "delayed_request" | "status_update" {
  const lower = cat.toLowerCase();
  if (lower.includes("wallet") || lower.includes("pay")) return "wallet";
  if (lower.includes("delay") || lower.includes("time")) return "delayed_request";
  if (lower.includes("status") || lower.includes("order")) return "status_update";
  return "general";
}

function ShopMessagesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRequestId = searchParams.get("id");
  const fromUrl = searchParams.get("from");

  const requests = useServiceRequestStore((s) => s.requests);
  const fetchRequests = useServiceRequestStore((s) => s.fetchRequests);
  const loadingRequests = useServiceRequestStore((s) => s.loading);
  const shop = useShopStore((s) => s.shop);

  const shopIdentifier = shop?.shop_id || shop?.id || "Shop";
  const shopDisplayName = shop?.name || "Thendral Shop";

  // Channel Category Tab: "customers" | "admin"
  const [activeTab, setActiveTab] = useState<"customers" | "admin">("customers");

  // ── Customer Conversations State ──
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");
  const [customerMessages, setCustomerMessages] = useState<DisplayChatMessage[]>([]);
  const [customerInputText, setCustomerInputText] = useState("");
  const [loadingCustomerMessages, setLoadingCustomerMessages] = useState(false);
  const [customerChatUnavailable, setCustomerChatUnavailable] = useState(false);
  const [customerChatError, setCustomerChatError] = useState<string | null>(null);
  const [customerChatHttpCode, setCustomerChatHttpCode] = useState<number | null>(null);
  const [customerCanSend, setCustomerCanSend] = useState(true);
  const [customerSending, setCustomerSending] = useState(false);
  const [customerSendStatus, setCustomerSendStatus] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  // ── Admin Support Conversations State ──
  const [adminTickets, setAdminTickets] = useState<AdminTicketView[]>([]);
  const [selectedAdminTicketId, setSelectedAdminTicketId] = useState<string | null>(null);
  const [adminSearchQuery, setAdminSearchQuery] = useState("");
  const [loadingAdminList, setLoadingAdminList] = useState(true);
  const [adminMessages, setAdminMessages] = useState<DisplayChatMessage[]>([]);
  const [adminInputText, setAdminInputText] = useState("");
  const [loadingAdminMessages, setLoadingAdminMessages] = useState(false);

  // Mobile View Navigation
  const [mobileShowChat, setMobileShowChat] = useState(false);

  // Panels & Modals State
  const [showOrderPanel, setShowOrderPanel] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showOrderDocsPicker, setShowOrderDocsPicker] = useState(false);
  const [showNewTicketModal, setShowNewTicketModal] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<PreviewDocState | null>(null);

  // Pending File Attachments
  const [customerPendingFile, setCustomerPendingFile] = useState<PendingFileState | null>(null);
  const [adminPendingFile, setAdminPendingFile] = useState<PendingFileState | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const messageListRef = useRef<HTMLDivElement | null>(null);
  const customerChatPollBlockedRef = useRef(false);
  const customerSendInFlightRef = useRef(false);
  const loadedCustomerThreadRef = useRef<string | null>(null);
  const loadedAdminTicketRef = useRef<string | null>(null);
  const selectedCustomerIdRef = useRef<string | null>(selectedCustomerId);
  selectedCustomerIdRef.current = selectedCustomerId;

  // ── Mobile Bottom Navigation Toggle ──
  useEffect(() => {
    if (mobileShowChat) {
      document.body.setAttribute("data-hide-bottom-nav", "true");
    } else {
      document.body.removeAttribute("data-hide-bottom-nav");
    }
    return () => {
      document.body.removeAttribute("data-hide-bottom-nav");
    };
  }, [mobileShowChat]);

  useEffect(() => {
    if (!mobileShowChat) return;
    const closeThread = () => setMobileShowChat(false);
    window.addEventListener("tb-chat-thread-back", closeThread);
    return () => window.removeEventListener("tb-chat-thread-back", closeThread);
  }, [mobileShowChat]);

  // Ensure requests are loaded
  useEffect(() => {
    if (shop?.id && requests.length === 0) {
      fetchRequests(shop.id).catch(() => {});
    }
  }, [shop?.id, requests.length, fetchRequests]);

  // ─────────────────────────────────────────────────────────────
  // 1. CUSTOMER CONVERSATIONS LIST (Derived from Service Requests)
  // ─────────────────────────────────────────────────────────────
  const customerConversations = useMemo<CustomerConversationView[]>(() => {
    return requests
      .filter((req) => req.deliveryMode === "online_upload")
      .map((req) => ({
        id: req.id,
        requestId: chatServiceRequestId(req, requests) || "",
        customerName: req.customerName || "Customer",
        customerPhone: req.customerPhone,
        serviceName: req.serviceName || "Service Order",
        amount: req.amount ?? 0,
        status: req.status,
        lastMessage: "",
        lastMessageTime: formatTime(req.createdAt),
        unreadCount: 0,
      }));
  }, [requests]);

  // Auto-select initial or first customer conversation
  useEffect(() => {
    if (initialRequestId) {
      const matchedReq = findRequestByAnyId(requests, initialRequestId);
      const found = customerConversations.find(
        (c) =>
          (matchedReq && c.id === matchedReq.id) ||
          c.id === initialRequestId ||
          c.requestId === initialRequestId ||
          (matchedReq?.batchRequestId && c.requestId === matchedReq.batchRequestId) ||
          sameRequestUuid(c.id, initialRequestId) ||
          (c.requestId ? sameRequestUuid(c.requestId, initialRequestId) : false)
      );
      if (found) {
        setSelectedCustomerId(found.id);
        setActiveTab("customers");
        setMobileShowChat(true);
      }
    } else if (!selectedCustomerId && customerConversations.length > 0) {
      setSelectedCustomerId(customerConversations[0].id);
    }
  }, [initialRequestId, requests, customerConversations, selectedCustomerId]);

  const activeCustomerConversation = useMemo(() => {
    return customerConversations.find((c) => c.id === selectedCustomerId) || null;
  }, [customerConversations, selectedCustomerId]);

  const activeRequest = useMemo(() => {
    if (!activeCustomerConversation) return null;
    return requests.find((r) => r.id === activeCustomerConversation.id) || null;
  }, [requests, activeCustomerConversation]);

  // Development-only diagnostic logging for Send button disabled state
  useEffect(() => {
    if (!activeRequest) return;
    const computedChatRequestId = chatServiceRequestId(activeRequest, requests);
    console.log("[ShopChatDebug] Selected Conversation State:", {
      "request.id": activeRequest.id,
      "request.batchRequestId": activeRequest.batchRequestId,
      "request.detailId": activeRequest.detailId,
      "chatServiceRequestId(request, requests)": computedChatRequestId,
      customerCanSend,
      customerChatUnavailable,
      customerChatHttpCode,
      deliveryMode: activeRequest.deliveryMode,
      sendButtonDisabled:
        !customerCanSend ||
        customerSending ||
        customerChatUnavailable ||
        customerChatHttpCode === 401,
      missingReason: !computedChatRequestId ? chatServiceRequestIdMissingReason(activeRequest) : null,
    });
  }, [
    activeRequest,
    requests,
    customerCanSend,
    customerChatUnavailable,
    customerChatHttpCode,
    customerSending,
  ]);

  // ─────────────────────────────────────────────────────────────
  // 2. FETCH ADMIN SUPPORT CONVERSATIONS (Live Backend)
  // ─────────────────────────────────────────────────────────────
  const loadAdminConversations = useCallback(async () => {
    try {
      const res = await fetchShopInbox();
      if (res?.success && Array.isArray(res.data)) {
        const mapped: AdminTicketView[] = res.data.map((c: ShopConversationItem) => ({
          id: c.id,
          shopId: c.shop_id || "",
          subject: c.subject || "Admin Support Desk",
          category: (c.subject?.toLowerCase().includes("wallet") ? "wallet" : "general") as SupportCategory,
          status: (c.status || "open") as SupportTicketStatus,
          lastMessage: c.last_message_preview || c.description || "Conversation with Admin",
          lastMessageTime: formatTime(c.last_message_at),
          lastSender: c.last_sender_role === "shop" ? "shop" : "admin",
          unreadCount: c.shop_unread_count || c.unread_count || 0,
          updatedAt: c.updated_at || c.created_at,
        }));
        setAdminTickets(mapped);

        if (!selectedAdminTicketId && mapped.length > 0) {
          setSelectedAdminTicketId(mapped[0].id);
        }
      }
    } catch (err: unknown) {
      console.warn("Failed to load admin support conversations:", err);
    } finally {
      setLoadingAdminList(false);
    }
  }, [selectedAdminTicketId]);

  const loadAdminUnread = useCallback(async () => {
    try {
      await fetchShopInboxUnread();
    } catch {
      // Unread-count is Admin-only. A 404 must not affect Customer Chat.
    }
  }, []);

  const loadAdminInbox = useCallback(async () => {
    await Promise.all([loadAdminConversations(), loadAdminUnread()]);
  }, [loadAdminConversations, loadAdminUnread]);

  useEffect(() => {
    if (activeTab !== "admin") return;
    void loadAdminInbox();
  }, [activeTab, loadAdminInbox]);

  const activeAdminTicket = useMemo(() => {
    return adminTickets.find((t) => t.id === selectedAdminTicketId) || null;
  }, [adminTickets, selectedAdminTicketId]);

  // ─────────────────────────────────────────────────────────────
  // 3. FETCH ACTIVE CUSTOMER MESSAGES
  // ─────────────────────────────────────────────────────────────
  const loadCustomerMessages = useCallback(async (opts?: { silent?: boolean }) => {
    if (!activeCustomerConversation) return;
    if (activeRequest && activeRequest.deliveryMode !== "online_upload") {
      customerChatPollBlockedRef.current = true;
      setCustomerMessages([]);
      setCustomerCanSend(false);
      setCustomerChatError("Customer chat is only available for Online Upload orders.");
      setLoadingCustomerMessages(false);
      return;
    }
    const selectedId = activeCustomerConversation.id;
    const requestId = chatServiceRequestId(activeRequest, useServiceRequestStore.getState().requests);
    if (!requestId) {
      customerChatPollBlockedRef.current = true;
      setCustomerMessages([]);
      setCustomerCanSend(false);
      setCustomerChatUnavailable(false);
      setCustomerChatHttpCode(null);
      setCustomerChatError(chatServiceRequestIdMissingReason(activeRequest));
      setLoadingCustomerMessages(false);
      return;
    }
    if (!opts?.silent) setLoadingCustomerMessages(true);
    try {
      const res = await getServiceRequestChatMessages(requestId);
      const thread = parseCustomerChatThread(res);
      if (selectedCustomerIdRef.current !== selectedId) return;
      if (activeRequest) {
        const storeRequests = useServiceRequestStore.getState().requests;
        const confirmedId = applyChatGetRequestId(
          activeRequest,
          requestId,
          thread.request_id,
          storeRequests,
        );
        if (confirmedId && confirmedId !== (activeRequest.batchRequestId || "").trim()) {
          useServiceRequestStore.getState().updateLocalRequest(activeRequest.id, (row) => {
            if (row.id !== selectedId && row.queueId !== selectedId) return row;
            const mapped = applyChatGetRequestId(row, requestId, thread.request_id, storeRequests);
            return mapped ? { ...row, batchRequestId: mapped } : row;
          });
        }
      }
      customerChatPollBlockedRef.current = false;
      setCustomerChatUnavailable(false);
      setCustomerChatError(null);
      setCustomerChatHttpCode(null);
      setCustomerCanSend(thread.can_send !== false);
      const mapped: DisplayChatMessage[] = thread.messages
        .filter((m) => m.message.trim() || m.attachment_url)
        .map((m, index) => {
          let bodyText = m.message;
          let attachment: MessageBubbleAttachment | undefined = undefined;
          if (m.attachment_url) {
            const isPdf =
              /\.pdf$/i.test(m.attachment_url) ||
              /\.pdf$/i.test(m.attachment_name || "");
            attachment = {
              name: m.attachment_name || (isPdf ? "Document.pdf" : "Image.png"),
              url: m.attachment_url,
              type: isPdf ? ("pdf" as const) : ("image" as const),
            };
          } else if (m.message) {
            // Check if message text has an [Attached: ...] pattern
            const attachMatch = m.message.match(/\[Attached:\s*(.+?)(?:\s*\(([^)]+)\))?\]/i);
            if (attachMatch) {
              const fileName = attachMatch[1].trim();
              const size = attachMatch[2]?.trim();
              const isPdf = /\.pdf$/i.test(fileName);
              attachment = {
                name: fileName,
                url: "#",
                type: isPdf ? ("pdf" as const) : ("image" as const),
                size,
              };
              bodyText = m.message.replace(/\[Attached:\s*(.+?)(?:\s*\(([^)]+)\))?\]/gi, "").trim();
            }
          }

          return {
            id: m.id || `row-${index}`,
            body: bodyText,
            date: formatDate(m.created_at || null),
            timestamp: formatTime(m.created_at || null),
            sender: m.sender_role === "shop" ? "shop" : "customer",
            status: m.sender_role === "shop" ? "sent" : undefined,
            attachment,
          };
        });
      setCustomerMessages(mapped);
    } catch (err: unknown) {
      const status = chatHttpStatus(err);
      if (status === 404) {
        // Deployed backend returns 404 when no messages exist yet for this request_id.
        // Treat as an empty conversation so the merchant can send the first message.
        customerChatPollBlockedRef.current = false;
        setCustomerChatHttpCode(null);
        setCustomerChatUnavailable(false);
        setCustomerChatError(null);
        setCustomerCanSend(true);
        setCustomerMessages([]);
      } else {
        customerChatPollBlockedRef.current = status === 401;
        setCustomerChatHttpCode(status);
        setCustomerChatUnavailable(false);
        setCustomerChatError(customerChatErrorMessage(err, "Failed to load customer messages"));
      }
    } finally {
      setLoadingCustomerMessages(false);
    }
  }, [activeCustomerConversation, activeRequest]);

  useEffect(() => {
    if (activeTab !== "customers" || !selectedCustomerId) return;
    const switchedConversation = Boolean(
      loadedCustomerThreadRef.current && loadedCustomerThreadRef.current !== selectedCustomerId
    );
    loadedCustomerThreadRef.current = selectedCustomerId;
    customerChatPollBlockedRef.current = false;
    setCustomerChatUnavailable(false);
    setCustomerChatError(null);
    setCustomerChatHttpCode(null);
    setCustomerSendStatus(null);
    if (switchedConversation) {
      setShowAttachMenu(false);
      setShowOrderDocsPicker(false);
      setCustomerPendingFile((current) => {
        if (current?.url?.startsWith("blob:")) URL.revokeObjectURL(current.url);
        return null;
      });
    }
    void loadCustomerMessages();
  }, [activeTab, selectedCustomerId, loadCustomerMessages]);

  // ─────────────────────────────────────────────────────────────
  // 4. FETCH ACTIVE ADMIN MESSAGES
  // ─────────────────────────────────────────────────────────────
  const loadAdminMessages = useCallback(async () => {
    if (!selectedAdminTicketId) return;
    setLoadingAdminMessages(true);
    try {
      const res = await fetchShopInboxMessages(selectedAdminTicketId);
      if (res?.success && Array.isArray(res.data)) {
        const mapped: DisplayChatMessage[] = res.data.map((m: ShopMessageItem) => {
          let attachment: MessageBubbleAttachment | undefined = undefined;
          if (m.attachment_url) {
            const isPdf =
              /\.pdf$/i.test(m.attachment_url) ||
              /\.pdf$/i.test(m.attachment_name || "");
            attachment = {
              name: m.attachment_name || (isPdf ? "Document.pdf" : "Image.png"),
              url: m.attachment_url,
              type: isPdf ? ("pdf" as const) : ("image" as const),
            };
          }
          return {
            id: m.id,
            body: m.body || m.message || "",
            date: formatDate(m.created_at),
            timestamp: formatTime(m.created_at),
            sender: m.sender_role === "shop" ? "shop" : "admin",
            senderRole: m.sender_role === "shop" ? "Shop Merchant" : "Admin Operations Desk",
            status: m.read_at ? "read" : "delivered",
            attachment,
          };
        });
        setAdminMessages(mapped);

        // Mark as read on backend if there were unread messages
        if (activeAdminTicket && activeAdminTicket.unreadCount > 0) {
          markShopInboxRead(selectedAdminTicketId)
            .then(() => loadAdminConversations())
            .catch(() => {});
        }
      }
    } catch (err: unknown) {
      console.warn("Failed to load admin inbox messages:", err);
    } finally {
      setLoadingAdminMessages(false);
    }
  }, [selectedAdminTicketId, activeAdminTicket, loadAdminConversations]);

  useEffect(() => {
    if (activeTab !== "admin" || !selectedAdminTicketId) return;
    const switchedTicket = Boolean(
      loadedAdminTicketRef.current && loadedAdminTicketRef.current !== selectedAdminTicketId
    );
    loadedAdminTicketRef.current = selectedAdminTicketId;
    if (switchedTicket) {
      setAdminPendingFile((current) => {
        if (current?.url?.startsWith("blob:")) URL.revokeObjectURL(current.url);
        return null;
      });
    }
    void loadAdminMessages();
  }, [activeTab, selectedAdminTicketId, loadAdminMessages]);

  // ─────────────────────────────────────────────────────────────
  // 5. CONTROLLED POLLING (When tab is active and not 404)
  // ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const interval = setInterval(() => {
      if (activeTab === "admin") {
        void loadAdminInbox();
        if (selectedAdminTicketId) {
          loadAdminMessages();
        }
      } else if (
        activeTab === "customers" &&
        activeCustomerConversation &&
        !customerChatPollBlockedRef.current
      ) {
        void loadCustomerMessages({ silent: true });
      }
    }, 6000);

    return () => clearInterval(interval);
  }, [
    activeTab,
    selectedAdminTicketId,
    customerChatUnavailable,
    activeCustomerConversation,
    loadAdminInbox,
    loadAdminMessages,
    loadCustomerMessages,
  ]);

  // Auto-scroll
  const scrollToBottom = useCallback(() => {
    const list = messageListRef.current;
    if (list) {
      list.scrollTop = list.scrollHeight;
      return;
    }
    messagesEndRef.current?.scrollIntoView({ block: "end" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [customerMessages, adminMessages, scrollToBottom]);

  useEffect(() => {
    const root = document.documentElement;
    const keepLatestVisible = () => {
      const overlap = Number.parseFloat(getComputedStyle(root).getPropertyValue("--tb-keyboard-overlap")) || 0;
      if (overlap > 0) scrollToBottom();
    };
    const observer = new MutationObserver(keepLatestVisible);
    observer.observe(root, { attributes: true, attributeFilter: ["style"] });
    return () => observer.disconnect();
  }, [scrollToBottom]);

  // Filtered Lists & Unread Counts
  const customerUnreadCount = useMemo(() => {
    return customerConversations.reduce((acc, c) => acc + (c.unreadCount || 0), 0);
  }, [customerConversations]);

  const adminUnreadCount = useMemo(() => {
    return adminTickets.reduce((acc, t) => acc + (t.unreadCount || 0), 0);
  }, [adminTickets]);

  const filteredCustomerConversations = useMemo(() => {
    if (!customerSearchQuery.trim()) return customerConversations;
    const q = customerSearchQuery.toLowerCase().trim();
    return customerConversations.filter(
      (c) =>
        c.customerName.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.requestId.toLowerCase().includes(q) ||
        c.serviceName.toLowerCase().includes(q) ||
        c.lastMessage.toLowerCase().includes(q)
    );
  }, [customerConversations, customerSearchQuery]);

  const filteredAdminTickets = useMemo(() => {
    if (!adminSearchQuery.trim()) return adminTickets;
    const q = adminSearchQuery.toLowerCase().trim();
    return adminTickets.filter(
      (t) =>
        t.id.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.lastMessage.toLowerCase().includes(q)
    );
  }, [adminTickets, adminSearchQuery]);

  // Documents attached to current active order
  const orderDocuments = useMemo(() => {
    if (!activeRequest) return [];
    return (activeRequest.documents || []).map((doc, idx) => ({
      id: doc.id || `doc-${idx}`,
      name: doc.label,
      label: doc.label,
      fileName: doc.fileName || doc.label,
      fileSize: doc.fileSize || "Attached File",
      uploadedAt: "Uploaded with order",
      status: "verified" as const,
      type: "other" as const,
      mimeType: (doc.url && /\.pdf$/i.test(doc.url)
        ? "application/pdf"
        : "image/jpeg") as "application/pdf" | "image/jpeg",
      previewUrl:
        doc.url || createSvgDocument(doc.label, [{ label: "Document", value: doc.label }]),
      isPdf: doc.url ? /\.pdf$/i.test(doc.url) : false,
    }));
  }, [activeRequest]);

  // ─────────────────────────────────────────────────────────────
  // 6. MESSAGE SEND DISPATCHERS (Live Backend Integration)
  // ─────────────────────────────────────────────────────────────
  const handleSendCustomerMessage = async (textToSend?: string) => {
    if (!activeCustomerConversation) return;
    if (activeRequest && activeRequest.deliveryMode !== "online_upload") {
      toast.error("Customer chat is only available for Online Upload orders.");
      return;
    }
    if (customerSending || customerSendInFlightRef.current) return;

    const requestId = chatServiceRequestId(activeRequest, useServiceRequestStore.getState().requests);
    if (!requestId) {
      toast.error(chatServiceRequestIdMissingReason(activeRequest));
      return;
    }

    if (!customerCanSend || customerChatUnavailable || customerChatHttpCode === 401) {
      toast.error(customerChatError || "Messaging is disabled for this chat.");
      return;
    }

    const text = (textToSend !== undefined ? textToSend : customerInputText).trim();
    if (!text && !customerPendingFile) {
      return;
    }

    const fileToUpload = customerPendingFile?.file;

    // Build fallback messageText only if there is a pending file without a File object
    let messageText = text;
    if (customerPendingFile && !fileToUpload) {
      const attachInfo = `[Attached: ${customerPendingFile.name} (${customerPendingFile.size})]`;
      messageText = text ? `${text}\n${attachInfo}` : attachInfo;
    }

    customerSendInFlightRef.current = true;
    setCustomerSending(true);
    setCustomerSendStatus(null);
    try {
      await sendServiceRequestChatMessage({
        request_id: requestId,
        message: messageText || undefined,
        attachment: fileToUpload,
      });

      setCustomerInputText("");
      setCustomerPendingFile((current) => {
        if (current?.url?.startsWith("blob:")) URL.revokeObjectURL(current.url);
        return null;
      });
      setShowAttachMenu(false);
      setShowOrderDocsPicker(false);
      setCustomerSendStatus({ kind: "success", text: "Message sent" });
      toast.success("Message sent");
      await loadCustomerMessages({ silent: true });
    } catch (err: unknown) {
      const status = chatHttpStatus(err);
      setCustomerChatHttpCode(status);
      setCustomerChatUnavailable(status === 404);
      customerChatPollBlockedRef.current = status === 401 || status === 404;
      const errorMsg = customerChatErrorMessage(err, "Failed to send message");
      setCustomerSendStatus({ kind: "error", text: errorMsg });
      setCustomerChatError(errorMsg);
      toast.error(errorMsg);
    } finally {
      customerSendInFlightRef.current = false;
      setCustomerSending(false);
    }
  };

  const handleSendAdminMessage = async () => {
    if (!selectedAdminTicketId) return;
    const text = adminInputText.trim();
    if (!text && !adminPendingFile) return;

    const attachmentUrl = adminPendingFile?.url && !adminPendingFile.url.startsWith("blob:")
      ? adminPendingFile.url
      : undefined;
    const messageText = text || (adminPendingFile ? `[Attached: ${adminPendingFile.name}]` : "");

    try {
      await sendShopInboxReply(selectedAdminTicketId, {
        message: messageText,
        attachment_name: adminPendingFile?.name,
        attachment_url: attachmentUrl,
      });

      setAdminInputText("");
      setAdminPendingFile(null);
      await loadAdminMessages();
      await loadAdminConversations();
      toast.success("Reply sent to Admin Support");
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : "Failed to send message to Admin";
      toast.error(errorMsg);
    }
  };

  const handleCreateTicketSubmit = async (params: {
    category: SupportCategory;
    subject: string;
    message: string;
    file: NewTicketFileState | null;
  }) => {
    const fileUrl = params.file?.url && !params.file.url.startsWith("blob:")
      ? params.file.url
      : undefined;
    const descText = params.file
      ? `${params.message.trim()}\n[Attached: ${params.file.name}]`
      : params.message.trim();

    try {
      const res = await startShopConversation({
        shop_id: shop?.id,
        subject: params.subject.trim(),
        description: descText,
        category: mapToBackendCategory(params.category),
        attachment_name: params.file?.name,
        attachment_url: fileUrl,
      });

      toast.success("Support ticket sent to Admin successfully!");
      await loadAdminConversations();

      const resData = (res as { data?: { conversation?: { id?: string }; conversation_id?: string; id?: string; ticket?: { id?: string } } })?.data;
      const createdId = resData?.ticket?.id || resData?.conversation?.id || resData?.conversation_id || resData?.id;

      if (createdId) {
        setSelectedAdminTicketId(createdId);
      }

      setActiveTab("admin");
      setMobileShowChat(true);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : "Failed to create ticket";
      toast.error(errorMsg);
    }
  };

  // Local File Select Handlers
  const rememberPickedFile = async (
    event: React.ChangeEvent<HTMLInputElement>,
    apply: (snapshot: Awaited<ReturnType<typeof snapshotChatAttachment>>) => void,
  ) => {
    const input = event.target;
    const picked = input.files?.[0];
    if (!picked || customerSending || customerSendInFlightRef.current) {
      input.value = "";
      return;
    }
    try {
      const snapshot = await snapshotChatAttachment(picked);
      apply(snapshot);
      setShowAttachMenu(false);
      toast.success(`Attached "${snapshot.name}" (${snapshot.size})`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "This file could not be read.");
    } finally {
      input.value = "";
    }
  };

  const handleCustomerLocalFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    void rememberPickedFile(event, (snapshot) => {
      setCustomerPendingFile((current) => {
        if (current?.url?.startsWith("blob:")) URL.revokeObjectURL(current.url);
        return snapshot;
      });
    });
  };

  const handleAdminLocalFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    void rememberPickedFile(event, (snapshot) => {
      setAdminPendingFile((current) => {
        if (current?.url?.startsWith("blob:")) URL.revokeObjectURL(current.url);
        return snapshot;
      });
    });
  };

  return (
    <div className="messages-viewport h-full w-full flex flex-col overflow-hidden">
      {/* ROOT MESSAGING CARD SHELL */}
      <div className="relative flex h-full w-full overflow-hidden md:rounded-2xl md:border md:border-slate-200/80 bg-white md:shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        
        {/* 1. CONVERSATION SIDEBAR */}
        <aside
          className={`flex flex-col border-r border-slate-200/80 bg-white transition-all dark:border-slate-800 dark:bg-slate-900 ${
            mobileShowChat
              ? "hidden md:flex md:w-[320px] lg:w-[350px] xl:w-[370px] shrink-0"
              : "flex w-full md:w-[320px] lg:w-[350px] xl:w-[370px] shrink-0"
          }`}
        >
          {/* MOBILE SIDEBAR SEARCH & CONTROLS */}
          <div className="md:hidden shrink-0 border-b border-slate-100 bg-white dark:border-slate-800 dark:bg-slate-900 px-3.5 pt-2 pb-2.5 sticky top-0 z-20">
            {activeTab === "admin" && (
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Admin Support Tickets</span>
                <button
                  type="button"
                  onClick={() => setShowNewTicketModal(true)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#0E63D8] hover:bg-[#0B51B3] px-2.5 py-1 text-xs font-semibold text-white shadow-xs cursor-pointer"
                  title="Contact Admin / New Support Ticket"
                >
                  <FiPlus className="h-3 w-3" />
                  <span>New Ticket</span>
                </button>
              </div>
            )}

            {/* Mobile Pill Search Input */}
            <div className="relative w-full">
              <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={activeTab === "customers" ? customerSearchQuery : adminSearchQuery}
                onChange={(e) =>
                  activeTab === "customers"
                    ? setCustomerSearchQuery(e.target.value)
                    : setAdminSearchQuery(e.target.value)
                }
                placeholder={
                  activeTab === "customers"
                    ? "Search messages, customers, orders..."
                    : "Search tickets, categories, subjects..."
                }
                className="h-10 w-full rounded-full bg-[#EDF2F7] dark:bg-slate-800 pl-10 pr-10 text-xs text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 outline-none transition focus:bg-white dark:focus:bg-slate-700 focus:ring-2 focus:ring-blue-500/20"
              />
              <div className="absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center">
                {(activeTab === "customers" ? customerSearchQuery : adminSearchQuery) ? (
                  <button
                    type="button"
                    onClick={() =>
                      activeTab === "customers"
                        ? setCustomerSearchQuery("")
                        : setAdminSearchQuery("")
                    }
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                    title="Clear search"
                  >
                    <FiX className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <FiMic className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                )}
              </div>
            </div>

            {/* Mobile Segmented Category Tabs (Matching Image 1) */}
            <div className="mt-3">
              <div className="flex items-center rounded-2xl bg-[#EBF2FC] dark:bg-slate-800 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("customers");
                    setMobileShowChat(false);
                  }}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition cursor-pointer min-w-0 ${
                    activeTab === "customers"
                      ? "bg-white dark:bg-slate-900 text-[#0E63D8] shadow-xs"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <span>Customer</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-[#0E63D8] shrink-0" />
                  <span>{customerConversations.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("admin");
                    setMobileShowChat(false);
                  }}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition cursor-pointer min-w-0 ${
                    activeTab === "admin"
                      ? "bg-white dark:bg-slate-900 text-[#0E63D8] shadow-xs font-bold"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <span>Admin Support</span>
                  {adminUnreadCount > 0 && (
                    <span className="rounded-full bg-[#0E63D8] px-1.5 py-0.2 text-[10px] font-bold text-white">
                      {adminUnreadCount}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* DESKTOP SIDEBAR HEADER (Preserved) */}
          <div className="hidden md:flex h-14 shrink-0 items-center justify-between border-b border-blue-100/70 bg-gradient-to-r from-blue-50/90 via-sky-50/40 to-white px-3.5 dark:border-slate-800 dark:from-slate-900 dark:to-slate-800">
            <div className="flex items-center gap-2">
              <div className="flex h-7.5 w-7.5 items-center justify-center rounded-lg bg-gradient-to-br from-[#1677FF] to-[#0E63D8] text-white shadow-xs">
                <FiSend className="h-3.5 w-3.5 rotate-12" />
              </div>
              <h1 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                Shop Messages
              </h1>
            </div>

            <div className="flex items-center gap-1">
              {activeTab === "admin" && (
                <button
                  type="button"
                  onClick={() => setShowNewTicketModal(true)}
                  className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#1677FF] to-[#0E63D8] px-2.5 py-1 text-xs font-semibold text-white shadow-xs hover:opacity-95 transition cursor-pointer"
                  title="Contact Admin / New Support Ticket"
                >
                  <FiPlus className="h-3.5 w-3.5" />
                  <span>Ticket</span>
                </button>
              )}

              <button
                type="button"
                onClick={
                  activeTab === "customers"
                    ? () => void loadCustomerMessages()
                    : () => void loadAdminInbox()
                }
                title="Refresh conversations"
                className="inline-flex h-7.5 w-7.5 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-[#1677FF] hover:shadow-2xs dark:text-slate-400 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <FiRefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* DESKTOP SEGMENTED CATEGORY TABS (Preserved) */}
          <div className="hidden md:block shrink-0 border-b border-blue-50 bg-gradient-to-b from-blue-50/30 to-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center rounded-xl bg-slate-100/90 p-1 dark:bg-slate-800/90">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("customers");
                  setMobileShowChat(false);
                }}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer min-w-0 ${
                  activeTab === "customers"
                    ? "bg-gradient-to-r from-[#1677FF] to-[#0E63D8] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                <FiUsers className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Customer Chats</span>
                {customerUnreadCount > 0 && (
                  <span
                    className={`shrink-0 rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                      activeTab === "customers"
                        ? "bg-white text-[#1677FF]"
                        : "bg-[#1677FF] text-white"
                    }`}
                  >
                    {customerUnreadCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab("admin");
                  setMobileShowChat(false);
                }}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer min-w-0 ${
                  activeTab === "admin"
                    ? "bg-gradient-to-r from-[#1677FF] to-[#0E63D8] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                <FiShield className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Admin Support</span>
                {adminUnreadCount > 0 && (
                  <span
                    className={`shrink-0 rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                      activeTab === "admin"
                        ? "bg-white text-[#1677FF]"
                        : "bg-[#1677FF] text-white"
                    }`}
                  >
                    {adminUnreadCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* DESKTOP SEARCH FIELD (Preserved) */}
          <div className="hidden md:block shrink-0 border-b border-blue-50/80 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
            <div className="relative w-full">
              <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={activeTab === "customers" ? customerSearchQuery : adminSearchQuery}
                onChange={(e) =>
                  activeTab === "customers"
                    ? setCustomerSearchQuery(e.target.value)
                    : setAdminSearchQuery(e.target.value)
                }
                placeholder={
                  activeTab === "customers"
                    ? "Search customers, orders, services..."
                    : "Search tickets, categories, subjects..."
                }
                className="h-9 min-h-[36px] sm:h-8.5 w-full rounded-xl border border-blue-100 bg-blue-50/30 pl-8.5 pr-7 text-base sm:text-xs text-slate-900 outline-none transition focus:border-[#1677FF] focus:bg-white focus:ring-2 focus:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white shadow-2xs"
              />
              {(activeTab === "customers" ? customerSearchQuery : adminSearchQuery) && (
                <button
                  type="button"
                  onClick={() =>
                    activeTab === "customers"
                      ? setCustomerSearchQuery("")
                      : setAdminSearchQuery("")
                  }
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 cursor-pointer"
                  title="Clear search"
                >
                  <FiX className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          {/* CONVERSATION LIST */}
          <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar py-1">
            {/* A. CUSTOMER CONVERSATIONS */}
            {activeTab === "customers" && (
              <>
                {loadingRequests && requests.length === 0 ? (
                  <div className="space-y-2 p-3">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="flex items-center gap-2.5 animate-pulse p-2">
                        <div className="h-10 w-10 rounded-full bg-slate-200 dark:bg-slate-800 shrink-0" />
                        <div className="flex-1 space-y-1.5">
                          <div className="h-3 w-3/5 rounded bg-slate-200 dark:bg-slate-800" />
                          <div className="h-2.5 w-4/5 rounded bg-slate-100 dark:bg-slate-800" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : filteredCustomerConversations.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-blue-50 text-[#0E63D8] dark:bg-slate-800 dark:text-blue-400">
                      <FiUsers className="h-5 w-5" />
                    </div>
                    <p className="font-bold text-slate-700 dark:text-slate-300">
                      No customer chats found
                    </p>
                    <p className="mt-1 leading-relaxed text-slate-400 max-w-xs mx-auto">
                      {customerSearchQuery
                        ? "No matching customer chats for that search query."
                        : "Customer bookings and inquiries with chat enabled will appear here."}
                    </p>
                  </div>
                ) : (
                  filteredCustomerConversations.map((conv) => (
                    <ConversationListItem
                      key={conv.id}
                      kind="customer"
                      id={conv.id}
                      customerName={conv.customerName}
                      orderId={conv.requestId}
                      serviceName={conv.serviceName}
                      status={conv.status}
                      time={
                        conv.id === activeCustomerConversation?.id && customerMessages.length > 0
                          ? customerMessages[customerMessages.length - 1].timestamp || conv.lastMessageTime
                          : conv.lastMessageTime
                      }
                      lastMessage={
                        conv.id === activeCustomerConversation?.id && customerMessages.length > 0
                          ? customerMessages[customerMessages.length - 1].body ||
                            (customerMessages[customerMessages.length - 1].attachment ? "📎 Attachment" : "")
                          : conv.lastMessage
                      }
                      lastSender={
                        conv.id === activeCustomerConversation?.id && customerMessages.length > 0
                          ? customerMessages[customerMessages.length - 1].sender === "shop"
                            ? "shop"
                            : "customer"
                          : conv.lastSender
                      }
                      isOnline={conv.isOnline}
                      unreadCount={conv.unreadCount}
                      isSelected={conv.id === selectedCustomerId}
                      onClick={() => {
                        setSelectedCustomerId(conv.id);
                        setMobileShowChat(true);
                      }}
                    />
                  ))
                )}
              </>
            )}

            {/* B. ADMIN SUPPORT TICKETS */}
            {activeTab === "admin" && (
              <>
                {loadingAdminList ? (
                  <div className="space-y-2 p-3">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="flex items-center gap-2.5 animate-pulse p-2">
                        <div className="h-10 w-10 rounded-xl bg-slate-200 dark:bg-slate-800 shrink-0" />
                        <div className="flex-1 space-y-1.5">
                          <div className="h-3 w-3/5 rounded bg-slate-200 dark:bg-slate-800" />
                          <div className="h-2.5 w-4/5 rounded bg-slate-100 dark:bg-slate-800" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : filteredAdminTickets.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-blue-50 text-[#0E63D8] dark:bg-slate-800 dark:text-blue-400">
                      <FiShield className="h-5 w-5" />
                    </div>
                    <p className="font-bold text-slate-700 dark:text-slate-300">
                      No support tickets found
                    </p>
                    <p className="mt-1 leading-relaxed text-slate-400 max-w-xs mx-auto">
                      {adminSearchQuery
                        ? "No matching tickets for that search query."
                        : "Contact Thendral Booking Admin Support regarding wallet, orders, or assistance."}
                    </p>
                    {!adminSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setShowNewTicketModal(true)}
                        className="mt-3.5 inline-flex items-center gap-1.5 rounded-lg bg-[#0E63D8] hover:bg-[#0B51B3] px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition active:scale-95 cursor-pointer"
                      >
                        <FiPlus className="h-3.5 w-3.5" />
                        <span>Create Support Ticket</span>
                      </button>
                    )}
                  </div>
                ) : (
                  filteredAdminTickets.map((ticket) => (
                    <ConversationListItem
                      key={ticket.id}
                      kind="admin"
                      id={ticket.id}
                      ticketId={ticket.id}
                      subject={ticket.subject}
                      category={ticket.category}
                      status={ticket.status}
                      time={ticket.lastMessageTime}
                      lastMessage={ticket.lastMessage}
                      lastSender={ticket.lastSender}
                      unreadCount={ticket.unreadCount}
                      isSelected={ticket.id === selectedAdminTicketId}
                      onClick={() => {
                        setSelectedAdminTicketId(ticket.id);
                        setMobileShowChat(true);
                      }}
                    />
                  ))
                )}
              </>
            )}
          </div>

          {/* Mobile Floating Action Button (FAB) for Admin Tickets */}
          {!mobileShowChat && activeTab === "admin" && (
            <button
              type="button"
              onClick={() => setShowNewTicketModal(true)}
              aria-label="New support ticket"
              className="md:hidden fixed right-4 bottom-20 z-30 flex h-12 w-12 items-center justify-center rounded-full bg-[#0E63D8] text-white shadow-xl hover:bg-blue-700 active:scale-95 transition cursor-pointer"
            >
              <FiPlus className="h-6 w-6" />
            </button>
          )}
        </aside>

        {/* 2. ACTIVE CHAT CANVAS */}
        <section
          data-chat-thread={mobileShowChat ? "open" : undefined}
          className={`flex flex-1 flex-col overflow-hidden bg-gradient-to-b from-[#F5F8FC] via-[#F8FAFC] to-[#EFF6FF] dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 ${
            !mobileShowChat ? "hidden md:flex" : "flex"
          }`}
        >
          {/* A. CUSTOMER CHAT HEADER */}
          {activeTab === "customers" && activeCustomerConversation && (
            <>
              <ChatHeader
                kind="customer"
                customerName={activeCustomerConversation.customerName}
                customerPhone={activeCustomerConversation.customerPhone}
                orderId={activeCustomerConversation.requestId}
                serviceName={activeCustomerConversation.serviceName}
                isOnline={activeCustomerConversation.isOnline}
                showOrderPanel={showOrderPanel}
                onBack={() => setMobileShowChat(false)}
                onToggleOrderPanel={() => setShowOrderPanel(!showOrderPanel)}
                fromUrl={fromUrl}
                onBackToSource={() => {
                  if (fromUrl) {
                    router.push(fromUrl);
                  }
                }}
              />

              {/* Order Info Sub-header Banner (Visible on mobile & desktop matching Image 2) */}
              <div
                onClick={() => setShowOrderPanel(!showOrderPanel)}
                className="flex shrink-0 items-center justify-between gap-2 border-b border-blue-100/70 bg-[#EBF3FE] dark:border-slate-800 dark:bg-slate-800 px-3 py-1 sm:py-1.5 text-[11px] sm:text-xs transition cursor-pointer hover:bg-blue-100/60 dark:hover:bg-slate-800 z-10"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <FiFileText className="h-3.5 w-3.5 shrink-0 text-[#0E63D8] dark:text-blue-400" />
                  <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                    {activeCustomerConversation.serviceName || "Service"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {activeCustomerConversation.amount > 0 && (
                    <span className="rounded-md bg-[#22C55E] px-1.5 py-0.5 text-[10px] sm:text-[11px] font-bold text-white shadow-2xs">
                      ₹{activeCustomerConversation.amount} Paid
                    </span>
                  )}
                  {activeCustomerConversation.status && (
                    <span className="inline-flex items-center gap-0.5 rounded-md bg-[#E0EDFF] dark:bg-blue-950/60 px-1.5 py-0.5 text-[10px] sm:text-[11px] font-bold text-[#0E63D8] dark:text-blue-400">
                      {activeCustomerConversation.status}
                      <FiChevronRight className="h-3 w-3" />
                    </span>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Fallback Customer Chat Header when loading or none selected */}
          {activeTab === "customers" && !activeCustomerConversation && (
            <div className="shrink-0 min-h-[50px] sm:min-h-[54px] md:h-15 flex items-center gap-2 border-b border-blue-100/70 bg-white dark:border-slate-800 dark:bg-slate-900 px-3 sm:px-3.5 py-1.5 sm:py-2 pt-[calc(var(--tb-safe-top,0px)+8px)] md:py-0 md:pt-0 z-20 sticky top-0">
              <button
                type="button"
                onClick={() => setMobileShowChat(false)}
                className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 hover:text-[#0E63D8] active:scale-95 md:hidden cursor-pointer shrink-0"
                title="Back to conversation list"
              >
                <FiArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
              <div className="flex h-8 w-8 sm:h-9.5 sm:w-9.5 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/60 text-[#0E63D8] text-xs sm:text-sm font-bold shadow-2xs shrink-0">
                C
              </div>
              <h2 className="truncate text-xs sm:text-sm md:text-base font-bold text-slate-900 dark:text-white">
                Customer
              </h2>
            </div>
          )}

          {/* B. ADMIN SUPPORT CHAT HEADER */}
          {activeTab === "admin" && activeAdminTicket && (
            <ChatHeader
              kind="admin"
              ticketId={activeAdminTicket.id}
              subject={activeAdminTicket.subject}
              category={activeAdminTicket.category}
              status={activeAdminTicket.status}
              shopIdentifier={shopIdentifier}
              shopDisplayName={shopDisplayName}
              onBack={() => setMobileShowChat(false)}
              fromUrl={fromUrl}
              onBackToSource={() => {
                if (fromUrl) {
                  router.push(fromUrl);
                }
              }}
            />
          )}

          {/* Fallback Admin Support Chat Header when loading or none selected */}
          {activeTab === "admin" && !activeAdminTicket && (
            <div className="shrink-0 min-h-[50px] sm:min-h-[54px] md:h-15 flex items-center gap-2 border-b border-blue-100/70 bg-white dark:border-slate-800 dark:bg-slate-900 px-3 sm:px-3.5 py-1.5 sm:py-2 pt-[calc(var(--tb-safe-top,0px)+8px)] md:py-0 md:pt-0 z-20 sticky top-0">
              <button
                type="button"
                onClick={() => setMobileShowChat(false)}
                className="inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 hover:text-[#0E63D8] active:scale-95 md:hidden cursor-pointer shrink-0"
                title="Back to tickets list"
              >
                <FiArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
              <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-[#1677FF] to-[#3B82F6] text-white shadow-2xs shrink-0">
                <FiShield className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
              </div>
              <h2 className="truncate text-xs sm:text-sm md:text-base font-bold text-slate-900 dark:text-white">
                Admin Support
              </h2>
            </div>
          )}

          {/* Status banner when customer chat is 404 */}
          {activeTab === "customers" && (customerChatError || customerSendStatus) && (
            <div
              className={`shrink-0 flex items-center gap-2 border-b px-4 py-2 text-xs ${
                customerChatError || customerSendStatus?.kind === "error"
                  ? "border-amber-200 bg-amber-50/90 text-amber-850 dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-300"
                  : "border-emerald-200 bg-emerald-50/90 text-emerald-800 dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-300"
              }`}
            >
              <FiAlertCircle className="h-4 w-4 shrink-0" />
              <span>
                {customerChatError || customerSendStatus?.text}
              </span>
              {customerChatError ? (
                <button
                  type="button"
                  onClick={() => void loadCustomerMessages()}
                  className="ml-auto shrink-0 font-semibold underline underline-offset-2"
                >
                  Retry
                </button>
              ) : null}
            </div>
          )}

          {/* MESSAGES HISTORY CANVAS */}
          <div ref={messageListRef} className="flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden no-scrollbar p-2.5 sm:p-4">
            <div className="max-w-4xl mx-auto w-full space-y-2.5 sm:space-y-3">
            {/* Customer Messages */}
            {activeTab === "customers" && (
              <>
                {!activeCustomerConversation ? (
                  <div className="flex h-full min-h-[350px] flex-col items-center justify-center p-8 text-center text-xs text-slate-500">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#0E63D8] dark:bg-slate-800 dark:text-blue-400 shadow-2xs">
                      <FiUsers className="h-7 w-7" />
                    </div>
                    <p className="mt-3.5 text-sm font-bold text-slate-800 dark:text-slate-100">
                      Select a Conversation
                    </p>
                    <p className="mt-1 text-slate-400 max-w-xs leading-relaxed">
                      Choose a customer chat from the list to view order details, service requests, and messages.
                    </p>
                  </div>
                ) : loadingCustomerMessages && customerMessages.length === 0 ? (
                  <div className="space-y-3 py-6 px-2 animate-pulse">
                    <div className="flex justify-start">
                      <div className="h-14 w-3/5 rounded-2xl rounded-tl-xs bg-slate-200/80 dark:bg-slate-800" />
                    </div>
                    <div className="flex justify-end">
                      <div className="h-12 w-2/5 rounded-2xl rounded-tr-xs bg-blue-100/70 dark:bg-blue-950/40" />
                    </div>
                    <div className="flex justify-start">
                      <div className="h-16 w-1/2 rounded-2xl rounded-tl-xs bg-slate-200/80 dark:bg-slate-800" />
                    </div>
                  </div>
                ) : customerChatError ? (
                  <div className="flex h-full min-h-[300px] flex-col items-center justify-center p-8 text-center text-xs text-slate-500">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400 shadow-2xs">
                      <FiAlertCircle className="h-6 w-6" />
                    </div>
                    <p className="mt-3 font-bold text-slate-800 dark:text-slate-200 text-sm">
                      Unable to Load Chat
                    </p>
                    <p className="mt-1 text-slate-500 dark:text-slate-400 max-w-sm">
                      {customerChatError}
                    </p>
                    <button
                      type="button"
                      onClick={() => void loadCustomerMessages()}
                      className="mt-3.5 inline-flex items-center gap-1.5 rounded-lg bg-[#0E63D8] hover:bg-[#0B51B3] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition active:scale-95 cursor-pointer"
                    >
                      <FiRefreshCw className="h-3.5 w-3.5" />
                      <span>Retry</span>
                    </button>
                  </div>
                ) : customerMessages.length === 0 ? (
                  <div className="flex h-full min-h-[300px] flex-col items-center justify-center p-8 text-center text-xs text-slate-500">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#0E63D8] dark:bg-slate-800 dark:text-blue-400 shadow-2xs">
                      <FiSend className="h-5 w-5" />
                    </div>
                    <p className="mt-3 font-bold text-slate-800 dark:text-slate-200 text-sm">
                      No Messages Yet
                    </p>
                    <p className="mt-1 text-slate-400 max-w-sm">
                      Start a conversation with the customer regarding this request.
                    </p>
                  </div>
                ) : (
                  customerMessages.map((msg, index) => {
                    const prevMsg = customerMessages[index - 1];
                    const showDateSep = !prevMsg || prevMsg.date !== msg.date;

                    return (
                      <div key={msg.id} className="space-y-2">
                        {showDateSep && (
                          <div className="my-3.5 sm:my-4 flex items-center justify-center select-none">
                            <span className="inline-flex items-center rounded-full border border-blue-200/80 bg-white/95 px-3.5 py-1 text-[10.5px] sm:text-[11px] font-semibold text-slate-700 shadow-xs backdrop-blur-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                              {formatChatDateSeparator(msg.date)}
                            </span>
                          </div>
                        )}

                        <MessageBubble
                          id={msg.id}
                          body={msg.body}
                          timestamp={msg.timestamp}
                          sender={msg.sender}
                          status={msg.status}
                          attachment={msg.attachment}
                          onPreviewAttachment={(att) =>
                            setPreviewDoc({
                              name: att.name,
                              url: att.url,
                              type: att.type,
                              size: att.size,
                            })
                          }
                        />
                      </div>
                    );
                  })
                )}
              </>
            )}

            {/* Admin Messages */}
            {activeTab === "admin" && (
              <>
                {!activeAdminTicket ? (
                  <div className="flex h-full min-h-[350px] flex-col items-center justify-center p-8 text-center text-xs text-slate-500">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#0E63D8] dark:bg-slate-800 dark:text-blue-400 shadow-2xs">
                      <FiShield className="h-7 w-7" />
                    </div>
                    <p className="mt-3.5 text-sm font-bold text-slate-800 dark:text-slate-100">
                      Thendral Admin Support
                    </p>
                    <p className="mt-1 text-slate-400 max-w-xs leading-relaxed">
                      Select a support ticket from the list or create a new ticket to reach Operations Support.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowNewTicketModal(true)}
                      className="mt-3.5 inline-flex items-center gap-1.5 rounded-lg bg-[#0E63D8] hover:bg-[#0B51B3] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition active:scale-95 cursor-pointer"
                    >
                      <FiPlus className="h-4 w-4" />
                      <span>Create New Ticket</span>
                    </button>
                  </div>
                ) : loadingAdminMessages ? (
                  <div className="space-y-3 py-6 px-2 animate-pulse">
                    <div className="flex justify-start">
                      <div className="h-14 w-3/5 rounded-2xl rounded-tl-xs bg-slate-200/80 dark:bg-slate-800" />
                    </div>
                    <div className="flex justify-end">
                      <div className="h-12 w-2/5 rounded-2xl rounded-tr-xs bg-blue-100/70 dark:bg-blue-950/40" />
                    </div>
                    <div className="flex justify-start">
                      <div className="h-16 w-1/2 rounded-2xl rounded-tl-xs bg-slate-200/80 dark:bg-slate-800" />
                    </div>
                  </div>
                ) : adminMessages.length === 0 ? (
                  <div className="flex h-full min-h-[300px] flex-col items-center justify-center p-8 text-center text-xs text-slate-500">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-[#0E63D8] dark:bg-slate-800 dark:text-blue-400 shadow-2xs">
                      <FiShield className="h-6 w-6" />
                    </div>
                    <p className="mt-3 font-bold text-slate-800 dark:text-slate-200 text-sm">
                      Admin Support Conversation
                    </p>
                    <p className="mt-1 text-slate-400 max-w-xs">
                      Send your message or inquiry directly to Thendral Booking Admin Support.
                    </p>
                  </div>
                ) : (
                  adminMessages.map((msg, index) => {
                    const prevMsg = adminMessages[index - 1];
                    const showDateSep = !prevMsg || prevMsg.date !== msg.date;

                    return (
                      <div key={msg.id} className="space-y-2">
                        {showDateSep && (
                          <div className="my-3.5 sm:my-4 flex items-center justify-center select-none">
                            <span className="inline-flex items-center rounded-full border border-blue-200/80 bg-white/95 px-3.5 py-1 text-[10.5px] sm:text-[11px] font-semibold text-slate-700 shadow-xs backdrop-blur-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                              {formatChatDateSeparator(msg.date)}
                            </span>
                          </div>
                        )}

                        <MessageBubble
                          id={msg.id}
                          body={msg.body}
                          timestamp={msg.timestamp}
                          sender={msg.sender}
                          senderName={msg.senderName}
                          senderRole={msg.senderRole}
                          status={msg.status}
                          attachment={msg.attachment}
                          onPreviewAttachment={(att) =>
                            setPreviewDoc({
                              name: att.name,
                              url: att.url,
                              type: att.type,
                              size: att.size,
                            })
                          }
                        />
                      </div>
                    );
                  })
                )}
              </>
            )}

            <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Quick Action Response Chips (Matching Image 2) */}
          {activeTab === "customers" && activeCustomerConversation && (
            <div data-horizontal-scroll="true" className="shrink-0 bg-transparent px-3 py-1.5 sm:py-2 overflow-x-auto no-scrollbar scroll-smooth overscroll-x-contain touch-pan-x flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setCustomerInputText("Please share OTP for verification")}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 dark:border-slate-800 dark:bg-slate-900 px-3 py-1 text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-2xs hover:border-blue-300 hover:bg-blue-50/80 dark:hover:bg-slate-800 active:scale-95 transition-all shrink-0 cursor-pointer backdrop-blur-xs select-none"
              >
                <span>🔑</span>
                <span>Request 6-digit OTP</span>
              </button>
              <button
                type="button"
                onClick={() => setCustomerInputText("Form accepted. Proceeding with your application.")}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-white/95 dark:border-emerald-900/60 dark:bg-slate-900 px-3 py-1 text-[11px] sm:text-xs font-semibold text-emerald-800 dark:text-emerald-400 shadow-2xs hover:border-emerald-300 hover:bg-emerald-50/80 dark:hover:bg-emerald-950/40 active:scale-95 transition-all shrink-0 cursor-pointer backdrop-blur-xs select-none"
              >
                <span>✅</span>
                <span>Form Accepted</span>
              </button>
              <button
                type="button"
                onClick={() => setCustomerInputText("Please upload the required document for verification.")}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 dark:border-slate-800 dark:bg-slate-900 px-3 py-1 text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-2xs hover:border-blue-300 hover:bg-blue-50/80 dark:hover:bg-slate-800 active:scale-95 transition-all shrink-0 cursor-pointer backdrop-blur-xs select-none"
              >
                <span>📄</span>
                <span>Request Document</span>
              </button>
            </div>
          )}

          {/* CHAT COMPOSER */}
          {activeTab === "customers" ? (
            activeCustomerConversation ? (
              <ChatComposer
                channel="customer"
                inputText={customerInputText}
                onChangeText={setCustomerInputText}
                onSend={() => handleSendCustomerMessage()}
                pendingFile={customerPendingFile}
                onClearPendingFile={() =>
                  setCustomerPendingFile((current) => {
                    if (current?.url?.startsWith("blob:")) URL.revokeObjectURL(current.url);
                    return null;
                  })
                }
                onSelectLocalFile={handleCustomerLocalFileSelect}
                showAttachMenu={showAttachMenu}
                onToggleAttachMenu={() => setShowAttachMenu(!showAttachMenu)}
                onOpenOrderDocsPicker={() => setShowOrderDocsPicker(true)}
                orderDocsCount={orderDocuments.length}
                disabled={
                  !customerCanSend ||
                  customerSending ||
                  customerChatUnavailable ||
                  customerChatHttpCode === 401
                }
                placeholder={
                  !customerCanSend
                    ? "Messaging is disabled for this chat."
                    : customerSending
                    ? "Sending..."
                    : "Message"
                }
              />
            ) : null
          ) : (
            activeAdminTicket ? (
              <ChatComposer
                channel="admin"
                inputText={adminInputText}
                onChangeText={setAdminInputText}
                onSend={() => handleSendAdminMessage()}
                placeholder="Message"
                pendingFile={adminPendingFile}
                onClearPendingFile={() => setAdminPendingFile(null)}
                onSelectLocalFile={handleAdminLocalFileSelect}
              />
            ) : null
          )}
        </section>

        {/* 3. ORDER DETAILS PANEL */}
        {activeTab === "customers" && activeCustomerConversation && (
          <OrderInfoPanel
            open={showOrderPanel}
            onClose={() => setShowOrderPanel(false)}
            orderId={activeCustomerConversation.requestId}
            serviceName={activeCustomerConversation.serviceName}
            customerName={activeCustomerConversation.customerName}
            amount={activeCustomerConversation.amount}
            documents={orderDocuments}
            onPreviewDocument={(doc) =>
              setPreviewDoc({
                name: doc.fileName || doc.label,
                url: doc.previewUrl,
                type: doc.isPdf ? "pdf" : "image",
                size: doc.fileSize,
              })
            }
            onShareDocument={() => {
              toast.error("Chat attachments are not supported by the deployed API.");
            }}
          />
        )}
      </div>

      {/* 4. MODALS */}
      {/* Customer Order Documents Picker Modal */}
      {activeCustomerConversation && (
        <OrderDocumentsPickerModal
          open={showOrderDocsPicker}
          onClose={() => setShowOrderDocsPicker(false)}
          orderId={activeCustomerConversation.requestId}
          documents={orderDocuments}
          onSelectDocument={() => {
            setShowOrderDocsPicker(false);
            toast.error("Chat attachments are not supported by the deployed API.");
          }}
        />
      )}

      {/* Responsive New Admin Support Ticket Modal */}
      <NewAdminTicketModal
        open={showNewTicketModal}
        onClose={() => setShowNewTicketModal(false)}
        shopIdentifier={shopIdentifier}
        shopDisplayName={shopDisplayName}
        onSubmit={handleCreateTicketSubmit}
      />

      {/* Fullscreen Document Preview Modal */}
      <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
    </div>
  );
}

export default function ShopMessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      }
    >
      <ShopMessagesContent />
    </Suspense>
  );
}
