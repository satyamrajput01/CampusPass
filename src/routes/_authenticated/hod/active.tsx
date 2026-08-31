import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listHodQueue, revokePass } from "@/lib/outpass.functions";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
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

export const Route = createFileRoute("/_authenticated/hod/active")({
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
  component: HodActive,
});

function HodActive() {
  const listFn = useServerFn(listHodQueue);
  const revFn = useServerFn(revokePass);
  const qc = useQueryClient();
  const { data = [] } = useQuery({
    queryKey: ["hod-queue"],
    queryFn: () => listFn(),
    refetchInterval: 5000,
  });
  const active = data.filter((r) => r.status === "ACTIVE");

  const [revoking, setRevoking] = useState<(typeof data)[number] | null>(null);
  const [reason, setReason] = useState("");
  const mut = useMutation({
    mutationFn: () => revFn({ data: { request_id: revoking!.id, reason } }),
    onSuccess: () => {
      toast.success("Pass revoked");
      setRevoking(null);
      setReason("");
      qc.invalidateQueries({ queryKey: ["hod-queue"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div>
      <PageHeader title="Active Passes" subtitle="Revoke a pass to prevent exit." />
      {active.length === 0 ? (
        <Card className="p-12 text-center text-muted-foreground">No active passes</Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {active.map((r) => (
            <Card key={r.id} className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <StatusBadge status={r.status} />
                <div className="text-xs font-mono text-muted-foreground">{r.pass_id}</div>
              </div>
              <div>
                <div className="font-semibold">{r.student?.full_name}</div>
                <div className="text-xs font-mono text-muted-foreground">
                  {r.student?.roll_number}
                </div>
              </div>
              <div className="text-xs text-muted-foreground">
                Expires {r.expires_at ? new Date(r.expires_at).toLocaleTimeString() : "—"}
              </div>
              <Button
                variant="destructive"
                size="sm"
                className="w-full"
                onClick={() => setRevoking(r)}
              >
                Revoke
              </Button>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!revoking} onOpenChange={(o) => !o && setRevoking(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revoke pass</DialogTitle>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label>Reason (required)</Label>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRevoking(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={!reason.trim() || mut.isPending}
              onClick={() => mut.mutate()}
            >
              Revoke
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
