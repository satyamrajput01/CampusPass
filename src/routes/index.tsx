import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ShieldCheck, GraduationCap, Users, UserCog, Building2, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CampusPass — Digital Outpass" },
      { name: "description", content: "Sign in to manage outpass requests." },
    ],
  }),
  component: Index,
});

const roleConfig = {
  student: {
    icon: GraduationCap,
    label: "Student",
    description: "Request outpasses and track approvals",
    gradient: "linear-gradient(135deg, #1a1a2e, #16213e)",
  },
  mentor: {
    icon: Users,
    label: "Mentor",
    description: "Approve student outpass requests",
    gradient: "linear-gradient(135deg, #0f3460, #1a1a2e)",
  },
  hod: {
    icon: Building2,
    label: "HOD",
    description: "Authorise and manage outpasses",
    gradient: "linear-gradient(135deg, #16213e, #0f3460)",
  },
} as const;

type Role = keyof typeof roleConfig;

function Index() {
  const navigate = useNavigate();
  const [selectedRole, setSelectedRole] = useState<Role>("student");
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        navigate({ to: "/dashboard", replace: true });
        return;
      }
      setCheckingSession(false);
    });
  }, [navigate]);

  if (checkingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-muted-foreground text-sm">Loading…</div>
      </div>
    );
  }

  const config = roleConfig[selectedRole];

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Left Side - Branding */}
      <div
        className="hidden lg:flex flex-col justify-between p-12 text-primary-foreground"
        style={{ background: "var(--gradient-pass)" }}
      >
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-white/15 flex items-center justify-center backdrop-blur">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <div className="font-semibold text-lg leading-tight">CampusPass</div>
            <div className="text-xs opacity-80">Malla Reddy University · ARVR</div>
          </div>
        </div>
        <div className="space-y-6 max-w-md">
          <h1 className="text-4xl font-bold leading-tight">
            A paperless outpass for the modern campus.
          </h1>
          <p className="opacity-80">
            Students request. Mentors approve. HOD authorises. Security verifies — all from a single
            secure QR pass.
          </p>
          <div className="grid grid-cols-3 gap-3 text-xs">
            {["Submit", "Mentor", "HOD", "QR Pass", "Security", "Logged"].map((s) => (
              <div
                key={s}
                className="rounded-md border border-white/15 bg-white/5 px-3 py-2 text-center backdrop-blur"
              >
                {s}
              </div>
            ))}
          </div>
        </div>
        <div className="text-xs opacity-60">© Malla Reddy University · Demo build</div>
      </div>

      {/* Right Side - Role Selection */}
      <div className="flex items-center justify-center p-6 md:p-12 bg-background">
        <Card className="w-full max-w-md p-8 shadow-[var(--shadow-elevated)]">
          <div className="flex items-center gap-2 mb-6 lg:hidden">
            <div
              className="h-9 w-9 rounded-lg flex items-center justify-center text-primary-foreground"
              style={{ background: "var(--gradient-primary)" }}
            >
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="font-semibold">CampusPass</div>
          </div>

          <div className="text-center mb-8">
            <div
              className="h-16 w-16 rounded-2xl flex items-center justify-center mx-auto mb-4 text-white"
              style={{ background: config.gradient }}
            >
              <config.icon className="h-8 w-8" />
            </div>
            <h2 className="text-2xl font-bold">Welcome to CampusPass</h2>
            <p className="text-sm text-muted-foreground mt-1">Select your role to get started</p>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">I am a</label>
              <Select value={selectedRole} onValueChange={(v: Role) => setSelectedRole(v)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select your role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="student">
                    <div className="flex items-center gap-2">
                      <GraduationCap className="h-4 w-4" />
                      <span>Student</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="mentor">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      <span>Mentor</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="hod">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4" />
                      <span>HOD</span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
              <div className="font-medium text-foreground mb-1 capitalize">
                {config.label} Portal
              </div>
              {config.description}
            </div>

            <div className="flex flex-col gap-3">
              <Button
                className="w-full"
                onClick={() => navigate({ to: `/${selectedRole}/login` as const })}
              >
                Sign In
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => navigate({ to: `/${selectedRole}/signup` as const })}
              >
                Create {config.label} Account
              </Button>
            </div>
          </div>

          <div className="mt-6 text-center text-sm text-muted-foreground">
            <Link to="/auth" className="text-primary hover:underline">
              Go to unified sign in
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
