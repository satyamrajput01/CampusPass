import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminStats } from "@/lib/outpass.functions";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import {
  FileText,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  IdCard,
  Clock,
  AlertTriangle,
  Ban,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/")({
  component: AdminOverview,
});

const cards = [
  { key: "total", label: "Total Requests", Icon: FileText, color: "text-primary" },
  { key: "approved", label: "Approved", Icon: CheckCircle2, color: "text-success" },
  { key: "rejected", label: "Rejected", Icon: XCircle, color: "text-destructive" },
  { key: "active", label: "Active Passes", Icon: ShieldCheck, color: "text-success" },
  { key: "used", label: "Used Passes", Icon: IdCard, color: "text-muted-foreground" },
  { key: "expired", label: "Expired", Icon: Clock, color: "text-muted-foreground" },
  { key: "emergency", label: "Emergency", Icon: AlertTriangle, color: "text-emergency" },
  { key: "revoked", label: "Revoked", Icon: Ban, color: "text-destructive" },
] as const;

function AdminOverview() {
  const fn = useServerFn(adminStats);
  const { data } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: () => fn(),
    refetchInterval: 5000,
  });
  return (
    <div>
      <PageHeader title="Analytics Overview" subtitle="Live counts across the ARVR department." />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {cards.map(({ key, label, Icon, color }) => (
          <Card key={key} className="p-5">
            <Icon className={`h-5 w-5 ${color} mb-3`} />
            <div className="text-3xl font-bold tabular-nums">{data?.[key] ?? 0}</div>
            <div className="text-xs uppercase tracking-wider text-muted-foreground mt-1">
              {label}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
