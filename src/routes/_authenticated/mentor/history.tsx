import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listMentorQueue } from "@/lib/outpass.functions";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Card } from "@/components/ui/card";
import { CATEGORY_LABELS } from "@/lib/constants";

export const Route = createFileRoute("/_authenticated/mentor/history")({
  beforeLoad: async () => {
    const { supabase } = await import("@/integrations/supabase/client");
    const { data: session } = await supabase.auth.getSession();
    if (!session.session) throw redirect({ to: "/auth" });

    const { getMe } = await import("@/lib/me.functions");
    try {
      const me = await getMe();
      if (me.primaryRole !== "mentor") {
        const dest =
          me.primaryRole === "admin"
            ? "/admin"
            : me.primaryRole === "security"
              ? "/security"
              : me.primaryRole === "hod"
                ? "/hod"
                : "/student";
        throw redirect({ to: dest });
      }
    } catch {
      throw redirect({ to: "/auth" });
    }
  },
  component: MentorHistory,
});

function MentorHistory() {
  const fn = useServerFn(listMentorQueue);
  const { data = [] } = useQuery({
    queryKey: ["mentor-queue"],
    queryFn: () => fn(),
    refetchInterval: 5000,
  });
  return (
    <div>
      <PageHeader title="All Mentee Requests" />
      <Card className="p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left p-3">Student</th>
              <th className="text-left p-3">Category</th>
              <th className="text-left p-3">Reason</th>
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
                <td className="p-3">{CATEGORY_LABELS[r.category]}</td>
                <td className="p-3 max-w-xs truncate">{r.reason}</td>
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
