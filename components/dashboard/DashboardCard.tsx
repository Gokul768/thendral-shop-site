"use client";

import { SidebarIcon } from "../ui/SidebarIcon";

interface DashboardCardProps {
  title: string;
  value: string;
  icon: {
    default: string;
  };
}

export function DashboardCard({
  title,
  value,
  icon,
}: DashboardCardProps) {
  return (
    <>
      <div className="sm:hidden rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex justify-between items-center">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">{title}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white">
              {value}
            </p>
          </div>
        </div>
      </div>
      <div className="relative hidden min-h-[7.25rem] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:flex">
        <span className="absolute inset-y-3 left-0 w-[3px] rounded-full bg-[#1677FF]" />
        <p className="pl-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
          {title}
        </p>

        <div className="mt-auto flex items-end justify-between pl-3 pt-4">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#E8F1FF] text-[#1677FF] dark:bg-blue-950/50">
            <SidebarIcon
              src={icon.default}
              size={22}
              alt={title}
              className="dark:invert"
            />
          </span>
          <p className="text-[1.65rem] font-semibold leading-none tracking-tight text-slate-900 tabular-nums dark:text-white">
            {value}
          </p>
        </div>
      </div>
    </>
  );
}
