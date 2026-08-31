import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PASS_DURATION_MIN } from "@/lib/constants";
import {
  resolveMentorIdForStudent,
  isValidRollNumber,
  MENTOR_SRIKANTH,
  MENTOR_SHRUTHI,
  HOD_EMAIL,
} from "@/lib/mentorAssignment";

const KNOWN_MENTOR_EMAILS = [MENTOR_SRIKANTH, MENTOR_SHRUTHI];
const KNOWN_HOD_EMAILS = [HOD_EMAIL];

type Db = SupabaseClient<Database>;

/**
 * Server-side role authorization check.
 * Uses the admin client (bypasses RLS) to verify the user's actual role in the database,
 * then cross-references against the email-based whitelist.
 * Never trusts the client-reported role.
 */
async function requireRole(userId: string, requiredRole: string): Promise<void> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("email")
    .eq("id", userId)
    .maybeSingle();

  if (!profile?.email) throw new Error("Unauthorized: profile not found");

  const normalizedEmail = profile.email.trim().toLowerCase();

  // Determine the user's actual role based on email whitelist
  const isKnownMentor = KNOWN_MENTOR_EMAILS.map((e) => e.trim().toLowerCase()).includes(
    normalizedEmail,
  );
  const isKnownHod = KNOWN_HOD_EMAILS.map((e) => e.trim().toLowerCase()).includes(normalizedEmail);

  if (requiredRole === "mentor" && !isKnownMentor) {
    throw new Error("Forbidden: you are not authorized as a Mentor");
  }
  if (requiredRole === "hod" && !isKnownHod) {
    throw new Error("Forbidden: you are not authorized as HOD");
  }
  // For student, check they're NOT known mentor/hod
  if (requiredRole === "student" && (isKnownMentor || isKnownHod)) {
    throw new Error("Forbidden: staff accounts cannot submit student requests");
  }
}

async function addTimeline(
  supabase: Db,
  request_id: string,
  event: string,
  actor_id: string | null,
  actor_name: string | null,
  note?: string,
) {
  await supabase
    .from("request_timeline")
    .insert({ request_id, event, actor_id, actor_name, note: note ?? null });
}

type NotificationType =
  | "pass_applied"
  | "mentor_approved"
  | "mentor_forwarded"
  | "mentor_rejected"
  | "hod_approved"
  | "hod_rejected"
  | "pass_expired"
  | "system";

// Extends base notification insert with V2 schema fields not yet in Database types.
// `type` and `related_outpass_id` come from the migration
// `20260625000000_notifications_add_fields.sql` but the type generator hasn't been
// re-run, so we widen the Insert type manually.
type NotificationInsertV2 = Database["public"]["Tables"]["notifications"]["Insert"] & {
  type: string;
  related_outpass_id: string | null;
};

