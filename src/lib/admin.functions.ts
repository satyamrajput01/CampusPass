import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ALLOWED_EMAIL_DOMAIN } from "@/lib/constants";

const StudentRow = z.object({
  full_name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().email().max(255),
  roll_number: z.string().trim().min(1).max(50),
  department: z.string().trim().min(1).max(80),
  section: z.string().trim().max(40).optional().nullable(),
  mentor_email: z.string().trim().toLowerCase().email().max(255),
  hod_email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().min(6).max(72).optional().nullable(),
});

export const adminImportStudents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        rows: z.array(StudentRow).min(1).max(1000),
        defaultPassword: z.string().min(6).max(72).optional().nullable(),
        redirectUrl: z.string().url().optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    // verify admin
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    type Result = {
      row: number;
      email: string;
      roll_number: string;
      status: "created" | "skipped" | "error";
      tempPassword?: string;
      recoveryLink?: string;
      message?: string;
    };
    const results: Result[] = [];

    // pre-fetch existing
    const { data: existingProfiles } = await supabaseAdmin
      .from("profiles")
      .select("id, email, roll_number");
    const emailToId = new Map<string, string>();
    const rollToId = new Map<string, string>();
    for (const p of existingProfiles ?? []) {
      if (p.email) emailToId.set(p.email.toLowerCase(), p.id);
      if (p.roll_number) rollToId.set(p.roll_number.toLowerCase(), p.id);
    }

    // dedupe within the file
    const seenEmails = new Set<string>();
    const seenRolls = new Set<string>();

    for (let i = 0; i < data.rows.length; i++) {
      const r = data.rows[i];
      const rowNum = i + 2; // header is row 1 in the sheet
      try {
        if (!r.email.endsWith(ALLOWED_EMAIL_DOMAIN)) {
          throw new Error(`Email must end with ${ALLOWED_EMAIL_DOMAIN}`);
        }
        if (seenEmails.has(r.email)) throw new Error("Duplicate email in file");
        if (seenRolls.has(r.roll_number.toLowerCase()))
          throw new Error("Duplicate roll number in file");
        seenEmails.add(r.email);
        seenRolls.add(r.roll_number.toLowerCase());

        if (emailToId.has(r.email)) {
          results.push({
            row: rowNum,
            email: r.email,
            roll_number: r.roll_number,
            status: "skipped",
            message: "Email already exists",
          });
          continue;
        }
        if (rollToId.has(r.roll_number.toLowerCase())) {
          results.push({
            row: rowNum,
            email: r.email,
            roll_number: r.roll_number,
            status: "skipped",
            message: "Roll number already exists",
          });
          continue;
        }

        // lookup mentor & hod
        const { data: mentor } = await supabaseAdmin
          .from("profiles")
          .select("id")
          .eq("email", r.mentor_email)
          .maybeSingle();
        if (!mentor) throw new Error(`Mentor not found: ${r.mentor_email}`);
        const { data: mentorRole } = await supabaseAdmin
          .from("user_roles")
          .select("role")
          .eq("user_id", mentor.id)
          .eq("role", "mentor")
          .maybeSingle();
        if (!mentorRole) throw new Error(`${r.mentor_email} is not a mentor`);

        const { data: hod } = await supabaseAdmin
          .from("profiles")
          .select("id")
          .eq("email", r.hod_email)
          .maybeSingle();
        if (!hod) throw new Error(`HOD not found: ${r.hod_email}`);
        const { data: hodRole } = await supabaseAdmin
          .from("user_roles")
          .select("role")
          .eq("user_id", hod.id)
          .eq("role", "hod")
          .maybeSingle();
        if (!hodRole) throw new Error(`${r.hod_email} is not an HOD`);

        const tempPassword =
          r.password ||
          data.defaultPassword ||
          Array.from({ length: 10 }, () =>
            "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*".charAt(
              Math.floor(Math.random() * 72),
            ),
          ).join("");

        const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
          email: r.email,
          password: tempPassword,
          email_confirm: true,
          user_metadata: { full_name: r.full_name },
        });
        if (createErr || !created.user)
          throw new Error(createErr?.message ?? "Failed to create user");

        // Generate a password-reset link so the student can set their own password
        let recoveryLink = "";
        try {
          const { data: linkData } = await supabaseAdmin.auth.admin.generateLink({
            type: "recovery",
            email: r.email,
            options: data.redirectUrl ? { redirectTo: data.redirectUrl } : undefined,
          });
          if (linkData?.properties?.action_link) {
            recoveryLink = linkData.properties.action_link;
          }
        } catch {
          recoveryLink = "";
        }

        const uid = created.user.id;
        const { error: profErr } = await supabaseAdmin.from("profiles").insert({
          id: uid,
          full_name: r.full_name,
          email: r.email,
          roll_number: r.roll_number,
          department: r.department,
          section: r.section ?? null,
          mentor_id: mentor.id,
          hod_id: hod.id,
        });
        if (profErr) {
          // rollback auth user
          await supabaseAdmin.auth.admin.deleteUser(uid);
          throw new Error(profErr.message);
        }

        const { error: roleErr } = await supabaseAdmin
          .from("user_roles")
          .insert({ user_id: uid, role: "student" });
        if (roleErr) throw new Error(roleErr.message);

        results.push({
          row: rowNum,
          email: r.email,
          roll_number: r.roll_number,
          status: "created",
          tempPassword,
          recoveryLink,
        });
      } catch (e: unknown) {
        const message = e instanceof Error ? e.message : String(e);
        results.push({
          row: rowNum,
          email: r.email,
          roll_number: r.roll_number,
          status: "error",
          message,
        });
      }
    }

    const summary = {
      total: results.length,
      created: results.filter((r) => r.status === "created").length,
      skipped: results.filter((r) => r.status === "skipped").length,
      errors: results.filter((r) => r.status === "error").length,
    };
    return { summary, results };
  });

export const adminListStaff = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: roles } = await supabaseAdmin
      .from("user_roles")
      .select("user_id, role")
      .in("role", ["mentor", "hod"]);
    const ids = Array.from(new Set((roles ?? []).map((r) => r.user_id)));
    if (ids.length === 0) return { mentors: [], hods: [] };
    const { data: profs } = await supabaseAdmin
      .from("profiles")
      .select("id, full_name, email, department")
      .in("id", ids);
    const byId = new Map((profs ?? []).map((p) => [p.id, p]));
    type StaffProfile = NonNullable<typeof profs>[number];
    const mentors: StaffProfile[] = [];
    const hods: StaffProfile[] = [];
    for (const r of roles ?? []) {
      const p = byId.get(r.user_id);
      if (!p) continue;
      if (r.role === "mentor") mentors.push(p);
      else if (r.role === "hod") hods.push(p);
    }
    return { mentors, hods };
  });
