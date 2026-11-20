import { ServiceRequest } from "@/types/myrequest";

export type UIStage =
  | "upcoming"
  | "in-processing"
  | "applied"
  | "completed"
  | "rejected";

export function getUIStage(request: ServiceRequest): UIStage {
  if (request.status === "rejected") return "rejected";
  if (request.status === "completed") return "completed";
  if (request.status === "applied" || request.status === "acknowledgment_sent") return "applied";
  if (request.status === "active" || request.status === "in_progress") return "in-processing";
  if (request.status === "accepted" || request.status === "pending") return "in-processing";

  return "upcoming";
}
