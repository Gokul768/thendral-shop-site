"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import { ServiceRequest } from "@/types/myrequest";
import {
  DETAIL_ID_UNRESOLVED_MESSAGE,
  ONLINE_CLAIM_QUEUE_ID_REQUIRED_MESSAGE,
  ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE,
  claimRequestId,
  customerVisibleRequestId,
  formatCustomerVisibleRequestId,
  inferDocumentFileType,
  onlineTrackingRecordId,
  queueActionId,
  QUEUE_ID_REQUIRED_MESSAGE,
  requestDetailId,
  useServiceRequestStore,
} from "@/store/request.store";
import { useShopStore } from "@/store/shopStore";
import { openServiceRequestInvoice, uploadShopReturnFile } from "@/lib/api";
import toast from "react-hot-toast";
import CustomerRequestOtpPanel from "./CustomerRequestOtpPanel";

interface RequestDocItem {
  id: string;
  name: string;
  label: string;
  fileName: string;
  fileSize: string;
  url: string | null;
  kind: string;
  isPdf: boolean;
  fileType: string;
  uploadedAt?: string | null;
  unavailableDetail: string | null;
  invoiceRequestId: string | null;
}
import {
  FiArrowLeft,
  FiCheckCircle,
  FiClock,
  FiFileText,
  FiDownload,
  FiZoomIn,
  FiZoomOut,
  FiRotateCw,
  FiX,
  FiCheck,
  FiPhone,
  FiMapPin,
  FiCalendar,
  FiUser,
  FiShield,
  FiTruck,
  FiAlertCircle,
  FiMessageSquare,
  FiCopy,
  FiExternalLink,
  FiEye,
  FiLayers,
  FiDollarSign,
  FiRadio,
  FiXCircle,
  FiUploadCloud,
  FiMaximize2,
  FiTarget,
  FiLock,
  FiAlertTriangle,
} from "react-icons/fi";
import CustomerChatDrawer from "./CustomerChatDrawer";
import RejectReasonModal from "../common/RejectModal";
import ShopOrderSlaActions from "./ShopOrderSlaActions";
import ShopPhonePePayment from "./ShopPhonePePayment";
import OnlineReturnFileBanner from "./OnlineReturnFileBanner";
import {
  isCustomerUploadedDocument,
  isCustomerCancellationRequested,
  getCustomerCancellationReason,
  isOrderDeliveryOpted,
} from "./orderReviewHelpers";

interface Props {
  request: ServiceRequest;
  onBack: () => void;
  onOtpVerified?: (detailId: string) => void;
}