// New-schema notification writer (Phase 2)
async function notifyV2(
  supabase: Db,
  params: {
    user_id: string;
    title: string;
    message: string;
    type: NotificationType;
    related_outpass_id?: string | null;
  },
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const payload: NotificationInsertV2 = {
    user_id: params.user_id,
    title: params.title,
    message: params.message,
    type: params.type,
    related_outpass_id: params.related_outpass_id ?? null,
    is_read: false,
    // backward compatibility
    body: params.message,
    read: false,
  };

  console.log("[NOTIFICATION DEBUG] Payload:", payload);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- supabase-js types don't include V2 columns `type` / `related_outpass_id`
  const insertResult = await (supabaseAdmin.from("notifications") as any).insert(payload).select();

  if (insertResult.error) {
    const errorText = String(
      insertResult.error.message || insertResult.error.details || insertResult.error.code || "",
    );
    // Fallback for older DB schemas that don't yet have message/type/is_read/related_outpass_id.
    if (
      errorText.includes("message") ||
      errorText.includes("type") ||
      errorText.includes("related_outpass_id") ||
      errorText.includes("is_read")
    ) {
      const legacyPayload: Database["public"]["Tables"]["notifications"]["Insert"] = {
        user_id: params.user_id,
        title: params.title,
        body: params.message,
        read: false,
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- supabase-js typed against generated types; fallback uses base Insert which is supported
      const legacyInsert = await (supabaseAdmin.from("notifications") as any)
        .insert(legacyPayload)
        .select();
      console.log("[NOTIFICATION FALLBACK]");
      console.log("[NOTIFICATION INSERT RESULT]", {
        data: legacyInsert.data,
        error: legacyInsert.error,
      });
      if (legacyInsert.error) {
        console.error("[NOTIFICATION INSERT LEGACY FAILED]", legacyInsert.error);
      }
      return;
    }
    console.error("[NOTIFICATION INSERT FAILED]", insertResult.error);
    return;
  }

  console.log("[NOTIFICATION INSERT RESULT]", {
    data: insertResult.data,
    error: insertResult.error,
  });
}

// Backward-compatible helper: keeps existing callsites compiling
async function notify(supabase: Db, user_id: string, title: string, body?: string) {
  await notifyV2(supabase, {
    user_id,
    title,
    message: body ?? "",
    type: "system",
    related_outpass_id: null,
  });
}

function randomToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function generatePassId() {
  const t = Date.now().toString(36).toUpperCase();
  const r = Math.floor(Math.random() * 0xffff)
    .toString(16)
    .toUpperCase()
    .padStart(4, "0");
  return `CP-${t}-${r}`;
}

// ---- STUDENT ----

export const submitOutpass = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        reason: z.string().trim().min(3).max(500),
        category: z.enum(["emergency", "medical", "personal", "academic", "other"]),
        exit_date: z.string().min(8).max(20),
        exit_time: z.string().min(4).max(10),
        expected_return: z.string().optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    // Verify the caller is a student (not mentor/hod)
    await requireRole(userId, "student");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: prof } = await supabaseAdmin
      .from("profiles")
      .select("id, email, full_name, roll_number, department, section, mentor_id, hod_id")
      .eq("id", userId)
      .maybeSingle();
    if (!prof) throw new Error("Profile not found.");

    // Validate roll number for students (only 1-90 allowed)
    if (prof.roll_number && !isValidRollNumber(prof.roll_number)) {
      throw new Error("Invalid roll number. Cannot submit outpass request.");
    }

    const resolved = await resolveMentorIdForStudent(supabaseAdmin, {
      id: prof.id,
      roll_number: prof.roll_number,
      mentor_id: prof.mentor_id,
      hod_id: prof.hod_id,
    });

    let mentorId = resolved.mentorId;
    let hodId = resolved.hodId;

    if (!mentorId || !hodId) {
      throw new Error("Mentor / HOD not assigned. Contact admin.");
    }
    const studentEmail =
      typeof context.claims?.email === "string" && context.claims.email.trim()
        ? context.claims.email.trim()
        : (prof.email ?? "");

    const { data: inserted, error } = await supabase
      .from("outpass_requests")
      .insert({
        student_id: userId,
        student_email: studentEmail,
        mentor_id: mentorId,
        hod_id: hodId,
        reason: data.reason,
        category: data.category,
        exit_date: data.exit_date,
        exit_time: data.exit_time,
        expected_return: data.expected_return || null,
        status: "PENDING_MENTOR",
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    await addTimeline(supabase, inserted.id, "Request Submitted", userId, prof.full_name);

    const studentMeta = {
      name: prof.full_name,
      roll: prof.roll_number ?? null,
      department: prof.department ?? null,
      section: prof.section ?? null,
    };

    // 1) Student submits outpass → create Mentor notification (exact spec)
    console.log("[NOTIFICATION DEBUG] About to notify", {
      targetUser: prof.mentor_id,
      title: "New Outpass Request",
      type: "pass_applied",
    });

    await notifyV2(supabase, {
      user_id: mentorId,
      title: "📄 New Outpass Request",
      message: `Student **${studentMeta.name} (${studentMeta.roll ?? ""})**\nDepartment: ${studentMeta.department ?? ""}\nSection: ${studentMeta.section ?? ""}\n\nhas applied for an Outpass.\n\nReason:\n${data.reason}\n\nOut Time:\n${data.exit_time}\n\nReturn Time:\n${data.expected_return ?? ""}`,
      type: "pass_applied",
      related_outpass_id: inserted.id ?? null,
    });

    // Legacy in-app notification to student (do not break existing UI)
    await notify(
      supabase,
      userId,
      "Request Submitted",
      "Your outpass request has been sent to your mentor.",
    );

    return { id: inserted.id };
  });

