import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listExitLogs } from "@/lib/outpass.functions";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated/security/logs")({
  component: Logs,
});

function Logs() {
  const fn = useServerFn(listExitLogs);
  const { data = [] } = useQuery({
    queryKey: ["exit-logs"],
    queryFn: () => fn(),
    refetchInterval: 5000,
  });
  return (
    <div>
      <PageHeader title="Exit Logs" />
      <Card className="p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left p-3">Time</th>
              <th className="text-left p-3">Student</th>
              <th className="text-left p-3">Roll</th>
              <th className="text-left p-3">Department</th>
              <th className="text-left p-3">Pass ID</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.length === 0 && (
              <tr>
                <td colSpan={5} className="p-8 text-center text-muted-foreground">
                  No exits recorded
                </td>
              </tr>
            )}
            {data.map((l) => (
              <tr key={l.id}>
                <td className="p-3 text-muted-foreground whitespace-nowrap">
                  {new Date(l.scanned_at).toLocaleString()}
                </td>
                <td className="p-3 font-medium">{l.request?.student?.full_name}</td>
                <td className="p-3 font-mono">{l.request?.student?.roll_number}</td>
                <td className="p-3">{l.request?.student?.department}</td>
                <td className="p-3 font-mono text-xs">{l.request?.pass_id}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
