"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ServiceRequest } from "@/types/myrequest";
import { FiUser, FiX } from "react-icons/fi";
import { clsx } from "clsx";

const COUNTDOWN_SECONDS = 30;

interface NewRequestAlertProps {
    request: ServiceRequest;
    onAccept: () => Promise<void>;
    onReject: () => Promise<void>;
    onClose?: () => void;
}

export default function NewRequestAlert({
    request,
    onAccept,
    onReject,
    onClose,
}: NewRequestAlertProps) {
    const [accepting, setAccepting] = useState(false);
    const [rejecting, setRejecting] = useState(false);
    const [visible, setVisible] = useState(false);
    const [timeLeft, setTimeLeft] = useState(COUNTDOWN_SECONDS);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const closedRef = useRef(false);
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;

    const stopTimer = useCallback(() => {
        if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
        }
    }, []);

    const dismiss = useCallback(() => {
        if (closedRef.current) return;
        closedRef.current = true;
        stopTimer();
        onCloseRef.current?.();
    }, [stopTimer]);

    // Slide-in on mount
    useEffect(() => {
        const t = setTimeout(() => setVisible(true), 50);
        return () => clearTimeout(t);
    }, []);

    // Single 30s countdown — auto-dismiss at 0 without calling Reject.
    useEffect(() => {
        timerRef.current = setInterval(() => {
            setTimeLeft((prev) => Math.max(0, prev - 1));
        }, 1000);

        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
        };
    }, []);

    useEffect(() => {
        if (timeLeft > 0) return;
        if (accepting || rejecting) return;
        dismiss();
    }, [timeLeft, accepting, rejecting, dismiss]);

    const handleAccept = async () => {
        stopTimer();
        setAccepting(true);
        try {
            await onAccept();
        } finally {
            setAccepting(false);
        }
    };

    const handleReject = async () => {
        stopTimer();
        setRejecting(true);
        try {
            await onReject();
        } finally {
            setRejecting(false);
        }
    };

    // ── SVG arc progress ─────────────────────────────────────────────────
    const radius = 22;
    const circumference = 2 * Math.PI * radius;
    const progress = timeLeft / COUNTDOWN_SECONDS;     // 1 → 0
    const dashOffset = circumference * (1 - progress); // filled → empty

    // Colour shifts red in the last 10 seconds
    const isUrgent = timeLeft > 0 && timeLeft <= 10;
    const ringColour = isUrgent ? "#D92D20" : "#1677FF";
    const textColour = isUrgent ? "text-red-600 dark:text-red-400" : "text-[#1677FF] dark:text-blue-400";
    const busy = accepting || rejecting;

    return (
        <div
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-4 overflow-hidden pointer-events-auto"
            role="dialog"
            aria-modal="true"
            data-back-swipe-ignore="true"
        >
            {/* Backdrop */}
            <div
                className={clsx(
                    "absolute inset-0 bg-black/60 transition-opacity duration-300 backdrop-blur-sm",
                    visible ? "opacity-100" : "opacity-0"
                )}
            />

            {/* Modal */}
            <div
                className={clsx(
                    "relative w-full max-w-[340px] xs:max-w-[360px] sm:max-w-md bg-white dark:bg-gray-800 rounded-3xl shadow-2xl transition-all duration-300 ease-out flex flex-col overflow-hidden",
                    visible
                        ? "translate-y-0 opacity-100 scale-100"
                        : "translate-y-4 opacity-0 scale-95",
                    isUrgent && "animate-pulse-border"
                )}
            >
                <div className="px-5 py-5 sm:px-6 sm:py-6 flex flex-col gap-4 sm:gap-5">
                    {/* Header: Title + Timer + Close */}
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                            New Request
                        </h2>

                        <div className="flex items-center gap-2 shrink-0">
                            {/* Mobile Compact Timer Badge (Matches Stitch Design) */}
                            <div
                                className={clsx(
                                    "sm:hidden w-8 h-8 rounded-full border-2 flex items-center justify-center font-bold text-xs tabular-nums transition-colors",
                                    isUrgent
                                        ? "border-red-200 bg-red-50 text-red-600 dark:bg-red-950/50 dark:border-red-800 dark:text-red-300"
                                        : "border-blue-200/90 bg-blue-50/70 text-[#1677FF] dark:bg-blue-950/50 dark:border-blue-800 dark:text-blue-300"
                                )}
                                title="Time remaining"
                            >
                                {timeLeft}s
                            </div>

                            {/* Desktop Countdown Ring (Preserved Exactly) */}
                            <div
                                className="hidden sm:flex relative items-center justify-center"
                                title="Alert closes when the timer reaches 0s. Accept and Reject still work until then."
                            >
                                <svg width="56" height="56" className="-rotate-90">
                                    {/* Track */}
                                    <circle
                                        cx="28" cy="28" r={radius}
                                        fill="none"
                                        stroke="#E5E7EB"
                                        strokeWidth="4"
                                    />
                                    {/* Progress arc */}
                                    <circle
                                        cx="28" cy="28" r={radius}
                                        fill="none"
                                        stroke={ringColour}
                                        strokeWidth="4"
                                        strokeLinecap="round"
                                        strokeDasharray={circumference}
                                        strokeDashoffset={dashOffset}
                                        style={{ transition: "stroke-dashoffset 0.9s linear, stroke 0.3s" }}
                                    />
                                </svg>
                                {/* Number in centre */}
                                <span className={clsx(
                                    "absolute text-sm font-bold tabular-nums",
                                    textColour
                                )}>
                                    {timeLeft}s
                                </span>
                            </div>

                            <button
                                type="button"
                                onClick={dismiss}
                                disabled={busy}
                                aria-label="Close request alert"
                                className={clsx(
                                    "p-1.5 sm:p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 dark:hover:text-slate-200 transition-colors shrink-0",
                                    busy ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
                                )}
                            >
                                <FiX className="w-5 h-5 stroke-[2.5]" />
                            </button>
                        </div>
                    </div>

                    <div className="-mt-1 space-y-1">
                        <p className="text-xs text-slate-500 dark:text-slate-400 text-left leading-relaxed">
                            Accept or reject this request. The alert closes after 30 seconds.
                        </p>
                        {isUrgent && (
                            <p className="text-xs text-red-500 dark:text-red-400 text-left font-medium">
                                Please respond. This alert will close when the timer ends.
                            </p>
                        )}
                    </div>

                    {/* Request Details Card */}
                    <div className="bg-[#F8FAFC] dark:bg-slate-800/60 rounded-2xl p-4 sm:p-5 flex items-center sm:items-start gap-3.5 border border-slate-100 dark:border-slate-700/60 shadow-2xs">
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl sm:rounded-xl bg-blue-50 dark:bg-blue-900/40 flex items-center justify-center text-[#1677FF] dark:text-blue-400 shrink-0">
                            <FiUser className="w-6 h-6 sm:w-8 sm:h-8 stroke-[2]" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <h3 className="text-base sm:text-xl font-bold text-slate-900 dark:text-white truncate">
                                {request.customerName || "Customer"}
                            </h3>
                            <ul className="space-y-1 sm:space-y-1.5 mt-1 text-xs text-slate-500 dark:text-slate-400 font-medium">
                                <li className="flex items-center gap-2 truncate">
                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
                                    <span className="truncate">{request.serviceType || "General"}</span>
                                </li>
                                <li className="flex items-center gap-2 truncate">
                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
                                    <span className="truncate">{request.serviceName || "Service"}</span>
                                </li>
                            </ul>
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-col gap-2.5 sm:gap-3 pb-1 sm:pb-3 pt-1">
                        <button
                            onClick={handleAccept}
                            disabled={busy}
                            className={clsx(
                                "w-full py-3.5 sm:py-4 rounded-2xl sm:rounded-xl font-bold text-white transition-all active:scale-[0.98] flex items-center justify-center gap-2 text-base sm:text-lg shadow-xs cursor-pointer",
                                accepting ? "bg-[#1677FF] opacity-60 cursor-not-allowed" : "bg-[#1677FF] hover:bg-[#0E63D8]"
                            )}
                        >
                            {accepting ? (
                                <div className="w-5 h-5 border-[3px] border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (
                                "Accept"
                            )}
                        </button>

                        <button
                            onClick={handleReject}
                            disabled={busy}
                            className={clsx(
                                "w-full py-3.5 sm:py-4 rounded-2xl sm:rounded-xl font-bold border transition-all active:scale-[0.98] flex items-center justify-center gap-2 text-base sm:text-lg cursor-pointer",
                                rejecting
                                    ? "bg-rose-50 border-rose-200 text-rose-300 cursor-not-allowed"
                                    : "border-rose-200 text-rose-600 bg-white hover:bg-rose-50 dark:bg-transparent dark:border-rose-900/60 dark:text-rose-400 dark:hover:bg-rose-950/30"
                            )}
                        >
                            {rejecting ? (
                                <div className="w-5 h-5 border-[3px] border-red-200 border-t-[#D92D20] rounded-full animate-spin" />
                            ) : (
                                "Reject"
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
