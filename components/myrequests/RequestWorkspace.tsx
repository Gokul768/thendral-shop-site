"use client";

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { RequestStatus, ServiceRequest } from "@/types/myrequest";
import {
  DETAIL_ID_UNRESOLVED_MESSAGE,
  ONLINE_CLAIM_QUEUE_ID_REQUIRED_MESSAGE,
  ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE,
  claimRequestId,
  customerVisibleRequestId,
  findRequestByAnyId,
  inferDocumentFileType,
  normalizeDocumentUrl,
  onlineTrackingRecordId,
  queueActionId,
  QUEUE_ID_REQUIRED_MESSAGE,
  requestDetailId,
  useServiceRequestStore,
} from "@/store/request.store";
import { useShopStore } from "@/store/shopStore";
import { openServiceRequestInvoice, parseReturnFileItems, uploadAcknowledgment, uploadShopReturnFile } from "@/lib/api";
import toast from "react-hot-toast";
import CustomerRequestOtpPanel from "./CustomerRequestOtpPanel";
import DocumentVerificationChecklist, {
  RequestDocItem,
} from "./DocumentVerificationChecklist";
export type { RequestDocItem };
import {
  FiCheckCircle,
  FiClock,
  FiFileText,
  FiDownload,
  FiZoomIn,
  FiZoomOut,
  FiRotateCw,
  FiX,
  FiCheck,
  FiShield,
  FiTruck,
  FiAlertCircle,
  FiExternalLink,
  FiEye,
  FiUploadCloud,
  FiMaximize2,
  FiTarget,
  FiLock,
  FiAlertTriangle,
  FiPlay,
  FiDollarSign,
} from "react-icons/fi";
import dynamic from "next/dynamic";

const CustomerChatDrawer = dynamic(() => import("./CustomerChatDrawer"), {
  ssr: false,
});
const RejectReasonModal = dynamic(() => import("../common/RejectModal"), {
  ssr: false,
});
import ShopOrderSlaActions from "./ShopOrderSlaActions";
import ShopPhonePePayment from "./ShopPhonePePayment";
import OnlineReturnFileBanner from "./OnlineReturnFileBanner";
import CertificatePreviewModal from "./CertificatePreviewModal";
import RequestProgressStepper from "./RequestProgressStepper";
import WorkAbandonmentModal from "./WorkAbandonmentModal";
import DocumentFullscreenPreviewModal from "./DocumentFullscreenPreviewModal";
import CompletedWorkspaceView from "./CompletedWorkspaceView";
import CitizenContextStrip from "./CitizenContextStrip";
import RejectedAuditWorkspaceView from "./RejectedAuditWorkspaceView";
import WorkspaceHeader from "./WorkspaceHeader";
import UpcomingWorkspaceView from "./UpcomingWorkspaceView";
import OnlineProcessingWorkspaceView from "./OnlineProcessingWorkspaceView";
import {
  isCustomerUploadedDocument,
  isCustomerCancellationRequested,
  getCustomerCancellationReason,
  isOrderDeliveryOpted,
} from "./orderReviewHelpers";

const ACK_STATUSES = new Set<RequestStatus>([
  "upcoming",
  "pending",
  "accepted",
  "active",
  "in_progress",
  "applied",
  "acknowledgment_sent",
  "completed",
  "rejected",
]);

function acknowledgmentStatusFromResponse(body: unknown): RequestStatus {
  const data =
    body && typeof body === "object" && "data" in body
      ? (body as { data?: unknown }).data
      : null;
  const status =
    data && typeof data === "object" && "status" in data
      ? (data as { status?: unknown }).status
      : null;
  if (typeof status === "string" && ACK_STATUSES.has(status as RequestStatus)) {
    return status as RequestStatus;
  }
  return "acknowledgment_sent";
}

const DIRECT_VISIT_TRACKING_RECORD_ID_REQUIRED_MESSAGE =
  "Acknowledgment upload needs the tracking-list request_id matched by detail_id to this Direct Visit detail. It was not returned, so the detail id was not sent.";

function acknowledgmentMessage(body: unknown): string {
  const message =
    body && typeof body === "object" && "message" in body
      ? (body as { message?: unknown }).message
      : null;
  return typeof message === "string" && message.trim()
    ? message.trim()
    : "Acknowledgment uploaded. Order moved to acknowledgment sent.";
}

interface Props {
  request: ServiceRequest;
  onBack: () => void;
  onOtpVerified?: (detailId: string) => void;
}

