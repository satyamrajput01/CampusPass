import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMe } from "@/lib/me.functions";
import { listMyRequests, getMyActivePass } from "@/lib/outpass.functions";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge, EmergencyBadge } from "@/components/StatusBadge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, IdCard, ArrowRight } from "lucide-react";
import { CATEGORY_LABELS } from "@/lib/constants";

export const Route = createFileRoute("/_authenticated/student/")({
  component: StudentDashboard,
});

function StudentDashboard() {
  const getMeFn = useServerFn(getMe);
  const listFn = useServerFn(listMyRequests);
  const activeFn = useServerFn(getMyActivePass);

  const { data: me } = useQuery({ queryKey: ["me"], queryFn: () => getMeFn() });
  const { data: requests = [] } = useQuery({
    queryKey: ["my-requests"],
    queryFn: () => listFn(),
    refetchInterval: 5000,
  });
  const { data: active } = useQuery({
    queryKey: ["my-active"],
    queryFn: () => activeFn(),
    refetchInterval: 5000,
  });

  const fallbackHod = "Krishnamurthy";

  // Resolve mentor display: prefer server-provided value, fall back to roll-based mapping
  function resolveMentor(
    profile: { roll_number?: string | null } | undefined,
    serverMentor?: { full_name?: string },
  ) {
    if (serverMentor?.full_name) return serverMentor.full_name;
    // Client-side fallback if server didn't return it
    const roll = profile?.roll_number;
    if (!roll) return "\u2014";
    const m = roll.match(/(\d{1,3})\s*$/);
    const seq = m ? parseInt(m[1], 10) : NaN;
    if (!Number.isFinite(seq)) return "Srikanth";
    return seq <= 45 ? "Srikanth" : "Alluri Shruthi";
  }

  return (
    <div>
      <PageHeader
        title={`Welcome, ${me?.profile?.full_name ?? ""}`}
        subtitle={`${me?.profile?.department ?? ""} \u00b7 ${me?.profile?.section ?? ""} \u00b7 ${me?.profile?.roll_number ?? ""}`}
      />

      <div className="grid md:grid-cols-3 gap-4 mb-6">
        <Card className="p-5">
          <div className="text-xs uppercase text-muted-foreground tracking-wider">Mentor</div>
          <div className="font-semibold mt-1">
            {resolveMentor(me?.profile ?? undefined, me?.mentor ?? undefined)}
          </div>
        </Card>
        <Card className="p-5">
          <div className="text-xs uppercase text-muted-foreground tracking-wider">HOD</div>
          <div className="font-semibold mt-1">{me?.hod?.full_name ?? fallbackHod ?? "\u2014"}</div>
        </Card>
        <Card
          className="p-5 flex items-center justify-between"
          style={
            active
              ? { background: "color-mix(in oklch, var(--success) 8%, var(--card))" }
              : undefined
          }
        >
          <div>
            <div className="text-xs uppercase text-muted-foreground tracking-wider">
              Active Pass
            </div>
            <div className="font-semibold mt-1">{active ? "Pass is active" : "No active pass"}</div>
          </div>
          {active ? (
            <Button asChild size="sm" variant="outline">
              <Link to="/student/active">
                View <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          ) : (
            <Button asChild size="sm">
              <Link to="/student/apply">
                <FileText className="mr-1 h-3.5 w-3.5" /> Apply
              </Link>
            </Button>
          )}
        </Card>
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold">Recent Requests</h2>
          <Button asChild size="sm" variant="ghost">
            <Link to="/student/history">
              View all <ArrowRight className="ml-1 h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
        {requests.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground text-sm">
            <IdCard className="h-10 w-10 mx-auto mb-2 opacity-30" />
            No requests yet.
            <div className="mt-3">
              <Button asChild size="sm">
                <Link to="/student/apply">Apply for Outpass</Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="divide-y">
            {requests.slice(0, 5).map((r) => (
              <div key={r.id} className="py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium truncate">{CATEGORY_LABELS[r.category]}</span>
                    {r.category === "emergency" && <EmergencyBadge />}
                  </div>
                  <div className="text-xs text-muted-foreground truncate">{r.reason}</div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">
                    {new Date(r.created_at).toLocaleString()}
                  </div>
                </div>
                <StatusBadge status={r.status} />
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