export const listMyRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    // lazy expire (students cannot update via RLS, use admin client scoped to this user)
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("outpass_requests")
      .update({ status: "EXPIRED" })
      .eq("student_id", userId)
      .eq("status", "ACTIVE")
      .lt("expires_at", new Date().toISOString());
    const { data } = await supabase
      .from("outpass_requests")
      .select("*")
      .eq("student_id", userId)
      .order("created_at", { ascending: false });
    return data ?? [];
  });

export const getMyActivePass = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("outpass_requests")
      .update({ status: "EXPIRED" })
      .eq("student_id", userId)
      .eq("status", "ACTIVE")
      .lt("expires_at", new Date().toISOString());
    const { data } = await supabase
      .from("outpass_requests")
      .select("*")
      .eq("student_id", userId)
      .eq("status", "ACTIVE")
      .gt("expires_at", new Date().toISOString())
      .order("approved_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!data) return null;
    const { data: hod } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", data.hod_id)
      .maybeSingle();
    return {
      pass_id: data.pass_id,
      secure_token: data.secure_token,
      approved_at: data.approved_at,
      expires_at: data.expires_at,
      status: data.status,
      hod,
    };
  });

export const getRequestDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: r } = await supabase
      .from("outpass_requests")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (!r) return null;
    const { data: student } = await supabase
      .from("profiles")
      .select("full_name, roll_number, department, section, email, student_mobile, parent_mobile")
      .eq("id", r.student_id)
      .maybeSingle();
    const { data: mentor } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", r.mentor_id)
      .maybeSingle();
    const { data: hod } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", r.hod_id)
      .maybeSingle();
    const { data: timeline } = await supabase
      .from("request_timeline")
      .select("*")
      .eq("request_id", data.id)
      .order("created_at", { ascending: true });
    return { ...r, student, mentor, hod, timeline: timeline ?? [] };
  });

// ---- MENTOR ----
export const listMentorQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    // Verify the caller is a mentor
    await requireRole(userId, "mentor");
    const { data } = await supabase
      .from("outpass_requests")
      .select(
        "*, student:profiles!outpass_requests_student_id_fkey(full_name, roll_number, department, section, student_mobile, parent_mobile)",
      )
      .eq("mentor_id", userId)
      .order("created_at", { ascending: false });
    // emergency + pending first
    return (data ?? []).sort((a, b) => {
      const aP = a.status === "PENDING_MENTOR" ? 0 : 1;
      const bP = b.status === "PENDING_MENTOR" ? 0 : 1;
      if (aP !== bP) return aP - bP;
      const aE = a.category === "emergency" ? 0 : 1;
      const bE = b.category === "emergency" ? 0 : 1;
      return aE - bE;
    });
  });

