import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { adminImportStudents, adminListStaff } from "@/lib/admin.functions";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Upload, Download, FileSpreadsheet } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/import")({
  component: ImportStudents,
});

type Row = {
  full_name: string;
  email: string;
  roll_number: string;
  department: string;
  section?: string | null;
  mentor_email: string;
  hod_email: string;
  password?: string | null;
};

const REQUIRED = [
  "full_name",
  "email",
  "roll_number",
  "department",
  "mentor_email",
  "hod_email",
] as const;

function ImportStudents() {
  const importFn = useServerFn(adminImportStudents);
  const staffFn = useServerFn(adminListStaff);
  const { data: staff } = useQuery({
    queryKey: ["admin-staff"],
    queryFn: () => staffFn(),
  });

  const [rows, setRows] = useState<Row[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [defaultPassword, setDefaultPassword] = useState("");
  const [fileName, setFileName] = useState<string>("");

  const mutation = useMutation({
    mutationFn: (payload: { rows: Row[]; defaultPassword?: string; redirectUrl?: string }) =>
      importFn({ data: payload }),
    onSuccess: (res) => {
      const { created, skipped, errors } = res.summary;
      toast.success(`Imported ${created} students · ${skipped} skipped · ${errors} errors`);
    },
    onError: (e: Error) => toast.error(e?.message ?? "Import failed"),
  });

  function onFile(file: File) {
    setFileName(file.name);
    setRows([]);
    setParseErrors([]);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = XLSX.read(e.target?.result, { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, {
          defval: "",
        });
        const errs: string[] = [];
        const parsed: Row[] = [];
        const seenE = new Set<string>();
        const seenR = new Set<string>();
        json.forEach((raw, i) => {
          const rowNum = i + 2;
          const r: Record<string, string> = {};
          for (const k of Object.keys(raw)) {
            r[k.trim().toLowerCase().replace(/\s+/g, "_")] = String(raw[k] ?? "").trim();
          }
          for (const f of REQUIRED) {
            if (!r[f]) {
              errs.push(`Row ${rowNum}: missing ${f}`);
              return;
            }
          }
          const email = r.email.toLowerCase();
          const roll = r.roll_number;
          if (seenE.has(email)) {
            errs.push(`Row ${rowNum}: duplicate email ${email}`);
            return;
          }
          if (seenR.has(roll.toLowerCase())) {
            errs.push(`Row ${rowNum}: duplicate roll ${roll}`);
            return;
          }
          seenE.add(email);
          seenR.add(roll.toLowerCase());
          parsed.push({
            full_name: r.full_name,
            email,
            roll_number: roll,
            department: r.department,
            section: r.section || null,
            mentor_email: r.mentor_email.toLowerCase(),
            hod_email: r.hod_email.toLowerCase(),
            password: r.password || null,
          });
        });
        setRows(parsed);
        setParseErrors(errs);
        if (parsed.length === 0 && errs.length === 0) {
          toast.error("No data rows found in the file");
        }
      } catch (err: unknown) {
        toast.error(`Failed to parse file: ${err instanceof Error ? err.message : String(err)}`);
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function downloadTemplate() {
    const headers = [
      "full_name",
      "email",
      "roll_number",
      "department",
      "section",
      "mentor_email",
      "hod_email",
      "password",
    ];
    const sample = [
      [
        "Jane Doe",
        "2411CS060001@mallareddyuniversity.ac.in",
        "2411CS060001",
        "ARVR",
        "Alpha",
        staff?.mentors?.[0]?.email ?? "mentor@mallareddyuniversity.ac.in",
        staff?.hods?.[0]?.email ?? "hod@mallareddyuniversity.ac.in",
        "",
      ],
    ];
    const ws = XLSX.utils.aoa_to_sheet([headers, ...sample]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Students");
    XLSX.writeFile(wb, "students-import-template.xlsx");
  }

  const lastResults = mutation.data?.results;

  const canSubmit = useMemo(() => rows.length > 0 && parseErrors.length === 0, [rows, parseErrors]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Import Students"
        subtitle="Upload an Excel file to bulk create student accounts."
      />

      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-medium">Excel template</div>
            <p className="text-xs text-muted-foreground">
              Columns: full_name, email, roll_number, department, section, mentor_email, hod_email,
              password (optional)
            </p>
          </div>
          <Button variant="outline" onClick={downloadTemplate}>
            <Download className="h-4 w-4 mr-2" />
            Download template
          </Button>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="file">Excel file (.xlsx)</Label>
            <Input
              id="file"
              type="file"
              accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onFile(f);
              }}
            />
            {fileName && (
              <div className="text-xs text-muted-foreground flex items-center gap-1">
                <FileSpreadsheet className="h-3 w-3" /> {fileName}
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pw">Default password (optional)</Label>
            <Input
              id="pw"
              type="text"
              placeholder="Leave blank to auto-generate secure password"
              value={defaultPassword}
              onChange={(e) => setDefaultPassword(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Students can also use "Forgot password" on login to set their own.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t">
          <div className="text-sm text-muted-foreground">
            {rows.length} valid rows
            {parseErrors.length > 0 && (
              <span className="text-destructive ml-2">· {parseErrors.length} errors</span>
            )}
          </div>
          <Button
            disabled={!canSubmit || mutation.isPending}
            onClick={() =>
              mutation.mutate({
                rows,
                defaultPassword: defaultPassword || undefined,
                redirectUrl: `${window.location.origin}/reset-password`,
              })
            }
          >
            <Upload className="h-4 w-4 mr-2" />
            {mutation.isPending ? "Importing…" : `Import ${rows.length}`}
          </Button>
        </div>
      </Card>

      {(staff?.mentors?.length ?? 0) + (staff?.hods?.length ?? 0) > 0 && (
        <Card className="p-6">
          <div className="text-sm font-medium mb-2">Available staff emails</div>
          <div className="grid md:grid-cols-2 gap-4 text-xs">
            <div>
              <div className="uppercase tracking-wider text-muted-foreground mb-1">Mentors</div>
              <ul className="space-y-0.5">
                {staff?.mentors?.map((m) => (
                  <li key={m.id} className="font-mono">
                    {m.email} <span className="text-muted-foreground">— {m.full_name}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <div className="uppercase tracking-wider text-muted-foreground mb-1">HODs</div>
              <ul className="space-y-0.5">
                {staff?.hods?.map((h) => (
                  <li key={h.id} className="font-mono">
                    {h.email} <span className="text-muted-foreground">— {h.full_name}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>
      )}

      {parseErrors.length > 0 && (
        <Card className="p-6 border-destructive/40">
          <div className="text-sm font-medium text-destructive mb-2">Parse errors</div>
          <ul className="text-xs space-y-1 max-h-48 overflow-auto">
            {parseErrors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </Card>
      )}

      {rows.length > 0 && (
        <Card className="p-0 overflow-hidden">
          <div className="px-4 py-3 border-b text-sm font-medium">Preview ({rows.length})</div>
          <div className="overflow-auto max-h-96">
            <table className="w-full text-xs">
              <thead className="bg-muted/50 sticky top-0">
                <tr>
                  <th className="text-left p-2">Roll</th>
                  <th className="text-left p-2">Name</th>
                  <th className="text-left p-2">Email</th>
                  <th className="text-left p-2">Dept</th>
                  <th className="text-left p-2">Mentor</th>
                  <th className="text-left p-2">HOD</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.slice(0, 200).map((r, i) => (
                  <tr key={i}>
                    <td className="p-2 font-mono">{r.roll_number}</td>
                    <td className="p-2">{r.full_name}</td>
                    <td className="p-2 text-muted-foreground">{r.email}</td>
                    <td className="p-2">
                      {r.department}
                      {r.section ? ` · ${r.section}` : ""}
                    </td>
                    <td className="p-2 text-muted-foreground">{r.mentor_email}</td>
                    <td className="p-2 text-muted-foreground">{r.hod_email}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {lastResults && (
        <Card className="p-0 overflow-hidden">
          <div className="px-4 py-3 border-b text-sm font-medium flex items-center justify-between">
            <span>Import results</span>
            <span className="text-xs text-muted-foreground">
              Copy temp passwords and share with students, or forward recovery links.
            </span>
          </div>
          <div className="overflow-auto max-h-96">
            <table className="w-full text-xs">
              <thead className="bg-muted/50 sticky top-0">
                <tr>
                  <th className="text-left p-2">Row</th>
                  <th className="text-left p-2">Email</th>
                  <th className="text-left p-2">Status</th>
                  <th className="text-left p-2">Temp Password</th>
                  <th className="text-left p-2">Recovery Link</th>
                  <th className="text-left p-2">Message</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {lastResults.map((r, i) => (
                  <tr key={i}>
                    <td className="p-2">{r.row}</td>
                    <td className="p-2 font-mono">{r.email}</td>
                    <td className="p-2">
                      <span
                        className={
                          r.status === "created"
                            ? "text-green-600 font-medium"
                            : r.status === "error"
                              ? "text-red-600 font-medium"
                              : "text-gray-500"
                        }
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="p-2 font-mono">
                      {r.tempPassword ? <span className="select-all">{r.tempPassword}</span> : "—"}
                    </td>
                    <td className="p-2">
                      {r.recoveryLink ? (
                        <a
                          href={r.recoveryLink}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-600 hover:underline truncate max-w-[200px] inline-block"
                          title={r.recoveryLink}
                        >
                          Open link
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="p-2 text-muted-foreground">{r.message ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
