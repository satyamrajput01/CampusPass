import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listMyRequests, getRequestDetail } from "@/lib/outpass.functions";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge, EmergencyBadge } from "@/components/StatusBadge";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useState } from "react";
import { CATEGORY_LABELS } from "@/lib/constants";

export const Route = createFileRoute("/_authenticated/student/history")({
  component: HistoryPage,
});

function HistoryPage() {
  const listFn = useServerFn(listMyRequests);
  const detailFn = useServerFn(getRequestDetail);
  const { data = [] } = useQuery({
    queryKey: ["my-requests"],
    queryFn: () => listFn(),
    refetchInterval: 5000,
  });
  const [openId, setOpenId] = useState<string | null>(null);
  const { data: detail } = useQuery({
    queryKey: ["request", openId],
    queryFn: () => detailFn({ data: { id: openId! } }),
    enabled: !!openId,
  });

  return (
    <div>
      <PageHeader title="Request History" />
      <Card className="p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left p-3">Submitted</th>
              <th className="text-left p-3">Category</th>
              <th className="text-left p-3">Reason</th>
              <th className="text-left p-3">Exit</th>
              <th className="text-left p-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.length === 0 && (
              <tr>
                <td colSpan={5} className="p-8 text-center text-muted-foreground">
                  No requests yet
                </td>
              </tr>
            )}
            {data.map((r) => (
              <tr
                key={r.id}
                className="hover:bg-muted/30 cursor-pointer"
                onClick={() => setOpenId(r.id)}
              >
                <td className="p-3 text-muted-foreground whitespace-nowrap">
                  {new Date(r.created_at).toLocaleString()}
                </td>
                <td className="p-3">
                  <div className="flex items-center gap-2">
                    {CATEGORY_LABELS[r.category]}
                    {r.category === "emergency" && <EmergencyBadge />}
                  </div>
                </td>
                <td className="p-3 max-w-xs truncate">{r.reason}</td>
                <td className="p-3 whitespace-nowrap">
                  {r.exit_date} {r.exit_time?.slice(0, 5)}
                </td>
                <td className="p-3">
                  <StatusBadge status={r.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Dialog open={!!openId} onOpenChange={(o) => !o && setOpenId(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Request Detail</DialogTitle>
          </DialogHeader>
          {detail && (
            <div className="space-y-4 text-sm">
              <div className="flex items-center justify-between">
                <StatusBadge status={detail.status} />
                {detail.category === "emergency" && <EmergencyBadge />}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Info label="Category" value={CATEGORY_LABELS[detail.category]} />
                <Info label="Exit" value={`${detail.exit_date} ${detail.exit_time?.slice(0, 5)}`} />
                <Info label="Mentor" value={detail.mentor?.full_name} />
                <Info label="HOD" value={detail.hod?.full_name} />
                <Info className="col-span-2" label="Reason" value={detail.reason} />
                {detail.mentor_remarks && (
                  <Info
                    className="col-span-2"
                    label="Mentor remarks"
                    value={detail.mentor_remarks}
                  />
                )}
                {detail.hod_remarks && (
                  <Info className="col-span-2" label="HOD remarks" value={detail.hod_remarks} />
                )}
                {detail.revoke_reason && (
                  <Info className="col-span-2" label="Revoke reason" value={detail.revoke_reason} />
                )}
              </div>
              <div>
                <div className="text-xs uppercase text-muted-foreground tracking-wider mb-2">
                  Timeline
                </div>
                <ol className="space-y-2 border-l-2 border-primary/20 ml-2 pl-4">
                  {detail.timeline.map((t) => (
                    <li key={t.id} className="relative">
                      <span className="absolute -left-[1.4rem] top-1.5 h-2 w-2 rounded-full bg-primary" />
                      <div className="text-sm font-medium">{t.event}</div>
                      <div className="text-xs text-muted-foreground">
                        {t.actor_name} · {new Date(t.created_at).toLocaleString()}
                      </div>
                      {t.note && <div className="text-xs mt-0.5">{t.note}</div>}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Info({
  label,
  value,
  className,
}: {
  label: string;
  value: string | null | undefined;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="text-[10px] uppercase text-muted-foreground tracking-wider">{label}</div>
      <div>{value ?? "—"}</div>
    </div>
  );
}
