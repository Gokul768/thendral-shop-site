"use client";

import { useEffect, useRef } from "react";
import { FiSearch, FiX } from "react-icons/fi";

interface SearchBarProps {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  setCurrentPage: (page: number) => void;
}

export default function SearchBar({
  searchQuery,
  setSearchQuery,
  setCurrentPage,
}: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Global shortcut (Cmd+K / Ctrl+K) to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="w-full mb-4">
      <div className="relative w-full">
        <FiSearch className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
        <input
          ref={inputRef}
          type="text"
          placeholder="Search by customer name, service type, ID..."
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setCurrentPage(1);
          }}
          className="w-full rounded-2xl border border-slate-200/90 bg-white py-2.5 pl-10 pr-20 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1677FF] focus:outline-none focus:ring-2 focus:ring-[#1677FF]/20 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
        />
        <div className="absolute right-3 top-1/2 transform -translate-y-1/2 flex items-center gap-1.5">
          {searchQuery ? (
            <button
              onClick={() => {
                setSearchQuery("");
                setCurrentPage(1);
                inputRef.current?.focus();
              }}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 transition-colors"
              title="Clear search"
            >
              <FiX className="w-4 h-4" />
            </button>
          ) : (
            <>
              <span className="sm:hidden px-2 py-0.5 text-[11px] font-semibold text-slate-500 bg-slate-100 dark:bg-slate-800 rounded-md border border-slate-200/60 dark:border-slate-700">
                Filter
              </span>
              <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-700/60 border border-slate-200/80 dark:border-slate-600 rounded">
                ⌘K
              </kbd>
            </>
          )}
        </div>
      </div>
    </div>
  );
}