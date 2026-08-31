import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMyActivePass } from "@/lib/outpass.functions";
import { PageHeader } from "@/components/PageHeader";
import { DigitalPass } from "@/components/DigitalPass";
import { Card } from "@/components/ui/card";
import { IdCard } from "lucide-react";

export const Route = createFileRoute("/_authenticated/student/active")({
  component: ActivePass,
});

function ActivePass() {
  const fn = useServerFn(getMyActivePass);
  const { data: pass, isLoading } = useQuery({
    queryKey: ["my-active"],
    queryFn: () => fn(),
    refetchInterval: 5000,
  });

  return (
    <div>
      <PageHeader title="Active Pass" subtitle="Show this QR to security at exit." />
      {isLoading ? null : pass ? (
        <DigitalPass pass={pass} />
      ) : (
        <Card className="p-12 text-center text-muted-foreground">
          <IdCard className="h-12 w-12 mx-auto mb-3 opacity-30" />
          You don't have an active pass right now.
        </Card>
      )}
    </div>
  );
}
