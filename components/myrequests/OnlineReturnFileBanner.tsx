"use client";

import { FiAlertCircle, FiLoader, FiRefreshCw } from "react-icons/fi";
import { ServiceRequest } from "@/types/myrequest";
import {
  returnFileServiceRequestIdMissingReason,
  useServiceRequestStore,
} from "@/store/request.store";

export default function OnlineReturnFileBanner({ request }: { request: ServiceRequest }) {
  const fetchReturnFile = useServiceRequestStore((s) => s.fetchReturnFile);
  const live =
    useServiceRequestStore((s) =>
      s.requests.find((row) => row.id === request.id || row.queueId === request.id),
    ) || request;

  if (live.deliveryMode !== "online_upload") return null;

  const status = live.returnFileStatus ?? "idle";
  const error = live.returnFileError ?? "";
  const retry = () => {
    void fetchReturnFile(live.id, { force: true });
  };

  if (status === "idle" || status === "loading") {
    return (
      <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
        <FiLoader className="h-3.5 w-3.5 shrink-0 animate-spin" />
        Loading returned document…
      </div>
    );
  }

  if (status === "missing") {
    return (
      <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
        <span>No returned document from the customer yet.</span>
        <button
          type="button"
          onClick={retry}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
        >
          <FiRefreshCw className="h-3 w-3" />
          Retry
        </button>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="mt-3 flex items-start justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
        <span className="flex items-start gap-1.5">
          <FiAlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {error || returnFileServiceRequestIdMissingReason(live)}
        </span>
        <button
          type="button"
          onClick={retry}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-red-200 bg-white px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 dark:border-red-800 dark:bg-slate-900 dark:text-red-300"
        >
          <FiRefreshCw className="h-3 w-3" />
          Retry
        </button>
      </div>
    );
  }

  return null;
}
