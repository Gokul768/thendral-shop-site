"use client";

import React, { useRef } from "react";
import {
  FiCamera,
  FiMic,
  FiPaperclip,
  FiSend,
  FiShield,
  FiX,
} from "react-icons/fi";
import toast from "react-hot-toast";

export interface PendingFileState {
  name: string;
  size: string;
  type: "image" | "pdf";
  url: string;
  file?: File;
}

export interface ChatComposerProps {
  channel: "customer" | "admin";
  inputText: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  placeholder?: string;

  // File Attachment State
  pendingFile: PendingFileState | null;
  onClearPendingFile: () => void;
  onSelectLocalFile: (e: React.ChangeEvent<HTMLInputElement>) => void;

  // Customer-only Order Documents Picker integration
  showAttachMenu?: boolean;
  onToggleAttachMenu?: () => void;
  onOpenOrderDocsPicker?: () => void;
  orderDocsCount?: number;
  disabled?: boolean;
}

export function ChatComposer({
  channel,
  inputText,
  onChangeText,
  onSend,
  placeholder,
  pendingFile,
  onClearPendingFile,
  onSelectLocalFile,
  disabled = false,
}: ChatComposerProps) {
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Auto-grow textarea height from 1 to 4 rows
  React.useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const nextHeight = Math.min(Math.max(el.scrollHeight, 28), 120);
    el.style.height = `${nextHeight}px`;
  }, [inputText]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (disabled) return;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  };

  const handleVoiceInput = () => {
    if (disabled) return;
    if (typeof window === "undefined") return;

    // Check for native SpeechRecognition support in WebKit/Chromium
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
          onChangeText(inputText ? `${inputText} ${speechResult}` : speechResult);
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

  return (
    <div className="relative shrink-0 border-t border-slate-200/80 bg-[#F4F7FB] px-3 py-2 sm:px-4 sm:py-2.5 dark:border-slate-800 dark:bg-slate-900 pb-[max(env(safe-area-inset-bottom,0px),0.5rem)]">
      {/* Pending File Preview Banner */}
      {pendingFile && (
        <div className="mb-2 flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/70 p-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
          <div className="flex items-center gap-2 min-w-0">
            {channel === "admin" ? (
              <FiShield className="h-4 w-4 text-[#1677FF] shrink-0" />
            ) : (
              <FiPaperclip className="h-4 w-4 text-[#1677FF] shrink-0" />
            )}
            <span className="truncate font-medium">{pendingFile.name}</span>
            <span className="text-[10px] text-slate-500 shrink-0">({pendingFile.size})</span>
          </div>
          <button
            type="button"
            onClick={onClearPendingFile}
            className="rounded-md p-1 hover:bg-blue-100 text-slate-500 hover:text-slate-800 cursor-pointer"
            title="Remove attachment"
          >
            <FiX className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Hidden File Input for PDF / Documents */}
      <input
        type="file"
        ref={docInputRef}
        onChange={onSelectLocalFile}
        accept="application/pdf,.pdf,.doc,.docx,.png,.jpg,.jpeg"
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
      />

      {/* Hidden File Input for Images / Camera */}
      <input
        type="file"
        ref={cameraInputRef}
        onChange={onSelectLocalFile}
        accept="image/*"
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
      />

      {/* Composer Row – Exactly matches reference image */}
      <div className="flex items-center gap-2">
        {/* Rounded Pill Container with Message Input & Inline Actions */}
        <div className="flex flex-1 items-center rounded-full border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-1.5 shadow-2xs gap-2 min-h-[44px] focus-within:border-[#0E63D8] focus-within:ring-2 focus-within:ring-blue-500/15 transition-all">
          <textarea
            ref={textareaRef}
            rows={1}
            value={inputText}
            onChange={(e) => onChangeText(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder={placeholder || "Message"}
            className="flex-1 text-sm bg-transparent outline-none resize-none leading-relaxed no-scrollbar min-h-[22px] max-h-[100px] text-slate-900 dark:text-white placeholder:text-slate-400 py-1"
          />

          {/* Right Icon Actions inside pill: Paperclip, Camera, Mic */}
          <div className="flex items-center gap-2.5 sm:gap-3 text-slate-400 dark:text-slate-500 shrink-0 pr-0.5">
            <button
              type="button"
              disabled={disabled}
              onClick={() => docInputRef.current?.click()}
              className="hover:text-slate-700 dark:hover:text-slate-300 transition cursor-pointer p-0.5 disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
              title="Attach Document"
              aria-label="Attach Document"
            >
              <FiPaperclip className="h-5 w-5 stroke-[2]" />
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => cameraInputRef.current?.click()}
              className="hover:text-slate-700 dark:hover:text-slate-300 transition cursor-pointer p-0.5 disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
              title="Capture / Select Photo"
              aria-label="Capture / Select Photo"
            >
              <FiCamera className="h-5 w-5 stroke-[2]" />
            </button>
            <button
              type="button"
              disabled={disabled}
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
          onClick={onSend}
          disabled={disabled || (!inputText.trim() && !pendingFile)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0E63D8] hover:bg-[#0B51B3] text-white shadow-md active:scale-95 transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
          title="Send Message"
          aria-label="Send Message"
        >
          <FiSend className="h-5 w-5 translate-x-[1px]" />
        </button>
      </div>
    </div>
  );
}
