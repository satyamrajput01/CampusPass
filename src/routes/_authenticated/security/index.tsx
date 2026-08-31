import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { verifyToken, markPassUsed } from "@/lib/outpass.functions";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckCircle2, XCircle, ScanLine, RotateCcw, AlertCircle } from "lucide-react";
import { QrScanner } from "@/components/QrScanner";
import { CATEGORY_LABELS } from "@/lib/constants";
import { toast } from "sonner";

type VerifiedStudent = {
  full_name: string;
  roll_number: string | null;
  department: string | null;
  section: string | null;
  student_mobile: string | null;
  parent_mobile: string | null;
} | null;

type Verified =
  | {
      valid: true;
      request_id: string;
      pass_id: string;
      student: VerifiedStudent;
      mentor: { full_name: string } | null;
      hod: { full_name: string } | null;
      category: string;
      reason: string;
      exit_date: string;
      exit_time: string;
      expected_return: string | null;
      status: string;
      expires_at: string;
      approved_at: string | null;
      used_at: string | null;
      mentor_approval_time: string | null;
      hod_approval_time: string | null;
    }
  | { valid: false; reason: "EXPIRED" | "USED" | "REVOKED" | "NOT_FOUND" };

function mobileOrNotAvailable(v: string | null | undefined) {
  if (!v) return "Not Available";
  const t = v.trim();
  return t ? t : "Not Available";
}

function safeText(v: string | null | undefined) {
  if (!v) return "—";
  return v;
}

function formatMaybeDateTime(iso: string | null | undefined) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString();
}

function isVerifiedValid(r: Verified): r is Extract<Verified, { valid: true }> {
  return r.valid === true;
}

