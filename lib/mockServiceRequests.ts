import { ServiceRequest } from "@/types/myrequest";

/**
 * @deprecated Sandbox mock requests have been purged in favor of real backend data.
 * Retained as an empty array for backward compatibility.
 */
export const SANDBOX_MOCK_REQUESTS: ServiceRequest[] = [];

/**
 * @deprecated 1K broadcast simulation has been removed from the production Dashboard.
 * Retained as an empty generator for backward compatibility.
 */
export function generateMockBroadcastDataset(): ServiceRequest[] {
  return [];
}
