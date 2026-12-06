import { createFileRoute } from "@tanstack/react-router";
import { loadEnv } from "vite";
import { getAttendanceSyncRecords } from "@/lib/attendanceSyncService";

const env = loadEnv(process.env.NODE_ENV ?? "development", process.cwd(), "");
const attendanceSyncApiKey = env.ATTENDANCE_SYNC_API_KEY ?? process.env.ATTENDANCE_SYNC_API_KEY;

function getBearerToken(request: Request): string | null {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return null;
  return authorization.replace("Bearer ", "").trim();
}

function isAuthorized(request: Request): boolean {
  const apiKey = attendanceSyncApiKey;
  const bearerToken = getBearerToken(request);
  const serviceRoleHeader = request.headers.get("x-service-role");

  if (apiKey && request.headers.get("x-api-key") === apiKey) {
    return true;
  }

  if (apiKey && bearerToken && bearerToken === apiKey) {
    return true;
  }

  if (
    serviceRoleHeader &&
    process.env.SUPABASE_SERVICE_ROLE_KEY &&
    serviceRoleHeader === process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return true;
  }

  return false;
}

export const Route = createFileRoute("/api/integration/attendance-sync")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!attendanceSyncApiKey && !process.env.SUPABASE_SERVICE_ROLE_KEY) {
          return Response.json(
            { error: "Integration authentication is not configured" },
            { status: 503 },
          );
        }

        if (!isAuthorized(request)) {
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        }

        const url = new URL(request.url);
        const date = url.searchParams.get("date");
        const from = url.searchParams.get("from");
        const to = url.searchParams.get("to");

        const records = await getAttendanceSyncRecords({ date, from, to });

        return Response.json(records, { status: 200 });
      },
    },
  },
});
