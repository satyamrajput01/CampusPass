import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listMentorQueue, mentorDecision } from "@/lib/outpass.functions";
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useState } from "react";
import { toast } from "sonner";
import { CATEGORY_LABELS } from "@/lib/constants";

export const Route = createFileRoute("/_authenticated/mentor/")({
  beforeLoad: async () => {
    try {
      const { getMe } = await import("@/lib/me.functions");
      const me = await getMe();
      if (me.primaryRole !== "mentor") {
        const dest = me.primaryRole === "hod" ? "/hod" : "/student";
        throw redirect({ to: dest, replace: true });
      }
    } catch (err) {
      if (err instanceof Response) throw err;
      throw redirect({ to: "/auth", replace: true });
    }
  },
  component: MentorQueue,
});

function MentorQueue() {
  const listFn = useServerFn(listMentorQueue);
  const decideFn = useServerFn(mentorDecision);
  const qc = useQueryClient();
  const { data = [] } = useQuery({
    queryKey: ["mentor-queue"],
    queryFn: () => listFn(),
    refetchInterval: 5000,
  });
  const pending = data.filter((r) => r.status === "PENDING_MENTOR");

  const [active, setActive] = useState<(typeof data)[number] | null>(null);
  const [decision, setDecision] = useState<"approve" | "reject">("approve");
  const [remarks, setRemarks] = useState("");
  const [parentStatus, setParentStatus] = useState("Informed");
  const [parentTime, setParentTime] = useState(new Date().toISOString().slice(0, 16));

  const mut = useMutation({
    mutationFn: () =>
      decideFn({
        data: {
          request_id: active!.id,
          decision,
          remarks: remarks || null,
          parent_contact_status: decision === "approve" ? parentStatus : null,
          parent_contact_time: decision === "approve" ? parentTime : null,
        },
      }),
    onSuccess: () => {
      toast.success(`Request ${decision === "approve" ? "approved" : "rejected"}`);
      setActive(null);
      setRemarks("");
      qc.invalidateQueries({ queryKey: ["mentor-queue"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div>
      <PageHeader title="Mentor Queue" subtitle={`${pending.length} pending request(s)`} />
      <Card className="p-0 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left p-3">Student</th>
              <th className="text-left p-3">Category</th>
              <th className="text-left p-3">Reason</th>
              <th className="text-left p-3">Submitted</th>
              <th className="text-left p-3">Status</th>
              <th className="text-right p-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.length === 0 && (
              <tr>
                <td colSpan={6} className="p-8 text-center text-muted-foreground">
                  No requests
                </td>
              </tr>
            )}
            {data.map((r) => (
              <tr
                key={r.id}
                className={
                  r.category === "emergency" && r.status === "PENDING_MENTOR"
                    ? "bg-emergency/5"
                    : ""
                }
              >
                <td className="p-3">
                  <div className="font-medium">{r.student?.full_name}</div>
                  <div className="text-xs text-muted-foreground font-mono">
                    {r.student?.roll_number}
                  </div>
                </td>
                <td className="p-3">
                  <div className="flex items-center gap-2">
                    {CATEGORY_LABELS[r.category]}
                    {r.category === "emergency" && <EmergencyBadge />}
                  </div>
                </td>
                <td className="p-3 max-w-xs truncate">{r.reason}</td>
                <td className="p-3 whitespace-nowrap text-muted-foreground">
                  {new Date(r.created_at).toLocaleString()}
                </td>
                <td className="p-3">
                  <StatusBadge status={r.status} />
                </td>
                <td className="p-3 text-right">
                  {r.status === "PENDING_MENTOR" && (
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
            <DialogTitle>Review request</DialogTitle>
          </DialogHeader>
          {active && (
            <div className="space-y-4 text-sm">
              <div className="rounded-lg border bg-muted/30 p-3">
                <div className="font-medium">
                  {active.student?.full_name} ·{" "}
                  <span className="font-mono">{active.student?.roll_number}</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  {active.student?.department} · {active.student?.section}
                </div>
                <div className="mt-2 text-sm">
                  <span className="text-muted-foreground">Reason:</span> {active.reason}
                </div>
                <div className="mt-2 text-sm">
                  <span className="text-muted-foreground">Student Mobile:</span>{" "}
                  {active.student?.student_mobile ?? "—"}
                </div>
                <div className="mt-2 text-sm">
                  <span className="text-muted-foreground">Parent Mobile:</span>{" "}
                  {active.student?.parent_mobile ?? "—"}
                </div>
                <div className="text-xs text-muted-foreground">
                  Exit: {active.exit_date} {active.exit_time?.slice(0, 5)}
                </div>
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
              {decision === "approve" && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Parent Contact Status</Label>
                    <Select value={parentStatus} onValueChange={setParentStatus}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Informed">Informed</SelectItem>
                        <SelectItem value="Approved by parent">Approved by parent</SelectItem>
                        <SelectItem value="Unreachable">Unreachable</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Contact Time</Label>
                    <Input
                      type="datetime-local"
                      value={parentTime}
                      onChange={(e) => setParentTime(e.target.value)}
                    />
                  </div>
                </div>
              )}
              <div className="space-y-1.5">
                <Label>
                  {decision === "approve"
                    ? "Remarks (optional)"
                    : "Reason for rejection (required)"}
                </Label>
                <Textarea
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  rows={3}
                  maxLength={500}
                />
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
              {decision === "approve" ? "Approve & Forward to HOD" : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
