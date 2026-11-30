"use client";

/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  FiSend,
  FiPaperclip,
  FiCamera,
  FiMic,
  FiPhone,
  FiX,
  FiCheck,
  FiImage,
  FiInfo,
  FiLock,
  FiFileText,
  FiDownload,
  FiUploadCloud,
} from "react-icons/fi";
import {
  chatHttpStatus,
  customerChatErrorMessage,
  getServiceRequestChatMessages,
  parseCustomerChatThread,
  sendServiceRequestChatMessage,
} from "@/lib/api";
import { ChatAttachment } from "@/types/chat";
import { ServiceRequest, ProvidedDocument } from "@/types/myrequest";
import {
  applyChatGetRequestId,
  chatServiceRequestId,
  chatServiceRequestIdMissingReason,
  useServiceRequestStore,
} from "@/store/request.store";
import toast from "react-hot-toast";
import { snapshotChatAttachment, ChatAttachmentSnapshot } from "@/lib/chatAttachmentFile";

interface Props {
  open: boolean;
  onClose: () => void;
  request: ServiceRequest;
}

interface DrawerChatMessage {
  id: string;
  body: string;
  sender: "shop" | "customer" | "system";
  timestamp: string;
  attachment?: ChatAttachment;
}

const QUICK_ACTIONS = [
  "Please share OTP for verification",
  "Please upload a clearer copy of Aadhaar",
  "Your application is submitted to government portal",
  "Your certificate is ready for collection",
];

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

