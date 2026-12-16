// Fail closed: no session can be created or accepted in this offline archive.
export type SessionUser = {
  username: string;
  is_executive_director: boolean;
  has_two_years: boolean;
};

export function clearSession(res: Response): Response {
  res.headers.append(
    "Set-Cookie",
    "session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0; Secure"
  );
  res.headers.set("Cache-Control", "no-store");
  return res;
}

export async function verifySessionToken(_token: string | undefined): Promise<SessionUser | null> {
  return null;
}

export async function getSession(_req: Request): Promise<SessionUser | null> {
  return null;
}