export const mentorDecision = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        request_id: z.string().uuid(),
        decision: z.enum(["approve", "reject"]),
        remarks: z.string().max(500).optional().nullable(),
        parent_contact_status: z.string().max(100).optional().nullable(),
        parent_contact_time: z.string().optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    // Verify the caller is a mentor
    await requireRole(userId, "mentor");
    const { data: req } = await supabase
      .from("outpass_requests")
      .select("*")
      .eq("id", data.request_id)
      .maybeSingle();
    if (!req || req.mentor_id !== userId) throw new Error("Not authorized");
    if (req.status !== "PENDING_MENTOR")
      throw new Error("Request is no longer pending mentor approval");
    const { data: me } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", userId)
      .maybeSingle();

    if (data.decision === "approve") {
      if (!data.parent_contact_status || !data.parent_contact_time) {
        throw new Error("Parent contact status and time are required to approve.");
      }
      await supabase
        .from("outpass_requests")
        .update({
          status: "PENDING_HOD",
          mentor_remarks: data.remarks ?? null,
          parent_contact_status: data.parent_contact_status,
          parent_contact_time: new Date(data.parent_contact_time).toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", data.request_id);
      await addTimeline(
        supabase,
        data.request_id,
        "Mentor Approved",
        userId,
        me?.full_name ?? null,
        data.remarks ?? undefined,
      );
      await addTimeline(
        supabase,
        data.request_id,
        "Forwarded to HOD",
        userId,
        me?.full_name ?? null,
      );
      // 2) Mentor approves → Student notification (exact spec)
      console.log("[NOTIFICATION DEBUG] About to notify", {
        targetUser: req.student_id,
        title: "Mentor Approved Your Request",
        type: "mentor_approved",
      });

      await notifyV2(supabase, {
        user_id: req.student_id,
        title: "✅ Mentor Approved",
        message:
          "Your Outpass request has been approved by your Mentor.\n\nIt has now been forwarded to the HOD.",
        type: "mentor_approved",
        related_outpass_id: data.request_id,
      });

      // 3) Mentor approves → HOD notification (exact spec)
      const { data: studentForMentorApproval } = await supabase
        .from("profiles")
        .select("full_name, roll_number, department, section")
        .eq("id", req.student_id)
        .maybeSingle();

      console.log("[NOTIFICATION DEBUG] About to notify", {
        targetUser: req.hod_id,
        title: "Outpass Awaiting Approval",
        type: "mentor_forwarded",
      });

      await notifyV2(supabase, {
        user_id: req.hod_id,
        title: "📋 Outpass Awaiting Approval",
        message: `Mentor approved an Outpass request.\n\nStudent:\n${studentForMentorApproval?.full_name ?? ""}\nRoll Number:\n${studentForMentorApproval?.roll_number ?? ""}\nDepartment:\n${studentForMentorApproval?.department ?? ""}\nSection:\n${studentForMentorApproval?.section ?? ""}\n\nReason:\n${data.remarks ?? ""}\n\nPlease review this request.`,
        type: "mentor_forwarded",
        related_outpass_id: data.request_id,
      });
    } else {
      if (!data.remarks) throw new Error("Remarks required to reject");
      await supabase
        .from("outpass_requests")
        .update({
          status: "REJECTED_BY_MENTOR",
          mentor_remarks: data.remarks,
          updated_at: new Date().toISOString(),
        })
        .eq("id", data.request_id);
      await addTimeline(
        supabase,
        data.request_id,
        "Mentor Rejected",
        userId,
        me?.full_name ?? null,
        data.remarks,
      );
      // 4) Mentor rejects → Student notification (exact spec)
      console.log("[NOTIFICATION DEBUG] About to notify", {
        targetUser: req.student_id,
        title: "Outpass Rejected",
        type: "mentor_rejected",
      });

      await notifyV2(supabase, {
        user_id: req.student_id,
        title: "❌ Mentor Rejected",
        message: `Your Outpass request has been rejected by your Mentor.${data.remarks ? `\n\nReason:\n${data.remarks}` : ""}`,
        type: "mentor_rejected",
        related_outpass_id: req.id ?? data.request_id,
      });
    }
    return { ok: true };
  });

// ---- HOD ----
export const listHodQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    // Verify the caller is an HOD
    await requireRole(userId, "hod");
    const { data } = await supabase
      .from("outpass_requests")
      .select(
        "*, student:profiles!outpass_requests_student_id_fkey(full_name, roll_number, department, section), mentor:profiles!outpass_requests_mentor_id_fkey(full_name)",
      )
      .eq("hod_id", userId)
      .order("created_at", { ascending: false });
    return (data ?? []).sort((a, b) => {
      const aP = a.status === "PENDING_HOD" ? 0 : 1;
      const bP = b.status === "PENDING_HOD" ? 0 : 1;
      if (aP !== bP) return aP - bP;
      const aE = a.category === "emergency" ? 0 : 1;
      const bE = b.category === "emergency" ? 0 : 1;
      return aE - bE;
    });
  });

