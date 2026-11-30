"use client";

import { useRouter } from "next/navigation";
import { ServiceRequest } from "@/types/myrequest";
import {
  FiAlertCircle,
  FiCheck,
  FiCheckCircle,
  FiChevronDown,
  FiChevronUp,
  FiClock,
  FiCopy,
  FiDollarSign,
  FiDownload,
  FiFileText,
  FiHome,
  FiInfo,
  FiMaximize2,
  FiMessageSquare,
  FiPackage,
  FiPhone,
  FiPrinter,
  FiRotateCw,
  FiSend,
  FiTruck,
  FiUploadCloud,
  FiUser,
  FiX,
  FiZoomIn,
  FiZoomOut,
  FiLock,
  FiAlertTriangle,
} from "react-icons/fi";
import RequestActionFooter from "./RequestActionFooter";
import toast from "react-hot-toast";
import { useShopStore } from "@/store/shopStore";
import { uploadAcknowledgment } from "@/lib/api";
import {
  ONLINE_CLAIM_QUEUE_ID_REQUIRED_MESSAGE,
  ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE,
  claimRequestId,
  customerVisibleRequestId,
  onlineTrackingRecordId,
  queueActionId,
  QUEUE_ID_REQUIRED_MESSAGE,
  requestDetailId,
  useServiceRequestStore,
} from "@/store/request.store";
import { useEffect, useState, useMemo } from "react";
import ConfirmStatusModal from "../common/ConfirmModal";
import { ReferenceIdModal } from "../common/ReferenceModal";
import RejectReasonModal from "../common/RejectModal";
import CustomChargeModal from "../common/AddingChargeModal";
import CustomerDocumentWorkspaceModal from "./CustomerDocumentWorkspaceModal";
import CustomerChatDrawer from "./CustomerChatDrawer";
import ShopOrderSlaActions from "./ShopOrderSlaActions";
import ShopPhonePePayment from "./ShopPhonePePayment";
import OnlineReturnFileBanner from "./OnlineReturnFileBanner";
import { useUIStore } from "@/store/ui.store";
import api, { onlineActiveOrderCount, onlineClaimLimit } from "@/lib/api";
import {
  isCustomerUploadedDocument,
  isCustomerCancellationRequested,
  getCustomerCancellationReason,
} from "./orderReviewHelpers";

interface RequestSidebarDoc {
  id: string;
  name: string;
  label: string;
  fileName: string;
  fileSize: string;
  url: string | null;
  kind: string;
  isPdf: boolean;
  unavailableDetail: string | null;
}

interface Props {
  request: ServiceRequest;
  setShowDetails: React.Dispatch<React.SetStateAction<boolean>>;
  onRequestStatusUpdate?: () => void;
}

