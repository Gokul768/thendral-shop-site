"use client";

import { useRouter } from "next/navigation";
import { FiMessageSquare, FiChevronRight, FiClock, FiUser } from "react-icons/fi";

export interface LatestMessageInfo {
  id: string;
  sender: string;
  preview: string;
  time?: string;
  unread?: boolean;
}

interface MessagesPreviewCardProps {
  unreadCount: number;
  latestMessage?: LatestMessageInfo | null;
  loading?: boolean;
}

export default function MessagesPreviewCard({
  unreadCount,
  latestMessage,
  loading = false,
}: MessagesPreviewCardProps) {
  const router = useRouter();

  const senderInitial = (latestMessage?.sender?.trim()?.charAt(0) || "C").toUpperCase();

  return (
    <div
      onClick={() => router.push("/dashboard/messages")}
      className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs hover:border-[#1677FF]/60 hover:shadow-xs transition-all cursor-pointer dark:border-slate-800 dark:bg-slate-900"
    >
      <div>
        {/* Card Header */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <FiMessageSquare className="h-5 w-5 text-[#1677FF] shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#1E293B] dark:text-white truncate">
                Customer Chat
              </h3>
              <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                Citizen inquiries &amp; service updates
              </p>
            </div>
          </div>

          {/* Unread Badge (Reference Design: light-blue pill with dot) */}
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F0F5FF] text-[#1677FF] border border-[#D6E4FF] dark:bg-blue-950/60 dark:text-blue-300 shrink-0">
            <span className="h-1.5 w-1.5 rounded-full bg-[#1677FF]" />
            <span>{unreadCount > 0 ? `${unreadCount} Unread Messages` : "Messages"}</span>
          </span>
        </div>

        {/* Message Preview Body (Reference Design: inner white card with avatar) */}
        <div className="mt-3">
          {loading ? (
            <div className="space-y-1.5 animate-pulse py-2">
              <div className="h-3.5 bg-slate-100 dark:bg-slate-800 rounded w-1/3" />
              <div className="h-3.5 bg-slate-100 dark:bg-slate-800 rounded w-3/4" />
            </div>
          ) : latestMessage ? (
            <div className="rounded-xl bg-white dark:bg-slate-950/60 p-2.5 border border-slate-100 dark:border-slate-800 shadow-2xs flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#1677FF] text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                {senderInitial}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {latestMessage.sender}
                    </span>
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-emerald-50 text-emerald-600 border border-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-400 shrink-0">
                      Citizen
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {latestMessage.time && (
                      <span className="text-[10px] text-slate-400">
                        {latestMessage.time}
                      </span>
                    )}
                    {latestMessage.unread && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#1677FF] shrink-0" />
                    )}
                  </div>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5 leading-snug">
                  {latestMessage.preview}
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-white dark:bg-slate-950/60 p-2.5 border border-slate-100 dark:border-slate-800 shadow-2xs flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 font-bold text-xs flex items-center justify-center shrink-0">
                <FiUser className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Citizen Inquiries
                </p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                  No active inquiries. Messages from customers will appear here.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Card Action Link & Badge (Reference design) */}
      <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
        <span className="text-xs font-bold text-[#1677FF] group-hover:underline flex items-center gap-1">
          Open Shop Messages &rarr;
        </span>
        {unreadCount > 0 && (
          <span className="rounded-full bg-[#1677FF] px-2 py-0.5 text-[10px] font-bold text-white shrink-0 leading-none">
            {unreadCount} new
          </span>
        )}
      </div>
    </div>
  );
}

