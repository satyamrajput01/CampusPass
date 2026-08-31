import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { ALLOWED_EMAIL_DOMAIN } from "@/lib/constants";
import {
  MENTOR_SRIKANTH,
  MENTOR_SHRUTHI,
  HOD_EMAIL,
  isValidRollNumber,
  mentorEmailForRoll,
} from "@/lib/mentorAssignment";

const DEFAULT_DEPARTMENT = "ARVR";
const ALLOWED_MENTOR_EMAILS = [MENTOR_SRIKANTH, MENTOR_SHRUTHI];
const ALLOWED_HOD_EMAILS = [HOD_EMAIL];

function signupError(message: string) {
  return { ok: false as const, message };
}

function normalizeIndianPhone(value: string) {
  return value.replace(/[^0-9]/g, "").replace(/^0+/, "");
}

function isValidIndianPhone(value: string) {
  const normalized = normalizeIndianPhone(value);
  return /^([6-9]\d{9})$/.test(normalized);
}

export const studentSelfSignup = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        full_name: z.string().trim().min(2).max(120),
        email: z.string().trim().toLowerCase().email().max(255),
        password: z.string().min(8).max(72),
        roll_number: z.string().trim().min(3).max(50),
        section: z.string().trim().max(40).optional().nullable(),
        parent_name: z.string().trim().min(2).max(120),
        parent_mobile: z
          .string()
          .trim()
          .min(10)
          .max(20)
          .refine(isValidIndianPhone, { message: "Invalid Indian mobile number" }),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    if (!data.email.endsWith(ALLOWED_EMAIL_DOMAIN)) {
      return signupError(`Email must end with ${ALLOWED_EMAIL_DOMAIN}`);
    }

    if (!data.roll_number || data.roll_number.trim().length < 3) {
      return signupError("Roll number is required");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // duplicate checks
    const { data: byEmail } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("email", data.email)
      .maybeSingle();
    if (byEmail)
      return signupError(
        "An account already exists for this email. Sign in, or use Forgot password to set a new password.",
      );

    const { data: byRoll } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("roll_number", data.roll_number)
      .maybeSingle();
    if (byRoll)
      return signupError(
        "This roll number is already registered. Sign in, or use Forgot password to set a new password.",
      );

    let mentorId: string | null = null;
    let hodId: string | null = null;
    let mentorEmail: string | null = null;
    const isDev = process.env.NODE_ENV === "development";

    mentorEmail = mentorEmailForRoll(data.roll_number);
    const { data: mentor } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("email", mentorEmail)
      .maybeSingle();

    // In development mode, skip mentor requirement check
    if (!mentor && !isDev)
      return signupError("Your mentor hasn't signed up yet. Ask them to register first.");
    if (mentor) mentorId = mentor.id;

    const { data: hod } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("email", HOD_EMAIL)
      .maybeSingle();

    // In development mode, skip HOD requirement check
    if (!hod && !isDev)
      return signupError("HOD hasn't signed up yet. Ask the HOD to register first.");
    if (hod) hodId = hod.id;

    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.full_name },
    });
    if (createErr || !created.user) {
      const message = createErr?.message?.toLowerCase().includes("already")
        ? "An account already exists for this email. Sign in, or use Forgot password to set a new password."
        : (createErr?.message ?? "Failed to create account");
      return signupError(message);
    }

    const uid = created.user.id;
    const { error: profErr } = await supabaseAdmin.from("profiles").insert({
      id: uid,
      full_name: data.full_name,
      email: data.email,
      roll_number: data.roll_number,
      department: DEFAULT_DEPARTMENT,
      section: data.section ?? null,
      mentor_id: mentorId,
      hod_id: hodId,
      parent_name: data.parent_name,
      parent_mobile: normalizeIndianPhone(data.parent_mobile),
    });
    if (profErr) {
      await supabaseAdmin.auth.admin.deleteUser(uid);
      throw new Error(profErr.message);
    }

    const { error: roleErr } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: uid, role: "student" });
    if (roleErr) {
      await supabaseAdmin.auth.admin.deleteUser(uid);
      throw new Error(roleErr.message);
    }

    return { ok: true, role: "student", mentorEmail };
  });

/**
 * Mentor self-signup — only allowed for specific known emails.
 * Returns 403 Forbidden for unauthorized users.
 */
