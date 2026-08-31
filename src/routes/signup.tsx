import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ShieldCheck, GraduationCap, Users, Building2, ArrowRight } from "lucide-react";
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

export const Route = createFileRoute("/signup")({
  head: () => ({ meta: [{ title: "Create account — CampusPass" }] }),
  component: SignupSelectorPage,
});

const roleConfig = {
  student: {
    icon: GraduationCap,
    label: "Student",
    description: "Register with your roll number and section",
  },
  mentor: {
    icon: Users,
    label: "Mentor",
    description: "Register with your official university email",
  },
  hod: {
    icon: Building2,
    label: "HOD",
    description: "Register with your official university email",
  },
} as const;

type Role = keyof typeof roleConfig;

function SignupSelectorPage() {
  const navigate = useNavigate();
  const [selectedRole, setSelectedRole] = useState<Role>("student");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  const config = roleConfig[selectedRole];

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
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
          <h1 className="text-4xl font-bold leading-tight">Create your account.</h1>
          <p className="opacity-80">
            Choose your role below to get started with the appropriate registration form.
          </p>
        </div>
        <div className="text-xs opacity-60">© Malla Reddy University</div>
      </div>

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
              style={{
                background:
                  selectedRole === "student"
                    ? "var(--gradient-primary)"
                    : selectedRole === "mentor"
                      ? "linear-gradient(135deg, #0f3460, #1a1a2e)"
                      : "linear-gradient(135deg, #16213e, #0f3460)",
              }}
            >
              <config.icon className="h-8 w-8" />
            </div>
            <h2 className="text-2xl font-bold">Create Account</h2>
            <p className="text-sm text-muted-foreground mt-1">Select your role to continue</p>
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
                {config.label} Registration
              </div>
              {config.description}
            </div>

            <Button
              className="w-full"
              onClick={() => navigate({ to: `/${selectedRole}/signup` as const })}
            >
              Continue to {config.label} Registration
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          </div>

          <div className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link to="/auth" className="text-primary hover:underline">
              Sign in
            </Link>
          </div>
          <div className="mt-2 text-center">
            <Link to="/" className="text-xs text-muted-foreground hover:underline">
              Back to home
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
