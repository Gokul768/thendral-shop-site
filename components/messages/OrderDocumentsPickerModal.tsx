"use client";

import { FiFileText, FiX } from "react-icons/fi";
import { CustomerDocumentItem } from "@/lib/mockCustomerDocuments";

export interface OrderDocumentsPickerModalProps {
  open: boolean;
  onClose: () => void;
  orderId: string;
  documents: CustomerDocumentItem[];
  onSelectDocument: (doc: CustomerDocumentItem) => void;
}

export function OrderDocumentsPickerModal({
  open,
  onClose,
  orderId,
  documents,
  onSelectDocument,
}: OrderDocumentsPickerModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Order Documents
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Select a document from {orderId ? `Order #${orderId.slice(0, 10)}` : "this request"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition"
            title="Close"
          >
            <FiX className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3.5 max-h-64 space-y-2 overflow-y-auto no-scrollbar">
          {documents.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400 dark:text-slate-500">
              No documents uploaded for this order.
            </p>
          ) : (
            documents.map((doc) => {
              const displayName = doc.fileName || doc.label;
              return (
                <div
                  key={doc.id}
                  onClick={() => onSelectDocument(doc)}
                  className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white p-2.5 transition hover:bg-blue-50/40 hover:border-[#1677FF] cursor-pointer dark:border-slate-800 dark:bg-slate-850 dark:hover:border-blue-500"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#1677FF] dark:text-blue-400 shrink-0">
                      <FiFileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {displayName}
                      </p>
                      <p className="text-[10px] text-slate-400 dark:text-slate-400">
                        {doc.fileSize} • {doc.status}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-lg bg-blue-50 dark:bg-blue-950/60 px-2 py-1 text-[11px] font-semibold text-[#1677FF] dark:text-blue-400">
                    Select
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

