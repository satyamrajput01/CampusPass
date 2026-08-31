type AttendanceSyncRecord = {
  student_email: string;
  status: "APPROVED";
  exit_date: string;
  category: string;
  approved_at: string | null;
};

type AttendanceSyncFilters = {
  date?: string | null;
  from?: string | null;
  to?: string | null;
};

export async function getAttendanceSyncRecords(
  filters: AttendanceSyncFilters = {},
): Promise<AttendanceSyncRecord[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  let query = supabaseAdmin
    .from("outpass_requests")
    .select("student_email, status, exit_date, category, approved_at")
    .eq("status", "ACTIVE")
    .order("approved_at", { ascending: false });

  if (filters.date) {
    query = query.eq("exit_date", filters.date);
  } else {
    if (filters.from) {
      query = query.gte("exit_date", filters.from);
    }
    if (filters.to) {
      query = query.lte("exit_date", filters.to);
    }
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => ({
    student_email: row.student_email ?? "",
    status: "APPROVED" as const,
    exit_date: row.exit_date,
    category: row.category,
    approved_at: row.approved_at,
  }));
}