export const hodDecision = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        request_id: z.string().uuid(),
        decision: z.enum(["approve", "reject"]),
        remarks: z.string().max(500).optional().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    // Verify the caller is an HOD
    await requireRole(userId, "hod");
    const { data: req } = await supabase
      .from("outpass_requests")
      .select("*")
      .eq("id", data.request_id)
      .maybeSingle();
    if (!req || req.hod_id !== userId) throw new Error("Not authorized");
    if (req.status !== "PENDING_HOD") throw new Error("Request is not pending HOD approval");

    const { data: me } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", userId)
      .maybeSingle();

    if (data.decision === "approve") {
      const now = new Date();
      const expires = new Date(now.getTime() + PASS_DURATION_MIN * 60 * 1000);
      const pass_id = generatePassId();
      const secure_token = randomToken();
      await supabase
        .from("outpass_requests")
        .update({
          status: "ACTIVE",
          hod_remarks: data.remarks ?? null,
          approved_at: now.toISOString(),
          expires_at: expires.toISOString(),
          pass_id,
          secure_token,
          updated_at: now.toISOString(),
        })
        .eq("id", data.request_id);
      await addTimeline(
        supabase,
        data.request_id,
        "HOD Approved",
        userId,
        me?.full_name ?? null,
        data.remarks ?? undefined,
      );
      await addTimeline(
        supabase,
        data.request_id,
        "Pass Generated",
        userId,
        me?.full_name ?? null,
        `Pass ID ${pass_id}`,
      );
      // 5) HOD approves → Student notification (exact spec)
      console.log("[NOTIFICATION DEBUG] About to notify", {
        targetUser: req.student_id,
        title: "Outpass Approved",
        type: "hod_approved",
      });

      await notifyV2(supabase, {
        user_id: req.student_id,
        title: "✅ Outpass Approved",
        message: "Your Outpass has been approved by the HOD.\n\nYour QR Pass is now available.",
        type: "hod_approved",
        related_outpass_id: req.id ?? data.request_id,
      });

      await notify(supabase, req.mentor_id, "HOD Decision", "HOD approved the request.");
    } else {
      if (!data.remarks) throw new Error("Remarks required to reject");
      await supabase
        .from("outpass_requests")
        .update({
          status: "REJECTED_BY_HOD",
          hod_remarks: data.remarks,
          updated_at: new Date().toISOString(),
        })
        .eq("id", data.request_id);
      await addTimeline(
        supabase,
        data.request_id,
        "HOD Rejected",
        userId,
        me?.full_name ?? null,
        data.remarks,
      );
      // 6) HOD rejects → Student notification (exact spec)
      console.log("[NOTIFICATION DEBUG] About to notify", {
        targetUser: req.student_id,
        title: "Outpass Rejected",
        type: "hod_rejected",
      });

      await notifyV2(supabase, {
        user_id: req.student_id,
        title: "❌ HOD Rejected",
        message: `Your Outpass request has been rejected by the HOD.${data.remarks ? `\n\nReason:\n${data.remarks}` : ""}`,
        type: "hod_rejected",
        related_outpass_id: req.id ?? data.request_id,
      });

      // Keep legacy HOD->Mentor notice so existing behavior remains
      await notify(supabase, req.mentor_id, "HOD Decision", `HOD rejected: ${data.remarks}`);
    }
    return { ok: true };
  });

export const revokePass = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        request_id: z.string().uuid(),
        reason: z.string().min(3).max(500),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    // Verify the caller is an HOD
    await requireRole(userId, "hod");
    const { data: req } = await supabase
      .from("outpass_requests")
      .select("*")
      .eq("id", data.request_id)
      .maybeSingle();
    if (!req || req.hod_id !== userId) throw new Error("Not authorized");
    if (req.status !== "ACTIVE") throw new Error("Only ACTIVE passes can be revoked");
    const { data: me } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", userId)
      .maybeSingle();
    await supabase
      .from("outpass_requests")
      .update({
        status: "REVOKED",
        revoked_at: new Date().toISOString(),
        revoke_reason: data.reason,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.request_id);
    await addTimeline(
      supabase,
      data.request_id,
      "Pass Revoked",
      userId,
      me?.full_name ?? null,
      data.reason,
    );
    await notify(supabase, req.student_id, "Pass Revoked", data.reason);
    // alert all security users (elevated read — user_roles is restricted by RLS)
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: secs } = await supabaseAdmin
      .from("user_roles")
      .select("user_id")
      .eq("role", "security");
    for (const s of secs ?? []) {
      await notify(supabase, s.user_id, "Pass Revoked", `Pass ${req.pass_id} revoked.`);
    }
    return { ok: true };
  });