export default function RequestDetailsPage({ request, setShowDetails }: Props) {
  const router = useRouter();
  const accept = useServiceRequestStore((s) => s.accept);
  const reject = useServiceRequestStore((s) => s.reject);
  const cancelShopOrder = useServiceRequestStore((s) => s.cancelShopOrder);
  const updateStatus = useServiceRequestStore((s) => s.updateStatus);
  const startOrder = useServiceRequestStore((s) => s.startOrder);
  const claimOnline = useServiceRequestStore((s) => s.claimOnline);
  const uploadOnlineAcknowledgment = useServiceRequestStore((s) => s.uploadOnlineAcknowledgment);
  const payment = useServiceRequestStore((s) => s.payment);
  const updatePriceDetails = useServiceRequestStore((s) => s.updatePriceDetails);
  const initiateHandover = useServiceRequestStore((s) => s.initiateHandover);
  const fetchReturnFile = useServiceRequestStore((s) => s.fetchReturnFile);
  const currentRequest =
    useServiceRequestStore((s) => s.requests.find((r) => r.id === request.id || r.queueId === request.id)) || request;
  const shopID = useShopStore((s) => s.shop?.id);
  const canClaim = useServiceRequestStore((s) => s.availablePoolCanClaim);
  const capacityLimit = useServiceRequestStore((s) => s.availablePoolCapacityLimit);
  const requests = useServiceRequestStore((s) => s.requests);

  const hasActiveOnlineOrder = useMemo(() => {
    const activeCount = onlineActiveOrderCount(requests);
    const limit = onlineClaimLimit(capacityLimit);
    return activeCount >= limit || canClaim === false;
  }, [requests, capacityLimit, canClaim]);

  // Modal states & active views
  const [showConfirm, setShowConfirm] = useState(false);
  const [showRef, setShowRef] = useState(false);
  const [showChargeUI, setShowChargeUI] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [deliverable, setDeliverable] = useState<File | null>(null);
  const [deliverableError, setDeliverableError] = useState("");
  const [openingInvoice, setOpeningInvoice] = useState(false);
  const [invoiceError, setInvoiceError] = useState("");
  const [handoverBusy, setHandoverBusy] = useState(false);
  const [showHandoverConfirm, setShowHandoverConfirm] = useState(false);
  const [showDocWorkspace, setShowDocWorkspace] = useState(false);
  const [showCustomerChat, setShowCustomerChat] = useState(false);
  const isOnlineUpload = currentRequest.deliveryMode === "online_upload";

  useEffect(() => {
    if (!isOnlineUpload) {
      setShowCustomerChat(false);
    }
  }, [isOnlineUpload, currentRequest.id]);

  useEffect(() => {
    if (!isOnlineUpload) return;
    void fetchReturnFile(currentRequest.id);
  }, [isOnlineUpload, currentRequest.id, currentRequest.batchRequestId, fetchReturnFile]);

  // Inline customer document preview state (Customer uploaded documents only)
  const documents: RequestSidebarDoc[] = useMemo(() => {
    const rawDocs = currentRequest.documents || [];
    const customerDocs = rawDocs.filter(isCustomerUploadedDocument);
    return customerDocs.map((doc, idx) => {
      const fileName = doc.fileName || doc.label || `Document_${idx + 1}`;
      const isPdf = /\.pdf$/i.test(fileName);
      return {
        id: doc.id || `doc-${currentRequest.id}-${idx}`,
        name: doc.label || fileName,
        label: doc.label || "Customer Document",
        fileName,
        fileSize: doc.fileSize || (isPdf ? "PDF Document" : "Attached File"),
        url: doc.url || null,
        kind: doc.kind || "document",
        isPdf,
        unavailableDetail: doc.unavailableDetail || null,
      };
    });
  }, [currentRequest.documents, currentRequest.id]);

  const [activeDocId, setActiveDocId] = useState<string>("");
  const [docZoom, setDocZoom] = useState<number>(1);
  const [docRotation, setDocRotation] = useState<number>(0);

  // Sequential verification & review tracking
  const [verifiedDocs, setVerifiedDocs] = useState<Record<string, boolean>>({});
  const [reviewedDocIds, setReviewedDocIds] = useState<Record<string, boolean>>({});

  const isDocAccessible = (index: number) => {
    if (index === 0) return true;
    return Boolean(verifiedDocs[documents[index - 1]?.id]);
  };

  const handleReviewDoc = (docId: string, index: number) => {
    if (!isDocAccessible(index)) {
      toast.error(`Please verify "${documents[index - 1]?.name}" first.`);
      return;
    }
    setActiveDocId(docId);
    setReviewedDocIds((prev) => ({ ...prev, [docId]: true }));
    setDocZoom(1);
    setDocRotation(0);
  };

  const handleVerifyDoc = (docId: string, docName: string, index: number) => {
    if (!isDocAccessible(index)) {
      toast.error(`Please verify "${documents[index - 1]?.name}" first.`);
      return;
    }
    const isReviewed = Boolean(reviewedDocIds[docId]) || activeDocId === docId;
    if (!isReviewed) {
      toast.error(`Please view and review "${docName}" before verifying.`);
      return;
    }
    setVerifiedDocs((prev) => ({ ...prev, [docId]: true }));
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

  useEffect(() => {
    setDeliverable(null);
    setDeliverableError("");
    setInvoiceError("");
    setOpeningInvoice(false);
    setHandoverBusy(false);
    setShowHandoverConfirm(false);
  }, [request.id]);

  // UI states
  const [activeSection, setActiveSection] = useState<"price" | null>("price");

  // Custom charge states
  const [chargeName, setChargeName] = useState("");
  const [chargeAmount, setChargeAmount] = useState("");
  const [addingCharge, setAddingCharge] = useState(false);
  const [editingCharge, setEditingCharge] = useState<{ id: string; amount: number } | null>(null);
  const [removingFeeId, setRemovingFeeId] = useState<string | null>(null);
  const [showInlineCharge, setShowInlineCharge] = useState(false);

  // Computed values
  const serviceCharges = request.priceDetails.filter((p) => p.category === "service");
  const mandatoryAdditionalCharges = request.priceDetails.filter(
    (item) => item.category === "additional" && item.isMandatory
  );
  const customAdditionalCharges = request.priceDetails.filter(
    (item) => item.category === "additional" && item.isCustom
  );
  const totalAmount = request.priceDetails.reduce((sum, item) => sum + Number(item.amount ?? 0), 0);
  const [localPaymentConfirmed, setLocalPaymentConfirmed] = useState(false);
  const paymentCollected = request.payment_status === "paid" || localPaymentConfirmed;

  const showText = (value?: string | null) => {
    const text = value?.trim();
    return text ? text : "Not available";
  };

  const statusView = (() => {
    if (request.status === "accepted") {
      return {
        label: "Accepted",
        className: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300",
      };
    }
    if (request.status === "active" || request.status === "in_progress") {
      return {
        label: "Processing",
        className: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300",
      };
    }
    if (request.status === "completed") {
      return {
        label: "Completed",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300",
      };
    }
    if (request.status === "rejected") {
      return {
        label: "Rejected",
        className: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300",
      };
    }
    if (request.status === "applied" || request.status === "acknowledgment_sent") {
      return {
        label: request.status === "acknowledgment_sent" ? "Acknowledgment sent" : "Applied",
        className: "bg-blue-50 text-[#1677FF] border-blue-200 dark:bg-blue-950/40 dark:text-blue-300",
      };
    }
    return {
      label: "Upcoming",
      className: "bg-blue-50 text-[#1677FF] border-blue-200 dark:bg-blue-950/40 dark:text-blue-300",
    };
  })();

  const paymentLabel =
    request.payment_status === "paid"
      ? "Paid"
      : request.payment_status === "pending"
      ? "Pending"
      : "Not available";

  const serviceDetailLines = (request.serviceDetails || "")
    .replace(/(\d+)\./g, "\n$1.")
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((detail) => detail.replace(/^\d+\.\s*/, ""));

  // Core handlers
  const handleClose = () => {
    setShowDetails(false);
  };

  const startStatusWorkflow = () => {
    if (request.status === "pending" || request.status === "active" || request.status === "applied") {
      setShowConfirm(true);
    }
  };

  // Status change handlers
  const handleStatusChange = async (status: "active" | "pending" | "rejected", reason?: string): Promise<boolean> => {
    const activeShopId = shopID?.trim();
    if (!activeShopId) {
      toast.error("Shop information not available. Please log in.");
      return false;
    }

    try {
      if (status === "active" || status === "pending") {
        await handleAcceptAndStartProcessing();
        return true;
      }
      if (status === "rejected" && reason?.trim()) {
        await reject(request.id, activeShopId, reason.trim());
        return true;
      }
      return false;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update request";
      toast.error(message);
      return false;
    }
  };

  // Custom charge handlers
  const handleAddCustomCharge = async () => {
    if (!chargeName.trim() || !chargeAmount || Number(chargeAmount) <= 0) {
      toast.error("Enter valid charge name and amount");
      return;
    }

    if (!shopID) return;

    const price = Number(chargeAmount);
    setAddingCharge(true);

    const payload = {
      request_id: request.id,
      shop_id: shopID,
      ...(editingCharge && { removed_fee_ids: [editingCharge.id] }),
      custom_charges: [{ name: chargeName.trim(), price }],
    };

    try {
      await updatePriceDetails(payload);

      useServiceRequestStore.getState().updateLocalRequest(request.id, (req) => {
        let updatedPriceDetails = req.priceDetails;
        let updatedAmount = req.amount;

        if (editingCharge) {
          updatedPriceDetails = updatedPriceDetails.filter((p) => p.id !== editingCharge.id);
          updatedAmount -= editingCharge.amount;
        }

        updatedPriceDetails = [
          ...updatedPriceDetails,
          {
            id: crypto.randomUUID(),
            label: chargeName.trim(),
            amount: price,
            category: "additional" as const,
            isMandatory: false,
            isCustom: true,
          },
        ];
        updatedAmount += price;

        return {
          ...req,
          priceDetails: updatedPriceDetails,
          amount: updatedAmount,
        };
      });

      toast.success(editingCharge ? "Custom charge updated" : "Custom charge added");
      setShowChargeUI(false);
      setEditingCharge(null);
      setChargeName("");
      setChargeAmount("");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || "Failed to update custom charge");
    } finally {
      setAddingCharge(false);
    }
  };

  const handleRemoveCustomCharge = async (feeId: string, amount: number) => {
    if (!shopID) return;

    setRemovingFeeId(feeId);
    const payload = {
      request_id: request.id,
      shop_id: shopID,
      removed_fee_ids: [feeId],
    };

    try {
      useServiceRequestStore.getState().updateLocalRequest(request.id, (req) => ({
        ...req,
        priceDetails: req.priceDetails.filter((p) => p.id !== feeId),
        amount: req.amount - amount,
      }));

      await updatePriceDetails(payload);
      toast.success("Custom charge removed");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || "Failed to remove charge");
    } finally {
      setRemovingFeeId(null);
    }
  };

  // 4-Stage Transitions (Zero OTP Concept)
  // Stage 1: Upcoming -> Accept -> Processing (status = 'active')
  const handleAcceptAndStartProcessing = async () => {
    const activeShopId = shopID?.trim();
    if (!activeShopId) {
      toast.error("Shop ID not available. Please log in.");
      return;
    }

    try {
      const queueId = queueActionId(request);
      if (request.deliveryMode === "online_upload") {
        const claimId = claimRequestId(request);
        if (!claimId) {
          toast.error(ONLINE_CLAIM_QUEUE_ID_REQUIRED_MESSAGE);
          return;
        }
        await claimOnline(claimId);
        toast.success("Order claimed. Live chat is open.");
        return;
      }
      if (!queueId) {
        toast.error(QUEUE_ID_REQUIRED_MESSAGE);
        return;
      }
      await accept(queueId, activeShopId);
      if (request.deliveryMode === "direct_visit") {
        toast.success("Request accepted.");
        return;
      }
      toast.success("Request accepted by shop.");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to accept request";
      toast.error(message);
    }
  };

  // Stage 2: Processing -> Applied (status = 'applied')
  const handleReferenceConfirm = async (refId: string, file?: File | null) => {
    const activeShopId = shopID?.trim();
    if (!activeShopId) {
      toast.error("Shop ID not available. Please log in.");
      return;
    }
    try {
      const trackingId = requestDetailId(request) || request.id;
      if (request.deliveryMode === "online_upload") {
        const onlineTrackingId = onlineTrackingRecordId(request);
        if (!onlineTrackingId) {
          toast.error(ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE);
          return;
        }
        if (!file) {
          toast.error("Acknowledgment slip is required for online upload orders.");
          return;
        }
        await uploadOnlineAcknowledgment(onlineTrackingId, refId, file);
        setShowRef(false);
        toast.success("Acknowledgment uploaded. Order moved to acknowledgment sent.");
        return;
      }

      if (file) {
        await uploadAcknowledgment(trackingId, refId, file);
        useServiceRequestStore.getState().updateLocalRequest(trackingId, (req) => ({
          ...req,
          status: "acknowledgment_sent",
          referenceNumber: refId,
        }));
        setShowRef(false);
        toast.success("Acknowledgment uploaded. Order moved to acknowledgment sent.");
        return;
      }

      await updateStatus({
        request_id: trackingId,
        shop_id: activeShopId,
        status: "applied",
        note: refId,
      });

      useServiceRequestStore.getState().updateLocalRequest(trackingId, (req) => ({
        ...req,
        status: "applied",
        referenceNumber: refId,
      }));

      setShowRef(false);
      toast.success("Application work completed! Moved to Applied.");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to move request to Applied";
      toast.error(message);
      if (request.deliveryMode === "online_upload") throw err;
    }
  };

  // Stage 3: Applied -> Confirm Amount Received
  const handleConfirmPaymentReceived = async () => {
    const activeShopId = shopID?.trim();
    if (!activeShopId) {
      toast.error("Shop ID not available. Please log in.");
      return;
    }

    try {
      await payment({
        request_id: request.id,
        shop_id: activeShopId,
        payment_status: "paid",
        payment_mode: "cash",
        note: "Amount received and confirmed by shop",
      });

      useServiceRequestStore.getState().updateLocalRequest(request.id, (req) => ({
        ...req,
        payment_status: "paid",
      }));

      setLocalPaymentConfirmed(true);
      toast.success(`Amount of ₹${request.amount} confirmed as received!`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to confirm payment";
      toast.error(message);
    }
  };

  // Stage 3 -> Stage 4: Mark as Completed
  const handleCompleteConfirm = async () => {
    const activeShopId = shopID?.trim();
    if (!activeShopId) {
      toast.error("Shop ID not available. Please log in.");
      return;
    }

    try {
      await updateStatus({
        request_id: request.id,
        shop_id: activeShopId,
        status: "completed",
        note: "Service completed after payment confirmation",
      });

      useServiceRequestStore.getState().updateLocalRequest(request.id, (req) => ({
        ...req,
        status: "completed",
      }));

      toast.success("Service request successfully completed!");
      handleClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to mark as completed";
      toast.error(message);
    }
  };

  const handleRejectConfirm = async (reason: string) => {
    if (!shopID) return;
    try {
      if (request.status === "upcoming") {
        await reject(request.id, shopID, reason);
        toast.success("Broadcast request declined");
      } else {
        const targetId = requestDetailId(request) || request.id;
        await cancelShopOrder(targetId, reason, shopID);
        toast.success("Order cancellation submitted successfully");
      }
      handleClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to cancel request";
      toast.error(message);
    } finally {
      setShowRejectModal(false);
    }
  };

  const handlePayment = async () => {
    if (!shopID) return;

    try {
      await payment({
        request_id: request.id,
        shop_id: shopID,
        payment_status: "paid",
        payment_mode: "cash",
        note: "Cash collected from customer",
      });

      toast.success("Cash collected successfully");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to collect payment";
      toast.error(message);
    }
  };

  const renderStatusAction = () => {
    // Stage 1: Upcoming (unclaimed / unaccepted)
    if (request.status === "upcoming") {
      return (
        <div className="rounded-2xl border border-blue-200/90 bg-blue-50/50 p-4.5 dark:border-blue-900/40 dark:bg-blue-950/20 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-800 dark:text-blue-300">
              Stage 1: Upcoming Action
            </span>
            <span className="text-xs font-semibold text-slate-500">Awaiting Acceptance</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {request.deliveryMode === "online_upload"
              ? "Claim this broadcast order to assign it to your shop. Then start processing — no customer OTP."
              : "Accept this request to review customer documents and begin government service application."}
          </p>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={handleAcceptAndStartProcessing}
              disabled={request.deliveryMode === "online_upload" && hasActiveOnlineOrder}
              title={
                request.deliveryMode === "online_upload" && hasActiveOnlineOrder
                  ? "This shop cannot claim another online upload order while an active order is in progress"
                  : request.deliveryMode === "online_upload"
                    ? "Claim Order"
                    : "Accept Request"
              }
              className="flex-1 py-3 rounded-xl bg-[#1677FF] hover:bg-[#0E63D8] text-white font-bold text-sm shadow-sm transition-colors flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FiCheck className="w-4 h-4 stroke-[2.5]" />
              <span>{request.deliveryMode === "online_upload" ? "Claim Order" : "Accept Request"}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRejectModal(true)}
              className="py-3 px-4 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 font-semibold text-sm transition-colors dark:border-rose-900/50 dark:bg-slate-900"
            >
              Reject
            </button>
          </div>
        </div>
      );
    }

    if (request.status === "accepted" && request.deliveryMode === "online_upload") {
      return (
        <div className="rounded-2xl border border-indigo-200/90 bg-indigo-50/50 p-4.5 dark:border-indigo-900/40 dark:bg-indigo-950/20 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-300">
              Order claimed
            </span>
            <span className="text-xs font-semibold text-slate-500">Start processing</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {onlineTrackingRecordId(request)
              ? "Start Processing sends PUT /v2/service-request/shop/start-order with the tracking record as request_id."
              : ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE}
          </p>
          <button
            type="button"
            onClick={() => {
              const trackingId = onlineTrackingRecordId(request);
              if (!trackingId) {
                toast.error(ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE);
                return;
              }
              void startOrder(trackingId);
            }}
            disabled={!onlineTrackingRecordId(request)}
            title={!onlineTrackingRecordId(request) ? ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE : "Start Processing"}
            className="w-full py-3 rounded-xl bg-[#1677FF] hover:bg-[#0E63D8] text-white font-bold text-sm shadow-sm transition-colors flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FiCheck className="w-4 h-4 stroke-[2.5]" />
            <span>Start Processing</span>
          </button>
        </div>
      );
    }

    // Stage 2: Processing (status === 'active' | 'in_progress')
    if (request.status === "active" || request.status === "in_progress") {
      return (
        <div className="rounded-2xl border border-amber-200/90 bg-amber-50/40 p-4.5 dark:border-amber-900/40 dark:bg-amber-950/20 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
              Stage 2: Processing Action
            </span>
            <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">Application In Progress</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {request.deliveryMode === "online_upload"
              ? onlineTrackingRecordId(request)
                ? "Enter the acknowledgment number and attach the slip. Both are sent with the tracking record as request_id."
                : ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE
              : "Inspect customer documents above. Once application work on the government portal is completed, enter the reference number to move to Applied."}
          </p>
          <button
            type="button"
            onClick={() => setShowRef(true)}
            disabled={request.deliveryMode === "online_upload" && !onlineTrackingRecordId(request)}
            title={
              request.deliveryMode === "online_upload" && !onlineTrackingRecordId(request)
                ? ONLINE_TRACKING_RECORD_ID_REQUIRED_MESSAGE
                : undefined
            }
            className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm shadow-sm transition-colors flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FiFileText className="w-4 h-4" />
            <span>
              {request.deliveryMode === "online_upload"
                ? "Submit acknowledgment"
                : "Mark as Applied (Submit Reference)"}
            </span>
          </button>
        </div>
      );
    }

    // Stage 3: Applied (status === 'applied')
    if (request.status === "applied") {
      const isPaid = paymentCollected || request.payment_status === "paid";
      return (
        <div className="rounded-2xl border border-sky-200/90 bg-sky-50/40 p-4.5 dark:border-sky-900/40 dark:bg-sky-950/20 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-sky-800 dark:text-sky-300">
              Stage 3: Applied Action
            </span>
            <span className={`text-xs font-bold ${isPaid ? "text-emerald-600" : "text-amber-600"}`}>
              {isPaid ? "Amount Confirmed" : "Amount Pending Confirmation"}
            </span>
          </div>

          {!isPaid ? (
            <>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Application work is submitted. Confirm that the shop has received the customer payment of <strong>₹{request.amount}</strong> before completing.
              </p>
              <button
                type="button"
                onClick={handleConfirmPaymentReceived}
                className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm shadow-sm transition-colors flex items-center justify-center gap-2"
              >
                <FiDollarSign className="w-4 h-4" />
                <span>Confirm Amount Received (₹{request.amount})</span>
              </button>
              <ShopPhonePePayment request={currentRequest} />
            </>
          ) : (
            <>
              <p className="text-xs text-emerald-800 dark:text-emerald-300">
                Amount received has been confirmed. You can now finalize this service request.
              </p>
              {request.deliveryMode === "doorstep_delivery" ? (
                <button
                  type="button"
                  onClick={() => setShowHandoverConfirm(true)}
                  className="w-full py-3 rounded-xl bg-[#1677FF] hover:bg-[#0E63D8] text-white font-bold text-sm shadow-sm transition-colors flex items-center justify-center gap-2"
                >
                  <FiTruck className="w-4 h-4" />
                  <span>Initiate Handover to Admin</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCompleteConfirm}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm transition-colors flex items-center justify-center gap-2"
                >
                  <FiCheck className="w-4 h-4 stroke-[2.5]" />
                  <span>Mark as Completed</span>
                </button>
              )}
            </>
          )}
        </div>
      );
    }

    // Stage 4: Completed (status === 'completed')
    if (request.status === "completed") {
      return (
        <div className="rounded-2xl border border-emerald-200/90 bg-emerald-50/50 p-4.5 dark:border-emerald-900/40 dark:bg-emerald-950/20 shadow-xs space-y-2">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold text-sm">
            <FiCheckCircle className="w-5 h-5" />
            <span>Stage 4: Completed</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            This request has been successfully completed and settled. All services delivered.
          </p>
        </div>
      );
    }

    return null;
  };

  const openStoredInvoice = async (requestId: string) => {
    setOpeningInvoice(true);
    setInvoiceError("");
    try {
      const res = await api.get(`/service-request/invoice/${requestId}`, {
        responseType: "blob",
      });
      const blob = res.data instanceof Blob ? res.data : new Blob([res.data]);
      const url = URL.createObjectURL(blob);
      const opened = window.open(url, "_blank", "noopener,noreferrer");
      if (!opened) {
        const link = document.createElement("a");
        link.href = url;
        link.download = `invoice_${requestId}.pdf`;
        link.click();
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      setInvoiceError("The invoice could not be opened.");
    } finally {
      setOpeningInvoice(false);
    }
  };

  const formatDeliveryWhen = (value?: string | null) => {
    if (!value?.trim()) return "Not reached yet";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  };

  const deliveryStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      not_applicable: "Not used",
      awaiting_service: "Awaiting service completion",
      awaiting_handover: "Awaiting handover to Admin",
      handover_initiated: "Handover initiated (Admin collection)",
      received_by_admin: "Received at Admin Hub",
      in_delivery: "In courier delivery",
      delivered: "Delivered to customer",
    };
    return labels[status] || status.replace(/_/g, " ");
  };

  const handleHandover = async () => {
    if (handoverBusy) return;
    setHandoverBusy(true);
    try {
      await initiateHandover(request.id);
      toast.success("Handover initiated! Admin will confirm physical receipt.");
      setShowHandoverConfirm(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to initiate handover");
    } finally {
      setHandoverBusy(false);
    }
  };

  const copyText = async (val: string, label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      toast.success(`${label} copied`);
    } catch {
      toast.error(`Could not copy ${label}`);
    }
  };

  // Section 1: Service & Customer Information
  const renderOrderFacts = () => {
    const stageNumber =
      request.status === "upcoming" || request.status === "pending"
        ? 1
        : request.status === "active"
        ? 2
        : request.status === "applied"
        ? 3
        : 4;

    const STAGES = [
      { num: 1, label: "Upcoming" },
      { num: 2, label: "Processing" },
      { num: 3, label: "Applied" },
      { num: 4, label: "Completed" },
    ];

    return (
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {/* 4-Stage Visual Progress Stepper */}
        <div className="mb-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40">
          <div className="flex items-center justify-between text-xs font-semibold mb-2">
            <span className="text-slate-500">Request Progression</span>
            <span className="text-[#1677FF] dark:text-sky-300 font-bold">
              Stage {stageNumber} of 4: {STAGES[stageNumber - 1].label}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {STAGES.map((s) => {
              const isDone = s.num < stageNumber;
              const isCurrent = s.num === stageNumber;
              return (
                <div key={s.num} className="flex flex-col gap-1">
                  <div
                    className={`h-1.5 w-full rounded-full transition-all ${
                      isDone
                        ? "bg-emerald-500"
                        : isCurrent
                        ? "bg-[#1677FF]"
                        : "bg-slate-200 dark:bg-slate-700"
                    }`}
                  />
                  <span
                    className={`text-[10px] truncate text-center font-medium ${
                      isCurrent
                        ? "font-bold text-[#1677FF] dark:text-sky-300"
                        : isDone
                        ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                        : "text-slate-400"
                    }`}
                  >
                    {s.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Customer Order Cancellation Request Indicator Banner */}
        {isCustomerCancellationRequested(currentRequest) && (
          <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/95 p-3.5 shadow-2xs dark:border-amber-700/80 dark:bg-amber-950/40">
            <div className="flex items-start gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-200/80 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300">
                <FiAlertTriangle className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs font-bold text-amber-950 dark:text-amber-200">
                    Cancellation Requested by Customer
                  </h3>
                  <span className="rounded-full bg-amber-200 px-1.5 py-0.2 text-[9px] font-bold text-amber-900 dark:bg-amber-900 dark:text-amber-200">
                    Pending
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-amber-900/90 dark:text-amber-300 leading-snug">
                  The citizen requested to cancel this service request. The order remains in its current processing stage until confirmed or resolved.
                </p>
                {getCustomerCancellationReason(currentRequest) && (
                  <p className="mt-1 text-[11px] text-amber-800 dark:text-amber-300 italic">
                    Reason: &ldquo;{getCustomerCancellationReason(currentRequest)}&rdquo;
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Service Request
            </span>
          </div>
          <h2 className="mt-1 flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
            <FiUser className="shrink-0 text-[#1677FF]" />
            <span className="truncate">{showText(request.customerName)}</span>
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {request.customerPhone?.trim() ? (
              <a
                href={`tel:${request.customerPhone}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-[#1677FF] transition-colors dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <FiPhone className="h-3 w-3 text-[#1677FF]" />
                <span>Call {request.customerPhone}</span>
              </a>
            ) : null}
            {isOnlineUpload ? (
              <button
                type="button"
                onClick={() => {
                  const targetChatId =
                    request.id || request.batchRequestId || request.queueId || "";
                  let returnUrl = "/dashboard/requests";
                  if (typeof window !== "undefined") {
                    const pathname = window.location.pathname;
                    const searchParams = new URLSearchParams(window.location.search);
                    if (targetChatId && !searchParams.get("id")) {
                      searchParams.set("id", targetChatId);
                    }
                    if (request.deliveryMode === "online_upload" && !searchParams.get("tab")) {
                      searchParams.set("tab", "online");
                    }
                    const qs = searchParams.toString();
                    returnUrl = qs ? `${pathname}?${qs}` : pathname;
                  }
                  router.push(
                    `/dashboard/messages?id=${encodeURIComponent(targetChatId)}&from=${encodeURIComponent(returnUrl)}`
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white shadow-2xs hover:bg-emerald-700 transition-colors"
              >
                <FiMessageSquare className="h-3 w-3" />
                <span>Chat with Customer</span>
              </button>
            ) : null}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          {isCustomerCancellationRequested(currentRequest) && (
            <span className="rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950 dark:border-amber-800 dark:text-amber-300">
              Cancellation Requested
            </span>
          )}
          <span className={`rounded-full border px-3 py-1 text-xs font-bold ${statusView.className}`}>
            {statusView.label}
          </span>
          <span className="text-[11px] font-medium text-slate-400">Payment: {paymentLabel}</span>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
        <div className="min-w-0 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/40">
          <dt className="font-medium text-slate-400">Service Name</dt>
          <dd className="mt-0.5 font-bold text-slate-800 dark:text-slate-100">{showText(request.serviceName)}</dd>
        </div>
        <div className="min-w-0 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/40">
          <dt className="font-medium text-slate-400">Service Category</dt>
          <dd className="mt-0.5 font-semibold text-slate-700 dark:text-slate-200">{showText(request.serviceType)}</dd>
        </div>
        <div className="min-w-0 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/40">
          <dt className="font-medium text-slate-400">Fulfillment</dt>
          <dd className="mt-0.5 font-semibold text-slate-700 dark:text-slate-200">
            {request.deliveryMode === "online_upload"
              ? "Online Upload"
              : request.deliveryMode === "doorstep_delivery"
                ? "Doorstep Delivery"
                : "Direct Visit"}
          </dd>
        </div>
        <div className="min-w-0 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/40">
          <dt className="font-medium text-slate-400">Requested Schedule</dt>
          <dd className="mt-0.5 font-semibold text-slate-700 dark:text-slate-200">
            {request.requestedDate || request.requestedTime
              ? `${request.requestedDate || ""} ${request.requestedTime || ""}`.trim()
              : "Not scheduled"}
          </dd>
        </div>
        <div className="min-w-0 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/40">
          <dt className="font-medium text-slate-400">Acknowledgment Ref</dt>
          <dd className="mt-0.5 font-mono text-slate-700 dark:text-slate-200">
            {showText(request.referenceNumber)}
          </dd>
        </div>
        <div className="min-w-0 sm:col-span-2 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/40">
          <dt className="font-medium text-slate-400">Service Location</dt>
          <dd className="mt-0.5 font-medium text-slate-700 dark:text-slate-200">{showText(request.location)}</dd>
        </div>
      </dl>

      {serviceDetailLines.length > 0 && (
        <div className="mt-3.5 border-t border-slate-100 pt-3 dark:border-slate-800">
          <p className="text-xs font-semibold text-slate-400">Required Details / Instructions</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-600 dark:text-slate-300">
            {serviceDetailLines.map((detail, index) => (
              <li key={`${detail}-${index}`}>{detail}</li>
            ))}
          </ul>
        </div>
      )}

      {request.rejectionReason?.trim() && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
          <p className="font-bold">Cancellation Reason:</p>
          <p className="mt-0.5">{request.rejectionReason}</p>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1677FF] hover:underline"
        >
          <FiPrinter className="h-3.5 w-3.5" />
          <span>Print order summary</span>
        </button>
        <span className="text-[11px] text-slate-400">Shop ID: {showText(request.shopName)}</span>
      </div>
    </section>
    );
  };

  // Section 2: Delivery Status & Handover Section
  const renderDeliveryMode = () => {
    const isOnlineUpload = request.deliveryMode === "online_upload";
    const isDoorstep = request.deliveryMode === "doorstep_delivery";
    const canHandover =
      isDoorstep &&
      request.status === "completed" &&
      (request.deliveryStatus === "awaiting_handover" || request.deliveryStatus === "awaiting_service");

    const steps = [
      {
        key: "awaiting_service",
        label: "1. Awaiting service",
        subtitle: "Shop service processing",
        at: null as string | null,
      },
      {
        key: "awaiting_handover",
        label: "2. Awaiting handover",
        subtitle: "Service complete, ready for Admin",
        at: null,
      },
      {
        key: "handover_initiated",
        label: "3. Handover initiated",
        subtitle: "Dispatched to Admin hub",
        at: request.handoverInitiatedAt,
      },
      {
        key: "received_by_admin",
        label: "4. Received by Admin",
        subtitle: "Physical receipt confirmed",
        at: request.receivedAt,
      },
      {
        key: "in_delivery",
        label: "5. In delivery",
        subtitle: "Courier dispatched to customer",
        at: request.deliveryStartedAt,
      },
      {
        key: "delivered",
        label: "6. Delivered",
        subtitle: "Customer received physical document",
        at: request.deliveredAt,
      },
    ];

    const currentIndex = steps.findIndex((step) => step.key === request.deliveryStatus);

    return (
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        {/* Section Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <FiTruck className="h-4 w-4 text-[#1677FF]" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Physical Document Delivery
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Service completion and physical delivery are tracked independently.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
              isDoorstep
                ? "border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-300"
                : "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            }`}
          >
            {isDoorstep ? (
              <FiTruck className="w-3.5 h-3.5" />
            ) : isOnlineUpload ? (
              <FiUploadCloud className="w-3.5 h-3.5" />
            ) : (
              <FiHome className="w-3.5 h-3.5" />
            )}
            <span>
              {isDoorstep ? "Doorstep Delivery" : isOnlineUpload ? "Online Upload" : "Direct Visit"}
            </span>
          </span>
        </div>

        {/* Direct Visit Layout */}
        {!isDoorstep ? (
          <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-800/30">
            <p className="font-bold text-slate-800 dark:text-slate-200">
              {isOnlineUpload ? "Online document fulfillment" : "In-Person Customer Collection"}
            </p>
            <p className="mt-1 text-slate-500">
              {isOnlineUpload
                ? "This order is fulfilled by online upload. No in-shop visit or admin courier handover is required."
                : "The customer will visit your shop in person to collect the printed certificates or documents. No handover to Admin or shipping is required."}
            </p>
          </div>
        ) : (
          /* Doorstep Delivery Layout */
          <div className="mt-4 space-y-4">
            {/* Status Comparison Banner */}
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/30">
              <div>
                <span className="font-semibold text-slate-400 uppercase tracking-wider text-[10px]">
                  Service Status
                </span>
                <p className="mt-0.5 font-bold text-slate-800 dark:text-slate-100">
                  {statusView.label} (Shop)
                </p>
              </div>
              <div>
                <span className="font-semibold text-blue-600 dark:text-sky-400 uppercase tracking-wider text-[10px]">
                  Physical Delivery Status
                </span>
                <p className="mt-0.5 font-bold text-blue-700 dark:text-sky-300">
                  {deliveryStatusLabel(request.deliveryStatus)}
                </p>
              </div>
            </div>

            {/* PROMINENT HANDOVER ACTION BOX */}
            {canHandover && (
              <div className="rounded-2xl border-2 border-blue-500/30 bg-blue-50/60 p-4 dark:border-blue-700/40 dark:bg-blue-950/40 shadow-xs">
                <div className="flex items-center gap-2">
                  <FiPackage className="h-5 w-5 text-[#1677FF]" />
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Ready for Handover to Admin
                  </p>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Service is completed. Click below to notify Admin that the physical document is ready for collection and delivery to the customer.
                </p>
                <button
                  type="button"
                  disabled={handoverBusy}
                  onClick={() => setShowHandoverConfirm(true)}
                  className="mt-3.5 flex w-full min-h-11 items-center justify-center gap-2 rounded-xl bg-[#1677FF] px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#0E63D8] transition-all disabled:opacity-60"
                >
                  <FiSend className="h-4 w-4" />
                  <span>{handoverBusy ? "Initiating handover…" : "Initiate Handover to Admin"}</span>
                </button>
              </div>
            )}

            {/* Handover Initiated State Notice */}
            {request.deliveryStatus === "handover_initiated" && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                <FiClock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <p>
                  <span className="font-bold">Handover initiated:</span> Waiting for Admin to confirm receipt of the physical document at the hub.
                </p>
              </div>
            )}

            {/* Admin Handling State Notice */}
            {(request.deliveryStatus === "received_by_admin" ||
              request.deliveryStatus === "in_delivery" ||
              request.deliveryStatus === "delivered") && (
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
                <FiCheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <p>
                  <span className="font-bold">Physical delivery in Admin care:</span> Admin has confirmed receipt and is managing doorstep delivery.
                </p>
              </div>
            )}

            {/* Tracking Number Card */}
            {request.trackingNumber?.trim() ? (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Courier Tracking Number
                  </span>
                  <p className="mt-0.5 font-mono text-xs font-bold text-slate-900 dark:text-white">
                    {request.trackingNumber}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText(request.trackingNumber || "", "Tracking number")}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-slate-700 dark:hover:bg-slate-700"
                  title="Copy tracking number"
                >
                  <FiCopy className="h-4 w-4" />
                </button>
              </div>
            ) : null}

            {/* 6-STAGE CONNECTED PROGRESS TRACKER */}
            <div className="pt-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Six-Stage Delivery Timeline
              </p>
              <ol className="mt-3 relative space-y-0 pl-1">
                {steps.map((step, index) => {
                  const isDone = currentIndex >= 0 && index < currentIndex && request.deliveryStatus !== "not_applicable";
                  const isCurrent = currentIndex === index;

                  let dotClass = "border-2 border-slate-300 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-800";
                  const lineClass = isDone || isCurrent ? "bg-[#1677FF]" : "bg-slate-200 dark:bg-slate-700";

                  if (isDone) {
                    dotClass = "bg-emerald-600 border-emerald-600 text-white shadow-2xs";
                  } else if (isCurrent) {
                    dotClass = "bg-[#1677FF] border-[#1677FF] text-white shadow-md ring-4 ring-blue-100 dark:ring-blue-950";
                  }

                  return (
                    <li key={step.key} className="relative pb-5 pl-7 last:pb-1">
                      {/* Connecting Line */}
                      {index < steps.length - 1 && (
                        <span
                          className={`absolute left-[11px] top-4 h-[calc(100%-0.25rem)] w-0.5 transition-colors ${lineClass}`}
                        />
                      )}

                      {/* Timeline Node */}
                      <span
                        className={`absolute left-0 top-0.5 flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold transition-all ${dotClass}`}
                      >
                        {isDone ? (
                          <FiCheck className="w-3 h-3 stroke-[3]" />
                        ) : (
                          <span>{index + 1}</span>
                        )}
                      </span>

                      {/* Content */}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p
                            className={`text-xs ${
                              isCurrent
                                ? "font-bold text-[#1677FF] dark:text-sky-300"
                                : isDone
                                ? "font-semibold text-slate-800 dark:text-slate-200"
                                : "font-medium text-slate-400"
                            }`}
                          >
                            {step.label}
                          </p>
                          {isCurrent && (
                            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:bg-blue-950 dark:text-sky-300">
                              Current Stage
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500">{step.subtitle}</p>
                        {step.at && (
                          <p className="mt-0.5 text-[10px] font-medium text-slate-400">
                            {formatDeliveryWhen(step.at)}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        )}
      </section>
    );
  };

  // Section 3: Customer Documents & Integrated Live Preview Area
  const renderProvidedDocuments = () => {
    const activeDoc = documents.find((d) => d.id === activeDocId) || documents[0];
    const activeDocIndex = documents.findIndex((d) => d.id === (activeDoc?.id || ""));

    const handleDownloadDoc = (doc?: RequestSidebarDoc) => {
      const target = doc || activeDoc;
      if (!target) return;
      if (!target.url) {
        toast.error(target.unavailableDetail || "Direct download URL not available from server");
        return;
      }
      try {
        const link = document.createElement("a");
        link.href = target.url;
        link.download = target.fileName;
        link.target = "_blank";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success(`Opening ${target.name}`);
      } catch {
        toast.error("Failed to download document");
      }
    };

    return (
      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <FiFileText className="h-4 w-4 text-[#1677FF]" />
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Customer Documents</h3>
                <span className="text-xs text-slate-400">
                  [{Object.values(verifiedDocs).filter(Boolean).length}/{documents.length} Verified]
                </span>
              </div>
              <p className="text-xs text-slate-500">Applicant identity proofs and attachments (sequential review)</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowDocWorkspace(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#1677FF] hover:bg-blue-100 dark:bg-blue-950/60 dark:text-sky-300 transition-colors"
              title="Open full workspace modal"
            >
              <FiMaximize2 className="h-3.5 w-3.5" />
              <span>Fullscreen</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadDoc()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              title="Download selected document"
            >
              <FiDownload className="h-3.5 w-3.5 text-[#1677FF]" />
              <span>Download</span>
            </button>
          </div>
        </div>
        {isOnlineUpload ? <OnlineReturnFileBanner request={currentRequest} /> : null}

        {/* Document Selection Tabs with Sequential Locking */}
        <div className="mt-3.5 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {documents.length === 0 ? (
            <span className="text-xs text-slate-400 py-1">
              {isOnlineUpload && (currentRequest.returnFileStatus === "loading" || currentRequest.returnFileStatus === "idle")
                ? ""
                : "No customer documents attached"}
            </span>
          ) : (
            documents.map((doc, idx) => {
              const isSelected = doc.id === activeDoc?.id;
              const isAccessible = isDocAccessible(idx);
              const isVerified = Boolean(verifiedDocs[doc.id]);

              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => {
                    if (isAccessible) {
                      handleReviewDoc(doc.id, idx);
                    } else {
                      toast.error(`Please verify "${documents[idx - 1]?.name}" before reviewing this document.`);
                    }
                  }}
                  className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                    !isAccessible
                      ? "border-slate-200/60 bg-slate-100/50 text-slate-400 cursor-not-allowed dark:border-slate-800 dark:bg-slate-900/40"
                      : isSelected
                      ? "border-[#1677FF] bg-blue-50/80 text-[#1677FF] shadow-xs dark:bg-blue-950/50 dark:text-sky-300 cursor-pointer"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
                  }`}
                  title={!isAccessible ? `Locked (Verify doc ${idx} first)` : doc.name}
                >
                  {!isAccessible ? (
                    <FiLock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  ) : isVerified ? (
                    <FiCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <FiFileText className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="truncate max-w-[120px]">{doc.name}</span>
                  {isVerified ? (
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">✓</span>
                  ) : (
                    <span className="text-[10px] text-slate-400 font-mono">({doc.fileSize})</span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Inline Interactive Document Preview Area */}
        <div className="mt-3 overflow-hidden rounded-xl border border-slate-200/90 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60">
          {/* Controls Bar */}
          <div className="flex items-center justify-between border-b border-slate-200/80 bg-white px-3 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-slate-800 dark:text-slate-200 truncate text-[11px]">
                {activeDoc?.name || "No document"}
              </span>
              <span className="hidden sm:inline-block rounded bg-slate-100 px-1.5 py-0.2 font-mono text-[9px] text-slate-500 dark:bg-slate-800">
                {activeDoc?.fileName || ""}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {activeDoc && isDocAccessible(activeDocIndex >= 0 ? activeDocIndex : 0) ? (
                verifiedDocs[activeDoc.id] ? (
                  <button
                    type="button"
                    onClick={() => handleUnverifyDoc(activeDoc.id, activeDoc.name)}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950 dark:border-emerald-800 dark:text-emerald-300"
                    title="Click to undo verification"
                  >
                    <FiCheck className="h-3 w-3" />
                    <span>Verified</span>
                  </button>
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
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white hover:bg-emerald-700 shadow-2xs transition-colors cursor-pointer"
                    title="Verify current document"
                  >
                    <FiCheck className="h-3 w-3" />
                    <span>Verify</span>
                  </button>
                )
              ) : null}

              <button
                type="button"
                onClick={() => setDocZoom((z) => Math.max(z - 0.2, 0.6))}
                disabled={docZoom <= 0.6}
                className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
                title="Zoom Out"
              >
                <FiZoomOut className="h-3 w-3" />
              </button>
              <span className="min-w-8 text-center font-mono text-[10px] text-slate-500">
                {Math.round(docZoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setDocZoom((z) => Math.min(z + 0.2, 2.0))}
                disabled={docZoom >= 2.0}
                className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
                title="Zoom In"
              >
                <FiZoomIn className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setDocRotation((r) => (r + 90) % 360)}
                className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                title="Rotate 90 degrees"
              >
                <FiRotateCw className="h-3 w-3" />
              </button>
            </div>
          </div>

          {/* Document Preview Canvas */}
          <div className="relative flex min-h-[220px] max-h-[340px] items-center justify-center overflow-auto p-3">
            {!activeDoc ? (
              <div className="text-center text-xs text-slate-400">
                <FiFileText className="mx-auto h-6 w-6 mb-1 text-slate-300" />
                <span>No document selected or attached.</span>
              </div>
            ) : !activeDoc.url ? (
              <div className="text-center p-4 max-w-xs">
                <FiAlertCircle className="mx-auto h-6 w-6 mb-1 text-amber-500" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{activeDoc.name}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {activeDoc.unavailableDetail || "Direct preview link not available from storage."}
                </p>
              </div>
            ) : activeDoc.isPdf ? (
              <iframe
                src={activeDoc.url}
                title={activeDoc.name}
                className="w-full h-[280px] rounded border border-slate-300 shadow-sm dark:border-slate-700 bg-white"
              />
            ) : (
              <div
                className="transition-transform duration-150"
                style={{
                  transform: `scale(${docZoom}) rotate(${docRotation}deg)`,
                  transformOrigin: "center center",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeDoc.url}
                  alt={activeDoc.name}
                  className="max-h-[280px] w-auto rounded border border-slate-300 shadow-sm dark:border-slate-700"
                />
              </div>
            )}
          </div>

          {/* Document Note Bar */}
          <div className="flex items-center justify-between border-t border-slate-200/80 bg-slate-100/70 px-3 py-1.5 text-[10px] text-slate-500 dark:border-slate-800 dark:bg-slate-900/80">
            <span className="flex items-center gap-1 text-slate-600 dark:text-slate-400 font-medium">
              <FiInfo className="h-3 w-3" />
              <span>Customer Uploaded Document • Verified Inspection</span>
            </span>
            <span className="text-slate-400">{activeDoc ? activeDoc.kind : "No file"}</span>
          </div>
        </div>

        {/* Real Generated Invoices if available */}
        {request.documents && request.documents.some((d) => d.kind === "invoice" && d.invoiceRequestId) && (
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Generated Invoice</span>
            <div className="mt-1.5 flex items-center justify-between rounded-xl bg-emerald-50/70 p-2.5 border border-emerald-100 dark:border-emerald-900/40 dark:bg-emerald-950/30">
              <div className="flex items-center gap-2">
                <FiFileText className="h-4 w-4 text-emerald-600" />
                <span className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">Official Service Invoice (PDF)</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const inv = request.documents?.find((d) => d.kind === "invoice");
                  if (inv?.invoiceRequestId) openStoredInvoice(inv.invoiceRequestId);
                }}
                className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-700"
              >
                {openingInvoice ? "Opening..." : "Open Invoice"}
              </button>
            </div>
          </div>
        )}
      </section>
    );
  };

  // Section 5: Preparation Panel (Deliverable local PDF picker)
  const renderPreparationPanel = () => {
    if (request.status !== "active" && request.status !== "applied") return null;

    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-4.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <p className="text-xs font-bold text-slate-900 dark:text-white">Final Deliverable PDF</p>
          <p className="mt-0.5 text-xs text-slate-500">
            Select a PDF on this device for reference. It is not uploaded and does not mark the request complete.
          </p>
          <div className="mt-3 rounded-xl border border-dashed border-slate-300 p-3.5 text-center dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40">
            <label className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-lg bg-[#1677FF] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#0E63D8] transition-colors shadow-2xs">
              {deliverable ? "Replace selected PDF" : "Choose local PDF"}
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
                  if (!isPdf) {
                    setDeliverableError("Please select a PDF file.");
                    return;
                  }
                  setDeliverable(file);
                  setDeliverableError("");
                }}
                className="sr-only"
              />
            </label>
            <p className="mt-2 text-xs font-medium text-slate-700 dark:text-slate-200 break-all">
              {deliverable ? `Selected: ${deliverable.name}` : "No file selected."}
            </p>
            <p className="text-[10px] text-slate-400">Local reference only</p>
          </div>
          {deliverableError && <p className="mt-1.5 text-xs text-rose-600">{deliverableError}</p>}
        </div>
      </div>
    );
  };

  // Desktop layout
  const renderDesktopLayout = () => (
    <div className="w-full max-h-[90vh] md:overflow-y-auto bg-slate-50/70 dark:bg-slate-950 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-lg shadow-slate-950/5 animate-slideUp">
      <div className="relative w-full h-full space-y-4 p-4.5">
        {/* Close button */}
        <button
          onClick={handleClose}
          className="hidden sm:block absolute top-4 right-4 z-10 text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 text-lg rounded-full p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close details"
        >
          <FiX />
        </button>

        <div className="pr-6">{renderOrderFacts()}</div>

        {renderDeliveryMode()}
        {renderProvidedDocuments()}

        {/* Price Details - Collapsible */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <button
            onClick={() => setActiveSection(activeSection === "price" ? null : "price")}
            className="flex items-center justify-between w-full text-left p-4.5"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <FiInfo className="text-[#1677FF]" />
              <span>Price Breakdown</span>
            </div>
            {activeSection === "price" ? (
              <FiChevronUp className="text-slate-400" />
            ) : (
              <FiChevronDown className="text-slate-400" />
            )}
          </button>

          {activeSection === "price" && (
            <div className="px-4.5 pb-4.5 pt-0 border-t border-slate-100 dark:border-slate-800">
              <div className="space-y-3 mt-3">
                {/* Service Charges */}
                {serviceCharges.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                      Service Charges
                    </p>
                    <div className="space-y-1.5">
                      {serviceCharges.map((item) => (
                        <div key={item.id} className="flex justify-between text-xs">
                          <span className="text-slate-600 dark:text-slate-300 capitalize">{item.label}</span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            ₹{Number(item.amount).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Additional Charges */}
                {(mandatoryAdditionalCharges.length > 0 || customAdditionalCharges.length > 0) && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                      Additional Charges
                    </p>
                    <div className="space-y-1.5">
                      {[...mandatoryAdditionalCharges, ...customAdditionalCharges].map((item) => (
                        <div key={item.id} className="flex justify-between items-center text-xs">
                          <div className="flex items-center gap-1.5">
                            {item.isCustom && request.status === "applied" && !paymentCollected && item.id && (
                              <>
                                <button
                                  onClick={() => handleRemoveCustomCharge(item.id, Number(item.amount))}
                                  className="text-rose-500 hover:text-rose-700 bg-rose-50 rounded-full p-1 cursor-pointer disabled:opacity-50"
                                  title="Remove charge"
                                  disabled={removingFeeId === item.id}
                                >
                                  {removingFeeId === item.id ? "…" : <FiX size={10} />}
                                </button>
                                <button
                                  onClick={() => {
                                    setEditingCharge({ id: item.id, amount: Number(item.amount) });
                                    setChargeName(item.label);
                                    setChargeAmount(String(item.amount));
                                    setShowChargeUI(true);
                                  }}
                                  className="text-blue-500 hover:text-blue-700 text-xs cursor-pointer"
                                  title="Edit charge"
                                >
                                  ✏️
                                </button>
                              </>
                            )}
                            <span className="text-slate-600 dark:text-slate-300">{item.label}</span>
                          </div>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            ₹{Number(item.amount).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Total & Financial Allocation Breakdown */}
                <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-2">
                  <div className="flex justify-between font-bold text-sm">
                    <span className="text-slate-900 dark:text-white">Customer Total Amount</span>
                    <span className="text-[#1677FF]">₹{totalAmount.toFixed(2)}</span>
                  </div>

                  {/* Net Shop Earnings Calculation */}
                  <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3 dark:border-blue-950 dark:bg-blue-950/20 text-xs space-y-1.5">
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>Service Fee (Gross)</span>
                      <span className="font-medium text-slate-900 dark:text-white">₹{totalAmount.toFixed(2)}</span>
                    </div>

                    <div className="flex justify-between text-rose-600 dark:text-rose-400">
                      <span>Platform Commission Fee</span>
                      <span className="font-medium">- ₹10.00</span>
                    </div>

                    {request.deliveryMode === "doorstep_delivery" && (
                      <div className="flex justify-between text-sky-700 dark:text-sky-300">
                        <div>
                          <span>Doorstep Delivery Charge</span>
                          <p className="text-[10px] text-slate-400">Logistics alloc. (not shop earnings)</p>
                        </div>
                        <span className="font-medium">₹40.00</span>
                      </div>
                    )}

                    <div className="border-t border-blue-200/60 dark:border-blue-900/60 pt-1.5 flex justify-between font-bold text-slate-900 dark:text-white">
                      <span>Net Shop Entitlement</span>
                      <span className="text-emerald-600 dark:text-emerald-400">
                        ₹{Math.max(0, totalAmount - 10).toFixed(2)}
                      </span>
                    </div>

                    <div className="border-t border-blue-200/40 dark:border-blue-900/40 pt-1.5 flex items-center justify-between text-[11px]">
                      <span className="text-slate-500">Settlement Status:</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {request.status === "completed"
                          ? "✓ Eligible for Settlement"
                          : request.status === "active" || request.status === "applied"
                          ? "⏳ Pending Service Completion"
                          : "⚠️ On Hold / Under Review"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Cancellation Case Status Banner if rejected */}
              {request.status === "rejected" && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                  <div className="flex items-center justify-between font-bold">
                    <span>Cancellation Case Status:</span>
                    <span className="rounded-full bg-amber-200/80 px-2 py-0.5 text-[10px] dark:bg-amber-900">
                      UNDER_REVIEW
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed">
                    Submitted to Admin Review Queue. Estimated policy penalty assessment: ₹50.00. <strong>Penalty is not debited until Admin decision is posted.</strong> Customer eligible for 100% refund.
                  </p>
                </div>
              )}

              {/* Applied Status Actions */}
              {request.status === "applied" && (
                <div className="mt-4 space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  {!paymentCollected && (
                    <button
                      onClick={() => setShowChargeUI(true)}
                      className="w-full min-h-9 px-4 py-2 text-xs font-bold text-[#1677FF] border border-[#1677FF]/40 rounded-xl hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                    >
                      + Add Custom Charge
                    </button>
                  )}

                  {!paymentCollected && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => setShowRejectModal(true)}
                        className="flex-1 bg-rose-600 hover:bg-rose-700 text-white py-2 rounded-xl text-xs font-bold transition flex flex-col items-center justify-center"
                      >
                        <span>Unable to Complete</span>
                        <span className="text-[10px] opacity-80 font-normal">Submit for Admin Review</span>
                      </button>
                      <button
                        onClick={handlePayment}
                        className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-2 rounded-xl text-xs font-bold transition flex flex-col items-center justify-center"
                      >
                        <span>Cash Collected</span>
                        <span className="text-[10px] opacity-80 font-normal">Customer Paid Direct</span>
                      </button>
                    </div>
                  )}

                  {paymentCollected && (
                    <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl text-center text-xs font-bold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      ✓ Payment Recorded · Awaiting Service Completion for Settlement
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {request.status === "upcoming" && (
          <RequestActionFooter request={request} onStatusChange={handleStatusChange} />
        )}
        {renderPreparationPanel()}
        {renderStatusAction()}
        <ShopOrderSlaActions request={currentRequest} />
      </div>
    </div>
  );

  // Mobile layout
  const renderMobileLayout = () => (
    <div className="fixed inset-0 z-[50] bottom-16">
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={handleClose} />

      {/* Bottom Sheet */}
      <div className="absolute bottom-0 left-0 right-0 bg-white dark:bg-slate-900 rounded-t-3xl max-h-[90vh] flex flex-col shadow-2xl animate-slideUp">
        {/* Drag Handle */}
        <div className="flex justify-center pt-2.5">
          <div className="w-12 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-slate-100 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Order Details</h2>
            <p className="truncate text-xs text-slate-500">{showText(request.customerName)}</p>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 shrink-0"
            aria-label="Close details"
          >
            <FiX size={16} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-slate-50/70 dark:bg-slate-950">
          {renderOrderFacts()}
          {renderDeliveryMode()}
          {renderProvidedDocuments()}

          {/* Price Details - Collapsible */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
            <button
              onClick={() => setActiveSection(activeSection === "price" ? null : "price")}
              className="w-full flex justify-between items-center p-4"
            >
              <div className="flex items-center gap-2 text-xs font-bold">
                <FiInfo className="text-[#1677FF]" /> Price Breakdown
              </div>
              {activeSection === "price" ? <FiChevronUp /> : <FiChevronDown />}
            </button>

            {activeSection === "price" && (
              <div className="px-4 pb-4 text-xs space-y-3">
                {request.priceDetails.map((item) => {
                  const isCustom = item.category === "additional" && item.isCustom;
                  const canEdit = isCustom && request.status === "applied" && !paymentCollected;
                  const isEditingThis = editingCharge?.id === item.id;

                  return (
                    <div key={item.id}>
                      {isEditingThis ? (
                        <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-3 space-y-2.5 bg-slate-50 dark:bg-slate-800/40">
                          <input
                            type="text"
                            placeholder="Charge name"
                            value={chargeName}
                            onChange={(e) => setChargeName(e.target.value)}
                            className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                          <input
                            type="number"
                            placeholder="Amount (₹)"
                            value={chargeAmount}
                            onChange={(e) => setChargeAmount(e.target.value)}
                            className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={() => {
                                setEditingCharge(null);
                                setChargeName("");
                                setChargeAmount("");
                              }}
                              className="flex-1 py-1.5 rounded-xl border border-slate-300 text-xs"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={async () => {
                                await handleAddCustomCharge();
                                setEditingCharge(null);
                              }}
                              disabled={addingCharge}
                              className="flex-1 py-1.5 rounded-xl bg-[#1677FF] text-white text-xs font-bold"
                            >
                              {addingCharge ? "Saving…" : "Save"}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex justify-between items-center py-1">
                          <div className="flex items-center gap-2 flex-1">
                            {canEdit && item.id && (
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => {
                                    setEditingCharge({ id: item.id, amount: Number(item.amount) });
                                    setChargeName(item.label);
                                    setChargeAmount(String(item.amount));
                                  }}
                                  className="text-blue-500 text-xs"
                                  title="Edit"
                                >
                                  ✏️
                                </button>
                                <button
                                  onClick={() => handleRemoveCustomCharge(item.id, Number(item.amount))}
                                  disabled={removingFeeId === item.id}
                                  className="text-rose-500 bg-rose-50 rounded-full p-0.5"
                                  title="Remove"
                                >
                                  <FiX size={10} />
                                </button>
                              </div>
                            )}
                            <span className="text-slate-600 dark:text-slate-400">{item.label}</span>
                          </div>
                          <span className="font-semibold">₹{Number(item.amount).toFixed(2)}</span>
                        </div>
                      )}
                    </div>
                  );
                })}

                {request.status === "applied" && !paymentCollected && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    {!showInlineCharge ? (
                      <button
                        onClick={() => setShowInlineCharge(true)}
                        className="w-full py-1.5 rounded-xl border border-[#1677FF] text-[#1677FF] text-xs font-bold"
                      >
                        + Add Custom Charge
                      </button>
                    ) : (
                      <div className="space-y-2 border border-slate-200 dark:border-slate-700 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                        <input
                          type="text"
                          placeholder="Charge name"
                          value={chargeName}
                          onChange={(e) => setChargeName(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border bg-white dark:bg-slate-900"
                        />
                        <input
                          type="number"
                          placeholder="Amount (₹)"
                          value={chargeAmount}
                          onChange={(e) => setChargeAmount(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border bg-white dark:bg-slate-900"
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => setShowInlineCharge(false)}
                            className="flex-1 py-1 rounded-lg border text-xs"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={async () => {
                              await handleAddCustomCharge();
                              setShowInlineCharge(false);
                            }}
                            disabled={addingCharge}
                            className="flex-1 py-1 rounded-lg bg-[#1677FF] text-white text-xs font-bold"
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="border-t pt-2 flex justify-between font-bold">
                  <span>Total</span>
                  <span>₹{totalAmount.toFixed(2)}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {request.status === "upcoming" && (
          <div className="px-4 py-3 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
            <RequestActionFooter request={request} onStatusChange={handleStatusChange} />
          </div>
        )}
        {renderPreparationPanel()}
        {renderStatusAction()}
        <div className="px-4 pb-4">
          <ShopOrderSlaActions request={currentRequest} />
        </div>
      </div>
    </div>
  );

  const isModal = useUIStore((s) => s.isModalOpen);

  return (
    <div className="text-slate-900 dark:text-slate-100">
      <div className="hidden lg:block request-details-sidebar sticky top-20 z-[40]">
        {renderDesktopLayout()}
      </div>

      <div className={`lg:hidden ${isModal ? "hidden" : ""}`}>
        {renderMobileLayout()}
      </div>

      {/* Handover to Admin Modal */}
      <ConfirmStatusModal
        open={showHandoverConfirm}
        title="Initiate Handover to Admin"
        description="Notify Admin that the physical document is completed and ready for pickup at your shop. Admin will manage shipping and doorstep delivery to the customer."
        currentLabel={statusView.label}
        targetLabel="Handover Initiated"
        confirmText={handoverBusy ? "Initiating…" : "Initiate Handover"}
        rejectText="Cancel"
        onClose={() => {
          if (!handoverBusy) setShowHandoverConfirm(false);
        }}
        onReject={() => {
          if (!handoverBusy) setShowHandoverConfirm(false);
        }}
        onConfirm={() => void handleHandover()}
      />

      <ReferenceIdModal
        open={showRef}
        title="Submit acknowledgment"
        placeholder="Enter acknowledgment number"
        onClose={() => setShowRef(false)}
        onCancel={() => setShowRef(false)}
        onConfirm={handleReferenceConfirm}
        serviceName={request.serviceName}
        customerName={request.customerName}
        amount={request.amount}
      />

      {/* Unable to Complete / Cancellation Review Modal */}
      <RejectReasonModal
        open={showRejectModal}
        onClose={() => setShowRejectModal(false)}
        onCancel={() => setShowRejectModal(false)}
        onConfirm={handleRejectConfirm}
        orderId={customerVisibleRequestId(request) || ""}
        customerName={request.customerName}
        serviceName={request.serviceName}
      />

      {/* Custom Charge Modal */}
      <CustomChargeModal
        open={showChargeUI}
        onClose={() => {
          setShowChargeUI(false);
          setChargeName("");
          setChargeAmount("");
          setEditingCharge(null);
        }}
        chargeName={chargeName}
        chargeAmount={chargeAmount}
        setChargeName={setChargeName}
        setChargeAmount={setChargeAmount}
        onSubmit={handleAddCustomCharge}
        loading={addingCharge}
        isEditing={!!editingCharge}
        customerName={request.customerName}
        serviceName={request.serviceName}
        baseAmount={request.amount - (editingCharge?.amount ?? 0)}
      />
      {/* Customer Document Workspace Modal */}
      <CustomerDocumentWorkspaceModal
        open={showDocWorkspace}
        onClose={() => setShowDocWorkspace(false)}
        request={currentRequest}
        onUploadAcknowledgment={async (file, refNo) => {
          await handleReferenceConfirm(refNo, file);
        }}
        onUploadDeliverable={(file) => {
          setDeliverable(file);
        }}
      />

      {isOnlineUpload ? (
        <CustomerChatDrawer
          open={showCustomerChat}
          onClose={() => setShowCustomerChat(false)}
          request={currentRequest}
        />
      ) : null}
    </div>
  );
}