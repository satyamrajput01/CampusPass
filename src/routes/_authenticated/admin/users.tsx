import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminListUsers } from "@/lib/outpass.functions";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated/admin/users")({
  component: Users,
});

function Users() {
  const fn = useServerFn(adminListUsers);
  const { data = [] } = useQuery({ queryKey: ["admin-users"], queryFn: () => fn() });
  return (
    <div>
      <PageHeader title="Users" subtitle="All registered students and staff." />
      <Card className="p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="text-left p-3">Name</th>
              <th className="text-left p-3">Email</th>
              <th className="text-left p-3">Roll</th>
              <th className="text-left p-3">Department</th>
              <th className="text-left p-3">Student Mobile</th>
              <th className="text-left p-3">Parent Mobile</th>
              <th className="text-left p-3">Roles</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.map((u) => (
              <tr key={u.id}>
                <td className="p-3 font-medium">{u.full_name}</td>
                <td className="p-3 text-muted-foreground">{u.email}</td>
                <td className="p-3 font-mono text-xs">{u.roll_number ?? "—"}</td>
                <td className="p-3">
                  {u.department ?? "—"} {u.section && `· ${u.section}`}
                </td>
                <td className="p-3 text-muted-foreground">{u.student_mobile ?? "—"}</td>
                <td className="p-3 text-muted-foreground">{u.parent_mobile ?? "—"}</td>
                <td className="p-3">
                  <div className="flex gap-1 flex-wrap">
                    {u.roles.map((r: string) => (
                      <span
                        key={r}
                        className="text-[10px] uppercase tracking-wider rounded bg-primary/10 text-primary px-1.5 py-0.5"
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