// ---- SECURITY ----
export const verifyToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ token: z.string().min(8).max(200) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Verify the caller has security role (check user_roles table via admin client)
    const { data: userRoles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    const roleList = (userRoles ?? []).map((r) => r.role);
    if (!roleList.includes("security") && !roleList.includes("admin")) {
      throw new Error("Forbidden: only security staff can verify passes");
    }

    // --- Normalize manual input / QR-decoded input consistently ---
    const enteredTokenRaw = data.token;

    // Remove zero-width / invisible characters
    const ZERO_WIDTH_REGEX = /[\u200B-\u200D\uFEFF]/g;

    const cleaned = enteredTokenRaw.replace(ZERO_WIDTH_REGEX, "").trim();

    // Detect wrapper types and extract the real token
    let wrapperDetected: "RAW" | "JSON" | "URL_QUERY" | "FORM_KEY_VALUE" | "UNKNOWN" = "RAW";

    let normalizedToken = cleaned;

    // JSON: {"token":"..."} or {"secure_token":"..."}
    if (/^\s*\{[\s\S]*\}\s*$/.test(cleaned)) {
      wrapperDetected = "JSON";
      try {
        const parsed = JSON.parse(cleaned) as Record<string, unknown>;
        const t =
          (typeof parsed.token === "string" && parsed.token) ||
          (typeof parsed.secure_token === "string" && parsed.secure_token) ||
          null;
        if (t) normalizedToken = String(t);
      } catch {
        // fall through to other heuristics
      }
    }

    // URL query: ...?token=... or ...?secure_token=...
    if (wrapperDetected === "RAW" && /\?/.test(cleaned)) {
      wrapperDetected = "URL_QUERY";
      try {
        const qIndex = cleaned.indexOf("?");
        const query = cleaned.slice(qIndex + 1);
        const params = new URLSearchParams(query);
        const t = params.get("token") ?? params.get("secure_token") ?? params.get("code");
        if (t) normalizedToken = t;
      } catch {
        // fall through
      }
    }

    // Key=value format: secure_token=... or token=...
    if (wrapperDetected === "RAW" && /(secure_token|token)=/.test(cleaned)) {
      wrapperDetected = "FORM_KEY_VALUE";
      const m = cleaned.match(/(?:secure_token|token)=([^\s&]+)/);
      if (m?.[1]) normalizedToken = m[1];
    }

    // Final trim after extraction
    normalizedToken = normalizedToken.replace(ZERO_WIDTH_REGEX, "").trim();

    console.log("[verifyToken] entered token (raw):", enteredTokenRaw);
    console.log("[verifyToken] normalized token:", normalizedToken);
    console.log("[verifyToken] normalized token length:", normalizedToken.length);
    console.log("[verifyToken] wrapper detected:", wrapperDetected);

    const { data: r } = await supabase
      .from("outpass_requests")
      .select("*")
      .eq("secure_token", normalizedToken)
      .maybeSingle();

    console.log(
      "[verifyToken] query result:",
      r ? { id: r.id, pass_id: r.pass_id, status: r.status } : null,
    );
    if (!r) return { valid: false, reason: "NOT_FOUND" as const };

    // lazy expire
    if (r.status === "ACTIVE" && r.expires_at && new Date(r.expires_at) < new Date()) {
      await supabase.from("outpass_requests").update({ status: "EXPIRED" }).eq("id", r.id);
      return { valid: false, reason: "EXPIRED" as const };
    }
    if (r.status === "USED") return { valid: false, reason: "USED" as const };
    if (r.status === "REVOKED") return { valid: false, reason: "REVOKED" as const };
    if (r.status === "EXPIRED") return { valid: false, reason: "EXPIRED" as const };
    if (r.status !== "ACTIVE") return { valid: false, reason: "NOT_FOUND" as const };

    // Fetch comprehensive details for security verification screen (use admin to bypass RLS)
    const { data: student } = await supabaseAdmin
      .from("profiles")
      .select("full_name, roll_number, department, section, student_mobile, parent_mobile")
      .eq("id", r.student_id)
      .maybeSingle();

    const { data: mentor } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("id", r.mentor_id)
      .maybeSingle();

    const { data: hod } = await supabaseAdmin
      .from("profiles")
      .select("full_name")
      .eq("id", r.hod_id)
      .maybeSingle();

    // Get approval timestamps from timeline
    const { data: timeline } = await supabase
      .from("request_timeline")
      .select("event, created_at")
      .eq("request_id", r.id)
      .in("event", ["Mentor Approved", "HOD Approved"]);

    const mentorApprovalTime = timeline?.find((t) => t.event === "Mentor Approved")?.created_at;
    const hodApprovalTime = timeline?.find((t) => t.event === "HOD Approved")?.created_at;

    return {
      valid: true as const,
      request_id: r.id,
      pass_id: r.pass_id,
      student,
      mentor,
      hod,
      category: r.category,
      reason: r.reason,
      exit_date: r.exit_date,
      exit_time: r.exit_time,
      expected_return: r.expected_return,
      status: r.status,
      expires_at: r.expires_at,
      approved_at: r.approved_at,
      used_at: r.used_at,
      mentor_approval_time: mentorApprovalTime,
      hod_approval_time: hodApprovalTime,
    };
  });

