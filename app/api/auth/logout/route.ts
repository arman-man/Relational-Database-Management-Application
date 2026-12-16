import { clearSession } from "@/lib/session";

export async function POST() {
  const response = new Response(null, {
    status: 303,
    headers: { Location: "/login" },
  });

  return clearSession(response);
}
