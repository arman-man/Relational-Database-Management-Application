// Authentication is intentionally unavailable in this offline review copy.
export async function POST(): Promise<Response> {
  return Response.json(
    { error: "Sign-in is disabled in this archive." },
    { status: 403, headers: { "Cache-Control": "no-store" } }
  );
}
