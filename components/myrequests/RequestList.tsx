"use client";

import { ServiceRequest } from "@/types/myrequest";
import RequestCard from "./RequestCard";
import { useEffect, useRef, useState } from "react";

interface RequestListProps {
  currentRequests: ServiceRequest[];
  loading: boolean;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  setShowDetails: (show: boolean) => void;
  onAccept: (id: string) => void;
  onReject: (id: string) => void;
  currentPage: number;
  totalPages: number;
  setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
  filteredRequestsLength: number;
  itemsPerPage: number;
  setItemsPerPage: (count: number) => void;
}

function RequestSkeleton() {
  return (
    <div className="relative overflow-hidden p-3.5 sm:p-5 pl-4 sm:pl-5.5 bg-white dark:bg-slate-900 rounded-2xl shadow-2xs border border-slate-200/80 dark:border-slate-800 animate-pulse">
      <div className="absolute left-0 top-0 bottom-0 w-1 sm:w-1.5 rounded-l-2xl bg-slate-200 dark:bg-slate-700" />
      <div className="flex justify-between items-start mb-4">
        <div className="space-y-2">
          <div className="h-5 w-32 bg-slate-200 dark:bg-slate-700 rounded" />
          <div className="h-4 w-20 bg-slate-100 dark:bg-slate-800 rounded" />
        </div>
        <div className="h-6 w-16 bg-slate-200 dark:bg-slate-700 rounded-full" />
      </div>
      <div className="space-y-2">
        <div className="h-4 w-full bg-slate-100 dark:bg-slate-800 rounded" />
        <div className="h-4 w-2/3 bg-slate-100 dark:bg-slate-800 rounded" />
      </div>
    </div>
  );
}

export default function RequestList({
  currentRequests,
  loading,
  selectedId,
  setSelectedId,
  setShowDetails,
  onAccept,
  onReject,
  currentPage,
  totalPages,
  setCurrentPage,
  filteredRequestsLength,
  itemsPerPage,
  setItemsPerPage,
}: RequestListProps) {
  const [isMobile, setIsMobile] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const [visibleCount, setVisibleCount] = useState(3);

  useEffect(() => {
    const checkScreen = () => {
      setIsMobile(window.innerWidth < 640);
    };

    checkScreen();
    window.addEventListener("resize", checkScreen);
    return () => window.removeEventListener("resize", checkScreen);
  }, []);

  useEffect(() => {
    if (isMobile) {
      setItemsPerPage(filteredRequestsLength);
      setCurrentPage(1);
    }
  }, [isMobile, filteredRequestsLength, setItemsPerPage, setCurrentPage]);

  const [prevRequests, setPrevRequests] = useState(currentRequests);
  if (prevRequests !== currentRequests) {
    setPrevRequests(currentRequests);
    if (isMobile) {
      // Keep already-revealed history across list refreshes/polls. Only clamp
      // when the filtered set shrinks (filter change); never snap back to 3.
      setVisibleCount((current) => {
        const nextLen = currentRequests.length;
        if (nextLen <= 0) return 3;
        return Math.min(Math.max(current, 3), nextLen);
      });
    }
  }

  useEffect(() => {
    if (!isMobile || !loadMoreRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];

        if (
          entry.isIntersecting &&
          visibleCount < currentRequests.length
        ) {
          setVisibleCount((prev) =>
            Math.min(prev + 3, currentRequests.length)
          );
        }
      },
      {
        root: null,
        rootMargin: "150px",
        threshold: 0.1,
      }
    );

    const element = loadMoreRef.current;
    observer.observe(element);

    return () => {
      observer.unobserve(element);
    };
  }, [isMobile, visibleCount, currentRequests.length]);

  const visibleRequests = isMobile
    ? currentRequests.slice(0, visibleCount)
    : currentRequests;

  return (
    <div className="space-y-4">
      {loading && currentRequests.length === 0 ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <RequestSkeleton key={n} />
          ))}
        </div>
      ) : filteredRequestsLength === 0 ? (
        <div className="p-8 sm:p-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="text-6xl text-gray-300 dark:text-gray-600 mb-4">
            📭
          </div>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
            No requests found
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto">
            No requests match your current filters or search query.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-4">
            {visibleRequests
              .filter((req, index, self) =>
                index === self.findIndex((r) => r.id === req.id)
              )
              .map((request) => (
                <RequestCard
                  key={request.id}
                  request={request}
                  isSelected={selectedId === request.id}
                  onSelect={() => {
                    setSelectedId(request.id);
                    setShowDetails(true);
                  }}
                  onAccept={onAccept}
                  onReject={onReject}
                />
              ))}
          </div>

          {isMobile && visibleCount < currentRequests.length && (
            <div
              ref={loadMoreRef}
              className="flex justify-center py-6 text-sm text-gray-500"
            >
              Loading more...
            </div>
          )}

          {isMobile && visibleCount >= currentRequests.length && (
            <div className="flex justify-center py-6 text-sm text-gray-400">
              No more requests
            </div>
          )}
        </>
      )}

      {!isMobile && totalPages > 1 && (
        <PaginationControls
          currentPage={currentPage}
          totalPages={totalPages}
          setCurrentPage={setCurrentPage}
          itemsPerPage={itemsPerPage}
          setItemsPerPage={setItemsPerPage}
        />
      )}
    </div>
  );
}

/* -------------------- Pagination Component -------------------- */

function PaginationControls({
  currentPage,
  totalPages,
  setCurrentPage,
  itemsPerPage,
  setItemsPerPage,
}: {
  currentPage: number;
  totalPages: number;
  setCurrentPage: (page: number) => void;
  itemsPerPage: number;
  setItemsPerPage: (count: number) => void;
}) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm p-4 border border-slate-200 dark:border-slate-800">
      <div className="flex flex-col sm:flex-row items-center justify-end gap-4">
        <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
          <span>Show</span>
          <select
            value={itemsPerPage}
            onChange={(e) => {
              setItemsPerPage(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#1677FF]/20"
          >
            {[5, 10, 15, 20].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          <span>per page</span>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
            disabled={currentPage === 1}
            className="min-h-10 min-w-10 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1677FF]"
          >
            ‹
          </button>

          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            {currentPage} / {totalPages || 1}
          </span>

          <button
            onClick={() =>
              setCurrentPage(Math.min(totalPages, currentPage + 1))
            }
            disabled={currentPage === totalPages}
            className="min-h-10 min-w-10 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1677FF]"
          >
            ›
          </button>
        </div>
      </div>
    </div>
  );
}
