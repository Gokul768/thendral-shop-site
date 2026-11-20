"use client";

import { FiEye, FiFileText, FiInfo, FiShare2, FiX } from "react-icons/fi";
import { CustomerDocumentItem } from "@/lib/mockCustomerDocuments";

export interface OrderInfoPanelProps {
  open: boolean;
  onClose: () => void;
  orderId: string;
  serviceName: string;
  customerName: string;
  amount?: number;
  documents: CustomerDocumentItem[];
  onPreviewDocument: (doc: CustomerDocumentItem) => void;
  onShareDocument: (doc: CustomerDocumentItem) => void;
}

export function OrderInfoPanel({
  open,
  onClose,
  orderId,
  serviceName,
  customerName,
  amount = 150,
  documents,
  onPreviewDocument,
  onShareDocument,
}: OrderInfoPanelProps) {
  if (!open) return null;

  return (
    <>
      {/* Mobile Backdrop Overlay (only on screens < xl) */}
      <div
        onClick={onClose}
        className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs transition-opacity xl:hidden"
        aria-hidden="true"
      />

      <aside className="fixed inset-y-0 right-0 z-50 flex h-full w-full max-w-[320px] sm:max-w-sm flex-col border-l border-slate-200/90 bg-white p-4 shadow-2xl dark:border-slate-800 dark:bg-slate-900 xl:static xl:z-auto xl:h-auto xl:w-[320px] xl:shrink-0 xl:shadow-none overflow-y-auto no-scrollbar space-y-4 animate-in slide-in-from-right duration-200">
        {/* Top Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <FiInfo className="h-4 w-4 text-[#1677FF]" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Order Details</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 cursor-pointer"
          title="Close panel"
        >
          <FiX className="h-4 w-4" />
        </button>
      </div>

      {/* Order Summary Card */}
      <div className="rounded-xl border border-blue-200/60 bg-blue-50/40 p-3 dark:border-slate-800 dark:bg-slate-850">
        <span className="font-mono text-xs font-bold text-[#1677FF]">{orderId ? `#${orderId}` : "—"}</span>
        <h4 className="mt-1 text-xs font-semibold text-slate-900 dark:text-white">
          {serviceName}
        </h4>
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Customer: {customerName}</p>
        <div className="mt-2 flex items-center justify-between border-t border-blue-100 dark:border-slate-800 pt-2 text-[11px]">
          <span className="text-slate-500 dark:text-slate-400">Amount</span>
          <span className="font-bold text-slate-900 dark:text-white">₹{amount}</span>
        </div>
      </div>

      {/* Uploaded Documents List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
            Uploaded Documents ({documents.length})
          </span>
        </div>

        <div className="space-y-1.5">
          {documents.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-400 dark:text-slate-500">
              No documents uploaded for this order.
            </p>
          ) : (
            documents.map((doc) => {
              const displayName = doc.fileName || doc.label;
              return (
                <div
                  key={doc.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 p-2 text-xs transition hover:bg-blue-50/40 hover:border-blue-200 dark:border-slate-800 dark:bg-slate-850"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FiFileText className="h-4 w-4 text-[#1677FF] shrink-0" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[11px]">{displayName}</p>
                      <p className="text-[10px] text-slate-400">{doc.fileSize}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onPreviewDocument(doc)}
                      className="rounded-md p-1 hover:bg-white text-slate-600 transition cursor-pointer dark:hover:bg-slate-800 dark:text-slate-300"
                      title="View document"
                    >
                      <FiEye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onShareDocument(doc)}
                      className="rounded-md p-1 hover:bg-white text-[#1677FF] transition cursor-pointer dark:hover:bg-slate-800"
                      title="Send in chat"
                    >
                      <FiShare2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </aside>
  </>
);
}

