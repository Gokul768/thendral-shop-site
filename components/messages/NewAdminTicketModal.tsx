"use client";

import React, { useRef, useState } from "react";
import { FiPaperclip, FiShield, FiTag, FiX } from "react-icons/fi";
import { SupportCategory } from "@/types/chat";
import toast from "react-hot-toast";
import { snapshotChatAttachment } from "@/lib/chatAttachmentFile";

const SUPPORT_CATEGORIES: SupportCategory[] = [
  "Account / Verification",
  "Wallet / Payments",
  "Orders / Service Requests",
  "Technical Support",
  "General Enquiry",
];

export interface NewTicketFileState {
  name: string;
  size: string;
  type: "image" | "pdf";
  url: string;
}

export interface NewAdminTicketModalProps {
  open: boolean;
  onClose: () => void;
  shopIdentifier: string;
  shopDisplayName: string;
  onSubmit: (params: {
    category: SupportCategory;
    subject: string;
    message: string;
    file: NewTicketFileState | null;
  }) => Promise<void>;
}

export function NewAdminTicketModal({
  open,
  onClose,
  shopIdentifier,
  shopDisplayName,
  onSubmit,
}: NewAdminTicketModalProps) {
  const [category, setCategory] = useState<SupportCategory>("Wallet / Payments");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<NewTicketFileState | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const selected = input.files?.[0];
    if (!selected) {
      input.value = "";
      return;
    }

    try {
      const snapshot = await snapshotChatAttachment(selected);
      setFile({
        name: snapshot.name,
        size: snapshot.size,
        type: snapshot.type,
        url: snapshot.url,
      });
      toast.success(`Attached "${snapshot.name}" (${snapshot.size})`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Please upload an image (PNG, JPG) or PDF document.");
    } finally {
      input.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) {
      toast.error("Please enter a ticket subject.");
      return;
    }
    if (!message.trim()) {
      toast.error("Please describe your issue or query.");
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({ category, subject, message, file });
      onClose();
      setSubject("");
      setMessage("");
      setFile(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200/90 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-in zoom-in-95 duration-150 max-h-[90vh] max-h-[90dvh] flex flex-col overflow-hidden">
        {/* Pinned Modal Header */}
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-100 px-4 sm:px-5 dark:border-slate-800 bg-gradient-to-r from-blue-50/60 to-white dark:from-slate-900 dark:to-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8.5 w-8.5 items-center justify-center rounded-xl bg-gradient-to-tr from-[#1677FF] to-[#3B82F6] text-white shadow-xs shrink-0">
              <FiShield className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                Contact Thendral Admin Support
              </h3>
              <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Direct assistance for operations, wallet, or verification
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0 transition"
            title="Close"
          >
            <FiX className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto no-scrollbar p-4 sm:p-5 space-y-3.5">
          {/* Authenticated Shop Identity Banner */}
          <div className="flex items-center justify-between rounded-xl border border-blue-200/70 bg-blue-50/60 p-2.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300">
            <div className="flex items-center gap-2 min-w-0">
              <FiTag className="h-3.5 w-3.5 text-[#1677FF] shrink-0" />
              <span className="font-semibold text-slate-900 dark:text-white shrink-0">
                Shop:
              </span>
              <span className="truncate">{shopDisplayName}</span>
            </div>
            <span className="font-mono text-[11px] font-bold text-[#1677FF] dark:text-blue-400 shrink-0 ml-2">
              {shopIdentifier}
            </span>
          </div>

          {/* Category Dropdown */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Support Category *
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as SupportCategory)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none transition focus:border-[#1677FF] focus:ring-2 focus:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {SUPPORT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Subject Input */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Subject / Summary *
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Weekly settlement query or Biometric device setup"
              className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-base sm:text-xs text-slate-900 outline-none transition focus:border-[#1677FF] focus:ring-2 focus:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white placeholder:text-slate-400"
              required
            />
          </div>

          {/* Detailed Message */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Detailed Description *
            </label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              placeholder="Explain your issue clearly with relevant order IDs, dates, or error codes..."
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 text-base sm:text-xs text-slate-900 outline-none transition focus:border-[#1677FF] focus:ring-2 focus:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white placeholder:text-slate-400"
              required
            />
          </div>

          {/* Optional Attachment (Strictly isolated from customer files) */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Attach Supporting File (Optional)
            </label>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="application/pdf,.pdf,image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
              className="hidden"
            />

            {file ? (
              <div className="mt-1 flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/70 p-2 text-xs">
                <span className="truncate font-medium">{file.name}</span>
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  className="text-slate-500 hover:text-slate-700 cursor-pointer"
                  title="Remove"
                >
                  <FiX className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-blue-200 bg-blue-50/30 py-2 text-xs font-semibold text-slate-700 hover:border-[#1677FF] hover:bg-blue-50 hover:text-[#1677FF] transition cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                <FiPaperclip className="h-3.5 w-3.5" />
                <span>Upload Screenshot or PDF Document</span>
              </button>
            )}
          </div>
        </form>

        {/* Pinned Modal Footer */}
        <div className="flex shrink-0 items-center justify-end gap-2 px-4 sm:px-5 py-3 border-t border-slate-100 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-900/80">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E63D8] hover:bg-[#0B51B3] px-4 py-2 text-xs font-bold text-white shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? "Creating..." : "Submit Support Request"}
          </button>
        </div>
      </div>
    </div>
  );
}