export const mentorSelfSignup = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        full_name: z.string().trim().min(2).max(120),
        email: z.string().trim().toLowerCase().email().max(255),
        password: z.string().min(8).max(72),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    if (!data.email.endsWith(ALLOWED_EMAIL_DOMAIN)) {
      return signupError(`Email must end with ${ALLOWED_EMAIL_DOMAIN}`);
    }

    // Validate that this email is authorized to be a mentor
    if (!ALLOWED_MENTOR_EMAILS.includes(data.email)) {
      return {
        ok: false as const,
        statusCode: 403,
        message: "You are not authorized to register as a Mentor.",
      };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Check if mentor account already exists with this email
    const { data: existing } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("email", data.email)
      .maybeSingle();
    if (existing) {
      return signupError("Mentor account already exists. Please sign in.");
    }

    // Check if mentor role already exists for this user (edge case)
    const { data: existingRole } = await supabaseAdmin
      .from("user_roles")
      .select("user_id, role")
      .eq("role", "mentor")
      .in(
        "user_id",
        (await supabaseAdmin.from("profiles").select("id").eq("email", data.email)).data?.map(
          (p) => p.id,
        ) ?? [],
      );
    if (existingRole && existingRole.length > 0) {
      return signupError("Mentor account already exists. Please sign in.");
    }

    // Create the auth user
    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.full_name },
    });
    if (createErr || !created.user) {
      const message = createErr?.message?.toLowerCase().includes("already")
        ? "An account already exists for this email. Sign in, or use Forgot password to set a new password."
        : (createErr?.message ?? "Failed to create account");
      return signupError(message);
    }

    const uid = created.user.id;

    // Create profile
    const { error: profErr } = await supabaseAdmin.from("profiles").insert({
      id: uid,
      full_name: data.full_name,
      email: data.email,
      roll_number: null,
      department: DEFAULT_DEPARTMENT,
      section: null,
      mentor_id: null,
      hod_id: null,
    });
    if (profErr) {
      await supabaseAdmin.auth.admin.deleteUser(uid);
      throw new Error(profErr.message);
    }

    // Assign mentor role
    const { error: roleErr } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: uid, role: "mentor" });
    if (roleErr) {
      await supabaseAdmin.from("profiles").delete().eq("id", uid);
      await supabaseAdmin.auth.admin.deleteUser(uid);
      throw new Error(roleErr.message);
    }

    return { ok: true, role: "mentor" };
  });

/**
 * HOD self-signup — only allowed for the specific known HOD email.
 * Returns 403 Forbidden for unauthorized users.
 */
export const hodSelfSignup = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        full_name: z.string().trim().min(2).max(120),
        email: z.string().trim().toLowerCase().email().max(255),
        password: z.string().min(8).max(72),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    if (!data.email.endsWith(ALLOWED_EMAIL_DOMAIN)) {
      return signupError(`Email must end with ${ALLOWED_EMAIL_DOMAIN}`);
    }

    // Validate that this email is authorized to be HOD
    if (!ALLOWED_HOD_EMAILS.includes(data.email)) {
      return {
        ok: false as const,
        statusCode: 403,
        message: "You are not authorized to register as HOD.",
      };
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Check if HOD account already exists with this email
    const { data: existing } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("email", data.email)
      .maybeSingle();
    if (existing) {
      return signupError("HOD account already exists. Please sign in.");
    }

    // Create the auth user
    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.full_name },
    });
    if (createErr || !created.user) {
      const message = createErr?.message?.toLowerCase().includes("already")
        ? "An account already exists for this email. Sign in, or use Forgot password to set a new password."
        : (createErr?.message ?? "Failed to create account");
      return signupError(message);
    }

    const uid = created.user.id;

    // Create profile
    const { error: profErr } = await supabaseAdmin.from("profiles").insert({
      id: uid,
      full_name: data.full_name,
      email: data.email,
      roll_number: null,
      department: DEFAULT_DEPARTMENT,
      section: null,
      mentor_id: null,
      hod_id: null,
    });
    if (profErr) {
      await supabaseAdmin.auth.admin.deleteUser(uid);
      throw new Error(profErr.message);
    }

    // Assign HOD role
    const { error: roleErr } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: uid, role: "hod" });
    if (roleErr) {
      await supabaseAdmin.from("profiles").delete().eq("id", uid);
      await supabaseAdmin.auth.admin.deleteUser(uid);
      throw new Error(roleErr.message);
    }

    return { ok: true, role: "hod" };
  });
