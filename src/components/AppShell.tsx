import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Home,
  FileText,
  History,
  Bell,
  LogOut,
  ShieldCheck,
  ScanLine,
  Users,
  BarChart3,
  ClipboardList,
  IdCard,
  Inbox,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getMe } from "@/lib/me.functions";
import { listNotifications, markNotificationsRead } from "@/lib/outpass.functions";
import { signOutFull } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

type NavItem = { to: string; label: string; Icon: LucideIcon };

const navByRole: Record<string, NavItem[]> = {
  student: [
    { to: "/student", label: "Dashboard", Icon: Home },
    { to: "/student/apply", label: "Apply Outpass", Icon: FileText },
    { to: "/student/active", label: "Active Pass", Icon: IdCard },
    { to: "/student/history", label: "History", Icon: History },
    { to: "/student/notifications", label: "Notifications", Icon: Inbox },
  ],
  mentor: [
    { to: "/mentor", label: "Queue", Icon: ClipboardList },
    { to: "/mentor/history", label: "History", Icon: History },
    { to: "/student/notifications", label: "Notifications", Icon: Inbox },
  ],
  hod: [
    { to: "/hod", label: "Queue", Icon: ClipboardList },
    { to: "/hod/active", label: "Active Passes", Icon: ShieldCheck },
    { to: "/hod/history", label: "History", Icon: History },
    { to: "/student/notifications", label: "Notifications", Icon: Inbox },
  ],
  security: [
    { to: "/security", label: "Scanner", Icon: ScanLine },
    { to: "/security/logs", label: "Exit Logs", Icon: History },
    { to: "/student/notifications", label: "Notifications", Icon: Inbox },
  ],
  admin: [
    { to: "/admin", label: "Overview", Icon: BarChart3 },
    { to: "/admin/users", label: "Users", Icon: Users },
    { to: "/admin/import", label: "Import Students", Icon: FileText },
    { to: "/admin/requests", label: "Requests", Icon: ClipboardList },
    { to: "/admin/logs", label: "Exit Logs", Icon: History },
  ],
};

