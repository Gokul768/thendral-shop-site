"use client";

import { FormEvent, useState } from "react";
import toast from "react-hot-toast";
import { FiAlertCircle, FiClock, FiCheckCircle, FiEdit2, FiX } from "react-icons/fi";
import { ServiceRequest } from "@/types/myrequest";
import {
  EXTRA_TIME_REQUEST_ID_REQUIRED_MESSAGE,
  SHOP_UNASSIGN_REQUEST_ID_REQUIRED_MESSAGE,
  extraTimeRequestId,
  shopUnassignRequestId,
  useServiceRequestStore,
} from "@/store/request.store";
import {
  hasAdminExtraTimeRequest,
  getSubmittedExtraTime,
} from "./orderReviewHelpers";

const ASSIGNED_STATUSES = new Set([
  "pending",
  "accepted",
  "active",
  "in_progress",
]);

interface Props {
  request: ServiceRequest;
  onUnassigned?: () => void;
}

export default function ShopOrderSlaActions({ request, onUnassigned }: Props) {
  const requestExtraTime = useServiceRequestStore((s) => s.requestExtraTime);
  const unassignShopOrder = useServiceRequestStore((s) => s.unassignShopOrder);
  const liveRequest =
    useServiceRequestStore((s) =>
      s.requests.find((row) => row.id === request.id || row.queueId === request.id),
    ) || request;

  // Check if admin has actually requested extra time for this order
  const adminExtraTimeRequested = hasAdminExtraTimeRequest(liveRequest);
  const previouslySubmittedMinutes = getSubmittedExtraTime(liveRequest);

  const [customMinutes, setCustomMinutes] = useState<string>("");
  const [submittedMinutes, setSubmittedMinutes] = useState<number | null>(previouslySubmittedMinutes);
  const [isEditingEstimate, setIsEditingEstimate] = useState<boolean>(false);
  const [isRequestingTime, setIsRequestingTime] = useState(false);
  const [showUnassign, setShowUnassign] = useState(false);
  const [unassignReason, setUnassignReason] = useState("");
  const [isUnassigning, setIsUnassigning] = useState(false);

  if (!ASSIGNED_STATUSES.has(liveRequest.status)) return null;

  const extraId = extraTimeRequestId(liveRequest);
  const unassignId = shopUnassignRequestId(liveRequest);

  const handleRequestExtraTime = async () => {
    if (!extraId) {
      toast.error(EXTRA_TIME_REQUEST_ID_REQUIRED_MESSAGE);
      return;
    }
    const minutes = Number(customMinutes.trim());
    if (!Number.isFinite(minutes) || !Number.isInteger(minutes) || minutes < 1) {
      toast.error("Please enter the estimated additional time in minutes (positive whole number).");
      return;
    }
    setIsRequestingTime(true);
    try {
      const message = await requestExtraTime(liveRequest.id, minutes);
      toast.success(message || `Submitted ${minutes} extra minutes to customer`);
      setSubmittedMinutes(minutes);
      setIsEditingEstimate(false);
      setCustomMinutes("");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to submit extra time");
    } finally {
      setIsRequestingTime(false);
    }
  };

  const handleUnassign = async (event: FormEvent) => {
    event.preventDefault();
    if (!unassignId) {
      toast.error(SHOP_UNASSIGN_REQUEST_ID_REQUIRED_MESSAGE);
      return;
    }
    setIsUnassigning(true);
    try {
      const message = await unassignShopOrder(liveRequest.id, unassignReason.trim() || undefined);
      toast.success(message);
      setShowUnassign(false);
      setUnassignReason("");
      onUnassigned?.();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to unassign order");
    } finally {
      setIsUnassigning(false);
    }
  };

  return (
    <>
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
        {/* Requirement 3: Need More Time is HIDDEN by default. Only shown when admin requested extra time. */}
        {adminExtraTimeRequested ? (
          <div className="rounded-xl border border-blue-200/80 bg-blue-50/50 p-3.5 dark:border-blue-900/60 dark:bg-blue-950/20 space-y-3">
            <div className="flex items-start gap-2">
              <FiClock className="w-4 h-4 text-[#1677FF] shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    Need More Time — Admin Request
                  </h4>
                  <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[9px] font-bold text-[#1677FF] dark:bg-blue-950 dark:text-sky-300">
                    Admin Request Received
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  The admin has requested estimated additional time for this order. Enter the estimated extra minutes required to complete processing.
                </p>
              </div>
            </div>

            {submittedMinutes && !isEditingEstimate ? (
              <div className="flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900/50">
                <div className="flex items-center gap-2">
                  <FiCheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    Estimated additional time: <strong>{submittedMinutes} minutes</strong> (displayed to customer)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCustomMinutes(String(submittedMinutes));
                    setIsEditingEstimate(true);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-[#1677FF] hover:underline"
                >
                  <FiEdit2 className="w-3 h-3" />
                  <span>Edit</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={customMinutes}
                  onChange={(event) => setCustomMinutes(event.target.value)}
                  placeholder="Estimated minutes (e.g. 20)"
                  className="h-9 w-48 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 outline-none focus:border-[#1677FF] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  aria-label="Estimated additional minutes"
                />
                <button
                  type="button"
                  onClick={() => void handleRequestExtraTime()}
                  disabled={isRequestingTime || !extraId || !customMinutes.trim()}
                  title={!extraId ? EXTRA_TIME_REQUEST_ID_REQUIRED_MESSAGE : "Submit estimated minutes"}
                  className="inline-flex h-9 items-center justify-center rounded-xl bg-[#1677FF] px-3.5 text-xs font-bold text-white hover:bg-[#0E63D8] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isRequestingTime ? "Submitting..." : "Submit Estimate"}
                </button>
                {isEditingEstimate && (
                  <button
                    type="button"
                    onClick={() => setIsEditingEstimate(false)}
                    className="inline-flex h-9 items-center justify-center rounded-xl border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                )}
              </div>
            )}
          </div>
        ) : null}

        {/* Order Unassign Safety Action */}
        <div>
          <button
            type="button"
            onClick={() => setShowUnassign(true)}
            disabled={!unassignId}
            title={!unassignId ? SHOP_UNASSIGN_REQUEST_ID_REQUIRED_MESSAGE : "Unassign order"}
            className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/60 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100/70 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-900/50 dark:bg-rose-950/20 dark:text-rose-300"
          >
            <FiAlertCircle className="w-3.5 h-3.5" />
            Unassign order
          </button>
          <p className="mt-1.5 text-[10px] text-slate-400">
            Unassign uses the service request id. Reason is optional. This is separate from work abandonment.
          </p>
        </div>
      </div>

      {showUnassign && (
        <div className="fixed inset-0 z-[9999] bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 dark:border-slate-800 p-6">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-rose-600 flex items-center gap-2">
                <FiAlertCircle className="w-5 h-5" />
                Unassign order
              </h3>
              <button
                type="button"
                onClick={() => setShowUnassign(false)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="Close unassign dialog"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleUnassign} className="mt-4 space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Unassigning an overdue or unfulfillable order incurs a ₹50 penalty and returns it for reassignment. Reason is optional.
              </p>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Reason <span className="font-medium normal-case tracking-normal text-slate-400">(optional)</span>
                </label>
                <textarea
                  value={unassignReason}
                  onChange={(event) => setUnassignReason(event.target.value)}
                  placeholder="e.g. Unable to process documents within SLA window"
                  rows={3}
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs outline-none focus:border-rose-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowUnassign(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUnassigning || !unassignId}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {isUnassigning ? "Unassigning..." : "Confirm unassign"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
