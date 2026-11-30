"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { FileText, Loader2, RefreshCw, Upload } from "lucide-react";
import toast from "react-hot-toast";
import { useAuthStore } from "@/store/authStore";
import { useShopStore } from "@/store/shopStore";
import { uploadServiceAgreement } from "@/lib/api";

const AGREEMENT_ACCEPT =
  ".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

function isAgreementFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return name.endsWith(".pdf") || name.endsWith(".doc") || name.endsWith(".docx");
}

function resolveAgreementUrl(path: string | null): string | null {
  if (!path || path === "signed") return null;
  if (/^https?:\/\//i.test(path)) return path;
  if (!path.includes("/")) return null;
  const base = (process.env.NEXT_PUBLIC_API_IMAGE_URL || "https://api2.thendralbooking.com").replace(
    /\/$/,
    ""
  );
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export default function ShopOperationsPanel() {
  const user = useAuthStore((s) => s.user);
  const shop = useShopStore((s) => s.shop);
  const fetchShopByUser = useShopStore((s) => s.fetchShopByUser);
  const toggleAutoAccept = useShopStore((s) => s.toggleAutoAccept);
  const autoAcceptLoading = useShopStore((s) => s.autoAcceptLoading);
  const shopLoading = useShopStore((s) => s.loading);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const didRefreshAutoAccept = useRef(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const autoAccept = shop?.auto_accept ?? null;
  const agreementPath = shop?.service_agreement || null;
  const agreementUrl = resolveAgreementUrl(agreementPath);

  useEffect(() => {
    if (!user?.id || didRefreshAutoAccept.current || autoAccept !== null) return;
    didRefreshAutoAccept.current = true;
    fetchShopByUser(user.id).catch(() => {
      setStatusError("Could not load auto-accept status");
    });
  }, [user?.id, autoAccept, fetchShopByUser]);

  const handleToggleAutoAccept = async () => {
    if (autoAcceptLoading || typeof autoAccept !== "boolean") return;
    setStatusError(null);
    try {
      const next = await toggleAutoAccept();
      toast.success(next ? "Auto-accept enabled" : "Auto-accept disabled");
    } catch (err: unknown) {
      const message =
        err instanceof Error && err.message.trim()
          ? err.message
          : "Failed to update auto-accept";
      setStatusError(message);
      toast.error(message);
    }
  };

  const handleRefreshStatus = async () => {
    if (!user?.id || shopLoading) return;
    setStatusError(null);
    try {
      await fetchShopByUser(user.id);
    } catch (err: unknown) {
      const message =
        err instanceof Error && err.message.trim()
          ? err.message
          : "Could not refresh shop profile";
      setStatusError(message);
      toast.error(message);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    setUploadError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!isAgreementFile(file)) {
      setSelectedFile(null);
      setUploadError("Only PDF, DOC, and DOCX files are allowed.");
      event.target.value = "";
      return;
    }
    setSelectedFile(file);
  };

  const handleUpload = async () => {
    if (!shop?.id || !selectedFile || uploading) return;
    setUploading(true);
    setUploadProgress(0);
    setUploadError(null);

    try {
      const res = await uploadServiceAgreement(shop.id, selectedFile, (percent) => {
        setUploadProgress(percent);
      });

      const uploadedPath =
        res && typeof res === "object"
          ? (res as { data?: { service_agreement?: unknown } }).data?.service_agreement
          : null;

      if (user?.id) {
        try {
          await fetchShopByUser(user.id);
        } catch {
          // Refresh is best-effort; fall through to response mapping.
        }
      }

      const latest = useShopStore.getState().shop ?? shop;
      if (!latest.service_agreement && typeof uploadedPath === "string" && uploadedPath.trim()) {
        useShopStore.getState().setShop({
          ...latest,
          service_agreement: uploadedPath,
        });
      }

      const confirmed = useShopStore.getState().shop?.service_agreement;
      if (!confirmed) {
        throw new Error("Upload succeeded, but the agreement path was not returned");
      }

      toast.success("Service agreement uploaded");
      setSelectedFile(null);
      setUploadProgress(100);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err: unknown) {
      const message =
        err instanceof Error && err.message.trim()
          ? err.message
          : "Failed to upload agreement";
      setUploadError(message);
      toast.error(message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="pt-5 mt-5 border-t border-slate-100 dark:border-slate-800 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-400">Auto-accept incoming orders</p>
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            {autoAcceptLoading || shopLoading
              ? "Updating…"
              : autoAccept === true
                ? "Enabled"
                : autoAccept === false
                  ? "Disabled"
                  : "Status unavailable"}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {autoAccept === null && (
            <button
              type="button"
              onClick={handleRefreshStatus}
              disabled={shopLoading}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 disabled:opacity-50"
              title="Refresh auto-accept status"
            >
              {shopLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
            </button>
          )}
          <button
            type="button"
            role="switch"
            aria-checked={autoAccept === true}
            aria-label="Auto-accept incoming orders"
            disabled={autoAcceptLoading || shopLoading || typeof autoAccept !== "boolean"}
            onClick={handleToggleAutoAccept}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors disabled:opacity-50 ${
              autoAccept === true ? "bg-[#1677FF]" : "bg-slate-300 dark:bg-slate-700"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${
                autoAccept === true ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>
      </div>
      {statusError && (
        <p className="text-[11px] text-red-600 dark:text-red-400">{statusError}</p>
      )}

      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-400">Service agreement</p>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
              {agreementPath ? "Uploaded" : "Not uploaded"}
            </p>
            {agreementUrl && (
              <a
                href={agreementUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 mt-1 text-[11px] font-semibold text-[#1677FF] hover:underline"
              >
                <FileText className="w-3 h-3" />
                <span>View document</span>
              </a>
            )}
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept={AGREEMENT_ACCEPT}
          className="hidden"
          onChange={handleFileChange}
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading || !shop?.id}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{selectedFile ? "Change file" : "Select file"}</span>
          </button>
          <button
            type="button"
            onClick={handleUpload}
            disabled={!selectedFile || uploading || !shop?.id}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1677FF] hover:bg-[#0958d9] text-white text-xs font-semibold disabled:opacity-50"
          >
            {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            <span>{uploading ? "Uploading…" : "Upload"}</span>
          </button>
        </div>

        {selectedFile && (
          <p className="text-[11px] text-slate-500 truncate">{selectedFile.name}</p>
        )}

        {uploading && (
          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-[#1677FF] transition-all"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        )}

        {uploadError && (
          <p className="text-[11px] text-red-600 dark:text-red-400">{uploadError}</p>
        )}
      </div>
    </div>
  );
}
