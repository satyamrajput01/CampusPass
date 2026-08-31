import { cn } from "@/lib/utils";
import { STATUS_LABELS } from "@/lib/constants";

const cls: Record<string, string> = {
  PENDING_MENTOR: "bg-warning/15 text-warning-foreground border-warning/30",
  PENDING_HOD: "bg-warning/15 text-warning-foreground border-warning/30",
  REJECTED_BY_MENTOR: "bg-destructive/15 text-destructive border-destructive/30",
  REJECTED_BY_HOD: "bg-destructive/15 text-destructive border-destructive/30",
  ACTIVE: "bg-success/15 text-success border-success/30",
  USED: "bg-muted text-muted-foreground border-border",
  EXPIRED: "bg-muted text-muted-foreground border-border",
  REVOKED: "bg-destructive/15 text-destructive border-destructive/30",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        cls[status] ?? "bg-muted text-muted-foreground border-border",
      )}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function EmergencyBadge() {
  return (
    <span className="inline-flex items-center rounded-full border border-emergency/40 bg-emergency/15 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-emergency">
      Emergency
    </span>
  );
}
