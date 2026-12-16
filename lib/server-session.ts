import { cookies } from "next/headers";
import { verifySessionToken, type SessionUser } from "./session";

export async function getServerSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  return verifySessionToken(cookieStore.get("session")?.value);
}
