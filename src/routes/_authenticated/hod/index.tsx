import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listHodQueue, hodDecision } from "@/lib/outpass.functions";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge, EmergencyBadge } from "@/components/StatusBadge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";
import { toast } from "sonner";
import { CATEGORY_LABELS } from "@/lib/constants";

export const Route = createFileRoute("/_authenticated/hod/")({
  beforeLoad: async () => {
    const { supabase } = await import("@/integrations/supabase/client");
    const { data: session } = await supabase.auth.getSession();
    if (!session.session) throw redirect({ to: "/auth" });

    const { getMe } = await import("@/lib/me.functions");
    try {
      const me = await getMe();
      if (me.primaryRole !== "hod") {
        const dest =
          me.primaryRole === "admin"
            ? "/admin"
            : me.primaryRole === "security"
              ? "/security"
              : me.primaryRole === "mentor"
                ? "/mentor"
                : "/student";
        throw redirect({ to: dest });
      }
    } catch {
      throw redirect({ to: "/auth" });
    }
  },
  component: HodQueue,
});

function HodQueue() {
  const listFn = useServerFn(listHodQueue);
  const decideFn = useServerFn(hodDecision);
  const qc = useQueryClient();
  const { data = [] } = useQuery({
    queryKey: ["hod-queue"],
    queryFn: () => listFn(),
    refetchInterval: 5000,
  });
  const pending = data.filter((r) => r.status === "PENDING_HOD");

  const [active, setActive] = useState<(typeof data)[number] | null>(null);
  const [decision, setDecision] = useState<"approve" | "reject">("approve");
  const [remarks, setRemarks] = useState("");

  const mut = useMutation({
    mutationFn: () =>
      decideFn({ data: { request_id: active!.id, decision, remarks: remarks || null } }),
    onSuccess: () => {
      toast.success(decision === "approve" ? "Pass generated" : "Request rejected");
      setActive(null);
      setRemarks("");
      qc.invalidateQueries({ queryKey: ["hod-queue"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div>
      <PageHeader title="HOD Queue" subtitle={`${pending.length} pending request(s)`} />
      <Card className="p-0 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left p-3">Student</th>
              <th className="text-left p-3">Mentor</th>
              <th className="text-left p-3">Category</th>
              <th className="text-left p-3">Reason</th>
              <th className="text-left p-3">Parent</th>
              <th className="text-left p-3">Status</th>
              <th className="text-right p-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.length === 0 && (
              <tr>
                <td colSpan={7} className="p-8 text-center text-muted-foreground">
                  No requests
                </td>
              </tr>
            )}
            {data.map((r) => (
              <tr
                key={r.id}
                className={
                  r.category === "emergency" && r.status === "PENDING_HOD" ? "bg-emergency/5" : ""
                }
              >
                <td className="p-3">
                  <div className="font-medium">{r.student?.full_name}</div>
                  <div className="text-xs text-muted-foreground font-mono">
                    {r.student?.roll_number}
                  </div>
                </td>
                <td className="p-3 text-muted-foreground">{r.mentor?.full_name}</td>
                <td className="p-3">
                  <div className="flex items-center gap-2">
                    {CATEGORY_LABELS[r.category]}
                    {r.category === "emergency" && <EmergencyBadge />}
                  </div>
                </td>
                <td className="p-3 max-w-xs truncate">{r.reason}</td>
                <td className="p-3 text-xs">{r.parent_contact_status ?? "—"}</td>
                <td className="p-3">
                  <StatusBadge status={r.status} />
                </td>
                <td className="p-3 text-right">
                  {r.status === "PENDING_HOD" && (
                    <Button
                      size="sm"
                      onClick={() => {
                        setActive(r);
                        setDecision("approve");
                      }}
                    >
                      Review
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Dialog open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review & decide</DialogTitle>
          </DialogHeader>
          {active && (
            <div className="space-y-4 text-sm">
              <div className="rounded-lg border bg-muted/30 p-3 space-y-1">
                <div className="font-medium">
                  {active.student?.full_name} ·{" "}
                  <span className="font-mono">{active.student?.roll_number}</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  {active.student?.department} · {active.student?.section}
                </div>
                <div className="text-sm mt-1">
                  <span className="text-muted-foreground">Reason:</span> {active.reason}
                </div>
                <div className="text-xs">
                  <span className="text-muted-foreground">Mentor:</span> {active.mentor?.full_name}
                </div>
                <div className="text-xs">
                  <span className="text-muted-foreground">Parent:</span>{" "}
                  {active.parent_contact_status}{" "}
                  {active.parent_contact_time &&
                    `· ${new Date(active.parent_contact_time).toLocaleString()}`}
                </div>
                {active.mentor_remarks && (
                  <div className="text-xs">
                    <span className="text-muted-foreground">Mentor remarks:</span>{" "}
                    {active.mentor_remarks}
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  variant={decision === "approve" ? "default" : "outline"}
                  className="flex-1"
                  onClick={() => setDecision("approve")}
                >
                  Approve
                </Button>
                <Button
                  variant={decision === "reject" ? "destructive" : "outline"}
                  className="flex-1"
                  onClick={() => setDecision("reject")}
                >
                  Reject
                </Button>
              </div>
              <div className="space-y-1.5">
                <Label>
                  {decision === "approve"
                    ? "Remarks (optional)"
                    : "Reason for rejection (required)"}
                </Label>
                <Textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} rows={3} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setActive(null)}>
              Cancel
            </Button>
            <Button
              variant={decision === "reject" ? "destructive" : "default"}
              disabled={mut.isPending || (decision === "reject" && !remarks.trim())}
              onClick={() => mut.mutate()}
            >
              {decision === "approve" ? "Approve & Issue Pass" : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