export default function CustomerChatDrawer({ open, onClose, request }: Props) {
  const [messages, setMessages] = useState<DrawerChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [apiUnavailable, setApiUnavailable] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatHttpCode, setChatHttpCode] = useState<number | null>(null);
  const [canSend, setCanSend] = useState(true);
  const [sendStatus, setSendStatus] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [showOrderDocs, setShowOrderDocs] = useState(false);
  const [pendingFile, setPendingFile] = useState<ChatAttachmentSnapshot | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const pollBlockedRef = useRef(false);
  const sendInFlightRef = useRef(false);
  const storeRequests = useServiceRequestStore((s) => s.requests);

  const isOnlineUpload = request.deliveryMode === "online_upload";
  const isCompleted = request.status === "completed";
  const orderDocs = request.documents || [];
  const chatRequestId = chatServiceRequestId(request, storeRequests);
  // Backend permission only. Missing canonical ID is a mapping error, not can_send: false.
  const permissionDenied = canSend === false;
  const sendBlocked =
    !isOnlineUpload ||
    permissionDenied ||
    apiUnavailable ||
    chatHttpCode === 401 ||
    !chatRequestId;

  const fetchMessages = useCallback(async () => {
    if (request.deliveryMode !== "online_upload") {
      pollBlockedRef.current = true;
      setMessages([]);
      setApiUnavailable(false);
      setChatHttpCode(null);
      setChatError("Customer chat is only available for Online Upload orders.");
      return;
    }
    const requestId = chatServiceRequestId(request, useServiceRequestStore.getState().requests);
    if (!requestId) {
      pollBlockedRef.current = true;
      setMessages([]);
      setApiUnavailable(false);
      setChatHttpCode(null);
      setChatError(chatServiceRequestIdMissingReason(request));
      return;
    }
    try {
      const res = await getServiceRequestChatMessages(requestId);
      const thread = parseCustomerChatThread(res);
      const storeRequests = useServiceRequestStore.getState().requests;
      const confirmedId = applyChatGetRequestId(request, requestId, thread.request_id, storeRequests);
      if (confirmedId && confirmedId !== (request.batchRequestId || "").trim()) {
        useServiceRequestStore.getState().updateLocalRequest(request.id, (row) => {
          if (row.id !== request.id) return row;
          const mapped = applyChatGetRequestId(row, requestId, thread.request_id, storeRequests);
          return mapped ? { ...row, batchRequestId: mapped } : row;
        });
      }
      pollBlockedRef.current = false;
      setApiUnavailable(false);
      setChatError(null);
      setChatHttpCode(null);
      setCanSend(thread.can_send === false ? false : true);
      setMessages(
        thread.messages
          .filter((m) => m.message.trim() || m.attachment_url)
          .map((m, index) => ({
            id: m.id || `row-${index}`,
            body: m.message,
            sender: m.sender_role === "shop" ? "shop" : "customer",
            timestamp: formatTime(m.created_at || null),
            attachment: m.attachment_url
              ? {
                  id: m.id ? `att-${m.id}` : `att-${index}`,
                  name: m.attachment_name || "",
                  type:
                    /\.pdf$/i.test(m.attachment_url) || /\.pdf$/i.test(m.attachment_name || "")
                      ? "pdf"
                      : "image",
                  url: m.attachment_url,
                }
              : undefined,
          }))
      );
    } catch (err: unknown) {
      const status = chatHttpStatus(err);
      if (status === 404) {
        // Deployed backend returns 404 when no messages exist yet for this request_id.
        // Treat as an empty conversation so the merchant can send the first message.
        pollBlockedRef.current = false;
        setChatHttpCode(null);
        setApiUnavailable(false);
        setChatError(null);
        setCanSend(true);
        setMessages([]);
      } else {
        pollBlockedRef.current = status === 401;
        setChatHttpCode(status);
        setApiUnavailable(false);
        setChatError(customerChatErrorMessage(err, "Failed to load chat messages"));
      }
    }
  }, [request]);

  useEffect(() => {
    if (!open) return;
    pollBlockedRef.current = request.deliveryMode !== "online_upload";
    setApiUnavailable(false);
    setChatError(null);
    setChatHttpCode(null);
    setCanSend(true);
    setSendStatus(null);
    setIsLoading(true);
    fetchMessages().finally(() => setIsLoading(false));

    if (request.deliveryMode !== "online_upload") {
      return;
    }

    const interval = setInterval(() => {
      if (!pollBlockedRef.current) {
        void fetchMessages();
      }
    }, 6000);

    return () => clearInterval(interval);
  }, [open, fetchMessages, request.deliveryMode]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (!open) return null;

  const handleSend = async (textToSend?: string) => {
    if (request.deliveryMode !== "online_upload") {
      toast.error("Customer chat is only available for Online Upload orders.");
      return;
    }
    if (isCompleted) {
      toast.error("Order is completed. Chat is in read-only mode.");
      return;
    }
    if (isSending || sendInFlightRef.current) return;

    const requestId = chatServiceRequestId(request, useServiceRequestStore.getState().requests);
    if (!requestId) {
      toast.error(chatServiceRequestIdMissingReason(request));
      return;
    }

    if (permissionDenied || apiUnavailable || chatHttpCode === 401) {
      toast.error(chatError || "Messaging is disabled for this chat.");
      return;
    }

    const text = (textToSend !== undefined ? textToSend : inputText).trim();
    const file = textToSend === undefined ? pendingFile?.file : undefined;
    if (!text && !file) return;

    sendInFlightRef.current = true;
    setIsSending(true);
    setSendStatus(null);
    try {
      await sendServiceRequestChatMessage({
        request_id: requestId,
        message: text || undefined,
        attachment: file,
      });

      setInputText("");
      setPendingFile((current) => {
        if (current?.url.startsWith("blob:")) URL.revokeObjectURL(current.url);
        return null;
      });
      setShowAttachMenu(false);
      setShowOrderDocs(false);
      setSendStatus({ kind: "success", text: "Message sent" });
      toast.success("Message sent");
      await fetchMessages();
    } catch (err: unknown) {
      const status = chatHttpStatus(err);
      setChatHttpCode(status);
      setApiUnavailable(status === 404);
      const errorMsg = customerChatErrorMessage(err, "Failed to send message");
      setSendStatus({ kind: "error", text: errorMsg });
      setChatError(errorMsg);
      toast.error(errorMsg);
    } finally {
      sendInFlightRef.current = false;
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const handleVoiceInput = () => {
    if (typeof window === "undefined") return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast("Voice input is not supported in this browser.", { icon: "🎤" });
      return;
    }
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = "en-US";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      recognition.onresult = (event: any) => {
        const speechResult = event.results?.[0]?.[0]?.transcript;
        if (speechResult) {
          setInputText((prev) => (prev ? `${prev} ${speechResult}` : speechResult));
          toast.success("Voice transcribed");
        }
      };
      recognition.onerror = () => {
        toast.error("Could not capture voice input.");
      };
      recognition.start();
      toast("Listening...", { icon: "🎙️" });
    } catch {
      toast.error("Voice input error.");
    }
  };

  const handleLocalFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file || isSending || sendInFlightRef.current) {
      input.value = "";
      return;
    }

    try {
      const snapshot = await snapshotChatAttachment(file);
      setPendingFile((current) => {
        if (current?.url.startsWith("blob:")) URL.revokeObjectURL(current.url);
        return snapshot;
      });
      setShowAttachMenu(false);
      toast.success(`Attached "${snapshot.name}" (${snapshot.size})`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "This file could not be read.");
    } finally {
      input.value = "";
    }
  };

  const handleShareDoc = (_doc: ProvidedDocument) => {
    toast.error("Chat attachments are not supported by the deployed API.");
    setShowOrderDocs(false);
  };

  const handleDownload = (name: string, url: string) => {
    if (!url || url === "#") {
      toast.error("This document is not available. The link may have expired.");
      return;
    }
    try {
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      toast.error("This document could not be opened.");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-2xs animate-fadeIn"
    >
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl transition-all dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 animate-slideLeft">
        {/* WhatsApp-style Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200/90 bg-[#1677FF] px-4 py-3 text-white dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20 text-sm font-bold text-white shadow-inner">
                {request.customerName.charAt(0).toUpperCase()}
              </div>
              <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#1677FF] bg-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="text-sm font-bold truncate">{request.customerName}</h3>
              </div>
              <p className="text-[11px] text-white/80 truncate">
                {request.serviceName} •{" "}
                <span className="text-emerald-200 font-semibold">
                  {isOnlineUpload ? "Online Upload" : request.serviceName}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {request.customerPhone && (
              <a
                href={`tel:${request.customerPhone}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 transition-colors"
                title={`Call ${request.customerPhone}`}
              >
                <FiPhone className="h-4 w-4" />
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 transition-colors"
              title="Close Chat"
            >
              <FiX className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* API Availability / Status Banner */}
        {chatError || sendStatus?.kind === "error" ? (
          <div className="flex items-center justify-between border-b border-amber-200 bg-amber-50/90 px-3.5 py-2 text-[11px] text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
            <div className="flex items-center gap-2">
              <FiInfo className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>{chatError || sendStatus?.text}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsLoading(messages.length === 0);
                void fetchMessages().finally(() => setIsLoading(false));
              }}
              className="shrink-0 font-semibold underline underline-offset-2"
            >
              Retry
            </button>
          </div>
        ) : sendStatus?.kind === "success" ? (
          <div className="flex items-center justify-between border-b border-emerald-200 bg-emerald-50/90 px-3.5 py-2 text-[11px] text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
            <div className="flex items-center gap-2">
              <FiInfo className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{sendStatus.text}</span>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between border-b border-blue-100 bg-blue-50/70 px-3.5 py-1.5 text-[11px] text-blue-800 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-300">
            <div className="flex items-center gap-2 truncate">
              <FiInfo className="h-3.5 w-3.5 shrink-0 text-[#1677FF]" />
              <span className="truncate">
                Order Chat • Direct communication
              </span>
            </div>
            <span className="font-semibold capitalize text-[#1677FF]">{request.status}</span>
          </div>
        )}

        {/* Chat Message Timeline */}
        <div className="flex-1 overflow-y-auto bg-slate-50/60 p-4 space-y-3 dark:bg-slate-950/60">
          <div className="text-center my-2">
            <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-400 shadow-2xs">
              TODAY
            </span>
          </div>

          {isLoading && messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 gap-2">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#1677FF] border-t-transparent" />
              <span className="text-xs text-slate-400">Loading messages...</span>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
              <div className="h-10 w-10 rounded-full bg-blue-50 flex items-center justify-center text-[#1677FF] dark:bg-slate-800 mb-2">
                <FiSend className="h-5 w-5" />
              </div>
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {chatError ? "Unable to load chat" : "No Messages Yet"}
              </p>
              <p className="text-[11px] text-slate-500 max-w-xs mt-1">
                {chatError
                  ? chatError
                  : "Start communication with the customer regarding this service request."}
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isShop = msg.sender === "shop";
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isShop ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`relative max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-xs ${
                      isShop
                        ? "rounded-tr-xs bg-[#1677FF] text-white"
                        : "rounded-tl-xs border border-slate-200/90 bg-white text-slate-900 dark:border-slate-800 dark:bg-slate-800 dark:text-white"
                    }`}
                  >
                    {/* Attachment if present */}
                    {msg.attachment && (
                      <div
                        className={`mb-1.5 rounded-lg p-2 border flex items-center justify-between gap-2 ${
                          isShop
                            ? "bg-white/10 border-white/20 text-white"
                            : "bg-slate-50 border-slate-200 dark:bg-slate-900"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {msg.attachment.type === "pdf" ? (
                            <FiFileText className="h-4 w-4 shrink-0 text-rose-300" />
                          ) : (
                            <FiImage className="h-4 w-4 shrink-0 text-blue-300" />
                          )}
                          <span className="break-all font-semibold text-[11px]">
                            {msg.attachment.name || "Document"}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDownload(msg.attachment!.name, msg.attachment!.url)}
                          className={`p-1 rounded ${
                            isShop ? "hover:bg-white/20" : "hover:bg-slate-200 dark:hover:bg-slate-700"
                          }`}
                          title="Download file"
                        >
                          <FiDownload className="h-3 w-3" />
                        </button>
                      </div>
                    )}

                    <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                    <div
                      className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                        isShop ? "text-white/75" : "text-slate-400"
                      }`}
                    >
                      <span>{msg.timestamp}</span>
                      {isShop && (
                        <span className="flex items-center text-sky-200" title="Sent">
                          <FiCheck className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Quick Action Suggestion Chips */}
        {!isCompleted && !sendBlocked && (
          <div className="border-t border-slate-100 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {QUICK_ACTIONS.map((chip, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => void handleSend(chip)}
                  disabled={isSending}
                  className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-[#1677FF] hover:bg-blue-50/50 hover:text-[#1677FF] transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-sky-500 disabled:opacity-50"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Order Document Picker Popover */}
        {showOrderDocs && (
          <div className="border-t border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900 max-h-48 overflow-y-auto">
            <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-700 dark:text-slate-300">
              <span>Select Order Document</span>
              <button
                type="button"
                onClick={() => setShowOrderDocs(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <FiX className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-1">
              {orderDocs.length === 0 ? (
                <p className="text-xs text-slate-400 p-2">No documents attached to order</p>
              ) : (
                orderDocs.map((doc, idx) => (
                  <button
                    key={doc.id || idx}
                    type="button"
                    onClick={() => handleShareDoc(doc)}
                    className="w-full flex items-center justify-between rounded-lg p-1.5 text-left text-xs hover:bg-blue-50 hover:text-[#1677FF] dark:hover:bg-slate-800"
                  >
                    <span className="truncate">{doc.label}</span>
                    <span className="text-[10px] text-slate-400">{doc.fileSize || "File"}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {/* Chat Input Bar – Following Reference Design */}
        <div className="relative border-t border-slate-200/90 bg-[#F4F7FB] px-3 py-2 sm:px-4 sm:py-2.5 dark:border-slate-800 dark:bg-slate-900 pb-[max(env(safe-area-inset-bottom,0px),0.6rem)]">
          {showAttachMenu && (
            <div className="absolute bottom-16 left-3 z-50 w-48 rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => {
                  fileInputRef.current?.click();
                  setShowAttachMenu(false);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 hover:bg-blue-50 hover:text-[#1677FF] dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <FiUploadCloud className="h-3.5 w-3.5 text-[#1677FF]" />
                <span>Upload Local File</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowOrderDocs(true);
                  setShowAttachMenu(false);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 hover:bg-blue-50 hover:text-[#1677FF] dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <FiFileText className="h-3.5 w-3.5 text-emerald-600" />
                <span>Order Documents</span>
              </button>
            </div>
          )}

          {isCompleted ? (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-2.5 text-xs text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              <FiLock className="h-4 w-4 shrink-0" />
              <span>Order completed. Chat and documents archived in read-only mode.</span>
            </div>
          ) : (
            <div>
            {pendingFile && (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/80 p-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <div className="flex min-w-0 items-center gap-2">
                  {pendingFile.type === "image" ? (
                    <img src={pendingFile.url} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <FiFileText className="h-4 w-4 shrink-0 text-[#1677FF]" />
                  )}
                  <span className="min-w-0 break-all font-medium">{pendingFile.name}</span>
                  <span className="shrink-0 text-[10px] text-slate-500">({pendingFile.size})</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setPendingFile((current) => {
                      if (current?.url.startsWith("blob:")) URL.revokeObjectURL(current.url);
                      return null;
                    })
                  }
                  className="rounded-md p-1 text-slate-500"
                  title="Remove attachment"
                >
                  <FiX className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf,image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                onChange={handleLocalFile}
                className="hidden"
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                onChange={handleLocalFile}
                className="hidden"
              />

              {/* Rounded Pill Container with Message Input & Inline Actions */}
              <div className="flex flex-1 items-center rounded-full border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-1.5 shadow-2xs gap-2 min-h-[44px] focus-within:border-[#0E63D8] focus-within:ring-2 focus-within:ring-blue-500/15 transition-all">
                <textarea
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={permissionDenied || isSending}
                  placeholder={
                    permissionDenied
                      ? "Messaging is disabled for this chat."
                      : !chatRequestId
                      ? chatError || "Customer chat unavailable..."
                      : "Message"
                  }
                  rows={1}
                  className="flex-1 text-sm bg-transparent outline-none resize-none leading-relaxed no-scrollbar min-h-[22px] max-h-[100px] text-slate-900 dark:text-white placeholder:text-slate-400 py-1"
                />

                {/* Right Icon Actions inside pill: Paperclip, Camera, Mic */}
                <div className="flex items-center gap-2.5 sm:gap-3 text-slate-400 dark:text-slate-500 shrink-0 pr-0.5">
                  <button
                    type="button"
                    disabled={sendBlocked || isSending}
                    onClick={() => setShowAttachMenu((prev) => !prev)}
                    className="hover:text-slate-700 dark:hover:text-slate-300 transition cursor-pointer p-0.5 disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
                    title="Attach Document"
                    aria-label="Attach Document"
                  >
                    <FiPaperclip className="h-5 w-5 stroke-[2]" />
                  </button>
                  <button
                    type="button"
                    disabled={sendBlocked || isSending}
                    onClick={() => cameraInputRef.current?.click()}
                    className="hover:text-slate-700 dark:hover:text-slate-300 transition cursor-pointer p-0.5 disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
                    title="Capture / Select Photo"
                    aria-label="Capture / Select Photo"
                  >
                    <FiCamera className="h-5 w-5 stroke-[2]" />
                  </button>
                  <button
                    type="button"
                    disabled={sendBlocked || isSending}
                    onClick={handleVoiceInput}
                    className="hover:text-slate-700 dark:hover:text-slate-300 transition cursor-pointer p-0.5 disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
                    title="Voice Message"
                    aria-label="Voice Message"
                  >
                    <FiMic className="h-5 w-5 stroke-[2]" />
                  </button>
                </div>
              </div>

              {/* Circular Vibrant Blue Send Button on the right outside pill */}
              <button
                type="button"
                onClick={() => void handleSend()}
                disabled={(!inputText.trim() && !pendingFile) || sendBlocked || isSending}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0E63D8] hover:bg-[#0B51B3] text-white shadow-md active:scale-95 transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                title="Send Message"
                aria-label="Send Message"
              >
                <FiSend className="h-5 w-5 translate-x-[1px]" />
              </button>
            </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
