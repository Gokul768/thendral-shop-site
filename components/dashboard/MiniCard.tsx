"use client";
import { SidebarIcon } from "../ui/SidebarIcon";
interface MiniCardProps {
  title: string;
  value: number | string;
  icon: {
    default: string;
  };
  isLoading?: boolean;
}

export function MiniCard({ title, value, icon, isLoading }: MiniCardProps) {

  return (
    <div className="relative min-h-[6.75rem] overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <span className="absolute inset-y-3 left-0 w-[3px] rounded-full bg-[#1677FF]" />
      <div className="flex flex-col items-center p-3 text-center sm:hidden">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#E8F1FF]">
          <SidebarIcon src={icon.default} size={22} alt={title} />
        </span>
        <span className={`mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white ${isLoading ? "animate-pulse" : ""}`}>
          {value}
        </span>
        <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
          {title}
        </p>
      </div>

      <div className="hidden h-full flex-col justify-between pl-3 sm:flex">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500 dark:text-slate-400">
          {title}
        </p>
        <div className="mt-4 flex items-end justify-between gap-4">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#E8F1FF] dark:bg-blue-950/50">
            <SidebarIcon
              src={icon.default}
              size={22}
              alt={title}
            />
          </span>
          <span className={`text-[1.65rem] font-semibold leading-none tracking-tight text-slate-900 tabular-nums dark:text-white ${isLoading ? "animate-pulse" : ""}`}>
            {value}
          </span>
        </div>
      </div>
    </div>
  );
}

