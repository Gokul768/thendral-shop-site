"use client";

import { AttachmentCard } from "./AttachmentCard";

export interface MessageBubbleAttachment {
  name: string;
  size?: string;
  type: "image" | "pdf" | string;
  url: string;
}

export interface MessageBubbleProps {
  id: string;
  body: string;
  timestamp: string;
  sender: "shop" | "customer" | "admin" | "system";
  senderName?: string;
  senderRole?: string;
  status?: "sent" | "delivered" | "read";
  attachment?: MessageBubbleAttachment;
  onPreviewAttachment?: (att: MessageBubbleAttachment) => void;
  onDownloadAttachment?: (att: MessageBubbleAttachment) => void;
}

export function MessageBubble({
  body,
  timestamp,
  sender,
  senderName,
  senderRole,
  status,
  attachment,
  onPreviewAttachment,
  onDownloadAttachment,
}: MessageBubbleProps) {
  const isShop = sender === "shop";
  const isSystem = sender === "system";

  if (isSystem) {
    return (
      <div className="flex justify-center my-2.5">
        <div className="max-w-md rounded-xl border border-blue-200/60 bg-blue-50/80 px-3.5 py-1.5 text-center text-[11px] font-medium text-slate-600 shadow-2xs dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300">
          {body}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex w-full ${isShop ? "justify-end" : "justify-start"}`}>
      <div
        className={`group relative max-w-[92%] xs:max-w-[85%] sm:max-w-[72%] rounded-2xl p-2.5 sm:p-3 transition-all ${
          isShop
            ? "rounded-tr-xs bg-gradient-to-br from-[#1677FF] via-[#1470F0] to-[#0E63D8] border border-blue-400/25 text-white shadow-sm shadow-blue-500/10"
            : "rounded-tl-xs border border-slate-200/90 bg-white text-slate-850 shadow-2xs dark:border-slate-800 dark:bg-slate-850 dark:text-slate-100"
        }`}
      >
        {/* Optional Sender Role Banner (e.g. for Admin Support Desk) */}
        {!isShop && senderRole && (
          <div className="mb-1 flex items-center justify-between gap-2 border-b pb-1 text-[10px] opacity-85 border-slate-200/60 dark:border-slate-700/60">
            <span className="font-semibold text-slate-900 dark:text-white">{senderName || "Support Officer"}</span>
            <span className="rounded px-1 text-[9px] font-medium bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-300">
              {senderRole}
            </span>
          </div>
        )}

        {/* Attachment Card if present */}
        {attachment && (
          <div className={body ? "mb-2 max-w-full overflow-hidden" : "max-w-full overflow-hidden"}>
            <AttachmentCard
              name={attachment.name}
              size={attachment.size}
              type={attachment.type}
              url={attachment.url}
              variant={isShop ? "chat-sent" : "chat-received"}
              timestamp={!body ? timestamp : undefined}
              onPreview={onPreviewAttachment ? () => onPreviewAttachment(attachment) : undefined}
              onDownload={onDownloadAttachment ? () => onDownloadAttachment(attachment) : undefined}
            />
          </div>
        )}

        {/* Message Text */}
        {body && (
          <p className="whitespace-pre-wrap text-xs sm:text-[13px] leading-relaxed break-words font-normal">
            {body}
          </p>
        )}

        {/* Timestamp & Status Indicator */}
        {(body || isShop) && (
          <div
            className={`mt-1 flex items-center justify-end gap-1 text-[10px] select-none ${
              isShop ? "text-blue-100/90" : "text-slate-400 dark:text-slate-400"
            }`}
          >
            <span className="tabular-nums">{timestamp}</span>
            {isShop && (
              <span className="inline-flex items-center">
                {status === "read" ? (
                  <span className="font-bold text-emerald-300">✓✓</span>
                ) : status === "delivered" ? (
                  <span className="font-semibold text-blue-200/90">✓✓</span>
                ) : (
                  <span className="text-blue-200/80">✓✓</span>
                )}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

