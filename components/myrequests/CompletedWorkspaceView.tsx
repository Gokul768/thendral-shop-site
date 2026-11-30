"use client";

import React, { useState, useCallback } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import CertificatePreviewModal from "./CertificatePreviewModal";
import {
  FiCheckCircle,
  FiShield,
  FiDownload,
  FiTruck,
  FiDollarSign,
  FiMapPin,
  FiEye,
} from "react-icons/fi";
import { ServiceRequest } from "@/types/myrequest";
import { normalizeDocumentUrl, inferDocumentFileType } from "@/store/request.store";

export interface CompletedWorkspaceViewProps {
  request: ServiceRequest;
  configuredShopEarning: number;
  certificatePreviewUrl: string | null;
  govRefNumber: string;
  onDownloadDeliverable: () => void;
  onViewDeliverable?: (doc?: { name: string; fileType?: string; isPdf?: boolean; url?: string | null }) => void;
}

const CompletedWorkspaceView = React.memo(function CompletedWorkspaceView({
  request,
  configuredShopEarning,
  certificatePreviewUrl,
  govRefNumber,
  onDownloadDeliverable,
  onViewDeliverable,
}: CompletedWorkspaceViewProps) {
  const isDirectVisit = request.deliveryMode === "direct_visit";
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  const returnFileDoc = (request.documents ?? []).find(
    (doc) =>
      doc.kind === "return_file" ||
      (doc.kind as string) === "deliverable" ||
      /certificate|deliverable|return/i.test(doc.label || doc.fileName || "")
  );

  const rawUrl =
    certificatePreviewUrl ||
    request.finalDeliverableUrl ||
    returnFileDoc?.url ||
    (request as any).deliverableUrl ||
    (request as any).certificateUrl ||
    (request as any).file_url ||
    (request as any).download_url ||
    null;

  const certUrl = normalizeDocumentUrl(rawUrl) || rawUrl;

  const docName =
    request.finalDeliverableName ||
    returnFileDoc?.fileName ||
    returnFileDoc?.label ||
    request.serviceName ||
    "Official Certificate";

  const fileType = inferDocumentFileType(docName || certUrl || "");
  const isPdf = fileType === "PDF" || Boolean(certUrl?.toLowerCase().includes(".pdf"));

  const handleViewCertificate = useCallback(() => {
    if (!certUrl) {
      toast.error("Certificate document is not available for preview.");
      return;
    }
    if (onViewDeliverable) {
      onViewDeliverable({
        name: docName,
        fileType: isPdf ? "PDF" : "IMG",
        isPdf,
        url: certUrl,
      });
      return;
    }
    setShowPreviewModal(true);
  }, [certUrl, onViewDeliverable, docName, isPdf]);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* MOBILE DIRECT VISIT COMPLETED VIEW (NO WALLET CREDIT UI) */}
      {isDirectVisit && (
        <div className="sm:hidden space-y-3.5">
          {/* Green Status Banner */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-[#072418] px-4 py-3 flex items-center gap-2.5 shadow-xs">
            <FiCheckCircle className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 stroke-[2.2]" />
            <h3 className="text-sm font-bold text-emerald-800 dark:text-emerald-400">
              Service Request Completed
            </h3>
          </div>

          {/* Issued Certificate Card */}
          <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111726] p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Issued Certificate</h3>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 dark:bg-emerald-950/80 dark:border-emerald-800/60 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Digitally Verified
              </span>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#0c121e] p-3 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-[#1677FF] dark:bg-[#182238] dark:border-blue-500/20 dark:text-blue-400 flex items-center justify-center shrink-0">
                <FiMapPin className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {request.serviceName || "Official Certificate"}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5 truncate">
                  Reg ID: {request.referenceNumber || govRefNumber || "—"}
                </p>
              </div>
            </div>

            {certUrl ? (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-[#0b101b]">
                {isPdf ? (
                  <iframe
                    src={certUrl}
                    title={docName}
                    className="h-[420px] w-full border-0 bg-white"
                  />
                ) : (
                  <img
                    src={certUrl}
                    alt={docName}
                    className="max-h-[420px] w-full object-contain"
                  />
                )}
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleViewCertificate}
                className="h-11 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 dark:bg-[#1e2638] dark:hover:bg-[#253046] dark:border-slate-700/80 dark:text-white active:scale-[0.99] font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer px-2"
              >
                <FiEye className="w-4 h-4 text-[#1677FF] dark:text-blue-400 shrink-0" />
                <span className="truncate">View Document</span>
              </button>

              <button
                type="button"
                onClick={onDownloadDeliverable}
                className="h-11 rounded-xl bg-[#059669] hover:bg-emerald-600 active:scale-[0.99] font-bold text-xs sm:text-sm text-white flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-950/40 transition-all cursor-pointer px-2"
              >
                <FiDownload className="w-4 h-4 stroke-[2.5] shrink-0" />
                <span className="truncate">Download Certificate</span>
              </button>
            </div>
          </div>

          {/* Fulfillment & Delivery Card */}
          <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111726] p-4 sm:p-5 shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FiTruck className="w-4 h-4 text-[#1677FF] dark:text-blue-400" />
              <span>Fulfillment &amp; Delivery</span>
            </h3>

            <div className="rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#0c121e] p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Mode</span>
                <span className="font-medium text-slate-900 dark:text-white">
                  {request.deliveryMode === "doorstep_delivery"
                    ? "Doorstep Delivery (Admin Logistics)"
                    : "Direct Counter Pickup"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Status</span>
                <span className="font-medium text-emerald-600 dark:text-emerald-400">
                  {request.adminDeliveryRoutingStatus === "sent_to_admin"
                    ? "Sent to Admin for Delivery"
                    : "Delivered at Shop Counter"}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DESKTOP VIEW & ONLINE UPLOAD MOBILE VIEW (UNTOUCHED) */}
      <div className={isDirectVisit ? "hidden sm:block space-y-6" : "space-y-6"}>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/20 flex items-start gap-3">
          <FiCheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
          <div>
            <h3 className="text-sm font-bold text-emerald-900 dark:text-emerald-300">
              Service Request Completed &amp; Settled
            </h3>
            <p className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-400">
              The final certificate has been delivered to the citizen and is accessible to Admin. Your service earning of ₹{configuredShopEarning} has been automatically credited to your Shop Wallet.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Issued Government Certificate Deliverable */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FiShield className="w-4 h-4 text-emerald-600" />
                  Issued Government Certificate / Deliverable
                </h3>
                <button
                  onClick={onDownloadDeliverable}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                >
                  <FiDownload className="w-3.5 h-3.5" />
                  <span>Download Certificate</span>
                </button>
              </div>

              <div className="mt-4 p-4 rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40">
                <div className="flex items-center justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {request.serviceName} Official Certificate
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 font-mono">
                      Reg ID: {request.referenceNumber || govRefNumber}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    Digitally Verified
                  </span>
                </div>

                {/* Document preview container */}
                <div className="mt-4 bg-white dark:bg-slate-900 p-4 rounded-lg border border-slate-200 dark:border-slate-700 flex justify-center">
                  {request.finalDeliverableUrl || certificatePreviewUrl ? (
                    <img
                      src={request.finalDeliverableUrl || certificatePreviewUrl || ""}
                      alt="Issued Certificate"
                      className="max-h-[280px] w-auto object-contain block"
                    />
                  ) : (
                    <div className="py-8 text-center text-xs text-slate-400">
                      <FiCheckCircle className="w-8 h-8 mx-auto mb-2 text-emerald-500" />
                      <p className="font-semibold text-slate-700 dark:text-slate-300">Deliverable Recorded</p>
                      <p className="mt-0.5 text-slate-400">Official certificate completed and issued to citizen.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Delivery Details */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FiTruck className="w-4 h-4 text-[#1677FF]" />
                Fulfillment &amp; Delivery Status
              </h3>
              <div className="mt-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs space-y-1.5">
                <p className="font-medium text-slate-800 dark:text-slate-200">
                  Mode: {request.deliveryMode === "doorstep_delivery" ? "Doorstep Delivery (Admin Logistics)" : "Direct Shop Counter Pickup"}
                </p>
                <p className="text-slate-500">
                  Routing: <span className="font-bold text-emerald-600">
                    {request.adminDeliveryRoutingStatus === "sent_to_admin" ? "Sent to Admin for Delivery" : "Delivered at Shop Counter"}
                  </span>
                </p>
                {request.deliveredAt && (
                  <p className="text-slate-500">Completed On: {new Date(request.deliveredAt).toLocaleString()}</p>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Automatic Wallet Credit Breakdown */}
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FiDollarSign className="w-4 h-4 text-emerald-600" />
                  Automatic Wallet Credit
                </h3>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  Settled
                </span>
              </div>

              <div className="mt-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Customer Total:</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-300">₹{request.amount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Platform Commission:</span>
                  <span className="text-rose-500 font-medium">-₹10</span>
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between text-sm">
                  <span className="font-bold text-slate-900 dark:text-white">Shop Earning Credited:</span>
                  <span className="font-bold text-emerald-600 text-base">₹{request.walletCreditedAmount || configuredShopEarning}</span>
                </div>
              </div>

              <div className="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/30 text-[11px] text-slate-500 space-y-1">
                <p>Settled to Available Balance automatically</p>
              </div>

              <Link
                href="/dashboard/wallet"
                className="mt-4 w-full inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <FiDollarSign className="w-3.5 h-3.5 text-[#1677FF]" />
                <span>View in Shop Wallet</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Certificate Preview Modal */}
      <CertificatePreviewModal
        isOpen={Boolean(showPreviewModal && certUrl)}
        onClose={() => setShowPreviewModal(false)}
        certificateUrl={certUrl}
        certificateName={request.finalDeliverableName || request.serviceName || "Official Certificate"}
        isPdf={isPdf}
        onDownload={onDownloadDeliverable}
      />
    </div>
  );
});

export default CompletedWorkspaceView;
