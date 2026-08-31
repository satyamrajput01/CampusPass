import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export const MENTOR_SRIKANTH = "srikanth.mentor@mallareddyuniversity.ac.in";
export const MENTOR_SHRUTHI = "allurishruthi.mentor@mallareddyuniversity.ac.in";
export const MENTOR_SHRUTHI_DISPLAY = "Alluri Shruthi";
export const HOD_EMAIL = "krishnamurthy.hod@mallareddyuniversity.ac.in";
export const MAX_ROLL_SEQ = 90;

export function normalizeEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  return email.trim().toLowerCase();
}

export function getRollSequence(roll: string): number {
  const m = roll.match(/(\d{1,3})\s*$/);
  const seq = m ? parseInt(m[1], 10) : NaN;
  return Number.isFinite(seq) ? seq : NaN;
}

export function isValidRollNumber(roll: string): boolean {
  const seq = getRollSequence(roll);
  return Number.isFinite(seq) && seq >= 1 && seq <= MAX_ROLL_SEQ;
}

export function mentorEmailForRoll(roll: string): string {
  const m = roll.match(/(\d{1,3})\s*$/);
  const seq = m ? parseInt(m[1], 10) : NaN;
  if (!Number.isFinite(seq)) return MENTOR_SRIKANTH;
  return seq <= 45 ? MENTOR_SRIKANTH : MENTOR_SHRUTHI;
}

export async function resolveMentorIdForStudent(
  supabaseAdmin: SupabaseClient<Database>,
  profile: { id: string; roll_number?: string | null; mentor_id?: string | null; hod_id?: string | null },
): Promise<{
  mentorId: string | null;
  hodId: string | null;
  mentorEmail: string | null;
  updated: boolean;
}> {
  const studentRoll = profile.roll_number?.trim();
  if (!studentRoll || !isValidRollNumber(studentRoll)) {
    return {
      mentorId: profile.mentor_id ?? null,
      hodId: profile.hod_id ?? null,
      mentorEmail: null,
      updated: false,
    };
  }

  const expectedMentorEmail = mentorEmailForRoll(studentRoll).trim();
  const normalizedExpectedMentorEmail = normalizeEmail(expectedMentorEmail);
  let mentorId = profile.mentor_id ?? null;
  let hodId = profile.hod_id ?? null;
  let updated = false;

  if (mentorId) {
    const { data: currentMentor } = await supabaseAdmin
      .from("profiles")
      .select("id, email")
      .eq("id", mentorId)
      .maybeSingle();
    const currentMentorEmail = normalizeEmail(currentMentor?.email);
    if (currentMentorEmail !== normalizedExpectedMentorEmail) {
      const { data: expectedMentor } = await supabaseAdmin
        .from("profiles")
        .select("id, email")
        .ilike("email", expectedMentorEmail)
        .maybeSingle();
      if (expectedMentor) {
        mentorId = expectedMentor.id;
        await supabaseAdmin.from("profiles").update({ mentor_id: mentorId }).eq("id", profile.id);
        updated = true;
      }
    }
  } else {
    const { data: expectedMentor } = await supabaseAdmin
      .from("profiles")
      .select("id, email")
      .ilike("email", expectedMentorEmail)
      .maybeSingle();
    if (expectedMentor) {
      mentorId = expectedMentor.id;
      await supabaseAdmin.from("profiles").update({ mentor_id: mentorId }).eq("id", profile.id);
      updated = true;
    }
  }

  if (!hodId) {
    const { data: hod } = await supabaseAdmin
      .from("profiles")
      .select("id, email")
      .ilike("email", HOD_EMAIL)
      .maybeSingle();
    if (hod) {
      hodId = hod.id;
      await supabaseAdmin.from("profiles").update({ hod_id: hodId }).eq("id", profile.id);
      updated = true;
    }
  }

  return {
    mentorId,
    hodId,
    mentorEmail: expectedMentorEmail,
    updated,
  };
}
