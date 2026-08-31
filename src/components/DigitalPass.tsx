import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ShieldCheck, GraduationCap, Clock } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";

type Props = {
  pass: {
    pass_id: string | null;
    secure_token: string | null;
    approved_at: string | null;
    expires_at: string | null;
    status: string;
    hod?: { full_name: string } | null;
  };
};

export function DigitalPass({ pass }: Props) {
  const [qr, setQr] = useState<string>("");
  const [remaining, setRemaining] = useState<number>(() =>
    pass.expires_at ? Math.max(0, new Date(pass.expires_at).getTime() - Date.now()) : 0,
  );

  useEffect(() => {
    if (!pass.secure_token) return;
    QRCode.toDataURL(pass.secure_token, {
      margin: 1,
      width: 260,
      color: { dark: "#0b1530", light: "#ffffff" },
    }).then(setQr);
  }, [pass.secure_token]);

  useEffect(() => {
    const i = setInterval(() => {
      setRemaining(
        pass.expires_at ? Math.max(0, new Date(pass.expires_at).getTime() - Date.now()) : 0,
      );
    }, 1000);
    return () => clearInterval(i);
  }, [pass.expires_at]);

  const mm = Math.floor(remaining / 60000);
  const ss = Math.floor((remaining % 60000) / 1000);

  return (
    <div className="max-w-md mx-auto rounded-2xl overflow-hidden shadow-[var(--shadow-elevated)] border bg-card">
      <div className="p-5 text-primary-foreground" style={{ background: "var(--gradient-pass)" }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-lg bg-white/15 flex items-center justify-center backdrop-blur">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-widest opacity-80">
                Malla Reddy University
              </div>
              <div className="font-semibold">Digital Outpass</div>
            </div>
          </div>
          <ShieldCheck className="h-6 w-6 opacity-90" />
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Status + Pass ID (ONLY) */}
        <div className="flex items-center justify-between">
          <StatusBadge status={"ACTIVE"} />
          <div className="text-xs text-muted-foreground font-mono">{pass.pass_id ?? "—"}</div>
        </div>

        {/* QR Code (ONLY) */}
        <div className="flex flex-col items-center">
          {qr && <img src={qr} alt="QR" className="w-52 h-52" />}
        </div>

        {/* Expiry Timer (ONLY) */}
        <div className="flex flex-col items-center">
          <div className="flex items-center gap-2 text-sm font-mono">
            <Clock className="h-4 w-4 text-primary" />
            {remaining > 0 ? (
              <span>
                Expires in{" "}
                <span className="font-bold text-primary">
                  {mm}:{String(ss).padStart(2, "0")}
                </span>
              </span>
            ) : (
              <span className="text-destructive font-semibold">EXPIRED</span>
            )}
          </div>
        </div>

        {/* Approval Stamp (ONLY) */}
        <div className="pt-4 border-t flex justify-end">
          <div
            className="relative -rotate-6 select-none rounded-md border-[3px] border-emerald-600/80 px-4 py-2 text-emerald-700"
            style={{ fontFamily: "ui-serif, Georgia, serif" }}
          >
            <div className="text-[10px] uppercase tracking-[0.2em] font-bold leading-tight">
              Approved · HOD
            </div>
            <div className="text-sm font-bold leading-tight">
              {pass.hod?.full_name ?? "Head of Department"}
            </div>
            <div className="text-[10px] font-mono leading-tight">
              {pass.approved_at
                ? `${new Date(pass.approved_at).toLocaleDateString()} ${new Date(
                    pass.approved_at,
                  ).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
                : "—"}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