export function AppShell() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const getMeFn = useServerFn(getMe);
  const listNotif = useServerFn(listNotifications);
  const markRead = useServerFn(markNotificationsRead);

  const [hasSession, setHasSession] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setHasSession(!!data.session);
      setSessionReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setHasSession(!!s);
      setSessionReady(true);
      // Ensure `me` is refetched when authentication state changes
      // so UI reflects any server-side profile updates done outside the client.
      try {
        qc.invalidateQueries({ queryKey: ["me"] });
      } catch (err) {
        // ignore
      }
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [qc]);

  const { data: me } = useQuery({
    queryKey: ["me"],
    queryFn: () => getMeFn(),
    enabled: hasSession,
  });
  const role = me?.primaryRole ?? "student";
  const items = navByRole[role] ?? navByRole.student;

  // Role dropdown state for testing/demo purposes only.
  // The dropdown lets users see what different dashboards look like,
  // but it NEVER grants actual permissions.
  const [roleDropdown, setRoleDropdown] = useState(role);

  useEffect(() => {
    setRoleDropdown(role);
  }, [role]);

  function handleRoleChange(selectedRole: string) {
    if (selectedRole === role) {
      // User selected their authorized role — allowed.
      setRoleDropdown(selectedRole);
      return;
    }
    // User selected a role they are NOT authorized for.
    // Show a warning and keep them on their authorized role.
    toast.error("You are not authorized to use the selected role.", {
      duration: 4000,
    });
    setRoleDropdown(role);
  }

  useEffect(() => {
    if (!hasSession || !me?.profile?.id) return;

    console.log("[REALTIME] Subscription started");

    const channel = supabase
      .channel("notifications")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${me.profile.id}`,
        },
        (payload) => {
          console.log("[REALTIME] Notification received", payload);
          if (!payload.new) return;
          qc.setQueryData<Array<Record<string, unknown>>>(["notifications"], (old) => {
            console.log("[CACHE] Notification list updated");
            return [payload.new, ...(old ?? [])];
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [hasSession, me?.profile?.id, qc]);

  const { data: notifications = [] } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => listNotif(),
    refetchInterval: 3000,
    enabled: hasSession,
  });
  const unread = notifications.filter((n) => !(n.is_read ?? n.read)).length;
  console.log("[BADGE] Unread count:", unread);

  const pathname = useRouterState({ select: (s) => s.location.pathname });

  if (!sessionReady || !hasSession) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <div className="text-sm text-muted-foreground">Loading…</div>
      </div>
    );
  }

  async function handleLogout() {
    await qc.cancelQueries();
    qc.clear();
    await signOutFull();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="flex min-h-screen">
        <aside className="hidden md:flex w-64 flex-col border-r bg-card">
          <div className="px-5 py-5 border-b">
            <Link to="/" className="flex items-center gap-2">
              <div
                className="h-9 w-9 rounded-lg flex items-center justify-center text-primary-foreground"
                style={{ background: "var(--gradient-primary)" }}
              >
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="leading-tight">
                <div className="font-semibold text-base">CampusPass</div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Outpass System
                </div>
              </div>
            </Link>
          </div>
          <nav className="flex-1 px-3 py-4 space-y-1">
            {items.map((it) => {
              const active =
                pathname === it.to || (it.to !== "/" && pathname.startsWith(it.to + "/"));
              return (
                <Link
                  key={it.to}
                  to={it.to}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <it.Icon className="h-4 w-4" />
                  {it.label}
                </Link>
              );
            })}
          </nav>
          <div className="border-t p-3 space-y-2">
            <div className="text-xs font-medium px-2 mb-1">{me?.profile?.full_name}</div>

            {/* Role dropdown — for testing/demo only. It NEVER grants actual permissions.
                The user's real role is always determined server-side via getMe(). */}
            <div className="px-2">
              <div className="flex items-center gap-1.5 mb-1">
                <ShieldAlert className="h-3 w-3 text-muted-foreground" />
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  Test Role
                </span>
              </div>
              <Select value={roleDropdown} onValueChange={handleRoleChange}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="student">Student</SelectItem>
                  <SelectItem value="mentor">Mentor</SelectItem>
                  <SelectItem value="hod">HOD</SelectItem>
                </SelectContent>
              </Select>
              <div className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1">
                <ShieldCheck className="h-2.5 w-2.5 text-success" />
                Authorized: <span className="uppercase font-medium">{role}</span>
              </div>
            </div>

            <Button variant="ghost" className="w-full justify-start" onClick={handleLogout}>
              <LogOut className="h-4 w-4 mr-2" />
              Sign out
            </Button>
          </div>
        </aside>

        <div className="flex-1 flex flex-col min-w-0">
          <header className="border-b bg-card/80 backdrop-blur sticky top-0 z-20">
            <div className="flex items-center justify-between px-4 md:px-8 h-14">
              <div className="md:hidden flex items-center gap-2">
                <div
                  className="h-8 w-8 rounded-md flex items-center justify-center text-primary-foreground"
                  style={{ background: "var(--gradient-primary)" }}
                >
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <span className="font-semibold">CampusPass</span>
              </div>
              <div className="flex-1" />
              <DropdownMenu
                onOpenChange={(o) => {
                  if (o && unread) {
                    console.log("[READ] Marking notifications read");
                    qc.setQueryData<Array<Record<string, unknown>>>(["notifications"], (old) =>
                      (old ?? []).map<Record<string, unknown>>((n) => ({
                        ...n,
                        read: true,
                        is_read: true,
                      })),
                    );
                    markRead().then(() => qc.invalidateQueries({ queryKey: ["notifications"] }));
                  }
                }}
              >
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="relative">
                    <Bell className="h-5 w-5" />
                    {unread > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center px-1">
                        {unread}
                      </span>
                    )}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-80">
                  <DropdownMenuLabel>Notifications</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {notifications.length === 0 ? (
                    <div className="px-3 py-6 text-sm text-muted-foreground text-center">
                      No notifications
                    </div>
                  ) : (
                    notifications.slice(0, 10).map((n) => (
                      <DropdownMenuItem
                        key={n.id}
                        className="flex flex-col items-start gap-0.5 py-2"
                      >
                        <div className="text-sm font-medium">{n.title}</div>
                        {(n.message ?? n.body) && (
                          <div className="text-xs text-muted-foreground">{n.message ?? n.body}</div>
                        )}
                        <div className="text-[10px] text-muted-foreground">
                          {new Date(n.created_at).toLocaleString()}
                        </div>
                      </DropdownMenuItem>
                    ))
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                onClick={handleLogout}
                aria-label="Sign out"
              >
                <LogOut className="h-5 w-5" />
              </Button>
            </div>
            <div className="md:hidden border-t overflow-x-auto">
              <div className="flex px-2">
                {items.map((it) => {
                  const active = pathname === it.to;
                  return (
                    <Link
                      key={it.to}
                      to={it.to}
                      className={cn(
                        "px-3 py-2 text-xs whitespace-nowrap border-b-2",
                        active
                          ? "border-primary text-primary font-medium"
                          : "border-transparent text-muted-foreground",
                      )}
                    >
                      {it.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          </header>
          <main className="flex-1 p-4 md:p-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
