import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import { listNotifications, markNotificationsRead } from "@/lib/outpass.functions";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Bell } from "lucide-react";

export const Route = createFileRoute("/_authenticated/student/notifications")({
  component: NotificationsPage,
});

function NotificationsPage() {
  const qc = useQueryClient();
  const fn = useServerFn(listNotifications);
  const markRead = useServerFn(markNotificationsRead);
  const { data = [] } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => fn(),
    enabled: true,
  });

  useEffect(() => {
    if (!data.some((n: { is_read?: boolean; read?: boolean }) => !(n.is_read ?? n.read))) return;

    qc.setQueryData<Array<Record<string, unknown>>>(["notifications"], (old) =>
      (old ?? []).map<Record<string, unknown>>((n) => ({ ...n, read: true, is_read: true })),
    );
    markRead().then(() => qc.invalidateQueries({ queryKey: ["notifications"] }));
  }, [data, markRead, qc]);

  return (
    <div>
      <PageHeader title="Notifications" />
      <Card className="p-0">
        {data.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">
            <Bell className="h-10 w-10 mx-auto mb-2 opacity-30" />
            No notifications
          </div>
        ) : (
          <div className="divide-y">
            {data.map((n) => (
              <div key={n.id} className="p-4 flex items-start gap-3">
                <div
                  className={`mt-1 h-2 w-2 rounded-full ${n.read ? "bg-muted-foreground/40" : "bg-primary"}`}
                />
                <div className="flex-1">
                  <div className="font-medium text-sm">{n.title}</div>
                  {(n.message ?? n.body) && (
                    <div className="text-sm text-muted-foreground">{n.message ?? n.body}</div>
                  )}
                  <div className="text-[10px] text-muted-foreground mt-1">
                    {new Date(n.created_at).toLocaleString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
