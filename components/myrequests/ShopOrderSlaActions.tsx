"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { FiClock, FiCheckCircle, FiEdit2 } from "react-icons/fi";
import { ServiceRequest } from "@/types/myrequest";
import {
  EXTRA_TIME_REQUEST_ID_REQUIRED_MESSAGE,
  extraTimeRequestId,
  findRequestByAnyId,
  useServiceRequestStore,
} from "@/store/request.store";
import {
  hasAdminExtraTimeRequest,
  getSubmittedExtraTime,
} from "./orderReviewHelpers";

interface Props {
  request: ServiceRequest;
  onUnassigned?: () => void;
}

export default function ShopOrderSlaActions({ request }: Props) {
  const requestExtraTime = useServiceRequestStore((s) => s.requestExtraTime);
  const liveRequest =
    useServiceRequestStore(
      (s) =>
        findRequestByAnyId(s.requests, request.id) ||
        findRequestByAnyId(s.requests, request.queueId) ||
        findRequestByAnyId(s.requests, request.detailId) ||
        findRequestByAnyId(s.requests, request.batchRequestId),
    ) || request;

  // Check if admin has actually requested extra time for this order
  const adminExtraTimeRequested = hasAdminExtraTimeRequest(liveRequest);
  const previouslySubmittedMinutes = getSubmittedExtraTime(liveRequest);

  const [customMinutes, setCustomMinutes] = useState<string>("");
  const [submittedMinutes, setSubmittedMinutes] = useState<number | null>(previouslySubmittedMinutes);
  const [isEditingEstimate, setIsEditingEstimate] = useState<boolean>(false);
  const [isRequestingTime, setIsRequestingTime] = useState(false);

  // If no admin extra time was requested, don't render anything
  if (!adminExtraTimeRequested) return null;

  // Hide for orders that are upcoming, completed, or cancelled/rejected
  if (
    liveRequest.status === "completed" ||
    liveRequest.status === "rejected" ||
    (liveRequest.status as string) === "cancelled_by_shop" ||
    liveRequest.status === "upcoming"
  ) {
    return null;
  }

  const extraId = extraTimeRequestId(liveRequest);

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

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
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
              className="inline-flex items-center gap-1 text-[11px] text-[#1677FF] hover:underline cursor-pointer"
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
              className="inline-flex h-9 items-center justify-center rounded-xl bg-[#1677FF] px-3.5 text-xs font-bold text-white hover:bg-[#0E63D8] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              {isRequestingTime ? "Submitting..." : "Submit Estimate"}
            </button>
            {isEditingEstimate && (
              <button
                type="button"
                onClick={() => setIsEditingEstimate(false)}
                className="inline-flex h-9 items-center justify-center rounded-xl border border-slate-200 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
