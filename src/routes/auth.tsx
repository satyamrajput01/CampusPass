import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ShieldCheck, GraduationCap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { signInWithEmail } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { ALLOWED_EMAIL_DOMAIN } from "@/lib/constants";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Sign in — CampusPass" }] }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.toLowerCase().endsWith(ALLOWED_EMAIL_DOMAIN)) {
      toast.error(`Only ${ALLOWED_EMAIL_DOMAIN} emails are allowed`);
      return;
    }
    setLoading(true);
    const { error } = await signInWithEmail(email, password);
    setLoading(false);
    if (error) {
      const message = error.message.toLowerCase().includes("invalid login")
        ? "Invalid password for this existing account. Use Forgot password to set a new one."
        : error.message;
      toast.error(message);
      return;
    }
    toast.success("Signed in");
    navigate({ to: "/dashboard", replace: true });
  }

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
          <h2 className="text-2xl font-bold">Sign in</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Use your university email and password.
          </p>

          <div className="mb-6 p-3 rounded-lg bg-muted/50 text-xs text-muted-foreground space-y-1">
            <p className="text-xs">
              <strong className="text-foreground">Portal-specific sign in:</strong>
            </p>
            <div className="flex gap-2">
              <Link to="/student/login" className="text-primary hover:underline">
                Student
              </Link>
              <span className="text-muted-foreground">·</span>
              <Link to="/mentor/login" className="text-primary hover:underline">
                Mentor
              </Link>
              <span className="text-muted-foreground">·</span>
              <Link to="/hod/login" className="text-primary hover:underline">
                HOD
              </Link>
            </div>
          </div>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">University Email</Label>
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
              />
              <p className="text-xs text-muted-foreground">
                If the account already exists and this password fails, reset it below.
              </p>
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Signing in…" : "Sign in"}
            </Button>
            <div className="flex items-center justify-between text-sm">
              <Link to="/forgot-password" className="text-primary hover:underline">
                Forgot password?
              </Link>
              <Link to="/" className="text-primary hover:underline">
                Choose portal
              </Link>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
