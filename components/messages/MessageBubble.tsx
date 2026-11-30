"use client";

import React, { memo } from "react";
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

export const MessageBubble = memo(function MessageBubble({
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
      <div className="flex justify-center my-3 select-none px-2">
        <div className="min-w-0 max-w-full rounded-xl border border-blue-200/80 bg-blue-50/90 px-3.5 py-1.5 text-center text-[11px] font-medium text-slate-700 shadow-2xs dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300 wrap-anywhere">
          {body}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex w-full min-w-0 ${isShop ? "justify-end" : "justify-start"}`}>
      <div
        className={`group relative min-w-0 max-w-[85%] sm:max-w-[70%] rounded-2xl p-2.5 sm:px-3.5 sm:py-2.5 transition-all ${
          isShop
            ? "rounded-tr-xs bg-gradient-to-br from-[#1677FF] to-[#0E63D8] text-white shadow-xs shadow-blue-500/15"
            : "rounded-tl-xs border border-slate-200/90 bg-white text-slate-900 shadow-2xs dark:border-slate-600 dark:bg-slate-800 dark:text-slate-50"
        }`}
      >
        {/* Optional Sender Role Banner (e.g. for Admin Support Desk) */}
        {!isShop && senderRole && (
          <div className="mb-1.5 flex items-center justify-between gap-2 border-b pb-1 text-[10px] border-slate-200/70 dark:border-slate-700/70">
            <span className="font-semibold text-slate-900 dark:text-white">
              {senderName || "Support Officer"}
            </span>
            <span className="rounded px-1.5 py-0.5 text-[9px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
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
              onPreview={onPreviewAttachment ? () => onPreviewAttachment(attachment) : undefined}
              onDownload={onDownloadAttachment ? () => onDownloadAttachment(attachment) : undefined}
            />
          </div>
        )}

        {/* Message Text */}
        {body && (
          <p className="m-0 whitespace-pre-wrap wrap-anywhere text-[13px] sm:text-[13.5px] leading-normal font-normal">
            {body}
          </p>
        )}

        {/* Timestamp & Status Indicator */}
        <div
          className={`mt-1.5 flex items-center justify-end gap-1 text-[10px] sm:text-[10.5px] select-none font-medium tabular-nums ${
            isShop ? "text-blue-50" : "text-slate-500 dark:text-slate-300"
          }`}
        >
          <span>{timestamp}</span>
          {/* Only show delivery/read indicators when explicitly provided by the API */}
          {isShop && status && (
            <span className="inline-flex items-center ml-0.5">
              {status === "read" ? (
                <span className="font-bold text-emerald-300" title="Read">✓✓</span>
              ) : status === "delivered" ? (
                <span className="font-semibold text-blue-200/90" title="Delivered">✓✓</span>
              ) : status === "sent" ? (
                <span className="font-semibold text-blue-200/85" title="Sent">✓</span>
              ) : null}
            </span>
          )}
        </div>
      </div>
    </div>
  );
});
