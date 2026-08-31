import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getMe } from "@/lib/me.functions";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Redirector,
});

function Redirector() {
  const navigate = useNavigate();
  const getMeFn = useServerFn(getMe);
  const { data: me } = useQuery({ queryKey: ["me"], queryFn: () => getMeFn() });
  useEffect(() => {
    if (!me) return;
    const dest =
      me.primaryRole === "admin"
        ? "/admin"
        : me.primaryRole === "security"
          ? "/security"
          : me.primaryRole === "hod"
            ? "/hod"
            : me.primaryRole === "mentor"
              ? "/mentor"
              : "/student";
    navigate({ to: dest, replace: true });
  }, [me, navigate]);
  return <div className="text-sm text-muted-foreground">Loading…</div>;
}
