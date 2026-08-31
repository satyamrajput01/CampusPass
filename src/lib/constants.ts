export const ALLOWED_EMAIL_DOMAIN = "@mallareddyuniversity.ac.in";
export const PASS_DURATION_MIN = 15;

export type AppRole = "student" | "mentor" | "hod" | "security" | "admin";

export const STATUS_LABELS: Record<string, string> = {
  PENDING_MENTOR: "Pending Mentor",
  REJECTED_BY_MENTOR: "Rejected by Mentor",
  PENDING_HOD: "Pending HOD",
  REJECTED_BY_HOD: "Rejected by HOD",
  ACTIVE: "Active",
  USED: "Used",
  EXPIRED: "Expired",
  REVOKED: "Revoked",
};

export const CATEGORY_LABELS: Record<string, string> = {
  emergency: "Emergency",
  medical: "Medical",
  personal: "Personal",
  academic: "Academic",
  other: "Other",
};
