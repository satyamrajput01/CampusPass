import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ShieldCheck, Users, ArrowLeft } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { signInWithEmail } from "@/lib/auth-client";
import { mentorSelfSignup } from "@/lib/signup.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { ALLOWED_EMAIL_DOMAIN } from "@/lib/constants";

export const Route = createFileRoute("/mentor/signup")({
  head: () => ({ meta: [{ title: "Create Mentor Account — CampusPass" }] }),
  component: MentorSignupPage,
});

function MentorSignupPage() {
  const navigate = useNavigate();
  const signupFn = useServerFn(mentorSelfSignup);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const lc = email.trim().toLowerCase();
    if (!lc.endsWith(ALLOWED_EMAIL_DOMAIN)) {
      toast.error(`Use your ${ALLOWED_EMAIL_DOMAIN} email`);
      return;
    }
    if (password.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    if (password !== confirm) {
      toast.error("Passwords don't match");
      return;
    }
    setLoading(true);
    try {
      const result = await signupFn({
        data: {
          full_name: fullName.trim(),
          email: lc,
          password,
        },
      });
      if (!result.ok) {
        // Check if it's a 403 authorization error
        if ("statusCode" in result && (result as { statusCode: number }).statusCode === 403) {
          toast.error(result.message, { duration: 6000 });
          return;
        }
        // If this email is already registered, they may be trying to sign in
        if (result.message.toLowerCase().includes("already")) {
          const { error: signInErr } = await signInWithEmail(lc, password);
          if (!signInErr) {
            toast.success("Welcome back! You're already registered.");
            navigate({ to: "/dashboard", replace: true });
            return;
          }
        }
        toast.error(result.message);
        return;
      }
      const { error } = await signInWithEmail(lc, password);
      if (error) throw new Error(error.message);
      toast.success("Mentor account created");
      navigate({ to: "/dashboard", replace: true });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Signup failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div
        className="hidden lg:flex flex-col justify-between p-12 text-primary-foreground"
        style={{ background: "linear-gradient(135deg, #0f3460, #1a1a2e)" }}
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
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white/15 flex items-center justify-center backdrop-blur">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm uppercase tracking-wider opacity-70">Mentor Portal</div>
              <h1 className="text-3xl font-bold leading-tight">Register as a Mentor.</h1>
            </div>
          </div>
          <p className="opacity-80">
            Only authorised faculty can register as mentors. Your university email is verified
            server-side.
          </p>
        </div>
        <div className="text-xs opacity-60">© Malla Reddy University</div>
      </div>

      <div className="flex items-center justify-center p-6 md:p-12 bg-background">
        <Card className="w-full max-w-md p-8 shadow-[var(--shadow-elevated)]">
          <Link
            to="/"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to role selection
          </Link>

          <div className="flex items-center gap-2 mb-6 lg:hidden">
            <div
              className="h-9 w-9 rounded-lg flex items-center justify-center text-primary-foreground"
              style={{ background: "linear-gradient(135deg, #0f3460, #1a1a2e)" }}
            >
              <Users className="h-5 w-5" />
            </div>
            <div className="font-semibold">CampusPass · Mentor Portal</div>
          </div>

          <h2 className="text-2xl font-bold">Create Mentor Account</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Only authorised mentors can register. Your email is validated server-side.
          </p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="full_name">Full name</Label>
              <Input
                id="full_name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email">University email</Label>
              <Input
                id="email"
                type="email"
                placeholder={`name${ALLOWED_EMAIL_DOMAIN}`}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
              />
              <p className="text-xs text-muted-foreground">At least 8 characters.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm">Confirm password</Label>
              <Input
                id="confirm"
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
                minLength={8}
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Creating account…" : "Create Mentor Account"}
            </Button>
            <div className="text-sm text-center text-muted-foreground">
              Already have an account?{" "}
              <Link to="/mentor/login" className="text-primary hover:underline">
                Sign in
              </Link>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
