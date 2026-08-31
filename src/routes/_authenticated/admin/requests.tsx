import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminListAll } from "@/lib/outpass.functions";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge, EmergencyBadge } from "@/components/StatusBadge";
import { Card } from "@/components/ui/card";
import { CATEGORY_LABELS } from "@/lib/constants";

export const Route = createFileRoute("/_authenticated/admin/requests")({
  component: AllRequests,
});

function AllRequests() {
  const fn = useServerFn(adminListAll);
  const { data = [] } = useQuery({
    queryKey: ["admin-all"],
    queryFn: () => fn(),
    refetchInterval: 5000,
  });
  return (
    <div>
      <PageHeader title="All Requests" />
      <Card className="p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left p-3">Student</th>
              <th className="text-left p-3">Category</th>
              <th className="text-left p-3">Mentor</th>
              <th className="text-left p-3">HOD</th>
              <th className="text-left p-3">Submitted</th>
              <th className="text-left p-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.map((r) => (
              <tr key={r.id}>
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
                <td className="p-3 text-muted-foreground">{r.mentor?.full_name}</td>
                <td className="p-3 text-muted-foreground">{r.hod?.full_name}</td>
                <td className="p-3 text-muted-foreground">
                  {new Date(r.created_at).toLocaleString()}
                </td>
                <td className="p-3">
                  <StatusBadge status={r.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