function SecurityScanner() {
  const verifyFn = useServerFn(verifyToken);
  const markUsedFn = useServerFn(markPassUsed);
  const qc = useQueryClient();

  const [scanning, setScanning] = useState(false);
  const [manual, setManual] = useState("");
  const [result, setResult] = useState<Verified | null>(null);
  const [scanTime] = useState(() => new Date());

  const verifyMut = useMutation({
    mutationFn: (token: string) => {
      console.log("Verifying token:", token.substring(0, 10) + "...");
      return verifyFn({ data: { token } }) as Promise<Verified>;
    },
    onSuccess: (r) => {
      console.log("Verification result:", r);
      setResult(r);
    },
    onError: (e: Error) => {
      console.error("Verification error:", e);
      toast.error(e.message);
    },
  });

  const useMut = useMutation({
    mutationFn: (rid: string) => markUsedFn({ data: { request_id: rid } }),
    onSuccess: () => {
      toast.success("Exit recorded");
      setResult(null);
      qc.invalidateQueries({ queryKey: ["exit-logs"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function reset() {
    setResult(null);
    setManual("");
    setScanning(false);
  }

  return (
    <div className="max-w-4xl mx-auto">
      <PageHeader
        title="Pass Verification"
        subtitle="Scan a student's QR or enter the secure token."
      />

      {!result && (
        <Card className="p-6 space-y-5">
          {scanning ? (
            <>
              <QrScanner
                onResult={(t) => {
                  setScanning(false);
                  verifyMut.mutate(t);
                }}
              />
              <Button variant="outline" className="w-full" onClick={() => setScanning(false)}>
                Cancel
              </Button>
            </>
          ) : (
            <Button className="w-full" size="lg" onClick={() => setScanning(true)}>
              <ScanLine className="mr-2 h-5 w-5" /> Start QR Scanner
            </Button>
          )}
          <div className="text-center text-xs text-muted-foreground">
            — or enter token manually (paste ONLY the raw secure token from the QR) —
          </div>
          <div className="space-y-2">
            <Label>Secure Token</Label>
            <div className="flex gap-2">
              <Input
                value={manual}
                onChange={(e) => setManual(e.target.value)}
                placeholder="Paste token"
              />
              <Button
                disabled={!manual.trim() || verifyMut.isPending}
                onClick={() => verifyMut.mutate(manual.trim())}
              >
                Verify
              </Button>
            </div>
          </div>
        </Card>
      )}

      {result && (
        <div className="space-y-4">
          {isVerifiedValid(result) ? (
            <>
              <Card className="p-6 bg-green-50 border-green-200">
                <div className="flex items-center gap-3 text-green-700">
                  <CheckCircle2 className="h-10 w-10" />
                  <div>
                    <div className="text-2xl font-bold">VALID PASS</div>
                    <div className="text-xs font-mono text-green-600">{result.pass_id}</div>
                  </div>
                </div>
              </Card>

              {/* Student Information */}
              <Card className="p-6">
                <h3 className="font-semibold text-lg mb-4">Student Information</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="col-span-2">
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      Full Name
                    </div>
                    <div className="font-medium">{result.student?.full_name ?? "—"}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      Roll Number
                    </div>
                    <div className="font-mono">{safeText(result.student?.roll_number)}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      Department
                    </div>
                    <div>{safeText(result.student?.department)}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      Section
                    </div>
                    <div>{safeText(result.student?.section)}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      Student Mobile Number
                    </div>
                    <div className="font-mono">
                      {mobileOrNotAvailable(result.student?.student_mobile)}
                    </div>
                  </div>
                  <div className="col-span-2">
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      Parent Mobile Number
                    </div>
                    <div className="font-mono">
                      {mobileOrNotAvailable(result.student?.parent_mobile)}
                    </div>
                  </div>
                </div>
              </Card>

              {/* Outpass Information */}
              <Card className="p-6">
                <h3 className="font-semibold text-lg mb-4">Outpass Information</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      Pass ID
                    </div>
                    <div className="font-mono">{result.pass_id}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      Category
                    </div>
                    <div className="font-medium">
                      {CATEGORY_LABELS[result.category as keyof typeof CATEGORY_LABELS]}
                    </div>
                  </div>
                  <div className="col-span-2">
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      Reason
                    </div>
                    <div className="text-sm">{result.reason}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      Exit Date
                    </div>
                    <div className="font-mono">{result.exit_date}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      Exit Time
                    </div>
                    <div className="font-mono">{result.exit_time}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      Expected Return Time
                    </div>
                    <div className="font-mono">{result.expected_return || "Not specified"}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      Status
                    </div>
                    <div className="font-medium uppercase text-green-600">{result.status}</div>
                  </div>
                </div>
              </Card>

              {/* Approval Information */}
              <Card className="p-6">
                <h3 className="font-semibold text-lg mb-4">Approval Information</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      Mentor Name
                    </div>
                    <div className="font-medium">{safeText(result.mentor?.full_name)}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      HOD Name
                    </div>
                    <div className="font-medium">{safeText(result.hod?.full_name)}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      Mentor Approval Time
                    </div>
                    <div className="text-xs">
                      {formatMaybeDateTime(result.mentor_approval_time)}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      HOD Approval Time
                    </div>
                    <div className="text-xs">{formatMaybeDateTime(result.hod_approval_time)}</div>
                  </div>
                </div>
              </Card>

              {/* Verification Information */}
              <Card className="p-6">
                <h3 className="font-semibold text-lg mb-4">Verification Information</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      QR Valid / Invalid
                    </div>
                    <div className="font-medium text-green-600">VALID</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      Expiry Status
                    </div>
                    <div className="text-xs">
                      {new Date(result.expires_at) > new Date()
                        ? `Active until ${new Date(result.expires_at).toLocaleString()}`
                        : "EXPIRED"}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      Already Used / Not Used
                    </div>
                    <div className="font-medium">{result.used_at ? "USED" : "NOT USED"}</div>
                  </div>
                  <div>
                    <div className="text-xs uppercase text-muted-foreground tracking-wider">
                      Scan Time
                    </div>
                    <div className="text-xs">{scanTime.toLocaleString()}</div>
                  </div>
                </div>
              </Card>

              {/* Security Dashboard (Actions) */}
              <Card className="p-6 border-blue-200 bg-blue-50">
                <h3 className="font-semibold text-lg mb-4">Security Actions</h3>
                <div className="flex gap-2">
                  <Button
                    className="flex-1"
                    disabled={useMut.isPending}
                    onClick={() => useMut.mutate(result.request_id)}
                  >
                    Approve Exit
                  </Button>
                  <Button
                    variant="outline"
                    className="flex-1"
                    disabled={useMut.isPending}
                    onClick={() => useMut.mutate(result.request_id)}
                  >
                    Mark as Used
                  </Button>
                  <Button variant="destructive" className="flex-1" onClick={reset}>
                    <AlertCircle className="mr-2 h-4 w-4" />
                    Reject Invalid Pass
                  </Button>
                </div>
              </Card>
            </>
          ) : (
            <>
              <Card className="p-6 bg-red-50 border-red-200">
                <div className="flex items-center gap-3 text-destructive">
                  <XCircle className="h-10 w-10" />
                  <div>
                    <div className="text-2xl font-bold">DENIED</div>
                    <div className="text-sm font-medium">{result.reason.replace("_", " ")}</div>
                  </div>
                </div>
              </Card>
              <Card className="p-6">
                <p className="text-sm text-muted-foreground mb-4">
                  {result.reason === "EXPIRED" && "This pass has expired and cannot be used."}
                  {result.reason === "USED" && "This pass has already been used for exit."}
                  {result.reason === "REVOKED" && "This pass was revoked by the HOD."}
                  {result.reason === "NOT_FOUND" && "No matching pass was found for this code."}
                </p>
                <Button className="w-full" onClick={reset}>
                  Scan another
                </Button>
              </Card>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/security/")({
  component: SecurityScanner,
});