export default function RequestWorkspace({ request, onBack, onOtpVerified }: Props) {
  const router = useRouter();
  const accept = useServiceRequestStore((s) => s.accept);
  const reject = useServiceRequestStore((s) => s.reject);
  const updateStatus = useServiceRequestStore((s) => s.updateStatus);
  const payment = useServiceRequestStore((s) => s.payment);
  const startOrder = useServiceRequestStore((s) => s.startOrder);
  const claimOnline = useServiceRequestStore((s) => s.claimOnline);
  const uploadOnlineAcknowledgment = useServiceRequestStore((s) => s.uploadOnlineAcknowledgment);
  const cancelShopOrder = useServiceRequestStore((s) => s.cancelShopOrder);
  const fetchRequestById = useServiceRequestStore((s) => s.fetchRequestById);
  const resolveAcceptedDetail = useServiceRequestStore((s) => s.resolveAcceptedDetail);
  const fetchReturnFile = useServiceRequestStore((s) => s.fetchReturnFile);
  const fetchOnlineTrackingList = useServiceRequestStore((s) => s.fetchOnlineTrackingList);
  const currentRequest =
    useServiceRequestStore(
      (s) =>
        findRequestByAnyId(s.requests, request.id) ||
        findRequestByAnyId(s.requests, request.queueId) ||
        findRequestByAnyId(s.requests, request.detailId) ||
        findRequestByAnyId(s.requests, request.batchRequestId),
    ) || request;
  const shopID = useShopStore((s) => s.shop?.id);
  const detailId = requestDetailId(currentRequest);
  const pendingDetailResolveKey = useRef<string | null>(null);

  useEffect(() => {
    if (detailId) {
      void fetchRequestById(detailId);
    }
  }, [detailId, fetchRequestById]);

  useEffect(() => {
    if (detailId || !shopID) return;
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
  const [previewModalDoc, setPreviewModalDoc] = useState<RequestDocItem | null>(null);

  const activeDoc: RequestDocItem | undefined =
    documents.find((d) => d.id === selectedDocId) || documents[0];
  const activeDocIndex = documents.findIndex((d) => d.id === (activeDoc?.id || ""));

  const isDocAccessible = useCallback(
    (_index?: number) => true,
    []
  );

  const handleSelectDoc = useCallback(
    (doc: RequestDocItem, index?: number) => {
      setSelectedDocId(doc.id);
      setReviewedDocIds((prev) => ({ ...prev, [doc.id]: true }));
      setDocZoom(1);
      setDocRotation(0);
      setMobileTab("preview");
    },
    []
  );

  const handleReviewDoc = useCallback(
    (docId: string, index?: number) => {
      setSelectedDocId(docId);
      setReviewedDocIds((prev) => ({ ...prev, [docId]: true }));
      setDocZoom(1);
      setDocRotation(0);
      setMobileTab("preview");
    },
    []
  );

  const handleOpenDocPreview = useCallback(
    (doc: RequestDocItem, index?: number) => {
      setSelectedDocId(doc.id);
      setReviewedDocIds((prev) => ({ ...prev, [doc.id]: true }));
      setPreviewModalDoc(doc);
      setShowFullscreenModal(true);
    },
    []
  );

  const handleVerifyDoc = useCallback(
    (docId: string, docName: string, index: number) => {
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
    },
    [isDocAccessible, reviewedDocIds, activeDoc?.id, documents]
  );

  const handleUnverifyDoc = useCallback((docId: string, docName: string) => {
    setVerifiedDocs((prev) => {
      const next = { ...prev };
      delete next[docId];
      return next;
    });
    toast(`Marked ${docName} as pending review`, { icon: "ℹ️" });
  }, []);

  // Stage 2 -> 3 Reference submission state
  const [govRefNumber, setGovRefNumber] = useState<string>(currentRequest.referenceNumber || "");
  const [ackSlipFile, setAckSlipFile] = useState<File | null>(null);
  const mobileAckSlipInputRef = useRef<HTMLInputElement>(null);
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

  const returnFileDoc =
    currentRequest.documents?.find((d) => d.kind === "return_file") ||
    request.documents?.find((d) => d.kind === "return_file");

  const activeCertificateUrl =
    certificatePreviewUrl ||
    currentRequest.finalDeliverableUrl ||
    request.finalDeliverableUrl ||
    returnFileDoc?.url ||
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
    const resolvedUrl = currentRequest.finalDeliverableUrl || returnFileDoc?.url;
    if (resolvedUrl) {
      setCertificatePreviewUrl(resolvedUrl);
    }
  }, [currentRequest.referenceNumber, currentRequest.finalDeliverableUrl, returnFileDoc?.url]);


  const isOnlineUpload = currentRequest.deliveryMode === "online_upload";
  const trackingRecordId = onlineTrackingRecordId(currentRequest);
  const isStarted = currentRequest.status === "active" || currentRequest.status === "in_progress";

  const [onlineAppliedSelected, setOnlineAppliedSelected] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search);
      return p.get("status") === "applied" || p.get("stage") === "applied";
    }
    return false;
  });

  const hasAckSubmitted =
    Boolean(currentRequest.referenceNumber) ||
    currentRequest.status === "acknowledgment_sent" ||
    currentRequest.status === "completed";

  // Stage mapping helper
  const currentStage: "upcoming" | "accepted" | "processing" | "applied" | "completed" | "rejected" = useMemo(() => {
    if (currentRequest.status === "rejected") return "rejected";
    if (currentRequest.status === "completed") return "completed";
    if (isOnlineUpload) {
      if (
        currentRequest.status === "applied" ||
        currentRequest.status === "acknowledgment_sent" ||
        Boolean(currentRequest.referenceNumber)
      ) {
        return "applied";
      }
      if (currentRequest.status === "active" || currentRequest.status === "in_progress") {
        return onlineAppliedSelected ? "applied" : "processing";
      }
      return "upcoming";
    }
    if (currentRequest.status === "applied" || currentRequest.status === "acknowledgment_sent") return "applied";
    if (currentRequest.status === "active" || currentRequest.status === "in_progress") return "processing";
    if (currentRequest.status === "pending" || currentRequest.status === "accepted") return "accepted";
    return "upcoming";
  }, [currentRequest.status, currentRequest.referenceNumber, isOnlineUpload, onlineAppliedSelected]);

  useEffect(() => {
    if (!isOnlineUpload) {
      setShowChat(false);
    }
  }, [isOnlineUpload, currentRequest.id]);

  useEffect(() => {
    if (isOnlineUpload || currentRequest.status === "completed" || currentRequest.status === "applied") {
      void fetchReturnFile(currentRequest.id);
      if (detailId && detailId !== currentRequest.id) {
        void fetchReturnFile(detailId);
      }
    }
  }, [isOnlineUpload, currentRequest.status, currentRequest.id, detailId, currentRequest.batchRequestId, fetchReturnFile]);

  useEffect(() => {
    const needsTrackingRecord =
      (isOnlineUpload || currentRequest.deliveryMode === "direct_visit") && !trackingRecordId;
    if (needsTrackingRecord) {
      void fetchOnlineTrackingList();
    }
  }, [isOnlineUpload, currentRequest.deliveryMode, trackingRecordId, fetchOnlineTrackingList]);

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
  const handleCopy = useCallback((text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard!`);
  }, []);

  const handleOpenChat = useCallback(() => {
    const targetChatId =
      currentRequest.id ||
      currentRequest.batchRequestId ||
      currentRequest.queueId ||
      currentRequest.detailId ||
      "";

    let returnUrl = "/dashboard/requests";
    if (typeof window !== "undefined") {
      const pathname = window.location.pathname;
      const searchParams = new URLSearchParams(window.location.search);
      if (targetChatId && !searchParams.get("id")) {
        searchParams.set("id", targetChatId);
      }
      if (currentRequest.deliveryMode === "online_upload" && !searchParams.get("tab")) {
        searchParams.set("tab", "online");
      }
      const qs = searchParams.toString();
      returnUrl = qs ? `${pathname}?${qs}` : pathname;
    }

    router.push(
      `/dashboard/messages?id=${encodeURIComponent(targetChatId)}&from=${encodeURIComponent(returnUrl)}`
    );
  }, [router, currentRequest]);

  const handleOpenAbandonModal = useCallback(() => {
    setShowAbandonModal(true);
  }, []);

  // Zoom / Rotate handlers
  const handleZoomIn = () => setDocZoom((prev) => Math.min(prev + 0.25, 2.5));
  const handleZoomOut = () => setDocZoom((prev) => Math.max(prev - 0.25, 0.5));
  const handleRotate = () => setDocRotation((prev) => (prev + 90) % 360);
  const handleResetZoom = () => {
    setDocZoom(1);
    setDocRotation(0);
  };

  const handleDownloadDoc = useCallback(
    async (doc?: RequestDocItem) => {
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
    },
    [activeDoc]
  );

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
        const claimed = await claimOnline(claimId);
        toast.success("Order claimed. Live chat is open.");
        setShowChat(true);
        const detail = requestDetailId(claimed);
        if (detail) {
          void fetchRequestById(detail);
        }
        if (typeof window !== "undefined") {
          const params = new URLSearchParams(window.location.search);
          params.set("status", "upcoming");
          router.replace(`?${params.toString()}`);
        }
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
      toast.success("Order processing started. Moved to Processing.");
      setOnlineAppliedSelected(false);
      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        params.set("status", "active");
        router.replace(`?${params.toString()}`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to start order processing";
      if (msg.includes("Cannot start order from current status: pending")) {
        toast.error("Backend validation error: Server order status is still 'pending'. The deployed shop-claim endpoint must transition the status to 'accepted' before it can be started.", { duration: 6000 });
      } else {
        toast.error(msg);
      }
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

  // Post-Acceptance / In-Progress: Cancel / Abandon Order (Submitted for Admin Penalty Review & Customer Refund)
  const handleAbandonConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!abandonReason.trim()) {
      toast.error("Please enter a specific reason for cancelling this accepted request.");
      return;
    }

    if (!shopID) {
      toast.error("Shop identifier not found");
      return;
    }

    setIsSubmittingAbandon(true);
    try {
      const targetId = detailId || requestDetailId(currentRequest) || currentRequest.id || request.id;
      await cancelShopOrder(targetId, abandonReason.trim(), shopID);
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

  const [isCollectingCash, setIsCollectingCash] = useState(false);

  // Counter Payment: Support Cash collection at counter
  const handleCollectCashPayment = async () => {
    if (!shopID) {
      toast.error("Shop identifier not found. Please log in.");
      return;
    }
    const paymentRequestId = detailId;
    if (!paymentRequestId) {
      toast.error("Service request detail ID is not available for payment.");
      return;
    }
    setIsCollectingCash(true);
    try {
      await payment({
        request_id: paymentRequestId,
        shop_id: shopID,
        payment_status: "paid",
        payment_mode: "cash",
        note: "Cash collected at counter",
      });
      toast.success(`Cash payment of ₹${currentRequest.amount || 0} recorded successfully!`);
      if (detailId) {
        void fetchRequestById(detailId);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to record cash payment";
      toast.error(msg);
    } finally {
      setIsCollectingCash(false);
    }
  };

  // STAGE 2: Submit Gov Ref & Move to Applied
  const handleSubmitGovApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!govRefNumber.trim()) {
      toast.error("Please enter the Government Reference / Application Number");
      return;
    }

    const isDirectVisit = currentRequest.deliveryMode === "direct_visit";

    if (isOnlineUpload) {
      if (!trackingRecordId) {
        toast.error(ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE);
        return;
      }
      if (!ackSlipFile) {
        toast.error("Acknowledgment document is required for online upload orders.");
        return;
      }
    } else if (isDirectVisit) {
      if (!detailId && !currentRequest.id) {
        toast.error(DETAIL_ID_UNRESOLVED_MESSAGE);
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

      if (isDirectVisit) {
        if (!ackSlipFile) {
          toast.error("Please attach the Government Acknowledgment slip (PDF, JPG or PNG).");
          return;
        }

        let detailForMatch = detailId || requestDetailId(currentRequest);
        if (!detailForMatch && shopID) {
          const resolved = await resolveAcceptedDetail(currentRequest, shopID);
          if (resolved) detailForMatch = requestDetailId(resolved);
        }
        if (!detailForMatch) {
          toast.error(DETAIL_ID_UNRESOLVED_MESSAGE);
          return;
        }

        let uploadRequestId = onlineTrackingRecordId(currentRequest);
        if (!uploadRequestId) {
          await fetchOnlineTrackingList();
          const requests = useServiceRequestStore.getState().requests;
          const refreshed =
            findRequestByAnyId(requests, detailForMatch) ||
            findRequestByAnyId(requests, currentRequest.id) ||
            findRequestByAnyId(requests, currentRequest.queueId);
          uploadRequestId = onlineTrackingRecordId(refreshed);
        }
        if (
          !uploadRequestId ||
          uploadRequestId.toLowerCase() === detailForMatch.toLowerCase()
        ) {
          toast.error(DIRECT_VISIT_TRACKING_RECORD_ID_REQUIRED_MESSAGE);
          return;
        }

        const number = govRefNumber.trim();
        const response = await uploadAcknowledgment(uploadRequestId, number, ackSlipFile);
        const nextStatus = acknowledgmentStatusFromResponse(response);
        try {
          await fetchRequestById(detailForMatch);
        } catch {
          // Upload already succeeded. Keep the submitted number on the local row.
        }
        useServiceRequestStore.getState().updateLocalRequest(detailForMatch, (req) => ({
          ...req,
          status:
            req.status === "upcoming" ||
              req.status === "pending" ||
              req.status === "accepted" ||
              req.status === "active" ||
              req.status === "in_progress"
              ? nextStatus
              : req.status,
          referenceNumber: req.referenceNumber?.trim() || number,
        }));
        toast.success(acknowledgmentMessage(response));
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
      let uploadedReturnUrl: string | null = null;
      let uploadedReturnName: string | null = null;
      if (finalCertificateFile) {
        const uploadRes = await uploadShopReturnFile(statusRequestId, finalCertificateFile);
        if (uploadRes) {
          const parsed = parseReturnFileItems(uploadRes);
          if (parsed.length > 0 && parsed[0].url) {
            uploadedReturnUrl = parsed[0].url;
            uploadedReturnName = parsed[0].fileName || null;
          } else if (typeof uploadRes === "object") {
            const resObj = uploadRes as Record<string, unknown>;
            const dataObj = (resObj.data && typeof resObj.data === "object" ? resObj.data : {}) as Record<string, unknown>;
            uploadedReturnUrl =
              (typeof resObj.file_url === "string" ? resObj.file_url : null) ||
              (typeof resObj.url === "string" ? resObj.url : null) ||
              (typeof resObj.path === "string" ? resObj.path : null) ||
              (typeof resObj.deliverable_url === "string" ? resObj.deliverable_url : null) ||
              (typeof dataObj.file_url === "string" ? dataObj.file_url : null) ||
              (typeof dataObj.url === "string" ? dataObj.url : null) ||
              (typeof dataObj.path === "string" ? dataObj.path : null) ||
              null;
            uploadedReturnName =
              (typeof resObj.filename === "string" ? resObj.filename : null) ||
              (typeof resObj.name === "string" ? resObj.name : null) ||
              (typeof dataObj.filename === "string" ? dataObj.filename : null) ||
              (typeof dataObj.name === "string" ? dataObj.name : null) ||
              null;
          }
        }
      }

      const isDoorstep = isOrderDeliveryOpted(currentRequest) && currentRequest.deliveryMode !== "direct_visit";

      // Final certificate uploaded -> transition to COMPLETED
      await updateStatus({
        request_id: statusRequestId,
        shop_id: shopID,
        status: "completed",
        note: isDoorstep
          ? "Final certificate uploaded by shop. Physical delivery to be managed by Admin."
          : currentRequest.deliveryMode === "direct_visit"
            ? "Direct Visit counter service completed. Certificate handed directly to customer."
            : "Final certificate uploaded by shop. Delivered directly to customer.",
      });

      const finalUrl =
        uploadedReturnUrl ||
        certificatePreviewUrl ||
        activeCertificateUrl ||
        null;

      const finalName =
        uploadedReturnName ||
        finalCertificateFile?.name ||
        currentRequest.finalDeliverableName ||
        null;

      if (finalUrl) {
        setCertificatePreviewUrl(finalUrl);
      }

      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        params.set("status", "completed");
        router.replace(`?${params.toString()}`);
      }

      const returnDocItem = finalUrl
        ? {
            id: `return-file-${Date.now()}`,
            label: finalName || "Official Certificate",
            fileName: finalName || "certificate.pdf",
            fileSize: "Document",
            fileType: inferDocumentFileType(finalName || finalUrl || ""),
            uploadedAt: new Date().toISOString(),
            url: finalUrl,
            kind: "return_file" as const,
            invoiceRequestId: null,
            unavailableDetail: null,
          }
        : null;

      const updatePayload = (req: ServiceRequest): ServiceRequest => ({
        ...req,
        status: "completed",
        adminDeliveryRoutingStatus: isDoorstep ? "sent_to_admin" : req.adminDeliveryRoutingStatus,
        deliveryStatus: isDoorstep ? "awaiting_handover" : req.deliveryStatus,
        finalDeliverableUrl: finalUrl || req.finalDeliverableUrl,
        finalDeliverableName: finalName || req.finalDeliverableName,
        finalDeliverableUploadedAt: new Date().toISOString(),
        documents: [
          ...(req.documents ?? []).filter((d) => d.kind !== "return_file"),
          ...(returnDocItem ? [returnDocItem] : []),
        ],
      });

      useServiceRequestStore.getState().updateLocalRequest(statusRequestId, updatePayload);
      if (currentRequest.id !== statusRequestId) {
        useServiceRequestStore.getState().updateLocalRequest(currentRequest.id, updatePayload);
      }

      if (isDoorstep) {
        toast.success("Certificate uploaded. Order completed and routed to Admin for Doorstep Delivery.");
      } else {
        toast.success("Certificate uploaded. Order marked completed.");
      }

      void fetchReturnFile(statusRequestId, { force: true });
      if (currentRequest.id !== statusRequestId) {
        void fetchReturnFile(currentRequest.id, { force: true });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to confirm certificate submission";
      toast.error(msg);
    } finally {
      setIsSubmittingCertificate(false);
    }
  };

  // Deliverable file download handler
  const handleDownloadDeliverable = useCallback(() => {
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
  }, [
    activeCertificateUrl,
    request.referenceNumber,
    govRefNumber,
    finalCertificateFile?.name,
    request.finalDeliverableName,
    request.serviceName,
  ]);

  const handleViewDeliverable = useCallback((customDoc?: { name?: string; fileType?: string; isPdf?: boolean; url?: string | null }) => {
    const returnFileDoc = (currentRequest.documents ?? []).find(
      (doc) =>
        doc.kind === "return_file" ||
        (doc.kind as string) === "deliverable" ||
        /certificate|deliverable|return/i.test(doc.label || doc.fileName || "")
    );

    const rawUrl =
      customDoc?.url ||
      certificatePreviewUrl ||
      activeCertificateUrl ||
      currentRequest.finalDeliverableUrl ||
      returnFileDoc?.url ||
      null;

    const certUrl = normalizeDocumentUrl(rawUrl) || rawUrl;
    if (!certUrl) {
      toast.error("Certificate document is not available for preview.");
      return;
    }

    const docName =
      customDoc?.name ||
      finalCertificateFile?.name ||
      currentRequest.finalDeliverableName ||
      returnFileDoc?.fileName ||
      returnFileDoc?.label ||
      `${currentRequest.serviceName} Official Certificate`;

    const fileType = customDoc?.fileType || inferDocumentFileType(docName || certUrl || "");
    const isPdf = customDoc?.isPdf ?? (fileType === "PDF" || Boolean(certUrl?.toLowerCase().includes(".pdf")));

    setPreviewModalDoc({
      id: "certificate-deliverable",
      name: docName,
      label: docName,
      fileName: docName,
      fileSize: "Official Document",
      fileType: isPdf ? "PDF" : "IMG",
      isPdf,
      url: certUrl,
      kind: "return_file",
      unavailableDetail: null,
      invoiceRequestId: null,
    });
    setDocZoom(1);
    setDocRotation(0);
    setShowFullscreenModal(true);
  }, [
    certificatePreviewUrl,
    activeCertificateUrl,
    currentRequest.documents,
    currentRequest.finalDeliverableUrl,
    currentRequest.finalDeliverableName,
    currentRequest.serviceName,
    finalCertificateFile?.name,
  ]);

  const configuredShopEarning = Math.max(0, Number(currentRequest.amount || 0) - 10);

  return (
    <div
      className={`w-full space-y-3 sm:space-y-6 pb-36 sm:pb-16 animate-in fade-in duration-200 ${isOnlineUpload ? "min-w-0 max-w-full overflow-x-hidden" : ""
        }`}
    >
      {/* 1. TOP NAVIGATION & HEADER */}
      <WorkspaceHeader
        request={currentRequest}
        currentRequest={currentRequest}
        currentStage={currentStage}
        isOnlineUpload={isOnlineUpload}
        onBack={onBack}
        onOpenChat={handleOpenChat}
        onCopy={handleCopy}
      />

      {/* 2. COMPACT CITIZEN CONTEXT & SUMMARY STRIP (For Direct Visit ONLY - Online Upload integrates citizen details in its card) */}
      {!isOnlineUpload && (
        <CitizenContextStrip
          request={currentRequest}
          configuredShopEarning={configuredShopEarning}
          isOnlineUpload={isOnlineUpload}
        />
      )}

      {/* 3. FOUR-STAGE PROGRESS STEPPER (Displayed for standard workflow) */}
      <RequestProgressStepper
        currentStage={currentStage}
        isOnlineUpload={isOnlineUpload}
      />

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
        (currentStage === "accepted" || currentStage === "processing") && (
          <CustomerRequestOtpPanel
            requestId={detailId || undefined}
            shopId={shopID}
            isVerified={currentStage === "processing"}
            onVerified={() => {
              const activeDetailId = detailId || requestDetailId(currentRequest);
              if (activeDetailId) {
                void fetchRequestById(activeDetailId);
                onOtpVerified?.(activeDetailId);
              }
            }}
          />
        )}

      {(((currentStage === "accepted" || currentStage === "processing" || currentStage === "applied") && !isOnlineUpload) ||
        (isOnlineUpload && (currentStage === "processing" || currentStage === "applied"))) && (
          <ShopOrderSlaActions request={currentRequest} />
        )}

      {currentStage === "accepted" && currentRequest.deliveryMode === "direct_visit" && (
        <div className="rounded-2xl border border-emerald-900/60 bg-[#072418] px-4 py-3 sm:py-3.5 flex items-center gap-2.5 shadow-xs">
          <div className="flex h-5 w-5 shrink-0 items-center justify-center text-emerald-400">
            <FiShield className="w-5 h-5 stroke-[2.2]" />
          </div>
          <p className="text-xs sm:text-sm font-bold text-emerald-400 leading-snug">
            Request accepted · Direct presence verified
          </p>
        </div>
      )}

      {currentStage === "upcoming" && (
        <UpcomingWorkspaceView
          request={currentRequest}
          currentRequest={currentRequest}
          isOnlineUpload={isOnlineUpload}
          documents={documents}
          isAccepting={isAccepting || isStartingOrder}
          onAccept={isOnlineUpload ? handleStartOnlineOrder : handleAcceptRequest}
          onReject={() => setShowRejectModal(true)}
          onCancelOrder={() => setShowAbandonModal(true)}
          onViewDocument={(doc) => handleOpenDocPreview(doc as RequestDocItem)}
        />
      )}

      {/* ========================================================================= */}
      {/* STAGE 2: PROCESSING WORKSPACE (DOCUMENT VERIFICATION & APPLICATION) */}
      {/* ========================================================================= */}
      {currentStage === "processing" && (
        <div className="space-y-4 sm:space-y-6 animate-in fade-in duration-200">
          {currentRequest.deliveryMode === "direct_visit" ? (
            <div>
              {/* DESKTOP VIEW (Unchanged) */}
              <div className="hidden sm:block space-y-4 sm:space-y-6">
                {/* Direct Visit Walk-in Counter Processing Banner */}
                <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 sm:p-5 dark:border-blue-900/60 dark:bg-blue-950/20 flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-blue-100 text-[#1677FF] dark:bg-blue-900/60 dark:text-blue-300 flex items-center justify-center shrink-0 mt-0.5">
                    <FiShield className="w-5 h-5 stroke-[2.2]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm sm:text-base font-bold text-blue-950 dark:text-blue-300">
                      Walk-in Counter Service Processing
                    </h3>
                    <p className="mt-1 text-xs sm:text-sm text-blue-700 dark:text-blue-400 leading-relaxed">
                      Customer is present at the shop counter with physical documents. Verify the physical certificates in person, process the service on the Government portal, and enter the generated Application / Reference ID below.
                    </p>
                  </div>
                </div>

                {/* Counter Payment Option if unpaid */}
                {currentRequest.payment_status !== "paid" && (
                  <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 dark:border-emerald-900/40 dark:bg-emerald-950/20 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <FiDollarSign className="w-4 h-4 text-emerald-600" />
                          Counter Payment Collection
                        </h4>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                          Total Fee: <span className="font-bold text-slate-900 dark:text-white">₹{currentRequest.amount}</span>. Direct Visit customers can pay via Cash at the counter or PhonePe QR.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleCollectCashPayment}
                        disabled={isCollectingCash || !detailId}
                        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors shadow-sm cursor-pointer shrink-0"
                      >
                        <FiCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>{isCollectingCash ? "Recording Cash..." : `Collect Cash (₹${currentRequest.amount})`}</span>
                      </button>
                    </div>
                    <ShopPhonePePayment request={currentRequest} />
                  </div>
                )}

                {/* Submit Gov Application Form */}
                <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <FiCheckCircle className="w-4 h-4 text-emerald-600" />
                        Submit to Government Portal & Move to Applied
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Enter the acknowledgement number and attach the slip PDF. Both are sent to the customer with this Direct Visit order.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleSubmitGovApplication} className="mt-4 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                          Government Application / Reference ID <span className="text-rose-500">*</span>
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
                          Acknowledgement Slip (PDF or Image) <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="file"
                          accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/*"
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
                        disabled={submittingRef || !govRefNumber.trim() || !ackSlipFile}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 text-sm font-bold text-white shadow-md transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <FiCheck className="w-4 h-4" />
                        <span>{submittingRef ? "Uploading..." : "Upload Acknowledgment"}</span>
                      </button>
                    </div>
                  </form>
                </div>

                {/* Cannot Complete Request Alert */}
                <div className="rounded-2xl border border-rose-100 bg-rose-50/60 p-3.5 dark:border-rose-900/40 dark:bg-rose-950/20">
                  <div className="flex items-start gap-2.5">
                    <FiAlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <h4 className="text-xs font-bold text-rose-900 dark:text-rose-300">
                        Cannot Complete Request?
                      </h4>
                      <p className="text-[11px] text-rose-700 dark:text-rose-400 mt-0.5">
                        Portal or document issue preventing completion? You can submit this order for abandonment under Admin review.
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

              {/* MOBILE VIEW (Matching Reference UI media_1795758093931_d2612d8a.png) */}
              <div className="sm:hidden space-y-3.5">
                {/* 1. Walk-in Counter Service Card */}
                <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111726] p-4 flex items-center gap-3.5 shadow-xs">
                  <div className="h-10 w-10 rounded-xl bg-blue-50 border border-blue-200 text-[#1677FF] dark:bg-[#1a233a] dark:border-blue-500/30 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <FiShield className="w-5 h-5 stroke-[2]" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                      Walk-in Counter Service
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Verify physical certificates at counter
                    </p>
                  </div>
                </div>

                {/* 2. Counter Payment Card (if unpaid) */}
                {currentRequest.payment_status !== "paid" && (
                  <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111726] p-4 space-y-3 shadow-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <FiDollarSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                          Counter Payment
                        </h4>
                      </div>
                      <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                        ₹{currentRequest.amount || 10}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleCollectCashPayment}
                      disabled={isCollectingCash || !detailId}
                      className="w-full h-12 rounded-xl bg-[#059669] hover:bg-emerald-600 active:scale-[0.99] font-bold text-sm text-white flex items-center justify-center gap-2 shadow-md shadow-emerald-950/40 disabled:opacity-50 transition-all cursor-pointer"
                    >
                      <FiCheck className="w-4 h-4 stroke-[2.5]" />
                      <span>{isCollectingCash ? "Recording Cash..." : `Collect Cash (₹${currentRequest.amount || 10})`}</span>
                    </button>
                  </div>
                )}

                {/* 3. Submit to Gov Portal Card */}
                <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111726] p-4 space-y-4 shadow-xs">
                  {/* Header: Title + Step 3 · Applied Badge */}
                  <div className="flex items-center justify-between gap-2 pb-0.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <FiCheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight truncate">
                        Submit to Gov Portal
                      </h3>
                    </div>
                    <span className="rounded-full border border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700/60 dark:bg-[#1e2638] dark:text-slate-300 px-3 py-1 text-xs font-semibold shrink-0">
                      Step 3 • Applied
                    </span>
                  </div>

                  <form onSubmit={handleSubmitGovApplication} className="space-y-3.5">
                    {/* Application / Reference ID */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                        APPLICATION / REFERENCE ID <span className="text-rose-500 dark:text-rose-400">*</span>
                      </label>
                      <div className="relative flex items-center rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-[#0c121e] overflow-hidden focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20">
                        <span className="pl-3.5 text-slate-400 dark:text-slate-500 font-mono font-bold text-sm">#</span>
                        <input
                          type="text"
                          value={govRefNumber}
                          onChange={(e) => setGovRefNumber(e.target.value)}
                          placeholder="e.g. TN-ESV-2026-884129"
                          required
                          className="h-12 w-full bg-transparent px-2.5 font-mono text-sm font-semibold text-slate-900 dark:text-white outline-none placeholder:text-slate-400 dark:placeholder:text-slate-600"
                        />
                      </div>
                    </div>

                    {/* Acknowledgement Slip */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                        ACKNOWLEDGEMENT SLIP <span className="text-rose-500 dark:text-rose-400">*</span>
                      </label>

                      {ackSlipFile ? (
                        <div className="rounded-xl border border-emerald-500/40 bg-emerald-50/50 dark:bg-[#0c1a16] p-3 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="h-9 w-9 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-500/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                              <FiCheck className="w-4 h-4 stroke-[2.5]" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                {ackSlipFile.name}
                              </p>
                              <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
                                {(ackSlipFile.size / 1024).toFixed(1)} KB • Attached
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setAckSlipFile(null);
                              if (mobileAckSlipInputRef.current) mobileAckSlipInputRef.current.value = "";
                            }}
                            className="text-xs font-semibold text-rose-500 hover:text-rose-600 dark:text-rose-400 dark:hover:text-rose-300 p-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer shrink-0"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <div
                          onClick={() => mobileAckSlipInputRef.current?.click()}
                          className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 dark:border-slate-700/70 dark:bg-[#0e1422] dark:hover:bg-[#121a2d] p-5 flex flex-col items-center justify-center text-center cursor-pointer transition-colors"
                        >
                          <div className="h-10 w-10 rounded-xl bg-blue-50 border border-blue-200 text-[#1677FF] dark:bg-[#182238] dark:border-blue-500/30 dark:text-blue-400 flex items-center justify-center mb-2">
                            <FiFileText className="w-5 h-5" />
                          </div>
                          <p className="text-sm font-bold text-slate-900 dark:text-white">
                            Tap to attach slip
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            PDF, JPG or PNG
                          </p>
                        </div>
                      )}

                      <input
                        ref={mobileAckSlipInputRef}
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0] ?? null;
                          setAckSlipFile(file);
                          if (file) toast.success(`Attached ${file.name}`);
                        }}
                        className="hidden"
                      />
                    </div>

                    {/* Primary Button: Upload Acknowledgment */}
                    <button
                      type="submit"
                      disabled={submittingRef || !govRefNumber.trim() || !ackSlipFile}
                      className="w-full h-12 rounded-xl bg-[#059669] hover:bg-emerald-600 active:scale-[0.99] font-bold text-sm text-white flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/40 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer mt-2"
                    >
                      <FiCheck className="w-4 h-4 stroke-[2.5]" />
                      <span>{submittingRef ? "Uploading..." : "Upload Acknowledgment"}</span>
                    </button>
                  </form>
                </div>

                {/* 4. Cannot Complete Request? Abandon Card */}
                <div className="rounded-2xl border border-rose-900/40 bg-[#1a1118] p-4 space-y-3 shadow-xs">
                  <div className="flex items-center gap-2">
                    <FiAlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    <h4 className="text-xs sm:text-sm font-bold text-rose-400 tracking-tight">
                      Cannot Complete Request?
                    </h4>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowAbandonModal(true)}
                    className="w-full h-11 rounded-xl bg-[#120a10] border border-rose-900/60 hover:bg-rose-950/60 text-rose-300 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <FiX className="w-4 h-4" />
                    <span>Abandon Request (Admin Review)</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <OnlineProcessingWorkspaceView
              request={request}
              currentRequest={currentRequest}
              documents={documents}
              activeDoc={activeDoc}
              activeDocIndex={activeDocIndex}
              reviewedDocIds={reviewedDocIds}
              onSelectDoc={handleSelectDoc}
              onReviewDoc={handleReviewDoc}
              onOpenPreview={handleOpenDocPreview}
              onDownloadDoc={(doc) => void handleDownloadDoc(doc as RequestDocItem)}
              onDownloadAllDocs={handleDownloadAllDocs}
              docZoom={docZoom}
              docRotation={docRotation}
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              onRotate={handleRotate}
              onResetZoom={handleResetZoom}
              onOpenFullscreen={() => {
                setPreviewModalDoc(activeDoc || null);
                setShowFullscreenModal(true);
              }}
              onProceedToApplied={() => {
                setOnlineAppliedSelected(true);
                if (typeof window !== "undefined") {
                  const params = new URLSearchParams(window.location.search);
                  params.set("status", "applied");
                  router.replace(`?${params.toString()}`);
                }
              }}
              onAbandonOrder={() => setShowAbandonModal(true)}
            />
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* STAGE 3: APPLIED WORKSPACE (FINAL CERTIFICATE SUBMISSION & DELIVERY ROUTING) */}
      {/* ========================================================================= */}
      {currentStage === "applied" && (
        <div className="space-y-4 sm:space-y-6 animate-in fade-in duration-200">
          {currentRequest.payment_status !== "paid" ? (
            currentRequest.deliveryMode === "direct_visit" ? (
              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 dark:border-emerald-900/40 dark:bg-emerald-950/20 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <FiDollarSign className="w-4 h-4 text-emerald-600" />
                      Counter Payment Collection
                    </h4>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                      Total Fee: <span className="font-bold text-slate-900 dark:text-white">₹{currentRequest.amount}</span>. Direct Visit customers can pay via Cash at the counter or PhonePe QR.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCollectCashPayment}
                    disabled={isCollectingCash || !detailId}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors shadow-sm cursor-pointer shrink-0"
                  >
                    <FiCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>{isCollectingCash ? "Recording Cash..." : `Collect Cash (₹${currentRequest.amount})`}</span>
                  </button>
                </div>
                <ShopPhonePePayment request={currentRequest} />
              </div>
            ) : (
              <ShopPhonePePayment request={currentRequest} />
            )
          ) : (
            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-3.5 dark:border-emerald-900/40 dark:bg-emerald-950/20 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FiCheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="text-xs font-bold text-emerald-950 dark:text-emerald-300">
                  Payment Completed (₹{currentRequest.amount}) • {currentRequest.payment_mode === "cash" ? "Paid in Cash" : "Paid Online"}
                </span>
              </div>
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/60 px-2 py-0.5 rounded-full">
                PAID
              </span>
            </div>
          )}
          {/* MOBILE APPLIED WORKSPACE VIEW */}
          <div className="sm:hidden space-y-3.5">
            {currentRequest.deliveryMode === "direct_visit" ? (
              <>
                {/* 1. Final Certificate / Deliverable Card */}
                <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111726] p-4 sm:p-5 shadow-xs space-y-3">
                  <div className="flex items-center gap-2">
                    <FiShield className="w-4 h-4 text-emerald-600 dark:text-emerald-400 stroke-[2.2] shrink-0" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Final Certificate / Deliverable
                    </h3>
                  </div>

                  {/* Dashed Upload Box */}
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 dark:border-slate-700/80 dark:bg-[#0c121e] p-5 text-center flex flex-col items-center justify-center">
                    <div className="w-11 h-11 rounded-full bg-blue-50 border border-blue-200 text-[#1677FF] dark:bg-[#182238] dark:border-blue-500/30 dark:text-blue-400 flex items-center justify-center mb-2.5">
                      <FiUploadCloud className="w-5 h-5" />
                    </div>

                    <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      {finalCertificateFile ? finalCertificateFile.name : currentRequest.finalDeliverableName || "Choose Certificate File"}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      PDF, SVG, PNG, JPG · Max 10MB
                    </p>

                    <label className="mt-3 inline-flex items-center justify-center px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 dark:bg-[#1e2638] dark:hover:bg-[#253046] dark:border-slate-700/70 dark:text-white text-xs font-semibold shadow-xs cursor-pointer transition-colors">
                      <span>{finalCertificateFile || currentRequest.finalDeliverableUrl ? "Change Document" : "Select Document"}</span>
                      <input
                        type="file"
                        accept=".pdf,.svg,.png,.jpg,.jpeg"
                        className="hidden"
                        onChange={handleCertificateFileChange}
                      />
                    </label>
                  </div>

                  {/* Certificate Preview Pill if loaded */}
                  {(activeCertificateUrl || finalCertificateFile) && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-[#072418] px-3.5 py-3 flex items-center justify-between gap-3 shadow-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <FiCheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 stroke-[2.2]" />
                        <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {finalCertificateFile?.name || currentRequest.finalDeliverableName || "Certificate Document"}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowCertPreviewModal(true)}
                        className="text-xs font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:underline shrink-0 cursor-pointer"
                      >
                        Preview
                      </button>
                    </div>
                  )}
                </div>

                {/* 2. Direct Counter Delivery Card */}
                <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111726] p-4 sm:p-5 shadow-xs space-y-3">
                  <div className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-slate-500 dark:text-slate-300 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7" />
                      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                      <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4" />
                      <path d="M2 7h20" />
                      <path d="M22 7v3a2 2 0 0 1-2 2v0a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12v0a2 2 0 0 1-2-2V7" />
                    </svg>
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      Direct Counter Delivery
                    </h4>
                  </div>

                  <button
                    type="button"
                    onClick={handleConfirmFinalCertificateSubmission}
                    disabled={
                      isSubmittingCertificate ||
                      (!finalCertificateFile && !currentRequest.finalDeliverableUrl)
                    }
                    className="w-full h-12 rounded-xl bg-[#059669] hover:bg-emerald-600 active:scale-[0.99] font-bold text-sm text-white flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/40 disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
                  >
                    <FiCheck className="w-4 h-4 stroke-[2.5]" />
                    <span>{isSubmittingCertificate ? "Completing..." : "Mark Complete"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAbandonModal(true)}
                    className="w-full h-11 rounded-xl bg-[#1f1115] border border-rose-900/60 hover:bg-rose-950/60 text-rose-300 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <FiX className="w-4 h-4 stroke-[2]" />
                    <span>Cancel Order (Admin Review)</span>
                  </button>
                </div>
              </>
            ) : (
              <>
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

                {/* Government Application / Acknowledgment Card for Online Upload */}
                {isOnlineUpload && (
                  <div className="rounded-3xl border border-slate-100 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
                    <div className="flex items-start gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                        <FiCheck className="w-4 h-4 stroke-[2.5]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                          Government Acknowledgment Slip
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {currentRequest.referenceNumber
                            ? "Acknowledgment uploaded and sent to customer."
                            : "Send government application number and acknowledgment slip to customer."}
                        </p>
                      </div>
                    </div>

                    {currentRequest.referenceNumber ? (
                      <div className="p-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/40 dark:bg-emerald-950/20 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <FiCheckCircle className="w-4 h-4 text-emerald-600" />
                            <span className="text-xs font-bold text-emerald-950 dark:text-emerald-200">
                              Application / Ref ID: <span className="font-mono">{currentRequest.referenceNumber}</span>
                            </span>
                          </div>
                          <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 dark:bg-emerald-900/60 px-2 py-0.5 rounded-full">
                            Sent to Citizen
                          </span>
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={handleSubmitGovApplication} className="space-y-3.5 pt-1">
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                            Acknowledgment Number <span className="text-rose-500">*</span>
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
                            Acknowledgement Slip <span className="text-rose-500">*</span>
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
                          disabled={submittingRef || !govRefNumber.trim() || !ackSlipFile || !trackingRecordId}
                          title={!trackingRecordId ? ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE : undefined}
                          className="w-full h-11 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-emerald-600/20 shadow-md cursor-pointer transition-all active:scale-[0.99] disabled:opacity-50"
                        >
                          <FiCheck className="w-4 h-4 stroke-[2.5]" />
                          <span>{submittingRef ? "Sending..." : "Send Acknowledgment to Customer"}</span>
                        </button>
                      </form>
                    )}
                  </div>
                )}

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

                  {isOnlineUpload && !hasAckSubmitted && (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300 flex items-center gap-2">
                      <FiAlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                      <span>Submit acknowledgment slip above first to unlock final certificate upload.</span>
                    </div>
                  )}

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

                    {isOnlineUpload && !hasAckSubmitted ? (
                      <span className="inline-flex h-8 items-center justify-center px-4 rounded-xl border border-slate-200 bg-slate-100 text-xs font-medium text-slate-400 cursor-not-allowed dark:bg-slate-800 dark:border-slate-700">
                        Locked until slip submitted
                      </span>
                    ) : (
                      <label className="inline-flex h-8 items-center justify-center px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-2xs cursor-pointer dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200">
                        <span>{finalCertificateFile || currentRequest.finalDeliverableUrl ? "Change Document" : "Select Document"}</span>
                        <input
                          type="file"
                          accept=".pdf,.svg,.png,.jpg,.jpeg"
                          className="hidden"
                          onChange={handleCertificateFileChange}
                        />
                      </label>
                    )}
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
                    disabled={
                      isSubmittingCertificate ||
                      (isOnlineUpload && !hasAckSubmitted) ||
                      (!finalCertificateFile && !currentRequest.finalDeliverableUrl)
                    }
                    title={
                      isOnlineUpload && !hasAckSubmitted
                        ? "Please submit the government acknowledgment slip before completing the order."
                        : undefined
                    }
                    className="w-full inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-[#0E8A4A] hover:bg-[#0C763F] text-white text-sm font-bold shadow-sm transition-all active:scale-[0.99] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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

                  <button
                    type="button"
                    onClick={() => setShowAbandonModal(true)}
                    className="w-full mt-2 py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:underline flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <FiX className="w-3.5 h-3.5" />
                    <span>Cannot Complete? Cancel Order (Admin Review)</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* DESKTOP APPLIED WORKSPACE */}
          <div className="hidden sm:block space-y-6">
            {/* Status banner */}
            <div className="rounded-2xl border border-purple-200 bg-purple-50/50 p-4 dark:border-purple-900/60 dark:bg-purple-950/20 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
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
              {isOnlineUpload && (currentRequest.status === "active" || currentRequest.status === "in_progress") && (
                <button
                  type="button"
                  onClick={() => {
                    setOnlineAppliedSelected(false);
                    if (typeof window !== "undefined") {
                      const params = new URLSearchParams(window.location.search);
                      params.set("status", "active");
                      router.replace(`?${params.toString()}`);
                    }
                  }}
                  className="shrink-0 text-xs font-semibold text-[#1677FF] hover:underline"
                >
                  ← Back to Document Review
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left Column: Acknowledgment & Final Certificate Deliverable */}
              <div className="lg:col-span-2 space-y-6">
                {isOnlineUpload && (
                  <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                      <div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <FiCheckCircle className="w-4 h-4 text-emerald-600" />
                          Government Application & Acknowledgment Slip
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {currentRequest.referenceNumber
                            ? "Acknowledgment uploaded and sent to customer."
                            : "Enter the government application number and attach the acknowledgment slip to send to the customer."}
                        </p>
                      </div>
                    </div>

                    {currentRequest.referenceNumber ? (
                      <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/40 dark:bg-emerald-950/20 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <FiCheckCircle className="w-4 h-4 text-emerald-600" />
                            <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                              Application / Ref ID: <span className="font-mono">{currentRequest.referenceNumber}</span>
                            </span>
                          </div>
                          <span className="text-xs font-bold text-emerald-700 bg-emerald-100 dark:bg-emerald-900/60 px-3 py-1 rounded-full">
                            Sent to Citizen ✓
                          </span>
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={handleSubmitGovApplication} className="space-y-4 pt-1">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                              Government Application / Reference ID <span className="text-rose-500">*</span>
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
                              Acknowledgement Slip (PDF or Image) <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="file"
                              accept=".pdf,.png,.jpg,.jpeg"
                              onChange={(e) => {
                                const file = e.target.files?.[0] ?? null;
                                setAckSlipFile(file);
                                if (file) toast.success(`Attached ${file.name}`);
                              }}
                              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-500 file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#1677FF] hover:file:bg-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400"
                            />
                          </div>
                        </div>

                        <div className="flex justify-end pt-1">
                          <button
                            type="submit"
                            disabled={submittingRef || !govRefNumber.trim() || !ackSlipFile || !trackingRecordId}
                            title={!trackingRecordId ? ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE : undefined}
                            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 text-sm font-bold text-white shadow-md transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <FiCheck className="w-4 h-4" />
                            <span>{submittingRef ? "Sending..." : "Send Acknowledgment to Customer"}</span>
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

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

                  {isOnlineUpload && !hasAckSubmitted && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300 flex items-center gap-2">
                      <FiAlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                      <span>Submit the Government Application Number and Acknowledgment Slip above to unlock final certificate deliverable upload.</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* File Upload input */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Choose Certificate File (.pdf, .svg, .png, .jpg, .jpeg)
                      </label>
                      <input
                        type="file"
                        accept=".pdf,.svg,.png,.jpg,.jpeg"
                        disabled={isOnlineUpload && !hasAckSubmitted}
                        onChange={handleCertificateFileChange}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-500 file:mr-3 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#1677FF] hover:file:bg-blue-100 disabled:opacity-50 disabled:cursor-not-allowed dark:border-slate-700 dark:bg-slate-950"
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

                  {currentRequest.deliveryMode === "direct_visit" ? (
                    <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50/60 p-3.5 text-xs text-blue-900 dark:border-blue-900/40 dark:bg-blue-950/30 dark:text-blue-200 space-y-1.5">
                      <div className="flex items-center gap-1.5 font-bold">
                        <FiCheckCircle className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>Direct Counter Delivery</span>
                      </div>
                      <p className="text-xs text-blue-700 dark:text-blue-300 leading-relaxed">
                        The final certificate soft-copy is uploaded to the order and handed directly to the citizen at the counter.
                      </p>
                    </div>
                  ) : isOrderDeliveryOpted(currentRequest) ? (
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
                      disabled={
                        isSubmittingCertificate ||
                        (isOnlineUpload && !hasAckSubmitted) ||
                        (!finalCertificateFile && !currentRequest.finalDeliverableUrl)
                      }
                      title={
                        isOnlineUpload && !hasAckSubmitted
                          ? "Please submit the government acknowledgment slip before completing the order."
                          : !finalCertificateFile && !currentRequest.finalDeliverableUrl
                            ? "Please choose a certificate file to upload."
                            : undefined
                      }
                      className="w-full inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white shadow-md hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      <FiCheckCircle className="w-4 h-4" />
                      <span>
                        {isSubmittingCertificate
                          ? "Completing..."
                          : isOrderDeliveryOpted(currentRequest) && currentRequest.deliveryMode !== "direct_visit"
                            ? "Mark Complete (Send to Admin) 🚚"
                            : "Mark Complete"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowAbandonModal(true)}
                      className="w-full py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:underline flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <FiX className="w-3.5 h-3.5" />
                      <span>Cannot Complete Request? Cancel Order (Admin Review)</span>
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
        <CompletedWorkspaceView
          request={currentRequest}
          configuredShopEarning={configuredShopEarning}
          certificatePreviewUrl={activeCertificateUrl || certificatePreviewUrl}
          govRefNumber={govRefNumber}
          onDownloadDeliverable={handleDownloadDeliverable}
          onViewDeliverable={handleViewDeliverable}
        />
      )}

      {/* ========================================================================= */}
      {/* SEPARATE REJECTED & CANCELLED AUDIT WORKSPACE */}
      {/* ========================================================================= */}
      {currentStage === "rejected" && (
        <RejectedAuditWorkspaceView request={request} />
      )}

      {/* WORK ABANDONMENT MODAL */}
      <WorkAbandonmentModal
        isOpen={showAbandonModal}
        onClose={() => setShowAbandonModal(false)}
        reason={abandonReason}
        onReasonChange={setAbandonReason}
        onSubmit={handleAbandonConfirm}
        isSubmitting={isSubmittingAbandon}
      />

      {/* CERTIFICATE PREVIEW MODAL */}
      <CertificatePreviewModal
        isOpen={Boolean(showCertPreviewModal && (activeCertificateUrl || finalCertificateFile))}
        onClose={() => setShowCertPreviewModal(false)}
        certificateUrl={activeCertificateUrl}
        certificateName={finalCertificateFile?.name || currentRequest.finalDeliverableName || request.serviceName}
        isPdf={isCertificatePdf}
        onDownload={handleDownloadDeliverable}
      />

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
      <DocumentFullscreenPreviewModal
        isOpen={Boolean(showFullscreenModal && (previewModalDoc || activeDoc))}
        onClose={() => {
          setShowFullscreenModal(false);
          setPreviewModalDoc(null);
        }}
        doc={previewModalDoc || activeDoc}
        docZoom={docZoom}
        docRotation={docRotation}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onRotate={handleRotate}
        onResetZoom={handleResetZoom}
        onDownload={() => {
          const target = previewModalDoc || activeDoc;
          if (target) {
            void handleDownloadDoc(target);
          }
        }}
      />
    </div>
  );
}
