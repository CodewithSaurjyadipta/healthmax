import { Badge, type BadgeTone } from "@/components/ui/Badge";

const STATUS_TONE_MAP: Record<string, BadgeTone> = {
  scheduled: "neutral",
  confirmed: "secondary",
  checked_in: "primary",
  awaiting_collection: "warning",
  collected: "secondary",
  received: "secondary",
  processing: "warning",
  in_review: "warning",
  approved: "success",
  released: "success",
  report_ready: "success",
  completed: "success",
  paid: "success",
  pending: "warning",
  failed: "error",
  cancelled: "error",
  rejected: "error",
};

export interface StatusBadgeProps {
  status: string;
  label?: string;
}

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const normalized = status.toLowerCase().replace(/\s+/g, "_");
  const tone = STATUS_TONE_MAP[normalized] ?? "neutral";
  const displayLabel =
    label ??
    normalized
      .split("_")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");

  return <Badge tone={tone}>{displayLabel}</Badge>;
}
