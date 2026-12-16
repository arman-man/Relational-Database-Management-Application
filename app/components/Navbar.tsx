import { getServerSession } from "@/lib/server-session";
import NavbarClient from "./NavbarClient";

export default async function Navbar() {
  const session = await getServerSession();

  if (!session?.username) {
    return null;
  }

  return <NavbarClient user={session} />;
}
