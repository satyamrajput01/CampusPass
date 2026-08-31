import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  HOD_EMAIL,
  isValidRollNumber,
  mentorEmailForRoll,
  resolveMentorIdForStudent,
  MENTOR_SRIKANTH,
  MENTOR_SHRUTHI,
  MENTOR_SHRUTHI_DISPLAY,
} from "@/lib/mentorAssignment";

const KNOWN_MENTOR_EMAILS = [MENTOR_SRIKANTH, MENTOR_SHRUTHI];
const KNOWN_HOD_EMAILS = [HOD_EMAIL];

/**
 * Securely determine the user's role based ONLY on their known email address.
 * This is the single source of truth for role assignment — never trust the client.
 */
function determineRole(email: string | null | undefined): "mentor" | "hod" | null {
  if (!email) return null;
  const normalizedEmail = email.trim().toLowerCase();
  if (KNOWN_MENTOR_EMAILS.map((e) => e.trim().toLowerCase()).includes(normalizedEmail)) {
    return "mentor";
  }
  if (KNOWN_HOD_EMAILS.map((e) => e.trim().toLowerCase()).includes(normalizedEmail)) {
    return "hod";
  }
  return null;
}

export const getMe = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let { data: profile } = await supabase
      .from("profiles")
      .select("id, full_name, email, roll_number, department, section, mentor_id, hod_id")
      .eq("id", userId)
      .maybeSingle();

    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userId);
    const roleList = (roles ?? []).map((r) => r.role);

    // ---- SECURE ROLE ENFORCEMENT ----
    // Determine the user's role ONLY from their email address, ignoring any DB role they may have.
    const assignedRole = determineRole(profile?.email);
    let finalRoles: string[];
    if (assignedRole === "mentor") {
      // This user is explicitly a mentor — strip any other elevated roles
      finalRoles = ["mentor"];
    } else if (assignedRole === "hod") {
      // This user is explicitly HOD — strip any other elevated roles
      finalRoles = ["hod"];
    } else {
      // Everyone else is a student. Strip mentor/hod if somehow set in DB.
      finalRoles = roleList.filter((r) => r !== "mentor" && r !== "hod");
      if (!finalRoles.includes("student")) {
        finalRoles.push("student");
      }
    }
    // ---- END SECURE ROLE ENFORCEMENT ----

    const isStudent = finalRoles.includes("student");

    // Validate roll number for students (only 1-90 allowed)
    if (isStudent && profile?.roll_number && !isValidRollNumber(profile.roll_number)) {
      throw new Error("Access denied: Invalid roll number. Contact administrator.");
    }

    // For students, ensure the assigned mentor and HOD IDs are always resolved from the current mentor/HOD records.
    if (isStudent && profile && profile.roll_number) {
      const resolved = await resolveMentorIdForStudent(supabaseAdmin, {
        id: profile.id,
        roll_number: profile.roll_number,
        mentor_id: profile.mentor_id,
        hod_id: profile.hod_id,
      });

      if (resolved.mentorId !== profile.mentor_id || resolved.hodId !== profile.hod_id) {
        profile = {
          ...profile,
          mentor_id: resolved.mentorId,
          hod_id: resolved.hodId,
        };
      }
    }

    let mentor: { full_name: string; email: string } | null = null;
    let hod: { full_name: string; email: string } | null = null;
    if (profile?.mentor_id) {
      const { data } = await supabase
        .from("profiles")
        .select("full_name, email")
        .eq("id", profile.mentor_id)
        .maybeSingle();
      mentor = data ?? null;
    }
    if (profile?.hod_id) {
      const { data } = await supabase
        .from("profiles")
        .select("full_name, email")
        .eq("id", profile.hod_id)
        .maybeSingle();
      hod = data ?? null;
    }

    // If the student record exists but the IDs are missing, resolve by email from roll number.
    if (isStudent && profile?.roll_number) {
      if (!mentor) {
        const mentorEmail = mentorEmailForRoll(profile.roll_number).trim();
        const { data: mentorByEmail } = await supabase
          .from("profiles")
          .select("full_name, email, id")
          .ilike("email", mentorEmail)
          .maybeSingle();
        if (mentorByEmail) {
          mentor = mentorByEmail;
          if (!profile.mentor_id) {
            await supabaseAdmin
              .from("profiles")
              .update({ mentor_id: mentorByEmail.id })
              .eq("id", profile.id);
          }
        }
      }

      if (!hod) {
        const hodEmail = HOD_EMAIL.trim();
        const { data: hodByEmail } = await supabase
          .from("profiles")
          .select("full_name, email, id")
          .ilike("email", hodEmail)
          .maybeSingle();
        if (hodByEmail) {
          hod = hodByEmail;
          if (!profile.hod_id) {
            await supabaseAdmin
              .from("profiles")
              .update({ hod_id: hodByEmail.id })
              .eq("id", profile.id);
          }
        }
      }
    }

    // Override mentor display name for Alluri Shruthi
    if (mentor?.email?.trim().toLowerCase() === MENTOR_SHRUTHI.trim().toLowerCase()) {
      mentor = { ...mentor, full_name: MENTOR_SHRUTHI_DISPLAY };
    }

    // Priority order for primary role
    const order = ["admin", "security", "hod", "mentor", "student"] as const;
    const primary = order.find((r) => finalRoles.includes(r)) ?? "student";

    return { profile, roles: finalRoles, primaryRole: primary, mentor, hod };
  });