export const markPassUsed = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ request_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    // Verify the caller is authorized (security or admin via user_roles)
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: userRoles } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    const roleList = (userRoles ?? []).map((r) => r.role);
    if (!roleList.includes("security") && !roleList.includes("admin")) {
      throw new Error("Forbidden: only security staff can mark passes as used");
    }
    const { data: r } = await supabase
      .from("outpass_requests")
      .select("*")
      .eq("id", data.request_id)
      .maybeSingle();
    if (!r) throw new Error("Pass not found");
    if (r.status !== "ACTIVE") throw new Error(`Pass is ${r.status}`);
    if (r.expires_at && new Date(r.expires_at) < new Date()) {
      await supabase.from("outpass_requests").update({ status: "EXPIRED" }).eq("id", r.id);
      throw new Error("Pass expired");
    }
    const { data: me } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", userId)
      .maybeSingle();
    await supabase
      .from("outpass_requests")
      .update({
        status: "USED",
        used_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", r.id);
    await supabase.from("exit_logs").insert({ request_id: r.id, scanned_by: userId });
    await addTimeline(
      supabase,
      r.id,
      "Pass Used",
      userId,
      me?.full_name ?? "Security",
      "Exit recorded",
    );
    await notify(supabase, r.student_id, "Pass Used", "Your exit has been recorded.");
    return { ok: true };
  });

export const listExitLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data } = await supabase
      .from("exit_logs")
      .select(
        "id, scanned_at, request:outpass_requests(pass_id, student:profiles!outpass_requests_student_id_fkey(full_name, roll_number, department))",
      )
      .order("scanned_at", { ascending: false })
      .limit(200);
    return data ?? [];
  });

// ---- ADMIN ----
export const adminStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userId);
    if (!(roles ?? []).some((r) => r.role === "admin")) throw new Error("Forbidden");
    const { data } = await supabase.from("outpass_requests").select("status, category");
    const rows = data ?? [];
    const count = (fn: (r: (typeof rows)[number]) => boolean) => rows.filter(fn).length;
    return {
      total: rows.length,
      approved: count((r) => ["ACTIVE", "USED", "EXPIRED"].includes(r.status)),
      rejected: count((r) => ["REJECTED_BY_MENTOR", "REJECTED_BY_HOD"].includes(r.status)),
      active: count((r) => r.status === "ACTIVE"),
      used: count((r) => r.status === "USED"),
      expired: count((r) => r.status === "EXPIRED"),
      emergency: count((r) => r.category === "emergency"),
      revoked: count((r) => r.status === "REVOKED"),
    };
  });

export const adminListAll = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userId);
    if (!(roles ?? []).some((r) => r.role === "admin")) throw new Error("Forbidden");
    const { data } = await supabase
      .from("outpass_requests")
      .select(
        "*, student:profiles!outpass_requests_student_id_fkey(full_name, roll_number), mentor:profiles!outpass_requests_mentor_id_fkey(full_name), hod:profiles!outpass_requests_hod_id_fkey(full_name)",
      )
      .order("created_at", { ascending: false });
    return data ?? [];
  });

export const adminListUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userId);
    if (!(roles ?? []).some((r) => r.role === "admin")) throw new Error("Forbidden");
    const { data: profiles } = await supabase
      .from("profiles")
      .select(
        "id, full_name, email, roll_number, department, section, student_mobile, parent_mobile",
      );
    const { data: rolesAll } = await supabase.from("user_roles").select("user_id, role");
    const byUser = new Map<string, string[]>();
    for (const r of rolesAll ?? []) {
      const arr = byUser.get(r.user_id) ?? [];
      arr.push(r.role);
      byUser.set(r.user_id, arr);
    }
    return (profiles ?? []).map((p) => ({ ...p, roles: byUser.get(p.id) ?? [] }));
  });

// ---- NOTIFICATIONS ----
export const listNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50);
    return data ?? [];
  });

export const markNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    // Update both new + legacy flags for backward compatibility
    await supabase
      .from("notifications")
      .update({
        is_read: true,
        read: true,
      } satisfies Database["public"]["Tables"]["notifications"]["Update"])
      .eq("user_id", userId)
      .or("read.eq.false,is_read.eq.false");
    return { ok: true };
  });