export default function RequestWorkspace({ request, onBack, onOtpVerified }: Props) {
  const { accept, reject, updateStatus, startOrder, claimOnline, uploadOnlineAcknowledgment, cancelShopOrder, fetchRequestById, resolveAcceptedDetail, fetchReturnFile } = useServiceRequestStore();
  const currentRequest =
    useServiceRequestStore((s) => s.requests.find((r) => r.id === request.id || r.queueId === request.id)) || request;
  const shopID = useShopStore((s) => s.shop?.id);
  const detailId = requestDetailId(currentRequest);
  const pendingDetailResolveKey = useRef<string | null>(null);

  useEffect(() => {
    if (detailId) {
      void fetchRequestById(detailId);
    }
  }, [detailId, fetchRequestById]);

  useEffect(() => {
    if (detailId || currentRequest.status !== "pending" || !shopID) return;
    const key = queueActionId(currentRequest) || currentRequest.id;
    if (!key || pendingDetailResolveKey.current === key) return;
    pendingDetailResolveKey.current = key;
    void resolveAcceptedDetail(currentRequest, shopID);
  }, [detailId, currentRequest, shopID, resolveAcceptedDetail]);

  // Modals & Chat
  const [showChat, setShowChat] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showAbandonModal, setShowAbandonModal] = useState(false);
  const [abandonReason, setAbandonReason] = useState("");
  const [isSubmittingAbandon, setIsSubmittingAbandon] = useState(false);
  const [isAccepting, setIsAccepting] = useState(false);

  // Stage 2 Document Viewer State: Filter to Customer Uploaded Documents ONLY
  const documents: RequestDocItem[] = useMemo(() => {
    const rawDocs = currentRequest.documents || [];
    const customerDocs = rawDocs.filter(isCustomerUploadedDocument);
    return customerDocs.map((doc, idx) => {
      const fileName = doc.fileName || doc.label || `Document_${idx + 1}`;
      const fileType = doc.fileType || inferDocumentFileType(fileName);
      const isPdf = fileType === "PDF" || /\.pdf$/i.test(fileName);
      return {
        id: doc.id || `doc-${currentRequest.id}-${idx}`,
        name: doc.label || fileName,
        label: doc.label || "Customer Document",
        fileName,
        fileSize: doc.fileSize || (isPdf ? "PDF Document" : `${fileType} File`),
        url: doc.url || null,
        kind: doc.kind || "document",
        isPdf,
        fileType,
        uploadedAt: doc.uploadedAt || currentRequest.createdAt || null,
        unavailableDetail: doc.unavailableDetail || null,
        invoiceRequestId: null,
      };
    });
  }, [currentRequest.documents, currentRequest.id, currentRequest.createdAt]);

  const [selectedDocId, setSelectedDocId] = useState<string>("");
  const [docZoom, setDocZoom] = useState<number>(1);
  const [docRotation, setDocRotation] = useState<number>(0);
  const [verifiedDocs, setVerifiedDocs] = useState<Record<string, boolean>>({});
  const [reviewedDocIds, setReviewedDocIds] = useState<Record<string, boolean>>({});
  const [mobileTab, setMobileTab] = useState<"list" | "preview">("preview");
  const [showFullscreenModal, setShowFullscreenModal] = useState<boolean>(false);

  const activeDoc: RequestDocItem | undefined =
    documents.find((d) => d.id === selectedDocId) || documents[0];
  const activeDocIndex = documents.findIndex((d) => d.id === (activeDoc?.id || ""));

  const isDocAccessible = (index: number) => {
    if (index === 0) return true;
    return Boolean(verifiedDocs[documents[index - 1]?.id]);
  };

  const handleReviewDoc = (docId: string, index: number) => {
    if (!isDocAccessible(index)) {
      toast.error(`Please verify "${documents[index - 1]?.name}" first.`);
      return;
    }
    setSelectedDocId(docId);
    setReviewedDocIds((prev) => ({ ...prev, [docId]: true }));
    setDocZoom(1);
    setDocRotation(0);
    setMobileTab("preview");
  };

  const handleVerifyDoc = (docId: string, docName: string, index: number) => {
    if (!isDocAccessible(index)) {
      toast.error(`Please verify "${documents[index - 1]?.name}" first.`);
      return;
    }
    const hasReviewed = Boolean(reviewedDocIds[docId]) || activeDoc?.id === docId;
    if (!hasReviewed) {
      toast.error(`Please open and review "${docName}" before verifying.`);
      return;
    }
    setVerifiedDocs((prev) => ({
      ...prev,
      [docId]: true,
    }));
    toast.success(`Verified: ${docName}`);
    if (index + 1 < documents.length) {
      const nextDoc = documents[index + 1];
      toast(`Next document unlocked: ${nextDoc.name}`, { icon: "🔓" });
    }
  };

  const handleUnverifyDoc = (docId: string, docName: string) => {
    setVerifiedDocs((prev) => {
      const next = { ...prev };
      delete next[docId];
      return next;
    });
    toast(`Marked ${docName} as pending review`, { icon: "ℹ️" });
  };

  // Stage 2 -> 3 Reference submission state
  const [govRefNumber, setGovRefNumber] = useState<string>(currentRequest.referenceNumber || "");
  const [ackSlipFile, setAckSlipFile] = useState<File | null>(null);
  const [submittingRef, setSubmittingRef] = useState(false);
  const [isStartingOrder, setIsStartingOrder] = useState(false);

  // Stage 3 Certificate Deliverable & Submission State
  const [finalCertificateFile, setFinalCertificateFile] = useState<File | null>(null);
  const [certificatePreviewUrl, setCertificatePreviewUrl] = useState<string | null>(currentRequest.finalDeliverableUrl || null);
  const [isSubmittingCertificate, setIsSubmittingCertificate] = useState(false);
  const [showCertPreviewModal, setShowCertPreviewModal] = useState(false);
  const previewObjectUrlRef = useRef<string | null>(null);

  const handleCertificateFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (previewObjectUrlRef.current) {
      URL.revokeObjectURL(previewObjectUrlRef.current);
      previewObjectUrlRef.current = null;
    }

    setFinalCertificateFile(file);
    const objectUrl = URL.createObjectURL(file);
    previewObjectUrlRef.current = objectUrl;
    setCertificatePreviewUrl(objectUrl);
    toast.success(`Attached ${file.name}`);
    e.target.value = "";
  };

  useEffect(() => {
    return () => {
      if (previewObjectUrlRef.current) {
        URL.revokeObjectURL(previewObjectUrlRef.current);
        previewObjectUrlRef.current = null;
      }
    };
  }, []);

  const activeCertificateUrl =
    certificatePreviewUrl ||
    currentRequest.finalDeliverableUrl ||
    request.finalDeliverableUrl ||
    null;

  const isCertificatePdf = Boolean(
    finalCertificateFile?.type === "application/pdf" ||
    finalCertificateFile?.name?.toLowerCase().endsWith(".pdf") ||
    activeCertificateUrl?.toLowerCase().includes(".pdf")
  );

  // Sync state if request updates
  useEffect(() => {
    if (currentRequest.referenceNumber) {
      setGovRefNumber(currentRequest.referenceNumber);
    }
    if (currentRequest.finalDeliverableUrl) {
      setCertificatePreviewUrl(currentRequest.finalDeliverableUrl);
    }
  }, [currentRequest]);


  // Stage mapping helper
  const currentStage: "upcoming" | "accepted" | "processing" | "applied" | "completed" | "rejected" = useMemo(() => {
    if (currentRequest.status === "rejected") return "rejected";
    if (currentRequest.status === "completed") return "completed";
    if (currentRequest.status === "applied" || currentRequest.status === "acknowledgment_sent") return "applied";
    if (currentRequest.status === "active" || currentRequest.status === "in_progress") return "processing";
    if (currentRequest.status === "pending" || currentRequest.status === "accepted") return "accepted";
    return "upcoming";
  }, [currentRequest.status]);

  const isOnlineUpload = currentRequest.deliveryMode === "online_upload";
  const trackingRecordId = onlineTrackingRecordId(currentRequest);

  useEffect(() => {
    if (!isOnlineUpload) {
      setShowChat(false);
    }
  }, [isOnlineUpload, currentRequest.id]);

  useEffect(() => {
    if (!isOnlineUpload) return;
    void fetchReturnFile(currentRequest.id);
  }, [isOnlineUpload, currentRequest.id, currentRequest.batchRequestId, fetchReturnFile]);

  // Escape key to navigate back
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !showChat && !showRejectModal && !showAbandonModal && !showCertPreviewModal) {
        onBack();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onBack, showChat, showRejectModal, showAbandonModal, showCertPreviewModal]);

  // Copy helper
  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard!`);
  };

  // Zoom / Rotate handlers
  const handleZoomIn = () => setDocZoom((prev) => Math.min(prev + 0.25, 2.5));
  const handleZoomOut = () => setDocZoom((prev) => Math.max(prev - 0.25, 0.5));
  const handleRotate = () => setDocRotation((prev) => (prev + 90) % 360);
  const handleResetZoom = () => {
    setDocZoom(1);
    setDocRotation(0);
  };

  const handleDownloadDoc = async (doc?: RequestDocItem) => {
    const target = doc || activeDoc;
    if (!target) return;
    try {
      if (target.invoiceRequestId) {
        await openServiceRequestInvoice(target.invoiceRequestId);
        return;
      }
      if (!target.url) {
        toast.error(target.unavailableDetail || "This file was not included in the request response");
        return;
      }
      const link = document.createElement("a");
      link.href = target.url;
      link.download = target.fileName || "document";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not open this document";
      toast.error(msg);
    }
  };

  const handleDownloadAllDocs = () => {
    const downloadable = documents.filter((d) => Boolean(d.url) || Boolean(d.invoiceRequestId));
    if (downloadable.length === 0) {
      toast.error("No downloadable document URLs available for this request");
      return;
    }
    downloadable.forEach((doc, idx) => {
      window.setTimeout(() => {
        void handleDownloadDoc(doc);
      }, idx * 250);
    });
  };

  // STAGE 1: Accept Request -> Processing
  const handleAcceptRequest = async () => {
    if (!shopID) {
      toast.error("Shop identifier not found. Please log in.");
      return;
    }
    const isDirectVisit = currentRequest.deliveryMode === "direct_visit";
    const isOnlineUpload = currentRequest.deliveryMode === "online_upload";
    const queueId = queueActionId(currentRequest);
    if (!queueId && !isOnlineUpload) {
      toast.error(QUEUE_ID_REQUIRED_MESSAGE);
      return;
    }
    setIsAccepting(true);
    try {
      if (isOnlineUpload) {
        const claimId = claimRequestId(currentRequest);
        if (!claimId) {
          toast.error(ONLINE_CLAIM_QUEUE_ID_REQUIRED_MESSAGE);
          return;
        }
        await claimOnline(claimId);
        toast.success("Order claimed. Live chat is open.");
        setShowChat(true);
        return;
      }
      if (!queueId) {
        toast.error(QUEUE_ID_REQUIRED_MESSAGE);
        return;
      }
      const accepted = await accept(queueId, shopID);
      if (isDirectVisit) {
        toast.success("Request accepted. Waiting for customer OTP.");
        if (!requestDetailId(accepted)) {
          toast.error(DETAIL_ID_UNRESOLVED_MESSAGE);
        }
        return;
      }
      toast.success("Request accepted by shop.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to accept request";
      toast.error(msg);
    } finally {
      setIsAccepting(false);
    }
  };

  const handleStartOnlineOrder = async () => {
    const trackingId = onlineTrackingRecordId(currentRequest);
    if (!trackingId) {
      toast.error(ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE);
      return;
    }
    setIsStartingOrder(true);
    try {
      await startOrder(trackingId);
      toast.success("Order moved to in progress.");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to start order processing");
    } finally {
      setIsStartingOrder(false);
    }
  };

  // STAGE 1: Reject Request (Pre-Acceptance — Rebroadcast to Network)
  const handleRejectConfirm = async (reason: string) => {
    if (!shopID) {
      toast.error("Shop identifier not found");
      return;
    }
    const queueId = queueActionId(currentRequest);
    if (!queueId) {
      toast.error(QUEUE_ID_REQUIRED_MESSAGE);
      return;
    }
    try {
      await reject(queueId, shopID, reason, {
        source: "shop",
        type: "pre_acceptance",
        adminReviewStatus: "approved",
        penaltyStatus: "none",
        penaltyAmount: 0,
        rebroadcastStatus: "rebroadcast_active",
      });
      setShowRejectModal(false);
      toast.success("Request rejected. Rebroadcast to nearby eligible shops.");
      onBack();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to reject request";
      toast.error(msg);
    }
  };

  // STAGE 2: Abandon Request (Post-Acceptance — Under Admin Penalty Review)
  const handleAbandonConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!abandonReason.trim()) {
      toast.error("Please enter a specific reason for abandoning this accepted request.");
      return;
    }

    if (!shopID) {
      toast.error("Shop identifier not found");
      return;
    }

    setIsSubmittingAbandon(true);
    try {
      await cancelShopOrder(detailId || request.id, abandonReason.trim(), shopID);
      setShowAbandonModal(false);
      toast.success("Order cancellation submitted successfully.");
      onBack();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to cancel order";
      toast.error(msg);
    } finally {
      setIsSubmittingAbandon(false);
    }
  };

  // STAGE 2: Submit Gov Ref & Move to Applied
  const handleSubmitGovApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!govRefNumber.trim()) {
      toast.error("Please enter the Government Reference / Application Number");
      return;
    }

    if (isOnlineUpload) {
      if (!trackingRecordId) {
        toast.error(ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE);
        return;
      }
      if (!ackSlipFile) {
        toast.error("Acknowledgment document is required for online upload orders.");
        return;
      }
    } else if (!shopID) {
      toast.error("Shop ID unavailable");
      return;
    }

    setSubmittingRef(true);
    try {
      if (isOnlineUpload) {
        if (!trackingRecordId || !ackSlipFile) {
          toast.error(
            !trackingRecordId
              ? ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE
              : "Acknowledgment document is required for online upload orders.",
          );
          return;
        }
        await uploadOnlineAcknowledgment(trackingRecordId, govRefNumber.trim(), ackSlipFile);
        toast.success("Acknowledgment uploaded. Order moved to acknowledgment sent.");
        return;
      }

      if (!shopID) {
        toast.error("Shop ID unavailable");
        return;
      }

      const trackingId = detailId || request.id;

      await updateStatus({
        request_id: trackingId,
        shop_id: shopID,
        status: "applied",
        note: govRefNumber.trim(),
      });

      useServiceRequestStore.getState().updateLocalRequest(trackingId, (req) => ({
        ...req,
        status: "applied",
        referenceNumber: govRefNumber.trim(),
      }));

      toast.success("Application submitted to Government portal! Moved to Applied stage.");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to submit application";
      toast.error(msg);
    } finally {
      setSubmittingRef(false);
    }
  };

  // STAGE 3: Final certificate upload, then existing completed / doorstep status update.
  const handleConfirmFinalCertificateSubmission = async () => {
    if (!shopID) {
      toast.error("Shop ID unavailable");
      return;
    }

    if (!finalCertificateFile && !currentRequest.finalDeliverableUrl) {
      toast.error("Please select the final certificate file before submitting.");
      return;
    }

    // Same ID this handler already sends to PUT status-update. Swagger does not
    // document whether upload-return-file request_id is queue, detail, batch, or tracking.
    const statusRequestId = detailId || currentRequest.id;
    if (!statusRequestId) {
      toast.error("This order has no service request id for certificate upload.");
      return;
    }

    setIsSubmittingCertificate(true);
    try {
      if (finalCertificateFile) {
        await uploadShopReturnFile(statusRequestId, finalCertificateFile);
      }

      const isDoorstep = isOrderDeliveryOpted(currentRequest);

      // Online Upload completion requires NO OTP -> transition to COMPLETED
      await updateStatus({
        request_id: statusRequestId,
        shop_id: shopID,
        status: "completed",
        note: isDoorstep
          ? "Final certificate uploaded by shop. Physical delivery to be managed by Admin."
          : "Final certificate uploaded by shop. Delivered directly to customer.",
      });

      if (isDoorstep) {
        useServiceRequestStore.getState().updateLocalRequest(statusRequestId, (req) => ({
          ...req,
          status: "completed",
          adminDeliveryRoutingStatus: "sent_to_admin",
          deliveryStatus: "awaiting_handover",
          finalDeliverableName: finalCertificateFile?.name || req.finalDeliverableName,
          finalDeliverableUploadedAt: new Date().toISOString(),
        }));

        toast.success("Certificate uploaded. Order completed and routed to Admin for Doorstep Delivery.");
      } else {
        useServiceRequestStore.getState().updateLocalRequest(statusRequestId, (req) => ({
          ...req,
          status: "completed",
          finalDeliverableName: finalCertificateFile?.name || req.finalDeliverableName,
          finalDeliverableUploadedAt: new Date().toISOString(),
        }));

        toast.success("Certificate uploaded. Order marked completed.");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to confirm certificate submission";
      toast.error(msg);
    } finally {
      setIsSubmittingCertificate(false);
    }
  };

  // Deliverable file download handler
  const handleDownloadDeliverable = () => {
    const certUrl = activeCertificateUrl;
    if (!certUrl) {
      toast.error("No certificate deliverable available to download.");
      return;
    }
    const certRef = request.referenceNumber || govRefNumber || "final";
    const fileName =
      finalCertificateFile?.name ||
      request.finalDeliverableName ||
      `${request.serviceName.toLowerCase().replace(/\s+/g, "_")}_certificate_${certRef}.pdf`;
    const link = document.createElement("a");
    link.href = certUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Certificate download started");
  };

  const configuredShopEarning = Math.max(0, Number(request.amount || 0) - 10);
  const ouDetailRowClass = isOnlineUpload
    ? "flex flex-col gap-1 py-2.5 border-b border-slate-100 dark:border-slate-800 sm:flex-row sm:justify-between sm:items-start sm:gap-3"
    : "flex justify-between py-2 border-b border-slate-100 dark:border-slate-800";
  const ouDetailValueClass = isOnlineUpload
    ? "font-semibold text-slate-900 dark:text-white break-words min-w-0 sm:text-right sm:max-w-[62%]"
    : "font-semibold text-slate-900 dark:text-white";

  return (
    <div
      className={`w-full space-y-3 sm:space-y-6 pb-36 sm:pb-16 animate-in fade-in duration-200 ${
        isOnlineUpload ? "min-w-0 max-w-full overflow-x-hidden" : ""
      }`}
    >
      {/* 1. TOP NAVIGATION & HEADER */}
      {/* Mobile Top Header — Online Upload (responsive, with back + wrap) */}
      {isOnlineUpload ? (
      <div className="sm:hidden space-y-2.5 pb-1 min-w-0">
        <div className="flex items-start gap-2 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            title="Back"
          >
            <FiArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0 flex-1 space-y-1.5">
            <h1 className="text-base font-bold text-slate-900 dark:text-white tracking-tight leading-snug capitalize break-words">
              {request.serviceName}
            </h1>
            {customerVisibleRequestId(request) ? (
              <button
                type="button"
                onClick={() => {
                  const visibleId = customerVisibleRequestId(request);
                  if (!visibleId) {
                    toast.error("Customer request ID is not in this Shop payload");
                    return;
                  }
                  handleCopy(visibleId, "Request ID");
                }}
                className="inline-flex max-w-full items-center gap-1 rounded-full border border-slate-200/90 bg-slate-50/90 px-2 py-1 font-mono text-[11px] font-semibold text-slate-600 shadow-2xs hover:text-[#1677FF] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
                title="Click to copy Request ID"
              >
                <span className="truncate">{formatCustomerVisibleRequestId(request)}</span>
                <FiCopy className="w-2.5 h-2.5 text-slate-400 shrink-0" />
              </button>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
            {isCustomerCancellationRequested(currentRequest) && (
              <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-950/80 dark:border-amber-800 dark:text-amber-300">
                Cancellation Requested
              </span>
            )}
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                currentStage === "processing"
                  ? "bg-[#E8FAF0] text-[#0E8A4A] border border-[#B7F0D0]"
                  : currentStage === "accepted"
                  ? "bg-[#E8FAF0] text-[#0E8A4A] border border-[#B7F0D0]"
                  : currentStage === "rejected"
                  ? "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-400"
                  : currentStage === "upcoming"
                  ? "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-400"
                  : currentStage === "applied"
                  ? "bg-[#FAF5FF] text-purple-700 border border-purple-200/80 dark:bg-purple-950/40 dark:border-purple-900 dark:text-purple-300"
                  : "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-400"
              }`}
            >
              {currentStage === "processing"
                ? "PROCESSING"
                : currentStage === "accepted"
                ? "Claimed — start processing"
                : currentStage === "applied"
                ? "APPLIED"
                : currentStage === "rejected"
                ? "Rejected / Cancelled"
                : `Stage: ${currentStage}`}
            </span>
        </div>
        <button
          type="button"
          onClick={() => setShowChat(true)}
          className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 shadow-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <FiMessageSquare className="w-4 h-4 text-[#1677FF] shrink-0" />
          <span>Chat with Customer</span>
        </button>
      </div>
      ) : (
      <div className="sm:hidden space-y-1.5 pb-1">
        <div className="flex items-center justify-between gap-2">
          {/* Service Name Title & Compact Request ID */}
          <div className="min-w-0 flex-1 flex items-center gap-2">
            <h1 className="text-base font-bold text-slate-900 dark:text-white tracking-tight leading-snug capitalize truncate">
              {request.serviceName}
            </h1>
            {customerVisibleRequestId(request) ? (
              <button
                type="button"
                onClick={() => {
                  const visibleId = customerVisibleRequestId(request);
                  if (!visibleId) {
                    toast.error("Customer request ID is not in this Shop payload");
                    return;
                  }
                  handleCopy(visibleId, "Request ID");
                }}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200/90 bg-slate-50/90 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600 shadow-2xs hover:text-[#1677FF] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 shrink-0 cursor-pointer"
                title="Click to copy Request ID"
              >
                <span>{formatCustomerVisibleRequestId(request)}</span>
                <FiCopy className="w-2.5 h-2.5 text-slate-400" />
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isCustomerCancellationRequested(currentRequest) && (
              <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-950/80 dark:border-amber-800 dark:text-amber-300 whitespace-nowrap">
                Cancellation Requested
              </span>
            )}
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wide whitespace-nowrap ${
                currentStage === "processing"
                  ? "bg-[#E8FAF0] text-[#0E8A4A] border border-[#B7F0D0]"
                  : currentStage === "accepted"
                  ? "bg-[#E8FAF0] text-[#0E8A4A] border border-[#B7F0D0]"
                  : currentStage === "rejected"
                  ? "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-400"
                  : currentStage === "upcoming"
                  ? "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-400"
                  : currentStage === "applied"
                  ? "bg-[#FAF5FF] text-purple-700 border border-purple-200/80 dark:bg-purple-950/40 dark:border-purple-900 dark:text-purple-300"
                  : "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-400"
              }`}
            >
              {currentStage === "processing"
                ? "PROCESSING — OTP VERIFIED"
                : currentStage === "accepted"
                ? isOnlineUpload
                  ? "Claimed — start processing"
                  : "ACCEPTED — WAITING FOR OTP"
                : currentStage === "applied"
                ? "● STAGE: APPLIED"
                : currentStage === "rejected"
                ? "Rejected / Cancelled"
                : `Stage: ${currentStage}`}
            </span>
          </div>
        </div>
      </div>
      )}

      {/* Desktop Top Header (Preserved 100% Exactly) */}
      <div className="hidden sm:flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            title="Return to Request List"
          >
            <FiArrowLeft className="w-4 h-4" />
            <span>Back to Requests</span>
          </button>

          <div className="h-5 w-[1px] bg-slate-200 dark:bg-slate-700 hidden sm:block" />

          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Request ID
              </span>
              {customerVisibleRequestId(request) ? (
                <button
                  type="button"
                  onClick={() => {
                    const visibleId = customerVisibleRequestId(request);
                    if (!visibleId) {
                      toast.error("Customer request ID is not in this Shop payload");
                      return;
                    }
                    handleCopy(visibleId, "Request ID");
                  }}
                  className="group flex items-center gap-1.5 font-mono text-sm font-bold text-slate-900 dark:text-white hover:text-[#1677FF] cursor-pointer"
                  title="Click to copy Request ID"
                >
                  <span className="select-all tracking-tight">{formatCustomerVisibleRequestId(request)}</span>
                  <FiCopy className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#1677FF]" />
                </button>
              ) : (
                <span className="font-mono text-sm font-bold text-slate-400">—</span>
              )}
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white sm:text-2xl mt-0.5">
              {request.serviceName}
            </h1>
          </div>
        </div>

        {/* Status Pill & Action */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {isCustomerCancellationRequested(currentRequest) && (
            <div className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-950/60 dark:border-amber-800 dark:text-amber-300">
              <FiAlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>Cancellation Requested</span>
            </div>
          )}
          <div
            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider ${
              currentStage === "rejected"
                ? "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-400"
                : currentStage === "upcoming"
                ? "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-400"
                : currentStage === "accepted"
                ? "bg-teal-50 text-teal-700 border border-teal-200 dark:bg-teal-950/40 dark:border-teal-900 dark:text-teal-400"
                : currentStage === "processing"
                ? "bg-blue-50 text-[#1677FF] border border-blue-200 dark:bg-blue-950/40 dark:border-blue-900 dark:text-blue-400"
                : currentStage === "applied"
                ? "bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-950/40 dark:border-purple-900 dark:text-purple-400"
                : "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-400"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                currentStage === "rejected"
                  ? "bg-rose-500"
                  : currentStage === "upcoming"
                  ? "bg-amber-500 animate-pulse"
                  : currentStage === "accepted"
                  ? "bg-teal-500 animate-pulse"
                  : currentStage === "processing"
                  ? "bg-[#1677FF] animate-pulse"
                  : currentStage === "applied"
                  ? "bg-purple-500"
                  : "bg-emerald-500"
              }`}
            />
            <span>
              {currentStage === "rejected"
                ? "Status: Rejected / Cancelled"
                : currentStage === "accepted"
                ? isOnlineUpload
                  ? "Claimed — start processing"
                  : "Accepted — waiting for OTP"
                : `Stage: ${currentStage}`}
            </span>
          </div>

          {isOnlineUpload ? (
            <button
              type="button"
              onClick={() => setShowChat(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <FiMessageSquare className="w-3.5 h-3.5 text-[#1677FF]" />
              <span>Chat with Customer</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* 2. COMPACT CITIZEN CONTEXT & SUMMARY STRIP (DESKTOP) */}
      <div className="hidden sm:block rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5 text-sm">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Citizen Name
            </span>
            <div className="mt-1 flex items-center gap-1.5 font-medium text-slate-900 dark:text-white">
              <FiUser className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{request.customerName}</span>
            </div>
          </div>

          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Contact
            </span>
            <div className="mt-1 flex items-center gap-1.5 font-medium text-slate-900 dark:text-white">
              <FiPhone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <a href={`tel:${request.customerPhone}`} className="text-[#1677FF] hover:underline">
                {request.customerPhone}
              </a>
            </div>
          </div>

          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Scheduled Date
            </span>
            <div className="mt-1 flex items-center gap-1.5 font-medium text-slate-900 dark:text-white">
              <FiCalendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>{request.requestedDate}</span>
            </div>
          </div>

          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Delivery Mode
            </span>
            <div className="mt-1 flex items-center gap-1.5 font-medium text-slate-900 dark:text-white">
              {request.deliveryMode === "doorstep_delivery" ? (
                <>
                  <FiTruck className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <span>Doorstep Delivery</span>
                </>
              ) : isOnlineUpload ? (
                <>
                  <FiUploadCloud className="w-3.5 h-3.5 text-[#1677FF] shrink-0" />
                  <span>Online Upload</span>
                </>
              ) : (
                <>
                  <FiMapPin className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>Direct Visit</span>
                </>
              )}
            </div>
          </div>

          <div className="col-span-2 sm:col-span-4 lg:col-span-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Shop Service Earning
            </span>
            <div className="mt-1 flex items-center justify-between lg:justify-start gap-2">
              <span className="font-bold text-slate-900 dark:text-white">
                ₹{configuredShopEarning}
              </span>
              <span className="text-[11px] text-slate-400 font-medium">
                (Fee: ₹{request.amount})
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. COMPACT CITIZEN CONTEXT & SUMMARY STRIP (MOBILE) */}
      {isOnlineUpload ? (
      <div className="sm:hidden rounded-2xl border border-slate-100 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 min-w-0">
        <div className="grid grid-cols-2 gap-y-3 gap-x-2.5 min-w-0">
          <div className="min-w-0">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
              CITIZEN NAME
            </span>
            <div className="mt-1 flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white text-sm min-w-0">
              <FiUser className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{request.customerName}</span>
            </div>
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
              CONTACT
            </span>
            <div className="mt-1 flex items-center gap-1.5 font-semibold text-[#1677FF] text-sm min-w-0">
              <FiPhone className="w-3.5 h-3.5 text-[#1677FF] shrink-0" />
              <a href={`tel:${request.customerPhone}`} className="hover:underline truncate">
                {request.customerPhone}
              </a>
            </div>
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
              SCHEDULED DATE
            </span>
            <div className="mt-1 flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white text-sm min-w-0">
              <FiCalendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{request.requestedDate || (request.createdAt ? new Date(request.createdAt).toLocaleDateString("en-GB") : "Today")}</span>
            </div>
            <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-[#1677FF] dark:text-blue-400">
              <FiUploadCloud className="h-3 w-3 shrink-0" />
              <span>Online Upload</span>
            </div>
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
              AMOUNT
            </span>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
              <span className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                ₹{Number(request.amount || 0).toLocaleString("en-IN")}
              </span>
            </div>
          </div>
        </div>
      </div>
      ) : (
      <div className="sm:hidden rounded-3xl border border-slate-100 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-2 gap-y-3.5 gap-x-3">
          {/* Citizen Name */}
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
              CITIZEN NAME
            </span>
            <div className="mt-1 flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white text-sm">
              <FiUser className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{request.customerName}</span>
            </div>
          </div>

          {/* Contact */}
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
              CONTACT
            </span>
            <div className="mt-1 flex items-center gap-1.5 font-semibold text-[#1677FF] text-sm">
              <FiPhone className="w-3.5 h-3.5 text-[#1677FF] shrink-0" />
              <a href={`tel:${request.customerPhone}`} className="hover:underline">
                {request.customerPhone}
              </a>
            </div>
          </div>

          {/* Scheduled Date & Direct Visit */}
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
              SCHEDULED DATE
            </span>
            <div className="mt-1 flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white text-sm">
              <FiCalendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>{request.requestedDate || (request.createdAt ? new Date(request.createdAt).toLocaleDateString("en-GB") : "Today")}</span>
            </div>
            <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>Direct Visit</span>
            </div>
          </div>

          {/* Shop Earning */}
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
              SHOP EARNING
            </span>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-base font-bold text-slate-900 dark:text-white">
                ₹{configuredShopEarning}
              </span>
              <span className="text-xs text-slate-400 font-normal">
                {"{Fee: ₹" + request.amount + "}"}
              </span>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* 3. FOUR-STAGE PROGRESS STEPPER (Displayed for standard workflow) */}
      {currentStage !== "rejected" ? (
        <div className={`rounded-3xl border border-slate-100 bg-white p-4 sm:p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 ${isOnlineUpload ? "min-w-0 overflow-hidden" : ""}`}>
          <div className={`grid grid-cols-4 relative ${isOnlineUpload ? "gap-0.5 sm:gap-4" : "gap-1.5 sm:gap-4"}`}>
            {[
              { id: "upcoming", step: 1, label: "Upcoming", desc: "Citizen Req" },
              { id: "processing", step: 2, label: "Processing", desc: "Verification" },
              { id: "applied", step: 3, label: "Applied", desc: "Gov Portal" },
              { id: "completed", step: 4, label: "Completed", desc: "Settled" },
            ].map((item, index, arr) => {
              const stepOrder = ["upcoming", "processing", "applied", "completed"];
              const stepperStage = currentStage === "accepted" ? "upcoming" : currentStage;
              const currentIdx = stepOrder.indexOf(stepperStage);
              const isDone = currentIdx > index;
              const isCurrent = currentIdx === index;

              return (
                <div key={item.id} className="flex flex-col items-center text-center relative">
                  {/* Connecting Line */}
                  {index < arr.length - 1 && (
                    <div
                      className={`absolute top-4 left-1/2 w-full h-[2px] -z-0 transition-colors ${
                        isDone ? "bg-[#1677FF]" : "bg-slate-200 dark:bg-slate-700"
                      }`}
                    />
                  )}

                  {/* Step Circle */}
                  <div
                    className={`z-10 flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-all shadow-sm ${
                      isDone
                        ? "bg-[#1677FF] text-white"
                        : isCurrent
                        ? "bg-[#1677FF] text-white ring-4 ring-[#1677FF]/20"
                        : "bg-slate-100 text-slate-400 border border-slate-200 dark:bg-slate-800 dark:border-slate-700"
                    }`}
                  >
                    {isDone ? <FiCheck className="w-4 h-4 stroke-[2.5]" /> : item.step}
                  </div>

                  <p
                    className={`mt-2 text-xs sm:text-sm font-semibold truncate ${
                      isCurrent
                        ? "text-[#1677FF] dark:text-blue-400 font-bold border-b-2 border-[#1677FF] pb-0.5"
                        : isDone
                        ? "text-slate-800 dark:text-slate-200"
                        : "text-slate-400 dark:text-slate-500"
                    }`}
                  >
                    {item.label}
                  </p>
                  <p className={`${isOnlineUpload ? "hidden sm:block" : "block"} text-[10px] sm:text-[11px] text-slate-400 truncate mt-0.5 leading-tight`}>
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Requirement 4: Customer Order Cancellation Request Indicator Banner */}
      {isCustomerCancellationRequested(currentRequest) && (
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/95 p-4 shadow-xs dark:border-amber-700/80 dark:bg-amber-950/40">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-200/80 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300">
              <FiAlertTriangle className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-amber-950 dark:text-amber-200">
                  Customer Order Cancellation Request
                </h3>
                <span className="rounded-full bg-amber-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-900 dark:bg-amber-900 dark:text-amber-200">
                  Cancellation Pending
                </span>
              </div>
              <p className="mt-1 text-xs text-amber-900/90 dark:text-amber-300 leading-relaxed">
                The customer has requested to cancel this service request. This order remains active in its current processing stage until reviewed. Avoid incurring non-refundable government portal fees or completing external filings while cancellation is pending review.
              </p>
              {getCustomerCancellationReason(currentRequest) && (
                <div className="mt-2 rounded-xl bg-amber-100/70 p-2.5 text-xs text-amber-900 dark:bg-amber-900/40 dark:text-amber-200 border border-amber-200/80 dark:border-amber-800/60">
                  <span className="font-bold">Customer Reason:</span> &ldquo;{getCustomerCancellationReason(currentRequest)}&rdquo;
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STAGE 1: UPCOMING WORKSPACE */}
      {/* ========================================================================= */}
      {currentRequest.deliveryMode === "direct_visit" &&
        (currentStage === "accepted" || currentStage === "processing" || currentStage === "applied") && (
        <CustomerRequestOtpPanel
          requestId={detailId || undefined}
          shopId={shopID}
          isVerified={currentStage === "processing" || currentStage === "applied"}
          onVerified={() => {
            if (detailId) {
              void fetchRequestById(detailId);
              onOtpVerified?.(detailId);
            }
          }}
        />
      )}

      {(currentStage === "accepted" || currentStage === "processing") && (
        <ShopOrderSlaActions request={currentRequest} onUnassigned={onBack} />
      )}

      {currentStage === "accepted" && currentRequest.deliveryMode === "direct_visit" && (
        <div className="rounded-3xl border border-emerald-200/60 bg-[#EFFCF7] dark:bg-emerald-950/30 dark:border-emerald-900/60 p-4 flex items-start gap-3.5 shadow-2xs">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <FiShield className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-emerald-950 dark:text-emerald-300 leading-snug">
              Request accepted — waiting for customer OTP
            </h3>
            <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400 leading-relaxed">
              Ask the citizen for the 6-digit request OTP to start processing. Direct store presence verified.
            </p>
          </div>
        </div>
      )}

      {currentStage === "accepted" && isOnlineUpload && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-900/60 dark:bg-blue-950/20 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-start gap-3 flex-1">
              <FiUploadCloud className="w-5 h-5 text-[#1677FF] dark:text-blue-400 mt-0.5 shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-blue-900 dark:text-blue-300">
                  Order claimed — start processing when ready
                </h3>
                <p className="mt-0.5 text-xs text-blue-700 dark:text-blue-400">
                  {trackingRecordId
                    ? "Start Processing sends PUT /v2/service-request/shop/start-order with the tracking record as request_id."
                    : ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleStartOnlineOrder()}
              disabled={isStartingOrder || !trackingRecordId}
              title={!trackingRecordId ? ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE : "Start Processing"}
              className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#1677FF] px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#0E63D8] disabled:cursor-not-allowed disabled:opacity-50 shrink-0"
            >
              {isStartingOrder ? "Starting..." : "Start Processing"}
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 min-w-0">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FiFileText className="w-4 h-4 text-[#1677FF] shrink-0" />
              Online Upload order details
            </h3>
            <div className="mt-4 space-y-0 text-sm min-w-0">
              <div className={ouDetailRowClass}>
                <span className="text-slate-500 shrink-0">Service</span>
                <span className={ouDetailValueClass}>{currentRequest.serviceName || "Not available"}</span>
              </div>
              <div className={ouDetailRowClass}>
                <span className="text-slate-500 shrink-0">Category</span>
                <span className={ouDetailValueClass}>{currentRequest.serviceType || "Not available"}</span>
              </div>
              <div className={ouDetailRowClass}>
                <span className="text-slate-500 shrink-0">Citizen</span>
                <span className={ouDetailValueClass}>{currentRequest.customerName || "Not available"}</span>
              </div>
              <div className={ouDetailRowClass}>
                <span className="text-slate-500 shrink-0">Contact</span>
                <span className={ouDetailValueClass}>{currentRequest.customerPhone || "Not available"}</span>
              </div>
              <div className={ouDetailRowClass}>
                <span className="text-slate-500 shrink-0">Payment</span>
                <span className={`${ouDetailValueClass} capitalize`}>{currentRequest.payment_status || "Not available"}</span>
              </div>
              <div className={ouDetailRowClass}>
                <span className="text-slate-500 shrink-0">Amount</span>
                <span className={ouDetailValueClass}>₹{Number(currentRequest.amount || 0).toLocaleString("en-IN")}</span>
              </div>
              <div className="flex flex-col gap-1 py-2.5 sm:flex-row sm:justify-between sm:items-start sm:gap-3">
                <span className="text-slate-500 shrink-0">Tracking record</span>
                <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white break-all min-w-0 sm:text-right sm:max-w-[62%]">
                  {trackingRecordId || "Not available"}
                </span>
              </div>
            </div>
            {currentRequest.serviceDetails ? (
              <p className="mt-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-600 dark:text-slate-300 break-words">
                {currentRequest.serviceDetails}
              </p>
            ) : null}
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-500 mb-2">
                Documents ({documents.length})
              </p>
              {isOnlineUpload ? <OnlineReturnFileBanner request={currentRequest} /> : null}
              {documents.length === 0 ? (
                <p className="text-xs text-slate-400">
                  {isOnlineUpload && (currentRequest.returnFileStatus === "loading" || currentRequest.returnFileStatus === "idle")
                    ? ""
                    : "No documents were returned for this request."}
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {documents.map((doc) => (
                    <li key={doc.id} className="text-xs text-slate-700 dark:text-slate-300 truncate">
                      {doc.name}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {currentStage === "upcoming" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-900/60 dark:bg-amber-950/20 flex items-start gap-3">
            <FiClock className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
            <div className={isOnlineUpload ? "min-w-0" : undefined}>
              <h3 className="text-sm font-bold text-amber-900 dark:text-amber-300">
                New Request Awaiting Acceptance
              </h3>
              <p className="mt-0.5 text-xs text-amber-700 dark:text-amber-400">
                Review citizen requirements and uploaded document checklist below. Accepting will allocate this request to your shop counter and unlock the Document Verification Workspace.
              </p>
            </div>
          </div>

          <div className={`grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 ${isOnlineUpload ? "min-w-0" : ""}`}>
            <div className="lg:col-span-2 space-y-4 sm:space-y-6 min-w-0">
              {/* Service Scheme Details */}
              <div className={`rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 min-w-0 ${isOnlineUpload ? "p-3.5 sm:p-5" : "p-5"}`}>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FiFileText className="w-4 h-4 text-[#1677FF]" />
                  Service Intake Details
                </h3>
                <div className="mt-4 space-y-0 text-sm min-w-0">
                  <div className={ouDetailRowClass}>
                    <span className="text-slate-500 shrink-0">Service Category</span>
                    <span className={ouDetailValueClass}>{request.serviceType || "Revenue / E-Sevai"}</span>
                  </div>
                  <div className={ouDetailRowClass}>
                    <span className="text-slate-500 shrink-0">Service Scheme</span>
                    <span className={ouDetailValueClass}>{request.serviceName}</span>
                  </div>
                  <div className={ouDetailRowClass}>
                    <span className="text-slate-500 shrink-0">Citizen Address</span>
                    <span className={isOnlineUpload ? ouDetailValueClass : "font-semibold text-slate-900 dark:text-white text-right max-w-xs"}>{currentRequest.location || "Not provided"}</span>
                  </div>
                  <div className={isOnlineUpload ? "flex flex-col gap-1 py-2.5 sm:flex-row sm:justify-between sm:items-start sm:gap-3" : "flex justify-between py-2"}>
                    <span className="text-slate-500 shrink-0">Fulfillment Mode</span>
                    <span className={ouDetailValueClass}>
                      {request.deliveryMode === "doorstep_delivery"
                        ? "Doorstep Delivery by Admin Runner"
                        : request.deliveryMode === "online_upload"
                          ? "Online Upload"
                          : "Direct In-Shop Counter Visit"}
                    </span>
                  </div>
                </div>

                {request.serviceDetails && (
                  <div className={`mt-4 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-600 dark:text-slate-300 ${isOnlineUpload ? "break-words" : ""}`}>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">Customer Note / Details: </span>
                    {request.serviceDetails}
                  </div>
                )}
              </div>

              {/* Uploaded Documents Inventory */}
              <div className={`rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 min-w-0 ${isOnlineUpload ? "p-3.5 sm:p-5" : "p-5"}`}>
                <div className={`flex ${isOnlineUpload ? "flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between" : "items-center justify-between"}`}>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-start sm:items-center gap-2 min-w-0">
                    <FiLayers className="w-4 h-4 text-[#1677FF] shrink-0 mt-0.5 sm:mt-0" />
                    <span className={isOnlineUpload ? "break-words" : ""}>
                      Customer Document Inventory ({documents.length} Files Attached)
                    </span>
                  </h3>
                  <span className="text-xs bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-full text-slate-600 dark:text-slate-300 font-medium shrink-0">
                    Inspection unlocks in Processing
                  </span>
                </div>
                {isOnlineUpload ? <OnlineReturnFileBanner request={currentRequest} /> : null}

                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {documents.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 sm:col-span-2">
                      {isOnlineUpload && (currentRequest.returnFileStatus === "loading" || currentRequest.returnFileStatus === "idle")
                        ? ""
                        : "No customer documents were returned for this request."}
                    </p>
                  ) : documents.map((doc) => {
                    const canOpen = Boolean(doc.url) || Boolean(doc.invoiceRequestId);
                    return (
                    <div
                      key={doc.id}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-start gap-3"
                    >
                      <div className="h-8 w-8 rounded-lg bg-blue-50 text-[#1677FF] flex items-center justify-center shrink-0">
                        <FiFileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {doc.name}
                        </p>
                        <p className={`text-[11px] text-slate-400 mt-0.5 ${isOnlineUpload ? "break-words" : ""}`}>
                          {doc.label} • {canOpen ? doc.fileSize : (doc.unavailableDetail || "File not included in the response")}
                        </p>
                        {canOpen && (
                          <button
                            type="button"
                            onClick={() => void handleDownloadDoc(doc)}
                            className={`mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#1677FF] hover:underline ${isOnlineUpload ? "min-h-9" : ""}`}
                          >
                            <FiEye className="w-3 h-3" />
                            View
                          </button>
                        )}
                      </div>
                    </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Actions Card */}
            <div className="space-y-6 min-w-0">
              <div className={`rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 ${isOnlineUpload ? "p-3.5 sm:p-5" : "p-5"}`}>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Take Action on Request
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Accept to start document verification, or reject to release for rebroadcast to nearby shops.
                </p>

                <div className="mt-5 space-y-3">
                  <button
                    onClick={handleAcceptRequest}
                    disabled={isAccepting || (currentRequest.deliveryMode !== "online_upload" && !queueActionId(currentRequest))}
                    title={
                      currentRequest.deliveryMode !== "online_upload" && !queueActionId(currentRequest)
                        ? QUEUE_ID_REQUIRED_MESSAGE
                        : undefined
                    }
                    className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1677FF] px-4 text-sm font-bold text-white shadow-md transition-all hover:bg-[#0E63D8] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 ${
                      isOnlineUpload ? "min-h-11 h-auto py-3" : "h-12"
                    }`}
                  >
                    <FiCheckCircle className="w-4 h-4 shrink-0" />
                    <span>
                      {isAccepting
                        ? currentRequest.deliveryMode === "online_upload"
                          ? "Claiming..."
                          : "Accepting..."
                        : currentRequest.deliveryMode === "direct_visit"
                          ? "Accept Request"
                          : currentRequest.deliveryMode === "online_upload"
                            ? "Claim Order"
                            : "Accept Request & Start Processing"}
                    </span>
                  </button>

                  <button
                    onClick={() => setShowRejectModal(true)}
                    className={`w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50/50 px-3 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100/60 dark:border-rose-900/50 dark:bg-rose-950/20 dark:text-rose-400 ${
                      isOnlineUpload ? "min-h-11 h-auto py-2.5 text-center whitespace-normal" : "h-10"
                    }`}
                  >
                    <FiX className="w-3.5 h-3.5 shrink-0" />
                    <span>{isOnlineUpload ? "Decline & rebroadcast" : <>Decline &amp; Rebroadcast to Network</>}</span>
                  </button>
                </div>

                <div className="mt-5 border-t border-slate-100 dark:border-slate-800 pt-4 text-xs text-slate-400 space-y-1.5">
                  <p className={`flex gap-1.5 text-emerald-600 font-medium ${isOnlineUpload ? "items-start" : "items-center"}`}>
                    <FiRadio className={`w-3.5 h-3.5 shrink-0 ${isOnlineUpload ? "mt-0.5" : ""}`} />
                    <span className={isOnlineUpload ? "break-words" : undefined}>Pre-acceptance rejection triggers automatic rebroadcast</span>
                  </p>
                  <p>
                    {currentRequest.deliveryMode === "direct_visit"
                      ? "Customer request OTP is entered in the verification panel. Entering the 6-digit code unlocks the processing workspace."
                      : currentRequest.deliveryMode === "online_upload"
                        ? "Claiming assigns this broadcast order to your shop. Then use Start Processing (no customer OTP)."
                        : "✔ Direct transition without OTP"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STAGE 2: PROCESSING WORKSPACE (DOCUMENT VERIFICATION & APPLICATION) */}
      {/* ========================================================================= */}
      {currentStage === "processing" && (
        <div className="space-y-4 sm:space-y-6 animate-in fade-in duration-200">
          {/* MOBILE DIRECT VISIT STAGE 2 VIEW (Matches uploaded reference image exactly) */}
          <div className="sm:hidden space-y-3.5">
            {/* 1. Customer Documents Card */}
            <div className="rounded-3xl border border-slate-100 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
              {/* Header */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FiFileText className="w-4 h-4 text-[#1677FF]" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Customer Documents</h3>
                  <span className="text-xs text-slate-400">
                    [{Object.values(verifiedDocs).filter(Boolean).length}/{documents.length} Verified]
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadAllDocs}
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-2.5 text-xs font-bold text-[#1677FF] shadow-2xs hover:bg-blue-50 cursor-pointer dark:bg-slate-900 dark:border-blue-900"
                >
                  <FiDownload className="w-3.5 h-3.5" />
                  <span>Download (ZIP)</span>
                </button>
              </div>
              {isOnlineUpload ? <OnlineReturnFileBanner request={currentRequest} /> : null}

              {/* Uploaded Documents List (Mobile) */}
              {documents.length > 0 && (
                <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <span>Uploaded Files ({documents.length})</span>
                    <span className="text-[10px] text-slate-400 font-normal">Tap to inspect</span>
                  </div>
                  <div className="space-y-2">
                    {documents.map((doc, idx) => {
                      const isSelected = doc.id === activeDoc?.id;
                      const isVerified = Boolean(verifiedDocs[doc.id]);
                      const isAccessible = isDocAccessible(idx);
                      const isReviewed = Boolean(reviewedDocIds[doc.id]) || (isSelected && isAccessible);
                      const canOpen = Boolean(doc.url) || Boolean(doc.invoiceRequestId);

                      return (
                        <div
                          key={doc.id}
                          onClick={() => {
                            if (isAccessible) {
                              handleReviewDoc(doc.id, idx);
                            } else {
                              toast.error(`Please verify "${documents[idx - 1]?.name}" before reviewing this document.`);
                            }
                          }}
                          className={`p-3 rounded-2xl border transition-all ${
                            !isAccessible
                              ? "border-slate-200/60 bg-slate-100/50 opacity-60 dark:border-slate-800 dark:bg-slate-900/40 cursor-not-allowed"
                              : isSelected
                              ? "border-[#1677FF] bg-blue-50/60 dark:bg-blue-950/20 shadow-xs cursor-pointer"
                              : "border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900/60 hover:border-slate-300 cursor-pointer"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <span
                                className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 text-[11px] font-bold ${
                                  !isAccessible
                                    ? "bg-slate-200 text-slate-400 dark:bg-slate-800 dark:text-slate-500"
                                    : isVerified
                                    ? "bg-emerald-500 text-white"
                                    : doc.isPdf
                                    ? "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
                                    : "bg-blue-50 text-[#1677FF] dark:bg-blue-950/40 dark:text-blue-400"
                                }`}
                              >
                                {!isAccessible ? (
                                  <FiLock className="w-3.5 h-3.5" />
                                ) : isVerified ? (
                                  <FiCheck className="w-3.5 h-3.5" />
                                ) : doc.isPdf ? (
                                  "PDF"
                                ) : (
                                  doc.fileType || "IMG"
                                )}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p
                                  className={`text-xs font-bold truncate ${
                                    !isAccessible ? "text-slate-400" : "text-slate-900 dark:text-white"
                                  }`}
                                >
                                  {doc.name}
                                </p>
                                <p className="text-[11px] text-slate-400 truncate">
                                  {!isAccessible ? (
                                    <span className="text-amber-600 dark:text-amber-400 font-medium">
                                      Locked • Verify doc {idx} first
                                    </span>
                                  ) : isVerified ? (
                                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                      ✓ Verified
                                    </span>
                                  ) : isReviewed ? (
                                    <span className="text-blue-600 dark:text-sky-400">
                                      Reviewed • Ready to verify
                                    </span>
                                  ) : (
                                    `${doc.fileSize} • Tap View to inspect`
                                  )}
                                </p>
                              </div>
                            </div>

                            {/* Actions: View, Download, Verify */}
                            <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                              {isAccessible && canOpen && (
                                <button
                                  type="button"
                                  onClick={() => handleReviewDoc(doc.id, idx)}
                                  className={`h-7 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                                    isSelected
                                      ? "bg-[#1677FF] text-white"
                                      : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                                  }`}
                                  title="View document on canvas"
                                >
                                  <FiEye className="w-3 h-3" />
                                  <span>View</span>
                                </button>
                              )}
                              {isAccessible && canOpen && (
                                <button
                                  type="button"
                                  onClick={() => void handleDownloadDoc(doc)}
                                  className="h-7 w-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer transition-colors"
                                  title="Download document"
                                >
                                  <FiDownload className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {isAccessible && (
                                isVerified ? (
                                  <button
                                    type="button"
                                    onClick={() => handleUnverifyDoc(doc.id, doc.name)}
                                    className="h-7 px-2 rounded-lg bg-emerald-500 border border-emerald-500 text-white flex items-center gap-1 text-[11px] font-bold cursor-pointer transition-colors"
                                    title="Verified (click to undo)"
                                  >
                                    <FiCheck className="w-3.5 h-3.5" />
                                    <span>Verified</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleVerifyDoc(doc.id, doc.name, idx)}
                                    disabled={!isReviewed}
                                    className={`h-7 px-2.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                                      isReviewed
                                        ? "bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer shadow-2xs"
                                        : "bg-slate-100 text-slate-400 cursor-not-allowed dark:bg-slate-800 dark:text-slate-500"
                                    }`}
                                    title={isReviewed ? "Verify this document" : "Please view and review before verifying"}
                                  >
                                    <FiCheck className="w-3.5 h-3.5" />
                                    <span>Verify</span>
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Inspection View Header */}
              <div className="flex items-center justify-between text-xs text-slate-500 font-medium pt-1">
                <span className="truncate max-w-[180px]">
                  {activeDoc ? activeDoc.name : "Customer Document Inspection View"}
                </span>
                <div className="flex items-center gap-1.5 font-mono text-xs">
                  {activeDoc && (
                    <>
                      <button
                        type="button"
                        onClick={handleZoomOut}
                        disabled={docZoom <= 0.5}
                        className="hover:text-slate-800 dark:hover:text-white p-0.5 text-slate-500 disabled:opacity-30 cursor-pointer"
                        title="Zoom Out"
                      >
                        <FiZoomOut className="w-3.5 h-3.5" />
                      </button>
                      <span>{Math.round(docZoom * 100)}%</span>
                      <button
                        type="button"
                        onClick={handleZoomIn}
                        disabled={docZoom >= 3.0}
                        className="hover:text-slate-800 dark:hover:text-white p-0.5 text-slate-500 disabled:opacity-30 cursor-pointer"
                        title="Zoom In"
                      >
                        <FiZoomIn className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={handleRotate} className="hover:text-slate-800 p-0.5 cursor-pointer" title="Rotate">
                        <FiRotateCw className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={handleResetZoom} className="hover:text-slate-800 text-[11px] px-1 cursor-pointer" title="Reset">
                        Reset
                      </button>
                    </>
                  )}
                  {!activeDoc && (
                    <>
                      <span>100%</span>
                      <button type="button" onClick={handleRotate} className="hover:text-slate-800 p-0.5" title="Rotate">
                        <FiRotateCw className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Document Canvas / Empty Placeholder */}
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 dark:bg-slate-950/40 p-4 text-center min-h-[140px] flex items-center justify-center">
                {!activeDoc ? (
                  <div className="py-2">
                    <div className="w-10 h-10 mx-auto rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-2">
                      <FiFileText className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      No document selected or file unavailable
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Attachments submitted by citizen will appear here
                    </p>
                  </div>
                ) : !activeDoc.url ? (
                  <div className="py-3 px-2 text-center">
                    <FiAlertCircle className="w-8 h-8 mx-auto mb-2 text-amber-500" />
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{activeDoc.name}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {activeDoc.unavailableDetail || "Direct preview URL not provided by the server."}
                    </p>
                    {activeDoc.fileName && (
                      <p className="text-[10px] font-mono text-slate-400 mt-1">File: {activeDoc.fileName}</p>
                    )}
                  </div>
                ) : activeDoc.isPdf ? (
                  <div className="w-full space-y-2">
                    <iframe
                      src={activeDoc.url}
                      title={activeDoc.name}
                      className="w-full h-[280px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white"
                    />
                    <div className="flex items-center justify-between text-xs pt-1 px-1">
                      <span className="text-[11px] text-slate-400 font-mono truncate">{activeDoc.fileName}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowFullscreenModal(true)}
                          className="text-[11px] font-semibold text-[#1677FF] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <FiMaximize2 className="w-3 h-3" />
                          Fullscreen
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownloadDoc(activeDoc)}
                          className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <FiDownload className="w-3 h-3" />
                          Download
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="w-full flex flex-col items-center justify-center overflow-hidden py-1">
                    <div
                      style={{
                        transform: `scale(${docZoom}) rotate(${docRotation}deg)`,
                        transition: "transform 0.15s ease-out",
                        transformOrigin: "center center",
                      }}
                      className="w-full max-w-[280px] rounded-xl overflow-hidden shadow-sm bg-white"
                    >
                      <img
                        src={activeDoc.url}
                        alt={activeDoc.name}
                        className="w-full h-auto object-contain block mx-auto cursor-pointer"
                        onClick={() => setShowFullscreenModal(true)}
                      />
                    </div>
                    <div className="w-full flex items-center justify-between text-xs pt-2.5 px-1">
                      <span className="text-[11px] text-slate-400 font-mono truncate">{activeDoc.fileName}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowFullscreenModal(true)}
                          className="text-[11px] font-semibold text-[#1677FF] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <FiMaximize2 className="w-3 h-3" />
                          Fullscreen
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownloadDoc(activeDoc)}
                          className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <FiDownload className="w-3 h-3" />
                          Download
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Cannot Complete Request Alert */}
              <div className="rounded-2xl border border-rose-100 bg-rose-50/60 p-3 dark:border-rose-900/40 dark:bg-rose-950/20">
                <div className="flex items-start gap-2">
                  <FiAlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs font-bold text-rose-900 dark:text-rose-300">
                      Cannot Complete Request?
                    </h4>
                    <p className="text-[11px] text-rose-700 dark:text-rose-400 mt-0.5">
                      Portal/doc failure? Submit for abandonment under Admin review.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowAbandonModal(true)}
                      className="mt-1 text-xs font-bold text-rose-600 hover:text-rose-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <FiX className="w-3 h-3" />
                      <span>Abandon Request (Admin Review)</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Submit to Government Portal & Move to Applied Card */}
            <div className="rounded-3xl border border-slate-100 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                  <FiCheck className="w-4 h-4 stroke-[2.5]" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                    Submit to Government Portal & Move to Applied
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Once you submit this application on the Tamil Nadu Government E-Sevai portal, enter the generated Reference / Acknowledgement Number below.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmitGovApplication} className="mt-4 space-y-3.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    {isOnlineUpload ? "Acknowledgment number" : "Government Application / Reference ID"}{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={govRefNumber}
                    onChange={(e) => setGovRefNumber(e.target.value)}
                    placeholder="e.g. TN-ESV-2026-884129"
                    required
                    className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-3.5 font-mono text-sm font-semibold text-slate-900 shadow-2xs outline-none transition-colors focus:border-[#1677FF] focus:ring-2 focus:ring-[#1677FF]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                    Acknowledgement Slip {isOnlineUpload ? <span className="text-rose-500">*</span> : "(Optional File)"}
                  </label>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      setAckSlipFile(file);
                      if (file) toast.success(`Attached ${file.name}`);
                    }}
                    className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500 file:mr-3 file:py-1 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#1677FF] hover:file:bg-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400"
                  />
                </div>

                <button
                  type="submit"
                  disabled={
                    submittingRef ||
                    !govRefNumber.trim() ||
                    (isOnlineUpload && (!ackSlipFile || !trackingRecordId))
                  }
                  title={isOnlineUpload && !trackingRecordId ? ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE : undefined}
                  className="w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-emerald-600/20 shadow-md cursor-pointer transition-all active:scale-[0.99] disabled:opacity-50"
                >
                  <FiCheck className="w-4 h-4 stroke-[2.5]" />
                  <span>
                    {submittingRef
                      ? "Submitting..."
                      : isOnlineUpload
                        ? "Upload acknowledgment"
                        : "Submit Application & Mark as Applied →"}
                  </span>
                </button>
              </form>
            </div>
          </div>

          {/* DESKTOP VIEW (Preserved 100%) */}
          <div className="hidden sm:block space-y-6">
          {/* Stage Banner */}
          <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 dark:border-blue-900/60 dark:bg-blue-950/20 flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <FiShield className="w-5 h-5 text-[#1677FF] dark:text-blue-400 mt-0.5 shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-blue-900 dark:text-blue-300">
                  {isOnlineUpload
                    ? "Online Upload processing"
                    : "Document Verification & Application Preparation Workspace"}
                </h3>
                <p className="mt-0.5 text-xs text-blue-700 dark:text-blue-400">
                  {isOnlineUpload
                    ? "Review returned documents, then enter the government acknowledgment number and upload the slip."
                    : "Verify the customer's uploaded certificates on the canvas, download documents if required, and enter the Government Portal Application / Reference ID below to move this request to Applied."}
                </p>
              </div>
            </div>
            <button
              onClick={handleDownloadAllDocs}
              className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-300 bg-white px-2.5 text-xs font-semibold text-[#1677FF] shadow-sm hover:bg-blue-50 dark:bg-slate-900 dark:border-blue-800"
            >
              <FiDownload className="w-3.5 h-3.5" />
              <span>Download All (ZIP)</span>
            </button>
          </div>

          {/* Mobile Tab Switcher */}
          <div className="flex sm:hidden border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden p-1 bg-slate-100 dark:bg-slate-800">
            <button
              onClick={() => setMobileTab("list")}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                mobileTab === "list"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white"
                  : "text-slate-500"
              }`}
            >
              Document List ({documents.length})
            </button>
            <button
              onClick={() => setMobileTab("preview")}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                mobileTab === "preview"
                  ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white"
                  : "text-slate-500"
              }`}
            >
              Document Preview
            </button>
          </div>

          {/* SPLIT DOCUMENT WORKSPACE */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Document Navigation & Verification Checklist (4 cols) */}
            <div
              className={`lg:col-span-4 space-y-4 ${
                mobileTab === "preview" ? "hidden sm:block" : "block"
              }`}
            >
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <FiLayers className="w-4 h-4 text-[#1677FF]" />
                    Customer Documents
                  </h3>
                  <span className="text-xs text-slate-400">
                    [{Object.values(verifiedDocs).filter(Boolean).length}/{documents.length} Verified]
                  </span>
                </div>
                {isOnlineUpload ? <OnlineReturnFileBanner request={currentRequest} /> : null}

                <div className="mt-3 space-y-2">
                  {documents.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-400">
                      {isOnlineUpload && (currentRequest.returnFileStatus === "loading" || currentRequest.returnFileStatus === "idle")
                        ? ""
                        : "No uploaded documents attached to this order."}
                    </div>
                  ) : (
                    documents.map((doc, idx) => {
                      const isSelected = doc.id === activeDoc?.id;
                      const isVerified = Boolean(verifiedDocs[doc.id]);
                      const isAccessible = isDocAccessible(idx);
                      const isReviewed = Boolean(reviewedDocIds[doc.id]) || (isSelected && isAccessible);
                      const canOpen = Boolean(doc.url) || Boolean(doc.invoiceRequestId);

                      return (
                        <div
                          key={doc.id}
                          onClick={() => {
                            if (isAccessible) {
                              handleReviewDoc(doc.id, idx);
                            } else {
                              toast.error(`Please verify "${documents[idx - 1]?.name}" before reviewing this document.`);
                            }
                          }}
                          className={`group relative p-3 rounded-xl border text-left transition-all ${
                            !isAccessible
                              ? "border-slate-200/60 bg-slate-100/50 opacity-60 dark:border-slate-800 dark:bg-slate-900/40 cursor-not-allowed"
                              : isSelected
                              ? "border-[#1677FF] bg-blue-50/60 dark:bg-blue-950/30 shadow-sm cursor-pointer"
                              : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <span
                                className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold ${
                                  !isAccessible
                                    ? "bg-slate-200 text-slate-400 dark:bg-slate-800 dark:text-slate-500"
                                    : isVerified
                                    ? "bg-emerald-500 text-white"
                                    : isSelected
                                    ? "bg-[#1677FF] text-white"
                                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                }`}
                              >
                                {!isAccessible ? (
                                  <FiLock className="w-3.5 h-3.5" />
                                ) : isVerified ? (
                                  <FiCheck className="w-3.5 h-3.5" />
                                ) : doc.isPdf ? (
                                  "PDF"
                                ) : (
                                  doc.fileType || "DOC"
                                )}
                              </span>
                              <div className="min-w-0">
                                <p
                                  className={`text-xs font-bold truncate ${
                                    !isAccessible ? "text-slate-400" : "text-slate-900 dark:text-white"
                                  }`}
                                >
                                  {doc.name}
                                </p>
                                <p className="text-[11px] text-slate-400 truncate">
                                  {!isAccessible ? (
                                    <span className="text-amber-600 dark:text-amber-400 font-medium">
                                      Locked • Verify doc {idx} first
                                    </span>
                                  ) : isVerified ? (
                                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                      ✓ Verified
                                    </span>
                                  ) : isReviewed ? (
                                    <span className="text-blue-600 dark:text-sky-400">
                                      Reviewed • Ready to verify
                                    </span>
                                  ) : (
                                    `${doc.fileSize} • Tap View to inspect`
                                  )}
                                </p>
                                <div className="mt-2 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                  {isAccessible && canOpen && (
                                    <button
                                      type="button"
                                      onClick={() => handleReviewDoc(doc.id, idx)}
                                      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold bg-blue-50 text-[#1677FF] hover:bg-blue-100 dark:bg-blue-950/60 dark:text-sky-300 cursor-pointer"
                                    >
                                      <FiEye className="w-3 h-3" />
                                      View
                                    </button>
                                  )}
                                  {isAccessible && canOpen && (
                                    <button
                                      type="button"
                                      onClick={() => void handleDownloadDoc(doc)}
                                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 hover:underline cursor-pointer"
                                    >
                                      <FiDownload className="w-3 h-3" />
                                      Download
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div onClick={(e) => e.stopPropagation()}>
                              {isAccessible && (
                                isVerified ? (
                                  <button
                                    type="button"
                                    onClick={() => handleUnverifyDoc(doc.id, doc.name)}
                                    className="px-2 py-1 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                                    title="Verified (click to undo)"
                                  >
                                    <FiCheck className="w-3 h-3" />
                                    <span>Verified</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleVerifyDoc(doc.id, doc.name, idx)}
                                    disabled={!isReviewed}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                                      isReviewed
                                        ? "bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer shadow-2xs"
                                        : "bg-slate-100 text-slate-400 cursor-not-allowed dark:bg-slate-800 dark:text-slate-500"
                                    }`}
                                    title={isReviewed ? "Verify document" : "View and review this document before verifying"}
                                  >
                                    <FiCheck className="w-3 h-3" />
                                    <span>Verify</span>
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Work Abandonment Action Card */}
              <div className="rounded-2xl border border-rose-200/80 bg-rose-50/40 p-4 dark:border-rose-900/40 dark:bg-rose-950/20">
                <div className="flex items-start gap-2">
                  <FiAlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs font-bold text-rose-900 dark:text-rose-200">
                      Cannot Complete Request?
                    </h4>
                    <p className="text-[11px] text-rose-700 dark:text-rose-300 mt-0.5">
                      If document or portal failures prevent completion, you can submit for work abandonment under Admin Review.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowAbandonModal(true)}
                  className="mt-3 w-full inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3 text-xs font-bold text-rose-700 shadow-xs hover:bg-rose-100/50 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-300"
                >
                  <FiX className="w-3.5 h-3.5" />
                  <span>Abandon Request (Admin Review)</span>
                </button>
              </div>
            </div>

            {/* Right Column: Interactive Document Canvas / Previewer (8 cols) */}
            <div
              className={`lg:col-span-8 space-y-4 ${
                mobileTab === "list" ? "hidden sm:block" : "block"
              }`}
            >
              <div className="rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 p-3 sm:px-4">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {activeDoc?.name}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Format: {activeDoc?.isPdf ? "PDF Document" : "High-Res Image"} • {activeDoc?.fileSize}
                    </p>
                  </div>

                  {/* Toolbar */}
                  <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-1 shadow-xs">
                    <button
                      onClick={handleZoomOut}
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                      title="Zoom Out"
                    >
                      <FiZoomOut className="w-4 h-4" />
                    </button>
                    <span className="text-[11px] font-mono px-1 font-semibold text-slate-600 dark:text-slate-300">
                      {Math.round(docZoom * 100)}%
                    </span>
                    <button
                      onClick={handleZoomIn}
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                      title="Zoom In"
                    >
                      <FiZoomIn className="w-4 h-4" />
                    </button>
                    <button
                      onClick={handleRotate}
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                      title="Rotate 90°"
                    >
                      <FiRotateCw className="w-4 h-4" />
                    </button>
                    <button
                      onClick={handleResetZoom}
                      className="px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 rounded-lg dark:text-slate-300 dark:hover:bg-slate-800"
                      title="Reset View"
                    >
                      Reset
                    </button>
                    <div className="h-4 w-[1px] bg-slate-200 dark:bg-slate-700 mx-0.5" />
                    <button
                      onClick={() => setShowFullscreenModal(true)}
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                      title="Fullscreen Preview"
                    >
                      <FiMaximize2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDownloadDoc(activeDoc)}
                      className="p-1.5 rounded-lg text-[#1677FF] hover:bg-blue-50 dark:hover:bg-blue-950/50 cursor-pointer"
                      title="Download File"
                    >
                      <FiDownload className="w-4 h-4" />
                    </button>
                    {activeDoc && isDocAccessible(activeDocIndex >= 0 ? activeDocIndex : 0) ? (
                      verifiedDocs[activeDoc.id] ? (
                        <span className="ml-1 inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950 dark:border-emerald-800 dark:text-emerald-300">
                          <FiCheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Verified</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            handleVerifyDoc(
                              activeDoc.id,
                              activeDoc.name,
                              activeDocIndex >= 0 ? activeDocIndex : 0
                            )
                          }
                          className="ml-1 inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-700 shadow-2xs transition-colors cursor-pointer"
                          title="Mark this document as verified"
                        >
                          <FiCheck className="w-3.5 h-3.5" />
                          <span>Verify Document</span>
                        </button>
                      )
                    ) : null}
                  </div>
                </div>

                {/* Inspection header note */}
                <div className="bg-slate-50 border-b border-slate-200/80 px-4 py-1.5 text-[11px] text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300 flex items-center justify-between">
                  <span>Customer Uploaded Document Inspection • Verified View</span>
                  {activeDoc?.invoiceRequestId ? (
                    <button
                      type="button"
                      onClick={() => void handleDownloadDoc(activeDoc)}
                      className="inline-flex items-center gap-1 font-semibold text-[#1677FF] hover:underline"
                    >
                      <span>Open invoice</span>
                      <FiExternalLink className="w-3 h-3" />
                    </button>
                  ) : activeDoc?.url ? (
                    <a
                      href={activeDoc.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#1677FF] hover:underline"
                    >
                      <span>Full Screen</span>
                      <FiExternalLink className="w-3 h-3" />
                    </a>
                  ) : null}
                </div>

                {/* Canvas Area */}
                <div className="min-h-[380px] max-h-[520px] overflow-auto bg-slate-900/5 dark:bg-black/30 p-4 sm:p-6 flex items-center justify-center">
                  {!activeDoc ? (
                    <div className="text-center p-8 text-slate-400">
                      <FiFileText className="w-10 h-10 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
                      <p className="text-sm font-semibold">No document selected or file unavailable</p>
                    </div>
                  ) : activeDoc.invoiceRequestId ? (
                    <div className="text-center p-8 max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                      <FiFileText className="w-10 h-10 mx-auto mb-3 text-[#1677FF]" />
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">{activeDoc.name}</h4>
                      <p className="text-xs text-slate-500 mt-1">
                        This file is the request invoice. Open it with the shop session.
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleDownloadDoc(activeDoc)}
                        className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1677FF] px-3 text-xs font-semibold text-white"
                      >
                        <FiEye className="w-3.5 h-3.5" />
                        View invoice
                      </button>
                    </div>
                  ) : !activeDoc.url ? (
                    <div className="text-center p-8 max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                      <FiAlertCircle className="w-10 h-10 mx-auto mb-3 text-amber-500" />
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">{activeDoc.name}</h4>
                      <p className="text-xs text-slate-500 mt-1">
                        {activeDoc.unavailableDetail || "Direct preview URL not provided by the server."}
                      </p>
                      {activeDoc.fileName && (
                        <p className="mt-3 text-[11px] font-mono text-slate-400 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 rounded-lg inline-block">
                          Filename: {activeDoc.fileName}
                        </p>
                      )}
                    </div>
                  ) : activeDoc.isPdf ? (
                    <iframe
                      src={activeDoc.url}
                      title={activeDoc.name}
                      className="w-full h-[480px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white"
                    />
                  ) : (
                    <div
                      style={{
                        transform: `scale(${docZoom}) rotate(${docRotation}deg)`,
                        transition: "transform 0.15s ease-out",
                        transformOrigin: "center center",
                      }}
                      className="w-full max-w-[560px] shadow-lg rounded-xl overflow-hidden bg-white"
                    >
                      <img
                        src={activeDoc.url}
                        alt={activeDoc.name}
                        className="w-full h-auto object-contain block"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* APPLICATION SUBMISSION SECTION */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FiCheckCircle className="w-4 h-4 text-emerald-600" />
                  {isOnlineUpload
                    ? "Submit acknowledgment"
                    : "Submit to Government Portal & Move to Applied"}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isOnlineUpload
                    ? trackingRecordId
                      ? "POST /v2/service-request/shop/upload-acknowledgment requires the tracking record as request_id, plus acknowledgment_number and file."
                      : ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE
                    : "Once you submit this application on the Tamil Nadu Government E-Sevai portal, enter the generated Reference / Acknowledgement Number below."}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitGovApplication} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    {isOnlineUpload ? "Acknowledgment number" : "Government Application / Reference ID"}{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={govRefNumber}
                    onChange={(e) => setGovRefNumber(e.target.value)}
                    placeholder="e.g. TN-ESV-2026-884129"
                    required
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-sm font-semibold text-slate-900 shadow-sm outline-none transition-colors focus:border-[#1677FF] focus:ring-2 focus:ring-[#1677FF]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Acknowledgement Slip {isOnlineUpload ? <span className="text-rose-500">*</span> : "(Optional File)"}
                  </label>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      setAckSlipFile(file);
                      if (file) {
                        toast.success(`Attached ${file.name}`);
                      }
                    }}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500 file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#1677FF] hover:file:bg-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={
                    submittingRef ||
                    !govRefNumber.trim() ||
                    (isOnlineUpload && (!ackSlipFile || !trackingRecordId))
                  }
                  title={isOnlineUpload && !trackingRecordId ? ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE : undefined}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 text-sm font-bold text-white shadow-md transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <FiCheck className="w-4 h-4" />
                  <span>
                    {submittingRef
                      ? "Submitting..."
                      : isOnlineUpload
                        ? "Upload acknowledgment"
                        : "Submit Application & Mark as Applied →"}
                  </span>
                </button>
              </div>
            </form>
          </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STAGE 3: APPLIED WORKSPACE (FINAL CERTIFICATE SUBMISSION & DELIVERY ROUTING) */}
      {/* ========================================================================= */}
      {currentStage === "applied" && (
        <div className="space-y-4 sm:space-y-6 animate-in fade-in duration-200">
          {currentRequest.payment_status !== "paid" && (
            <ShopPhonePePayment request={currentRequest} />
          )}
          {/* MOBILE APPLIED WORKSPACE VIEW */}
          <div className="sm:hidden space-y-3.5">
            {/* 1. Customer Request OTP Verified Banner */}
            <div className="rounded-3xl border border-emerald-200/60 bg-[#EFFCF7] dark:bg-emerald-950/30 dark:border-emerald-900/60 p-4 flex items-start gap-3.5 shadow-2xs">
              <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/60 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                <FiCheck className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-bold text-emerald-950 dark:text-emerald-300 leading-snug">
                  Customer Request OTP Verified
                </h3>
                <p className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-400 leading-relaxed">
                  Citizen presence verified. Processing workspace is active.
                </p>
              </div>
            </div>

            {/* 2. Application Status Banner */}
            <div className="rounded-3xl border border-purple-200/80 bg-[#FAF5FF] dark:bg-purple-950/30 dark:border-purple-900/60 p-4 flex items-start gap-3.5 shadow-2xs">
              <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-600 dark:bg-purple-900/60 dark:text-purple-400 flex items-center justify-center shrink-0 mt-0.5">
                <FiTarget className="w-4 h-4 stroke-[2.2]" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-bold text-purple-950 dark:text-purple-300 leading-snug">
                  Application In Applied Stage
                </h3>
                <p className="mt-1 text-xs text-purple-800 dark:text-purple-400 leading-relaxed">
                  Government portal application submitted. When the approved certificate is issued, upload it below to complete fulfillment.
                </p>
              </div>
            </div>

            {/* 3. Final Government Certificate / Deliverable Card */}
            <div className="rounded-3xl border border-slate-100 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
              <div>
                <div className="flex items-center gap-1.5">
                  <FiShield className="w-4 h-4 text-emerald-600 shrink-0" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Final Government Certificate / Deliverable
                  </h3>
                </div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Upload the final certificate received from the Government portal.
                </p>
              </div>

              {/* Dashed Upload Box */}
              <div className="rounded-2xl border border-dashed border-sky-300 bg-sky-50/40 dark:bg-sky-950/20 p-5 text-center flex flex-col items-center justify-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-white dark:bg-slate-900 flex items-center justify-center shadow-2xs text-[#1677FF]">
                  <FiUploadCloud className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {finalCertificateFile ? finalCertificateFile.name : currentRequest.finalDeliverableName || "Choose Certificate File"}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Supports .PDF, .SVG, .PNG, .JPG, .JPEG (Max 10MB)
                  </p>
                </div>

                <label className="inline-flex h-8 items-center justify-center px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-2xs cursor-pointer dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200">
                  <span>{finalCertificateFile || currentRequest.finalDeliverableUrl ? "Change Document" : "Select Document"}</span>
                  <input
                    type="file"
                    accept=".pdf,.svg,.png,.jpg,.jpeg"
                    className="hidden"
                    onChange={handleCertificateFileChange}
                  />
                </label>
              </div>

              {/* Certificate Preview Card if loaded */}
              {(activeCertificateUrl || finalCertificateFile) && (
                <div className="p-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/40 dark:bg-emerald-950/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <FiCheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200 truncate">
                        {finalCertificateFile?.name || currentRequest.finalDeliverableName || "Certificate Document"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowCertPreviewModal(true)}
                      className="text-xs font-bold text-emerald-700 hover:underline shrink-0 cursor-pointer"
                    >
                      Preview
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 4. Conditional Delivery Information & Confirm Action Card */}
            <div className="rounded-3xl border border-slate-100 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  Delivery Information
                </h4>
                {isOrderDeliveryOpted(currentRequest) ? (
                  <div className="mt-2 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-3 text-xs text-indigo-900 dark:border-indigo-900/40 dark:bg-indigo-950/30 dark:text-indigo-200 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold">
                      <FiTruck className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Physical Doorstep Delivery</span>
                    </div>
                    <p className="text-[11px] text-indigo-700 dark:text-indigo-300 leading-relaxed">
                      The uploaded final document will be shared with Admin. Admin will manage physical doorstep delivery to the customer.
                    </p>
                  </div>
                ) : (
                  <div className="mt-2 rounded-2xl border border-blue-100 bg-blue-50/60 p-3 text-xs text-blue-900 dark:border-blue-900/40 dark:bg-blue-950/30 dark:text-blue-200 space-y-1">
                    <div className="flex items-center gap-1.5 font-bold">
                      <FiCheckCircle className="w-3.5 h-3.5 text-blue-600" />
                      <span>Digital Delivery</span>
                    </div>
                    <p className="text-[11px] text-blue-700 dark:text-blue-300 leading-relaxed">
                      The uploaded final document will be shared directly with the Customer.
                    </p>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleConfirmFinalCertificateSubmission}
                disabled={isSubmittingCertificate || (!finalCertificateFile && !currentRequest.finalDeliverableUrl)}
                className="w-full inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#0E8A4A] hover:bg-[#0C763F] text-white text-sm font-bold shadow-sm transition-all active:scale-[0.99] cursor-pointer disabled:opacity-50"
              >
                <FiCheck className="w-4 h-4 stroke-[2.5]" />
                <span>
                  {isSubmittingCertificate
                    ? "Completing..."
                    : isOrderDeliveryOpted(currentRequest)
                    ? "Mark Complete (Send to Admin) 🚚"
                    : "Mark Complete"}
                </span>
              </button>
            </div>
          </div>

          {/* DESKTOP APPLIED WORKSPACE */}
          <div className="hidden sm:block space-y-6">
            {/* Status banner */}
            <div className="rounded-2xl border border-purple-200 bg-purple-50/50 p-4 dark:border-purple-900/60 dark:bg-purple-950/20 flex items-start gap-3">
              <FiClock className="w-5 h-5 text-purple-600 dark:text-purple-400 mt-0.5 shrink-0" />
              <div>
                <h3 className="text-sm font-bold text-purple-900 dark:text-purple-300">
                  Application In Applied Stage
                </h3>
                <p className="mt-0.5 text-xs text-purple-700 dark:text-purple-400">
                  Government portal application submitted. When the approved certificate is issued, upload it below to complete fulfillment.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left Column: Final Certificate Deliverable Card */}
              <div className="lg:col-span-2 space-y-6">
                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <FiShield className="w-4 h-4 text-emerald-600" />
                      Final Government Certificate / Deliverable
                    </h3>
                  </div>

                  <p className="text-xs text-slate-500">
                    Upload the final certificate received from the Government portal.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* File Upload input */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Choose Certificate File (.pdf, .svg, .png, .jpg, .jpeg)
                      </label>
                      <input
                        type="file"
                        accept=".pdf,.svg,.png,.jpg,.jpeg"
                        onChange={handleCertificateFileChange}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-500 file:mr-3 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#1677FF] hover:file:bg-blue-100 dark:border-slate-700 dark:bg-slate-950"
                      />
                    </div>

                    {/* File Requirement instructions */}
                    <div className="flex flex-col justify-center rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/40 text-xs text-slate-500">
                      <p className="font-semibold text-slate-700 dark:text-slate-300">File Requirement:</p>
                      <p className="mt-0.5 text-[11px]">Supports .PDF, .SVG, .PNG, .JPG, .JPEG (Max 10MB)</p>
                    </div>
                  </div>

                  {/* Certificate Preview Card */}
                  {(activeCertificateUrl || finalCertificateFile) ? (
                    <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/30 dark:border-emerald-900/40 dark:bg-emerald-950/20 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <FiCheckCircle className="w-4 h-4 text-emerald-600" />
                          <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                            Deliverable Ready: {finalCertificateFile?.name || currentRequest.finalDeliverableName || `${request.serviceName} Certificate`}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowCertPreviewModal(true)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                        >
                          <FiEye className="w-3.5 h-3.5" />
                          <span>Preview Document</span>
                        </button>
                      </div>

                      {activeCertificateUrl && (
                        <div className="max-h-[220px] overflow-hidden rounded-lg border border-slate-200 bg-white flex items-center justify-center p-2">
                          {isCertificatePdf ? (
                            <div className="flex flex-col items-center justify-center p-4 text-center">
                              <FiFileText className="w-10 h-10 text-rose-500 mb-1.5" />
                              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate max-w-full">
                                {finalCertificateFile?.name || currentRequest.finalDeliverableName || "PDF Certificate"}
                              </span>
                              <span className="text-[11px] text-slate-400 mt-0.5">Click &quot;Preview Document&quot; above to view PDF</span>
                            </div>
                          ) : (
                            <img
                              src={activeCertificateUrl}
                              alt="Final Deliverable Certificate"
                              className="max-h-[200px] w-auto object-contain"
                            />
                          )}
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Right Column: Conditional Delivery Information & Confirm Action */}
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Delivery Information
                  </h3>
                  
                  {isOrderDeliveryOpted(currentRequest) ? (
                    <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3.5 text-xs text-indigo-900 dark:border-indigo-900/40 dark:bg-indigo-950/30 dark:text-indigo-200 space-y-1.5">
                      <div className="flex items-center gap-1.5 font-bold">
                        <FiTruck className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span>Physical Doorstep Delivery</span>
                      </div>
                      <p className="text-xs text-indigo-700 dark:text-indigo-300 leading-relaxed">
                        The uploaded final document will be shared with Admin. Admin will manage physical doorstep delivery to the customer.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50/60 p-3.5 text-xs text-blue-900 dark:border-blue-900/40 dark:bg-blue-950/30 dark:text-blue-200 space-y-1.5">
                      <div className="flex items-center gap-1.5 font-bold">
                        <FiCheckCircle className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>Digital Delivery</span>
                      </div>
                      <p className="text-xs text-blue-700 dark:text-blue-300 leading-relaxed">
                        The uploaded final document will be shared directly with the Customer.
                      </p>
                    </div>
                  )}

                  <div className="mt-5 space-y-3">
                    <button
                      onClick={handleConfirmFinalCertificateSubmission}
                      disabled={isSubmittingCertificate || (!finalCertificateFile && !currentRequest.finalDeliverableUrl)}
                      className="w-full inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white shadow-md hover:bg-emerald-700 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <FiCheckCircle className="w-4 h-4" />
                      <span>
                        {isSubmittingCertificate
                          ? "Completing..."
                          : isOrderDeliveryOpted(currentRequest)
                          ? "Mark Complete (Send to Admin) 🚚"
                          : "Mark Complete"}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* STAGE 4: COMPLETED WORKSPACE (FINAL DELIVERABLE & AUTOMATIC WALLET CREDIT) */}
      {/* ========================================================================= */}
      {currentStage === "completed" && (
        <div className="space-y-6 animate-in fade-in duration-200">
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
                    onClick={handleDownloadDeliverable}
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
                  <p className="font-mono">Tx ID: {request.walletTxId || "TXN-AUTO-CREDIT"}</p>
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
      )}

      {/* ========================================================================= */}
      {/* SEPARATE REJECTED & CANCELLED AUDIT WORKSPACE */}
      {/* ========================================================================= */}
      {currentStage === "rejected" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 dark:border-rose-900/60 dark:bg-rose-950/20 flex items-start gap-3">
            <FiXCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-rose-950 dark:text-rose-200">
                Rejected / Cancelled Request Audit
              </h3>
              <p className="mt-0.5 text-xs text-rose-800 dark:text-rose-300">
                This request is not active. Full administrative review, penalty assessment status, and rebroadcast details are recorded below.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              {/* Rejection Details Card */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FiFileText className="w-4 h-4 text-rose-600" />
                  Rejection Event Record
                </h3>

                <div className="mt-4 space-y-3 text-xs">
                  <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-slate-500 font-medium">Rejection Source:</span>
                    <span className="font-bold text-slate-900 dark:text-white uppercase">
                      {request.rejectionSource === "customer" ? "Citizen (Customer)" : "Shop Operator"}
                    </span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-slate-500 font-medium">Classification:</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {request.rejectionType === "work_abandonment"
                        ? "Work Abandonment (Post-Acceptance)"
                        : request.rejectionSource === "customer"
                        ? "Citizen Cancellation"
                        : "Pre-Acceptance Decline"}
                    </span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-slate-500 font-medium">Date &amp; Timestamp:</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {request.rejectedAt || request.requestedDate}
                    </span>
                  </div>
                </div>

                {/* Quoted reason */}
                <div className="mt-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Recorded Reason
                  </span>
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200 italic">
                    &ldquo;{request.rejectionReason || "No detailed reason specified."}&rdquo;
                  </p>
                </div>
              </div>

              {/* Rebroadcast State Card */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FiRadio className="w-4 h-4 text-[#1677FF]" />
                  Rebroadcast &amp; Network Pool Status
                </h3>
                <div className="mt-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/80 text-xs">
                  {request.rebroadcastStatus === "rebroadcast_active" ? (
                    <div className="space-y-1">
                      <p className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                        <FiCheck className="w-4 h-4" />
                        Rebroadcast to Network Pool
                      </p>
                      <p className="text-slate-500">
                        This request was released back to the Thendral service network and is actively available for other mapped shops in the district to claim.
                      </p>
                    </div>
                  ) : request.rejectionType === "work_abandonment" ? (
                    <div className="space-y-1">
                      <p className="font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                        <FiAlertCircle className="w-4 h-4" />
                        Held for Admin Review (Not Rebroadcast)
                      </p>
                      <p className="text-slate-500">
                        Work in progress was abandoned. The request is held by the platform for administrative audit and is not rebroadcast.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <p className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <FiXCircle className="w-4 h-4" />
                        Citizen Cancelled (Not Rebroadcast)
                      </p>
                      <p className="text-slate-500">
                        Customer cancelled their booking directly. It will not be rebroadcast unless the customer initiates a new request.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column: Admin Review & Penalty Status */}
            <div className="space-y-6">
              {/* Admin Review Status */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FiShield className="w-4 h-4 text-[#1677FF]" />
                  Admin Review Status
                </h3>

                <div className="mt-4">
                  {request.adminReviewStatus === "pending" ? (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-300 text-xs font-semibold space-y-1">
                      <div className="flex items-center gap-1.5 text-amber-800 dark:text-amber-200 font-bold">
                        <FiClock className="w-3.5 h-3.5 animate-spin" />
                        <span>Pending Admin Decision</span>
                      </div>
                      <p className="text-[11px] text-amber-700 dark:text-amber-400 font-normal">
                        Admin team is reviewing the recorded abandonment reason.
                      </p>
                    </div>
                  ) : request.adminReviewStatus === "approved" ? (
                    <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300 text-xs font-semibold">
                      <p className="font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-1">
                        <FiCheck className="w-3.5 h-3.5" />
                        <span>Admin Approved</span>
                      </p>
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5 font-normal">
                        Pre-acceptance decline reason approved by platform administrator.
                      </p>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 dark:bg-blue-950/40 dark:border-blue-900 dark:text-blue-300 text-xs font-semibold">
                      <p className="font-bold text-blue-800 dark:text-blue-200 flex items-center gap-1">
                        <FiShield className="w-3.5 h-3.5" />
                        <span>Penalty Waived</span>
                      </p>
                      <p className="text-[11px] text-blue-700 dark:text-blue-400 mt-0.5 font-normal">
                        Citizen-initiated cancellation does not incur penalties.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Penalty Status Card */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FiAlertCircle className="w-4 h-4 text-slate-600" />
                  Penalty Assessment
                </h3>

                <div className="mt-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs space-y-2">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Assessed Penalty:</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {request.penaltyAmount !== null && request.penaltyAmount !== undefined
                        ? `₹${request.penaltyAmount}`
                        : "₹0 (No deduction pending review)"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Wallet Deduction:</span>
                    <span className="text-slate-700 dark:text-slate-300 font-semibold">
                      {request.penaltyStatus === "deducted" ? "Deducted" : "None"}
                    </span>
                  </div>
                </div>

                <p className="mt-3 text-[11px] text-slate-400 leading-relaxed">
                  Per Thendral shop policies, penalties are never deducted automatically upon abandonment. A penalty requires authorized Admin approval before any wallet action occurs.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WORK ABANDONMENT MODAL */}
      {showAbandonModal && (
        <div className="fixed inset-0 z-[9999] bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 dark:border-slate-800 p-6 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-rose-600 flex items-center gap-2">
                <FiAlertCircle className="w-5 h-5" />
                Abandon Accepted Request (Admin Review)
              </h3>
              <button
                onClick={() => setShowAbandonModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAbandonConfirm} className="mt-4 space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Abandoning an accepted order after starting work triggers an Administrative Penalty Review. Please provide the operational, document, or technical reason for this abandonment.
              </p>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Abandonment Reason <span className="text-rose-500">*</span>
                </label>
                <textarea
                  value={abandonReason}
                  onChange={(e) => setAbandonReason(e.target.value)}
                  placeholder="e.g. Citizen Aadhaar biometric authentication failed at state revenue portal; unresolvable demographic mismatch on documents."
                  rows={4}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs outline-none focus:border-rose-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>

              <div className="rounded-xl bg-amber-50 p-3 border border-amber-200 text-[11px] text-amber-800 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-300">
                ⚠ Note: The request will be held for Admin Review and will NOT be automatically rebroadcast to other shops.
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAbandonModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAbandon}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {isSubmittingAbandon ? "Submitting..." : "Confirm Work Abandonment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CERTIFICATE PREVIEW MODAL */}
      {showCertPreviewModal && (activeCertificateUrl || finalCertificateFile) && (
        <div className="fixed inset-0 z-[9999] bg-black/60 flex items-center justify-center p-3 sm:p-4 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FiShield className="w-4 h-4 text-emerald-600" />
                Certificate Preview: {finalCertificateFile?.name || currentRequest.finalDeliverableName || request.serviceName}
              </h3>
              <button
                onClick={() => setShowCertPreviewModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            <div className="w-full h-[65vh] max-h-[700px] overflow-hidden flex items-center justify-center p-2 bg-slate-50 dark:bg-slate-950 rounded-xl">
              {isCertificatePdf ? (
                <iframe
                  src={activeCertificateUrl || ""}
                  title="Certificate PDF Preview"
                  className="w-full h-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
                />
              ) : (
                <img
                  src={activeCertificateUrl || ""}
                  alt="Certificate Full Preview"
                  className="max-h-full max-w-full object-contain rounded-lg shadow-sm"
                />
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowCertPreviewModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
              >
                Close Preview
              </button>
              <button
                type="button"
                onClick={handleDownloadDeliverable}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
              >
                <FiDownload className="w-3.5 h-3.5" />
                <span>Download File</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REJECT REASON MODAL (PRE-ACCEPTANCE) */}
      {showRejectModal && (
        <RejectReasonModal
          open={showRejectModal}
          onClose={() => setShowRejectModal(false)}
          onCancel={() => setShowRejectModal(false)}
          onConfirm={handleRejectConfirm}
          orderId={customerVisibleRequestId(request) || ""}
          customerName={request.customerName}
          serviceName={request.serviceName}
        />
      )}

      {isOnlineUpload && showChat ? (
        <CustomerChatDrawer
          open={showChat}
          onClose={() => setShowChat(false)}
          request={currentRequest}
        />
      ) : null}

      {/* FULLSCREEN DOCUMENT PREVIEW MODAL */}
      {showFullscreenModal && activeDoc && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex flex-col animate-in fade-in duration-200">
          <div className="flex items-center justify-between px-4 py-3 bg-slate-900/95 text-white border-b border-slate-800">
            <div className="min-w-0 flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#1677FF] text-white">
                {activeDoc.fileType || (activeDoc.isPdf ? "PDF" : "IMG")}
              </span>
              <h3 className="text-sm font-bold truncate max-w-xs sm:max-w-md">{activeDoc.name}</h3>
            </div>
            <div className="flex items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={docZoom <= 0.5}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white disabled:opacity-30 cursor-pointer"
                title="Zoom Out"
              >
                <FiZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono px-1 font-semibold">{Math.round(docZoom * 100)}%</span>
              <button
                type="button"
                onClick={handleZoomIn}
                disabled={docZoom >= 3.0}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white disabled:opacity-30 cursor-pointer"
                title="Zoom In"
              >
                <FiZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleRotate}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                title="Rotate"
              >
                <FiRotateCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleResetZoom}
                className="px-2 py-1 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                title="Reset"
              >
                Reset
              </button>
              <div className="h-4 w-[1px] bg-slate-700 mx-1" />
              <button
                type="button"
                onClick={() => void handleDownloadDoc(activeDoc)}
                className="p-1.5 rounded-lg bg-[#1677FF] hover:bg-blue-600 text-white cursor-pointer flex items-center gap-1 text-xs font-semibold px-2.5"
                title="Download Document"
              >
                <FiDownload className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Download</span>
              </button>
              <button
                type="button"
                onClick={() => setShowFullscreenModal(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 text-white cursor-pointer ml-1"
                title="Close"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-4 flex items-center justify-center">
            {activeDoc.isPdf ? (
              <iframe
                src={activeDoc.url || undefined}
                title={activeDoc.name}
                className="w-full h-full min-h-[500px] rounded-xl border border-slate-800 bg-white"
              />
            ) : (
              <div
                style={{
                  transform: `scale(${docZoom}) rotate(${docRotation}deg)`,
                  transition: "transform 0.15s ease-out",
                }}
                className="max-w-full max-h-full flex items-center justify-center"
              >
                <img
                  src={activeDoc.url || undefined}
                  alt={activeDoc.name}
                  className="max-h-[85vh] max-w-full object-contain shadow-2xl rounded-lg"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
