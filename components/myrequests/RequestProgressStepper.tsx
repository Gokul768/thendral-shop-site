"use client";

import React from "react";
import { FiCheck } from "react-icons/fi";

export type WorkflowStage =
  | "upcoming"
  | "accepted"
  | "processing"
  | "applied"
  | "completed"
  | "rejected";

interface RequestProgressStepperProps {
  currentStage: WorkflowStage;
  isOnlineUpload?: boolean;
}

const ONLINE_STEPPER_ITEMS = [
  { id: "upcoming", step: 1, label: "Upcoming", desc: "Citizen Docs" },
  { id: "processing", step: 2, label: "Processing", desc: "File Verification" },
  { id: "applied", step: 3, label: "Applied", desc: "Gov Portal & Slip" },
  { id: "completed", step: 4, label: "Completed", desc: "Final Document" },
] as const;

const DIRECT_STEPPER_ITEMS = [
  { id: "upcoming", step: 1, label: "Upcoming", desc: "Citizen Req" },
  { id: "processing", step: 2, label: "Processing", desc: "Verification" },
  { id: "applied", step: 3, label: "Applied", desc: "Gov Portal" },
  { id: "completed", step: 4, label: "Completed", desc: "Settled" },
] as const;

const ONLINE_STEP_ORDER = ["upcoming", "processing", "applied", "completed"] as const;
const DIRECT_STEP_ORDER = ["upcoming", "processing", "applied", "completed"] as const;

const RequestProgressStepper = React.memo(function RequestProgressStepper({
  currentStage,
  isOnlineUpload = false,
}: RequestProgressStepperProps) {
  if (currentStage === "rejected") {
    return null;
  }

  const stepperItems = isOnlineUpload ? ONLINE_STEPPER_ITEMS : DIRECT_STEPPER_ITEMS;
  const stepOrder = isOnlineUpload ? ONLINE_STEP_ORDER : DIRECT_STEP_ORDER;

  let stepperStage: string = currentStage;
  if (currentStage === "accepted") {
    stepperStage = "upcoming";
  } else {
    stepperStage = currentStage;
  }

  const currentIdx = (stepOrder as readonly string[]).indexOf(stepperStage);

  if (isOnlineUpload) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111726] p-3 sm:p-5 shadow-xs">
        <div className="grid grid-cols-4 relative gap-1 sm:gap-2 text-center min-w-0">
          {stepperItems.map((item, index, arr) => {
            const isDone = currentIdx > index;
            const isCurrent = currentIdx === index;

            return (
              <div key={item.id} className="flex min-w-0 flex-col items-center relative">
                {/* Horizontal Connecting Line */}
                {index < arr.length - 1 && (
                  <div
                    className={`absolute top-[14px] sm:top-[18px] left-1/2 w-full h-[2px] z-0 transition-colors ${
                      isDone ? "bg-[#2563EB]" : "bg-slate-200 dark:bg-slate-700/60"
                    }`}
                  />
                )}

                {/* Step Circle */}
                <div
                  className={`z-10 flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-full text-[11px] sm:text-sm font-bold transition-all ${
                    isDone
                      ? "bg-[#2563EB] text-white shadow-sm shadow-blue-500/25"
                      : isCurrent
                      ? "bg-[#2563EB] text-white shadow-sm shadow-blue-500/25 ring-2 sm:ring-4 ring-[#2563EB]/25"
                      : "bg-slate-100 dark:bg-[#182030] text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700/60"
                  }`}
                >
                  {isDone ? (
                    <FiCheck className="w-4 h-4 stroke-[2.5]" />
                  ) : (
                    item.step
                  )}
                </div>

                {/* Step Label with active stage status indicator underline */}
                <p
                  className={`mt-1.5 w-full min-w-0 px-0.5 text-[10px] leading-tight font-semibold whitespace-normal sm:mt-2 sm:truncate sm:whitespace-nowrap sm:text-sm z-10 ${
                    isCurrent
                      ? "text-[#2563EB] font-bold border-b-2 border-[#2563EB] pb-0.5"
                      : isDone
                      ? "text-slate-800 dark:text-slate-200"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {item.label}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111726] p-3 sm:p-5 shadow-xs">
      <div className="grid grid-cols-4 relative gap-1 sm:gap-2 text-center min-w-0">
        {stepperItems.map((item, index, arr) => {
          const isDone = currentIdx > index;
          const isCurrent = currentIdx === index;

          return (
            <div key={item.id} className="flex min-w-0 flex-col items-center relative">
              {/* Connecting Line */}
              {index < arr.length - 1 && (
                <div
                  className={`absolute top-[14px] sm:top-[18px] left-1/2 w-full h-[2px] z-0 transition-colors ${
                    isDone ? "bg-[#2563EB]" : "bg-slate-200 dark:bg-slate-700/60"
                  }`}
                />
              )}

              {/* Step Circle */}
              <div
                className={`z-10 flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-full text-[11px] sm:text-sm font-bold transition-all shadow-sm ${
                  isDone
                    ? "bg-[#2563EB] text-white shadow-blue-500/25"
                    : isCurrent
                    ? (item.id === "completed"
                        ? "bg-emerald-600 text-white ring-2 sm:ring-4 ring-emerald-600/25"
                        : "bg-[#2563EB] text-white shadow-sm shadow-blue-500/25 ring-2 sm:ring-4 ring-[#2563EB]/25")
                    : "bg-slate-100 dark:bg-[#182030] text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700/60"
                }`}
              >
                {isDone || (item.id === "completed" && isCurrent) ? (
                  <FiCheck className="w-4 h-4 stroke-[2.5]" />
                ) : (
                  item.step
                )}
              </div>

              {/* Step Label */}
              <p
                className={`mt-1.5 w-full min-w-0 px-0.5 text-[10px] leading-tight font-semibold whitespace-normal sm:mt-2 sm:truncate sm:whitespace-nowrap sm:text-sm z-10 ${
                  isCurrent
                    ? (item.id === "completed"
                        ? "text-emerald-600 dark:text-emerald-400 font-bold border-b-2 border-emerald-500 pb-0.5"
                        : "text-[#2563EB] font-bold border-b-2 border-[#2563EB] pb-0.5")
                    : isDone
                    ? "text-slate-800 dark:text-slate-200"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                {item.label}
              </p>

              {/* Description hidden on mobile, shown on desktop */}
              <p className="hidden sm:block text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 leading-tight">
                {item.desc}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
});

export default RequestProgressStepper;
