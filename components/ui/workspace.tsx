import type { ReactNode } from "react";

export const pageShellClass = "mx-auto min-w-0 w-full max-w-7xl space-y-6";

export const focusRingClass =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1677FF] focus-visible:ring-offset-2";

export const fieldClass =
  "h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-base sm:text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#1677FF] focus:ring-2 focus:ring-[#1677FF]/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white";

export const primaryButtonClass =
  `inline-flex h-10 items-center justify-center rounded-xl bg-[#1677FF] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0E63D8] ${focusRingClass} disabled:cursor-not-allowed disabled:opacity-50`;

export const secondaryButtonClass =
  `inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 ${focusRingClass} disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800`;

export const emptyStateClass =
  "rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-10 text-center text-sm leading-6 text-slate-500 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400";

export function PageHeader({
  kicker,
  title,
  description,
  actions,
}: {
  kicker: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 border-b border-slate-200/80 pb-5 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1677FF]">{kicker}</p>
        <h1 className="mt-1.5 text-[1.5rem] sm:text-[1.75rem] font-semibold leading-tight tracking-tight text-slate-900 dark:text-white">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-xs sm:text-sm leading-relaxed text-slate-500 dark:text-slate-400">{description}</p>
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function Surface({
  children,
  dashed = false,
  className = "",
}: {
  children: ReactNode;
  dashed?: boolean;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border bg-white p-3.5 sm:p-5 md:p-6 dark:bg-slate-900 ${
        dashed ? "border-dashed border-slate-300 dark:border-slate-700" : "border-slate-200/90 dark:border-slate-800"
      } ${className}`}
    >
      {children}
    </section>
  );
}
