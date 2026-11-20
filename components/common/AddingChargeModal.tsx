"use client";

import { useEffect } from "react";
import { useUIStore } from "@/store/ui.store";
import { FiX, FiPlus } from "react-icons/fi";

interface Props {
  open: boolean;
  onClose: () => void;
  chargeName: string;
  chargeAmount: string;
  setChargeName: (v: string) => void;
  setChargeAmount: (v: string) => void;
  onSubmit: () => void;
  loading: boolean;
  isEditing: boolean;
  customerName?: string;
  serviceName?: string;
  baseAmount?: number;
}

const PRESETS = [
  { name: "Xerox / Scan", price: "20" },
  { name: "Lamination", price: "30" },
  { name: "Urgent Processing", price: "30" },
  { name: "Color Print", price: "10" },
];

export default function CustomChargeModal({
  open,
  onClose,
  chargeName,
  chargeAmount,
  setChargeName,
  setChargeAmount,
  onSubmit,
  loading,
  isEditing,
  customerName,
  serviceName,
  baseAmount = 0,
}: Props) {
  const { openModal, closeModal } = useUIStore();

  useEffect(() => {
    if (open) openModal();
    return () => closeModal();
  }, [open, openModal, closeModal]);

  if (!open) return null;

  const extra = Number(chargeAmount);
  const extraAmount = Number.isFinite(extra) ? extra : 0;
  const updated = baseAmount + extraAmount;
  const money = (value: number) => `₹${value.toFixed(2)}`;

  return (
    <div className="modal fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-[9999] p-4 animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 w-full max-w-[820px] max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl border border-slate-200/90 dark:border-slate-800 grid md:grid-cols-[1.4fr_1fr] animate-in zoom-in-95 duration-150 overflow-hidden">
        <div className="p-6 border-b md:border-b-0 md:border-r border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <span className="h-8 w-8 rounded-xl bg-blue-50 text-[#1677FF] dark:bg-blue-950/60 dark:text-blue-300 flex items-center justify-center shrink-0">
              <FiPlus className="w-4 h-4" />
            </span>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              {isEditing ? "Edit Custom Charge" : "Add Custom Charge"}
            </h3>
            <span className="text-[10px] font-semibold tracking-wide text-[#1677FF] dark:text-blue-300 border border-blue-200 dark:border-blue-900/60 rounded-md px-1.5 py-0.5 bg-blue-50/50 dark:bg-blue-950/40">E-SEVAI PORTAL</span>
          </div>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Add stationery fees, urgent processing charges, or scan fees directly to this service token.</p>

          <p className="mt-5 text-[11px] font-semibold tracking-wide text-slate-400 dark:text-slate-500">QUICK PRESET SERVICES</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {PRESETS.map((preset) => {
              const selected = chargeName === preset.name && chargeAmount === preset.price;
              return (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => {
                    setChargeName(preset.name);
                    setChargeAmount(preset.price);
                  }}
                  className={`px-3 py-1.5 rounded-full border text-xs font-medium transition cursor-pointer ${
                    selected
                      ? "border-[#1677FF] text-[#1677FF] bg-blue-50 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-700 shadow-2xs"
                      : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  + {preset.name} (₹{preset.price})
                </button>
              );
            })}
          </div>

          <label className="mt-5 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Charge Description <span className="text-rose-500">*</span>
          </label>
          <input
            value={chargeName}
            onChange={(e) => setChargeName(e.target.value)}
            placeholder="e.g. Color Xerox / Urgent fee"
            className="mt-2 w-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-[#1677FF] focus:ring-2 focus:ring-[#1677FF]/20 transition"
          />

          <label className="mt-4 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Amount (₹) <span className="text-rose-500">*</span>
          </label>
          <div className="mt-2 flex items-center border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 rounded-xl px-3 focus-within:border-[#1677FF] focus-within:ring-2 focus-within:ring-[#1677FF]/20 transition">
            <span className="text-slate-400 dark:text-slate-500 text-sm">₹</span>
            <input
              value={chargeAmount}
              onChange={(e) => setChargeAmount(e.target.value)}
              placeholder="0"
              type="number"
              className="w-full px-2 py-2.5 text-sm text-slate-900 dark:text-white outline-none bg-transparent"
            />
            <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">INR</span>
          </div>
        </div>

        <div className="p-6 flex flex-col justify-between bg-slate-50/40 dark:bg-slate-950/20">
          <div>
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {customerName || "Customer"}
                {serviceName ? ` · ${serviceName}` : ""}
              </p>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded-lg transition"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-slate-200/80 dark:border-slate-750 p-4 bg-white dark:bg-slate-850">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-800 dark:text-white">Live Total Breakdown</p>
                <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">SUMMARY</span>
              </div>
              <div className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>Base Service Fee</span>
                  <span className="font-medium">{money(baseAmount)}</span>
                </div>
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>+ Additional Custom Charge</span>
                  <span className="font-semibold">+ {money(extraAmount)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-slate-750 font-semibold text-slate-900 dark:text-white">
                  <span>Updated Total Due</span>
                  <span className="text-[#1677FF] dark:text-blue-400 text-lg font-bold">{money(updated)}</span>
                </div>
              </div>
              <p className="mt-3 text-[11px] text-slate-400 dark:text-slate-500">Amount will be added directly to citizen billing invoice. Payable by citizen</p>
            </div>
          </div>

          <div className="mt-6 pt-4 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onSubmit}
              disabled={loading}
              className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl bg-[#1677FF] hover:bg-[#0E63D8] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-xs disabled:opacity-60 disabled:cursor-not-allowed transition cursor-pointer"
            >
              <FiPlus className="w-4 h-4" />
              {loading ? "Saving..." : isEditing ? "Update" : "Add Custom Charge"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
